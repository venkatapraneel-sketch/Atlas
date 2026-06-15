# Convex File Retrieval Audit

This audit investigates the runtime exception:
`Failed to retrieve file from Convex storage: This Convex deployment does not have HTTP actions enabled.`

---

## 1. Executive Summary
* **The Problem:** The FastAPI backend attempts to fetch file bytes directly from the Convex Site server at `/api/storage/<storageId>`. However, the request fails because the Convex deployment has **no HTTP actions configured**, as there is no `convex/http.ts` routing file.
* **The Verdict:** Constructed download requests to `https://<deployment>.convex.site/api/storage/<id>` return HTTP 400/500 errors since the Convex router is not configured to respond to HTTP requests.
* **The Recommendation:** Define a lightweight Convex query `resumes:getDownloadUrl` that retrieves a pre-signed, direct download URL from Convex's cloud bucket using `ctx.storage.getUrl(storageId)`. The FastAPI backend can resolve this URL using a standard Convex API call and download the bytes directly, eliminating the need to configure and maintain custom HTTP actions in Convex.

---

## 2. Root Cause Analysis
Convex divides its networking architecture into two components:
1. **Convex API (`*.convex.cloud`)**: Handles queries, mutations, and actions.
2. **Convex Site (`*.convex.site`)**: Serves custom HTTP endpoints defined in `convex/http.ts`.

Convex **does not** automatically expose static paths for file storage under `/api/storage/` unless the developer explicitly mounts an HTTP handler in a `convex/http.ts` router. 

When the FastAPI backend makes a GET request to `https://<deployment>.convex.site/api/storage/<storageId>`, the Convex Site server intercepts the request and checks for registered handlers. Because the `convex` folder lacks `http.ts`, the server rejects the request with the exception: `"This Convex deployment does not have HTTP actions enabled."`

---

## 3. File-by-File Findings

### [backend/app/resume/router.py](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend/app/resume/router.py#L76)
* **Lines 76-79:**
  ```python
  download_url = f"{settings.CONVEX_SITE_URL}/api/storage/{req.fileStorageId}"
  ```
  The router attempts to download the file directly from the local/production `.site` domain, expecting a default static routing table that does not exist.

### [convex/resumes.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/resumes.ts)
* Contains standard document metadata database entries (`create`, `get`, `deleteResume`), but contains no endpoints or helper functions to return file retrieval URLs.

### [src/app/(app)/upload/page.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/app/(app)/upload/page.tsx)
* Uploads the resume to Convex storage using `generateUploadUrl()`, records the `storageId`, and sends it to the FastAPI `/api/resume/process` endpoint. It correctly uses Convex file storage APIs, but delegates downstream file download to the backend.

### Project Configurations (`convex/http.ts`, `convex.json`, etc.)
* **No `convex/http.ts` exists** in the `/convex` directory, causing the HTTP action subsystem on Convex to remain inactive.

---

## 4. Data Flow Diagrams

### Current Flow (Failed)
```mermaid
sequenceDiagram
    participant User as User (Client)
    participant NextJS as Next.js Frontend
    participant Fast as FastAPI Backend
    participant Conv as Convex DB & Cloud Storage

    User->>NextJS: Uploads Resume
    NextJS->>Conv: HTTP POST (Upload bytes using generateUploadUrl)
    Conv-->>NextJS: Returns storageId
    NextJS->>Fast: POST /api/resume/process (storageId)
    Note over Fast,Conv: Backend attempts to fetch file via Site Router
    Fast->>Conv: GET /api/storage/{storageId}
    Conv-->>Fast: HTTP 400 (No HTTP Actions Enabled)
    Fast-->>NextJS: Error: Failed to process resume
    NextJS-->>User: Displays error popup
```

### Recommended Flow (Fixed with Signed URL)
```mermaid
sequenceDiagram
    participant User as User (Client)
    participant NextJS as Next.js Frontend
    participant Fast as FastAPI Backend
    participant Conv as Convex DB & Cloud Storage

    User->>NextJS: Uploads Resume
    NextJS->>Conv: HTTP POST (Upload bytes using generateUploadUrl)
    Conv-->>NextJS: Returns storageId
    NextJS->>Fast: POST /api/resume/process (storageId)
    Fast->>Conv: call_convex("query", "resumes:getDownloadUrl", {storageId})
    Conv-->>Fast: Returns Signed Cloud Storage URL (e.g. AWS S3/GCS URL)
    Fast->>Conv: HTTP GET (Signed Storage URL)
    Conv-->>Fast: Returns Raw File Bytes
    Note over Fast: Parse, validate & run LLM extraction
    Fast-->>NextJS: Success (Returns Candidate Profile)
```

---

## 5. Recommended Fix (Convex Native `getUrl`)

Instead of routing raw file binaries through custom JavaScript HTTP action wrappers, we leverage Convex's native signed URLs.

### Step 1: Add a query in `convex/resumes.ts`
Define a query that calls `ctx.storage.getUrl` to fetch the pre-signed URL.

```typescript
export const getDownloadUrl = query({
  args: { storageId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.storage.getUrl(args.storageId);
  },
});
```

### Step 2: Modify FastAPI Backend to Fetch Signed URL
Update `backend/app/resume/router.py` to resolve the signed URL from Convex before executing the download request.

```python
        # 1. Fetch pre-signed cloud storage download URL from Convex
        download_url = await call_convex("query", "resumes:getDownloadUrl", {
            "storageId": req.fileStorageId
        })
        if not download_url:
            raise HTTPException(
                status_code=400,
                detail="Failed to generate download URL from Convex storage"
            )

        # 2. Download the file bytes from Convex Storage using the signed URL
        async with httpx.AsyncClient() as client:
            file_response = await client.get(download_url, timeout=30.0)
            if file_response.status_code != 200:
                raise HTTPException(
                    status_code=400,
                    detail=f"Failed to retrieve file from Convex storage: {file_response.text}"
                )
            file_bytes = file_response.content
```

---

## 6. Alternative Fixes Considered

### Option A: Create `convex/http.ts` in the Convex directory
* **Description:** Add `convex/http.ts` to route requests on `/api/storage/<storageId>`.
* **Implementation:**
  ```typescript
  import { httpRouter } from "convex/server";
  import { httpAction } from "./_generated/server";

  const http = httpRouter();

  http.route({
    pathPrefix: "/api/storage/",
    method: "GET",
    handler: httpAction(async (ctx, request) => {
      const url = new URL(request.url);
      const pathParts = url.pathname.split("/");
      const storageId = pathParts[pathParts.length - 1];
      const file = await ctx.storage.get(storageId);
      if (file === null) {
        return new Response("File not found", { status: 404 });
      }
      return new Response(file);
    }),
  });

  export default http;
  ```
* **Pros:** Preserves the current `router.py` logic.
* **Cons:** Custom JS sandbox routing increases latency and billed Convex compute time, making it less efficient for handling binary document files.

---

## 7. Risks and Mitigation

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| **Signed URL Expiration** | Low | Direct calls from the backend happen in real-time, within seconds of the URL creation, well before the URL expiration window (default ~1 hour). |
| **Exposure of Documents** | Low | Pre-signed cloud storage URLs are randomized and signed, preventing enumeration or brute-force access. |
