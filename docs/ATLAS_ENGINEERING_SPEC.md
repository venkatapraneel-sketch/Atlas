# ATLAS MVP: Technical Engineering Specification & Architectural Contract

This document serves as the final engineering contract and technical specification for the Minimum Viable Product (MVP) of **ATLAS**. It provides the exact layout, schemas, API payloads, and design patterns to ensure that any engineer can build the system with zero architectural drift.

---

# SECTION 1: System Boundaries & Ownership Matrix

ATLAS consists of three primary execution environments (Next.js client, Convex database, FastAPI worker) and two external SaaS platforms (Clerk, Simplify). To prevent race conditions, data duplication, and security holes, system boundaries are strictly defined.

### System Definitions
*   **Next.js:** The client-side visual application, router, and public proxy.
*   **Convex:** The transactional, real-time reactive database and file storage engine.
*   **FastAPI:** The stateless CPU-bound worker (parsers, embedding generators, tailoring engines).
*   **Clerk:** The identity provider and session validator.
*   **External APIs:** Read-only Simplify CDN feeds and Groq LLM endpoints.

### Ownership Matrix

| Data Entity / Asset | Next.js (Client) | Convex (Database) | FastAPI (Worker) | Clerk (Auth) | External APIs |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **User Identities & Credentials** | **Reads** (session token) | **Reads/Writes** (clerkId sync) | **Never Touches** | **Owns** | **Never Touches** |
| **Raw Resume PDF Files** | **Reads** (file stream) | **Owns** (file storage) | **Reads/Writes** (parsing/tailoring) | **Never Touches** | **Never Touches** |
| **Structured Candidate Profiles** | **Reads** (reactive queries) | **Owns** (caching) | **Writes** (via upload endpoint) | **Never Touches** | **Never Touches** |
| **Candidate Vector Embeddings** | **Never Touches** | **Owns** (stored as arrays) | **Writes** (sentence-transformers) | **Never Touches** | **Never Touches** |
| **Job Database Records** | **Reads** (lists & search) | **Owns** (Simplify table) | **Writes** (ingestion crons) | **Never Touches** | **Reads** (Simplify feeds) |
| **Similarity Scores & Matches** | **Reads** (dashboard list) | **Owns** (job_matches table) | **Writes** (cosine matrix router) | **Never Touches** | **Never Touches** |
| **Kanban Tracker State** | **Reads/Writes** (dnd actions) | **Owns** (transactional state) | **Never Touches** | **Never Touches** | **Never Touches** |

### Absolute Boundaries (Rules of Engagement)
1.  **FastAPI is Stateless:** The FastAPI backend MUST NOT maintain an active database connection (no Postgres, MongoDB, or local SQLite). It communicates solely through HTTP request payloads and writes data back to Convex via Convex HTTP mutation endpoints or by returning structured JSON to the Next.js client.
2.  **No Direct LLM calls on Frontend:** The Next.js frontend MUST NOT contain any direct LLM API keys (Groq, OpenAI, Gemini). All LLM prompts, parsing routines, and PDF generations occur strictly within the backend FastAPI service behind secure routes.
3.  **Clerk Auth Verification:** Clerk acts as the sole source of truth for session status. Next.js passes the Clerk JWT token in the `Authorization: Bearer <JWT>` header to all FastAPI endpoints. FastAPI verifies this signature using Clerk's JSON Web Key Set (JWKS) before running any CPU processing.
4.  **No Client-Side Ingestion:** The Next.js client never crawls, fetches, or processes the raw Simplify job feeds. Ingestion is strictly managed by FastAPI background crons (restricted to Simplify Internships and Simplify New Grad JSON feeds for MVP).
5.  **Convex Storage First for Uploads:** PDF resumes are uploaded directly from the Next.js client to Convex File Storage. Next.js then passes the generated `fileStorageId` to FastAPI. FastAPI downloads the file stream directly from Convex storage, avoiding heavy file buffer streaming through multiple HTTP proxies.

---

# SECTION 2: Final Folder Structure

To support the mono-repo build execution, the codebase is split into `/frontend` (Next.js, Clerk, Convex Client) and `/backend` (FastAPI, MarkItDown, sentence-transformers, ReportLab).

```
ATLAS-Jobs-main/
├── docs/                               # Architectural and spec documentation
│   ├── REPO_ANALYSIS.md
│   ├── ATLAS_MVP_IMPLEMENTATION_BLUEPRINT.md
│   └── ATLAS_ENGINEERING_SPEC.md
├── frontend/                           # Next.js 15 Client & Convex Schema
│   ├── convex/                         # Convex Database Functions & Config
│   │   ├── _generated/                 # Auto-generated Convex TS types
│   │   ├── schema.ts                   # Relational DB Schemas
│   │   ├── users.ts                    # User table mutations and queries
│   │   ├── jobs.ts                     # Job indexing and queries
│   │   ├── resumes.ts                  # PDF file pointers and upload operations
│   │   ├── matches.ts                  # Scoring updates and retrieval queries
│   │   └── applications.ts             # Kanban column mutations
│   ├── src/
│   │   ├── app/                        # Next.js App Router Structure
│   │   │   ├── (app)/                  # Authenticated Dashboard Shell
│   │   │   │   ├── layout.tsx          # Dashboard sidebar and navigation
│   │   │   │   ├── dashboard/          # Metrics summary landing
│   │   │   │   ├── upload/             # Resume PDF upload page
│   │   │   │   ├── results/            # Ranked match board
│   │   │   │   └── tracker/            # Kanban board application pipeline
│   │   │   ├── (auth)/                 # Clerk Authenticated Route Groups
│   │   │   │   ├── sign-in/
│   │   │   │   └── sign-up/
│   │   │   ├── system/                 # Health check dashboard page (public)
│   │   │   │   └── page.tsx
│   │   │   ├── globals.css             # Vanilla CSS tokens & GSAP styles
│   │   │   ├── layout.tsx              # Root HTML wrapper
│   │   │   └── page.tsx                # Marketing landing view
│   │   ├── components/                 # Reusable React components
│   │   │   ├── ui/                     # Layout units (magnetic buttons, cursors)
│   │   │   ├── jobs/                   # Match Cards and Apply Modals
│   │   │   └── resume/                 # Dropzone loaders and parser states
│   │   ├── hooks/                      # Custom React hooks (dnd, query filters)
│   │   ├── lib/                        # Client network clients and API wrappers
│   │   │   ├── api/                    # Shared API Client Layer
│   │   │   │   ├── client.ts           # Central fetch/axios configuration
│   │   │   │   ├── resume.ts           # Resume processing API calls
│   │   │   │   ├── jobs.ts             # Ingestion & job query API calls
│   │   │   │   ├── matches.ts          # Matching scoring API calls
│   │   │   │   └── applications.ts     # Application pipeline API calls
│   │   └── types/                      # Common typescript declarations
│   │   │   ├── user.ts                 # User metadata interfaces
│   │   │   ├── resume.ts               # Resume schema interfaces
│   │   │   ├── job.ts                  # Job description interfaces
│   │   │   ├── match.ts                # Match details interfaces
│   │   │   ├── application.ts          # Kanban tracking status interfaces
│   │   │   └── api.ts                  # Standard HTTP request/response interfaces
│   ├── package.json
│   └── tsconfig.json                   # Path aliases (mock mappings removed)
└── backend/                            # FastAPI Python Service
    ├── app/
    │   ├── main.py                     # App setup, CORS configuration, JWKS validation
    │   ├── config.py                   # Pydantic environment configurations
    │   ├── routers/                    # Endpoints routing layer
    │   │   ├── resume.py               # Upload and tailoring endpoints
    │   │   ├── matching.py             # Match engine and cosine similarity triggers
    │   │   └── pipeline.py             # Manual crawlers trigger
    │   ├── services/                   # Logic execution layer
    │   │   ├── parser.py               # Microsoft MarkItDown PDF parser
    │   │   ├── extractor.py            # Pydantic schema LLM structure extractor
    │   │   ├── embedder.py             # sentence-transformers singleton vectorizer
    │   │   ├── scorer.py               # Cosine matrix math (NumPy)
    │   │   ├── tailor.py               # Resume diff validation & ReportLab compiler
    │   │   └── simplify_crawler.py     # Simplify feed downloader
    │   ├── models/                     # Shared Pydantic data schemas
    │   ├── prompts/                    # System prompts and extraction templates
    │   └── utils/                      # Helper libraries (date regex, clean HTML)
    ├── requirements.txt
    └── Dockerfile
```

### Purpose of Key Folders
*   `frontend/convex/`: Houses the backend database scripts. Since Convex runs on V8 engines on Convex servers, this acts as our database logic layer (queries, mutations).
*   `frontend/src/app/(app)/`: Contains the core authenticated client routes. The dashboard, matching results, and tracking board are nested here to inherit Clerk session protection.
*   `backend/app/routers/`: Controls FastAPI routing and HTTP-to-Pydantic parameter translations.
*   `backend/app/services/`: Contains the isolated execution algorithms (e.g. ReportLab formatting, sentence-transformers vector engines, MarkItDown wrapper). No network routing logic resides here.
*   `backend/app/prompts/`: Isolates system prompt files from Python scripts, easing tuning, testing, and prevention of prompt injection.

---

# SECTION 3: Convex Database Design

The Convex database uses strict TypeScript-defined schemas. Relational boundaries are enforced using Indexed lookups.

### Database Tables and Fields (`convex/schema.ts`)

```typescript
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    name: v.string(),
    createdAt: v.float(),
  })
  .index("by_clerkId", ["clerkId"])
  .index("by_email", ["email"]),

  resumes: defineTable({
    userId: v.id("users"),
    fileName: v.string(),
    rawText: v.string(),
    fileStorageId: v.optional(v.string()), // Convex File Storage ID reference
    isTailored: v.boolean(),
    jobId: v.optional(v.id("jobs")),
    status: v.string(), // "processing", "ready", "failed"
    deletedAt: v.optional(v.float()), // Soft delete support
    createdAt: v.float(),
  })
  .index("by_userId", ["userId"]),

  candidate_profiles: defineTable({
    userId: v.id("users"),
    resumeId: v.id("resumes"),
    summary: v.string(),
    experienceYears: v.float(),
    skills: v.array(v.string()),
    embedding: v.array(v.float()), // 384-dimensional vector
    education: v.array(
      v.object({
        institution: v.string(),
        degree: v.string(),
        fieldOfStudy: v.string(),
        years: v.string(),
      })
    ),
    projects: v.array(
      v.object({
        name: v.string(),
        description: v.string(),
        technologies: v.array(v.string()),
      })
    ),
    createdAt: v.float(),
  })
  .index("by_userId", ["userId"])
  .index("by_resumeId", ["resumeId"]),

  jobs: defineTable({
    externalId: v.string(),
    source: v.string(), // "Simplify"
    title: v.string(),
    company: v.string(),
    location: v.string(),
    url: v.string(),
    active: v.boolean(),
    description: v.string(),
    embedding: v.array(v.float()), // 384-dimensional vector
    terms: v.array(v.string()), // ["Summer 2026", "Fall 2025"]
    atsPlatform: v.optional(v.string()), // "greenhouse", "lever", "ashby"
    atsSlug: v.optional(v.string()),
    atsConfidence: v.optional(v.float()), // URL parser confidence (0.0 to 1.0)
    datePosted: v.float(),
  })
  .index("by_externalId", ["externalId"])
  .index("by_active", ["active"]),

  job_matches: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    matchScore: v.float(),
    matchingVersion: v.string(), // e.g. "v1.0" for algorithm tracking
    fitReasons: v.array(v.string()),
    missingSkills: v.array(v.string()),
    difficulty: v.string(), // "easy", "medium", "hard", "very_hard"
    tailoredResumeId: v.optional(v.id("resumes")),
    createdAt: v.float(),
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_score", ["userId", "matchScore"]),

  saved_jobs: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    deletedAt: v.optional(v.float()), // Soft delete support
    createdAt: v.float(),
  })
  .index("by_userId", ["userId"])
  .index("by_userId_jobId", ["userId", "jobId"]),

  applications: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    status: v.string(), // "applied", "viewed", "interview", "offered", "rejected"
    coverLetter: v.optional(v.string()),
    deletedAt: v.optional(v.float()), // Soft delete support
    appliedAt: v.float(),
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_status", ["userId", "status"]),
});
```

### Convex Functions (Mutations / Queries / Actions)

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   Convex Engine                                        │
│                                                                                        │
│   Queries (Read-Only)               Mutations (Read-Write)         Actions (Async API) │
│   - users:getProfile                - users:syncClerkUser          - jobs:triggerIngest│
│   - jobs:listActive                 - resumes:insertNewUpload                          │
│   - matches:getRanked               - matches:batchUpsertScores                        │
│   - applications:getKanban          - applications:moveStatus                          │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

#### 1. Users Queries & Mutations (`convex/users.ts`)
*   **Mutation: `syncClerkUser`**
    *   *Purpose:* Inserts or updates the user profile record matching the authenticated Clerk token.
    *   *Caller:* Next.js client upon successful login hooks initialization.
    *   *Frequency:* Once per user session initialization.
    *   *Scale:* 10,000 MAU scale.
*   **Query: `getProfile`**
    *   *Purpose:* Retrieves user database metadata and Clerk properties.
    *   *Caller:* Dashboard wrapper layout component.
    *   *Frequency:* Real-time subscription (active while dashboard is open).

#### 2. Resumes Queries & Mutations (`convex/resumes.ts`)
*   **Mutation: `insertNewUpload`**
    *   *Purpose:* Writes parsed raw text, structured profile, and generated embedding arrays into database tables `resumes` and `candidate_profiles`.
    *   *Caller:* Next.js client upload router handler.
    *   *Frequency:* Once per resume PDF upload.
    *   *Scale:* ~2-3 times per user total.
*   **Query: `getActiveResume`**
    *   *Purpose:* Fetches active candidate structured profile details and file URLs.
    *   *Caller:* Dashboard and Results screens.
    *   *Frequency:* Reactive subscription.

#### 3. Jobs Ingestion Actions & Queries (`convex/jobs.ts`)
*   **Mutation: `upsertSimplifyJobs`**
    *   *Purpose:* Batch upsert parsed jobs crawled from Simplify JSON feeds by checking `externalId`.
    *   *Caller:* FastAPI background scheduler pipeline via Convex HTTP API.
    *   *Frequency:* Once every 6 hours.
    *   *Scale:* ~1,200 active jobs total database footprint.
*   **Query: `listActiveJobs`**
    *   *Purpose:* Paginated list of active jobs containing description copies.
    *   *Caller:* Results view and search filters.
    *   *Frequency:* Reactive subscription.

#### 4. Matches Updates (`convex/matches.ts`)
*   **Mutation: `batchUpsertScores`**
    *   *Purpose:* Cleans outdated user matches list and inserts fresh similarity scores and fit evaluations.
    *   *Caller:* FastAPI matching scorer router.
    *   *Frequency:* Triggered on resume upload or manually by user action.
    *   *Scale:* Top 100 job matches per evaluation run.

#### 5. Kanban Tracker Board (`convex/applications.ts`)
*   **Mutation: `moveStatus`**
    *   *Purpose:* Transactional update of application status to transition jobs across Kanban stages.
    *   *Caller:* Next.js Kanban wrapper component.
    *   *Frequency:* Triggered by user drag-and-drop operations.
    *   *Scale:* ~5-10 updates per active candidate week.

### Schema Optimizations & MVP Integrity Checks
*   *Field Redundancy Resolved:* We omit saving an embedding vector array inside the `job_matches` table. This prevents redundant duplication since the vector remains queryable via the base `jobs` or `candidate_profiles` records.
*   *Missing Field Resolved:* Added `fileStorageId` to the `resumes` schema. This resolves how ReportLab tailored PDF files are referenced by Next.js using Convex's built-in file delivery network.

---

# SECTION 4: FastAPI Design & Stateless Submodules

FastAPI acts as our stateless execution sidecar. It holds no persistent database pools and isolates tasks into functional submodules.

```
                  ┌────────────────────────────────────────────────────────┐
                  │                 FastAPI Stateless Shell                │
                  └───────────────────────────┬────────────────────────────┘
                                              │
                      ┌───────────────────────┼───────────────────────┐
                      ▼                       ▼                       ▼
           ┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐
           │     parser.py       │ │    extractor.py     │ │    embedder.py      │
           │  - MarkItDown       │ │  - Structured JSON  │ │  - sentence-transf. │
           │  - Text Clean       │ │  - LLM Section Map  │ │  - Singleton Model  │
           └─────────────────────┘ └─────────────────────┘ └─────────────────────┘
                      │                       │                       │
                      └───────────────────────┼───────────────────────┘
                                              ▼
                                  ┌───────────────────────┐
                                  │      scorer.py        │
                                  │  - Cosine Sim matrix  │
                                  │  - Top 30 Enrichment  │
                                  └───────────────────────┘
```

### 1. Resume Parser (`parser.py`)
*   **Input:** Convex `fileStorageId` (string reference key to the file in storage).
*   **Output:** Sanitized UTF-8 markdown text string.
*   **Dependencies:** Microsoft `MarkItDown`.
*   **Failure Modes:**
    *   *Corrupt PDF Structure:* Detected via `MarkItDown` parser exception. Recovery: Return status `400 Bad Request` with text `"Unable to read PDF file format"`.
    *   *Scanned Image-only PDF:* Outputs empty string. Recovery: Backend regex checks character counts; if length is less than 100 characters, returns status `422 Unprocessable Entity` with error `"Document appears to be empty or an image. Please submit text-based PDFs"`.

### 2. Profile Structuring Extractor (`extractor.py`)
*   **Input:** Raw markdown text string.
*   **Output:** Typed structured JSON matching the database schema (education array, experiences, skills array, target domain).
*   **Dependencies:** Groq SDK + Pydantic validators.
*   **Failure Modes:**
    *   *LLM Output Drifts (Non-JSON or malformed structures):* Extractor wraps LLM calls in Pydantic verification loops. Recovery: Attempt immediate fallback parsing with strict prompt directives. If both fail, raise `422 Unprocessable Entity` to client.
    *   *Strip Month Failures:* Candidate profiles omit months. Recovery: Run regex checker inside `utils/date_cleaner.py` to restore standard formats.

### 3. Vector Embedder (`embedder.py`)
*   **Input:** Concatenated text strings (e.g. candidate skills + project text, or job titles + job descriptions).
*   **Output:** 384-dimensional float array.
*   **Dependencies:** `sentence-transformers` library running local weights (`all-MiniLM-L6-v2`) in a singleton instantiation pattern.
*   **Failure Modes:**
    *   *Weight Load Out of Memory (Render limits):* Container crashes on boot due to RAM footprint limits. Mitigation: Wrapper script catches initialization OOM and flags fallback path to OpenAI/LiteLLM.
    *   *Empty Input String:* Model returns NaN arrays. Mitigation: Check string length before vector execution; throw exception if input is empty.

### 4. Job Ingest Pipeline & ATS Detection (`simplify_crawler.py` & `normalizer.py`)
*   **Input:** HTTP GET response stream from Simplify JSON feeds.
*   **Output:** Clean unified JSON records mapped with vector arrays, `atsPlatform`, `atsSlug`, and `atsConfidence`.
*   **Dependencies:** Python `urllib3` + BeautifulSoup4.
*   **Failure Modes:**
    *   *CDN Feeds Offline:* GitHub pages return status 404 or 503. Recovery: Catch HTTP connection exceptions, write logs to stderr, cancel execution, and preserve cached database assets.
    *   *Messy / Customized Redirect URLs:* Cloaked company links fail string checks. Recovery: Normalize URL path structures using URL regex checkers and assign low `atsConfidence` scores (e.g. 0.2) to signal manual review requirements.

### 5. Matching Engine (`scorer.py`)
*   **Input:** Profile vector array and a list of job vector arrays.
*   **Output:** Ranked lists containing `jobId` and `matchScore` floats (0.0 to 1.0).
*   **Dependencies:** NumPy matrix dot-product operators.
*   **Failure Modes:**
    *   *Dimension Mismatch:* Vector calculations fail if candidate embedding size is different from job embedding size (e.g. 384 vs 1536). Mitigation: Enforce dimension checks (`assert len(a) == len(b)`) before executing matrix dot-product operations.

### 6. Resume Tailor (`tailor.py`)
*   **Input:** Original profile JSON + Target Job Description copy.
*   **Output:** Grounded tailored markdown + compiled A4 ReportLab PDF file.
*   **Dependencies:** Groq SDK + ReportLab PDF Canvas.
*   **Failure Modes:**
    *   *LLM Credential Fabrications:* System detects changes to target dates or company names in proposed diffs. Mitigation: Diffs must be approved by the backend checker comparing text blocks. Any violation rejects the tailoring request and returns `400 Bad Request` with reason `"Refused candidate profile fabrication"`.

---

# SECTION 5: API Contracts

All backend REST API communications proxy through Next.js under `/api/*` headers. Request and Response parameters use strict JSON structures without placeholders.

### 1. Process Uploaded Resume
*   **Route:** `POST /api/resume/process`
*   **Authentication Requirements:** Bearer JWT token issued by Clerk. Verified by FastAPI backend.
*   **Request Schema (JSON):**
    ```json
    {
      "fileStorageId": "convex-file-storage-id-12345",
      "userId": "user_2hK8u19djsK2921ks8"
    }
    ```
*   **Response Schema (JSON - `200 OK`):**
    ```json
    {
      "fileStorageId": "convex-file-storage-id-12345",
      "fileName": "standard_resume_2026.pdf",
      "status": "ready",
      "rawText": "Experienced React developer with a strong foundation in functional programming and design systems...",
      "profile": {
        "summary": "Full Stack developer specializing in React and Python.",
        "experienceYears": 3.5,
        "skills": ["TypeScript", "React", "FastAPI", "Postgres"],
        "education": [
          {
            "institution": "Georgia Institute of Technology",
            "degree": "B.S.",
            "fieldOfStudy": "Computer Science",
            "years": "2020 - 2024"
          }
        ],
        "projects": [
          {
            "name": "E-Commerce Pipeline",
            "description": "Designed transaction queues processing 10,000 requests per minute.",
            "technologies": ["FastAPI", "Redis", "Docker"]
          }
        ]
      },
      "embedding": [0.0125, -0.0458, 0.0891, 0.0034]
    }
    ```
*   **Error Response (`422 Unprocessable Entity`):**
    ```json
    {
      "detail": [
        {
          "loc": ["body", "fileStorageId"],
          "msg": "Document could not be fetched from Convex storage or is empty.",
          "type": "value_error"
        }
      ]
    }
    ```

### 2. Manual Job Ingest Trigger
*   **Route:** `POST /api/pipeline/ingest`
*   **Authentication Requirements:** Admin Auth key validated via backend environment configs.
*   **Request Schema (JSON):**
    ```json
    {
      "source": "Simplify",
      "limit": 100
    }
    ```
*   **Response Schema (JSON - `200 OK`):**
    ```json
    {
      "status": "completed",
      "jobsFetched": 125,
      "jobsUpserted": 98,
      "jobsSkipped": 27,
      "timestamp": 1718400000.0
    }
    ```
*   **Error Response (`401 Unauthorized`):**
    ```json
    {
      "detail": "Invalid or missing administration signature."
    }
    ```

### 3. Score Job Matches
*   **Route:** `POST /api/matching/run`
*   **Authentication Requirements:** Bearer JWT token validated by FastAPI backend.
*   **Request Schema (JSON):**
    ```json
    {
      "userId": "user_2hK8u19djsK2921ks8",
      "profileEmbedding": [0.0125, -0.0458, 0.0891, 0.0034],
      "jobs": [
        {
          "id": "job_3jX92skLpw1",
          "embedding": [0.0034, -0.0112, 0.0574, -0.0091]
        }
      ]
    }
    ```
*   **Response Schema (JSON - `200 OK`):**
    ```json
    {
      "status": "success",
      "matchingVersion": "v1.0",
      "matches": [
        {
          "jobId": "job_3jX92skLpw1",
          "score": 0.845
        }
      ]
    }
    ```
*   **Error Response (`400 Bad Request`):**
    ```json
    {
      "detail": "Vector dimensionality conflict. Candidate profile requires 384 dimensions."
    }
    ```

### 4. Tailor Resume for ATS Target
*   **Route:** `POST /api/resume/tailor`
*   **Authentication Requirements:** Bearer JWT token validated by FastAPI backend.
*   **Request Schema (JSON):**
    ```json
    {
      "userId": "user_2hK8u19djsK2921ks8",
      "jobId": "job_3jX92skLpw1",
      "profile": {
        "summary": "Full Stack developer specializing in React.",
        "skills": ["React", "CSS"]
      },
      "jobDescription": "Looking for a Frontend React Engineer with strong style and CSS skills."
    }
    ```
*   **Response Schema (JSON - `200 OK`):**
    ```json
    {
      "tailoredResumeId": "resume_9xK201ksjw",
      "pdfUrl": "https://storage.convex.dev/resumes/resume_tailored_9xK2.pdf",
      "changes": [
        {
          "path": "skills",
          "action": "add_skill",
          "value": "CSS Grid",
          "reason": "Requested in target job description skills breakdown."
        }
      ]
    }
    ```
*   **Error Response (`400 Bad Request`):**
    ```json
    {
      "detail": "Refused candidate profile fabrication. Edits to target graduation dates are prohibited."
    }
    ```

---

# SECTION 6: Data Flow Diagrams

These workflows represent the exact interactions between client environments, workers, and external networks.

### 1. Resume Upload Flow
```
[User Interface]            [Next.js Client]            [Convex Storage]           [FastAPI Backend]           [Convex Database]
       │                            │                           │                          │                           │
       ├─► (Drop PDF file)          │                           │                          │                           │
       │                            ├─► (Upload Raw PDF file)──►│                          │                           │
       │                            │   [Direct to Storage]     │                          │                           │
       │                            │◄─ (Return fileStorageId)──┤                          │                           │
       │                            │                                                      │                           │
       │                            ├─► (Trigger process route)───────────────────────────►│                           │
       │                            │   [fileStorageId + JWT]                              │                           │
       │                            │                                                      ├─► (GET file stream)──────►│ (Convex Storage)
       │                            │                                                      │◄─ (Return PDF bytes)──────┤
       │                            │                                                      │                           │
       │                            │                                                      ├─► (Parse with MarkItDown) │
       │                            │                                                      │   (LLM Section Mapping)   │
       │                            │                                                      │   (Generate Embedding)    │
       │                            │                                                      │                           │
       │                            │◄─ (Return JSON Profiles & Embeddings)────────────────┤                           │
       │                            │                                                      │                           │
       │                            ├──────────────────────────────────────────────────────┼──────────────────────────►│ (Mutation: Write)
       │                            │                                                      │                           │ (resumes/profiles)
       │                            │◄─────────────────────────────────────────────────────┼───────────────────────────┤ [status: 'ready']
       │                            │                                                      │                           │
       │◄─ (Show Profile Summary) ──┤                                                      │                           │
```

### 2. Job Ingestion Flow
```
[Scheduler Cron]            [FastAPI Backend]             [Simplify Feeds]             [Convex Database]
       │                            │                            │                            │
       ├─► (Wake up every 6h)       │                            │                            │
       │                            ├─► (Download JSON listings)►│                            │
       │                            │                            │                            │
       │                            │◄─ (Return raw job feeds)───┤                            │
       │                            │                            │                            │
       │                            ├─► (BeautifulSoup Sanitization)                          │
       │                            │   (Detect Platform & Confidence)                          │
       │                            │   (Compute 384d Vectors)   │                            │
       │                            │                            │                            │
       │                            ├────────────────────────────┼───────────────────────────►│
       │                            │                            │                            │ (Mutation: Write to)
       │                            │                            │                            │ (jobs table records)
```

### 3. Job Matching Flow
```
[User Action]                 [Next.js Client]             [FastAPI Backend]            [Convex Database]
       │                              │                            │                            │
       ├─► (Click "Run Match")        │                            │                            │
       │                              ├────────────────────────────┼───────────────────────────►│
       │                              │                            │                            │ (Query: Fetch stored)
       │                              │                            │                            │ (resume & job vectors)
       │                              │◄───────────────────────────┼────────────────────────────┤
       │                              │                            │                            │
       │                              ├─► (Send profiles & jobs)──►│                            │
       │                              │   [Embeddings payloads]    │                            │
       │                              │                            ├─► (Batch Cosine Similarity)│
       │                              │                            │   (Enrich top 30 with LLM) │
       │                              │                            │                            │
       │                              │◄─ (Return score lists)─────┤                            │
       │                              │                            │                            │
       │                              ├────────────────────────────┼───────────────────────────►│
       │                              │                            │                            │ (Mutation: Upsert to)
       │                              │                            │                            │ (job_matches table)
       │                              │◄───────────────────────────┼────────────────────────────┤
       │                              │                            │                            │
       │◄─ (Render dashboard update)──┤                            │                            │
```

### 4. Resume Tailoring Flow
```
[User Action]                 [Next.js Client]             [FastAPI Backend]            [Convex Database]
       │                              │                            │                            │
       ├─► (Click "Tailor Resume")    │                            │                            │
       │                              ├─► (Fetch JD & user text)──►│                            │
       │                              │                            ├─► (LLM Grounded Diff Gen)  │
       │                              │                            │   (Diff verification check)│
       │                              │                            │   (Compile ReportLab PDF)  │
       │                              │                            │                            │
       │                              │◄─ (Return customized PDF)──┤                            │
       │                              │                            │                            │
       │                              ├────────────────────────────┼───────────────────────────►│
       │                              │                            │                            │ (Mutation: Save PDF)
       │                              │                            │                            │ (to Convex Storage)
       │                              │◄───────────────────────────┼────────────────────────────┤
       │                              │                            │                            │
       │◄─ (Provide Download Link) ───┤                            │                            │
```

### 5. Application Tracking Flow
```
[User Board interaction]      [Next.js Client]             [Convex Database]            [FastAPI Backend]
       │                              │                            │                            │
       ├─► (Drag match card from)     │                            │                            │
       │   ['Applied' to 'Interview'] │                            │                            │
       │                              ├─► (Mutate card status)────►│                            │
       │                              │   [clerkId, jobId, status] │                            │
       │                              │                            ├─► (Perform DB validation)  │
       │                              │                            │   (Commit state update)    │
       │                              │                            │                            │
       │                              │◄─ (Broadcast update)───────┤                            │
       │                              │   (WebSocket Event Sync)   │                            │
       │                              │                            │                            │
       │◄─ (Rerender Column layouts) ─┤                            │                            │
```

---

# SECTION 7: State Management

We enforce strict separation of React local state and Convex global database state to prevent duplication and sync issues.

### State Classification Matrix

| State Parameter | Primary Owner | Cached Where? | Synchronization Strategy |
| :--- | :--- | :--- | :--- |
| **Clerk User Session status** | Clerk SDK | React Context | Auth provider broadcast hook synchronization |
| **Active Candidate profile** | Convex | React local state (view copy) | WebSocket reactive binding query subscription |
| **Job search term queries** | Next.js Client | React state hook | Debounced local search state handler |
| **Kanban Tracker Layout** | Convex | React state | WebSocket updates trigger local component layout changes |
| **PDF Generation Status** | Next.js Client | React component state | Polling route checking process indicators |

### Synchronization Guidelines
*   **Zero Local Storage Caches:** The Next.js client MUST NOT read or write database fields to localStorage or indexDB. State is bound reactively to Convex.
*   **Derived Properties:** Values such as experience levels or missing skills metrics are computed dynamically on Convex or FastAPI and returned in payload wrappers, avoiding local recalculations.

---

# SECTION 8: Security Design

Security controls are configured to enforce authorization scopes and protect external LLM APIs from validation injection attacks.

### Authentication & Authorization
*   **Stateless JWT Decryption:** FastAPI intercepts header credentials, parses JWT signatures using Clerk JWKS public keys, and rejects any execution that lacks validation.
*   **Convex Security Keys:** Convex mutations verify JWT caller identities using database validator hooks (`ctx.auth.getUserIdentity()`), confirming that users can write only to their own files.

### File Upload & Storage Security
*   **File Size Validation:** FastAPI blocks resume streams exceeding 5MB, preventing denial of service memory overflows.
*   **File Type Verification:** Upload routes verify mime headers and block non-PDF payloads.

### Prompt Injection & Verification
*   **Strict String Stripping:** Extractor services strip markdown delimiters and escape inputs before inserting them into template variables.
*   **Grounded Resume Validation:** The tailoring engine validates LLM outputs by comparing proposed modifications to original credentials. If modifications alter companies or graduation dates, the request is rejected.

---

# SECTION 9: Failure Handling Matrix

This recovery matrix maps system errors to automated fallback operations.

| System Failure Event | Detection Method | Recovery Strategy | User Experience |
| :--- | :--- | :--- | :--- |
| **PDF text extraction failure** | `MarkItDown` throws parsing error. | Return status 400 with details. | Prompt user to upload a text-based PDF resume. |
| **sentence-transformers OOM** | Boot process memory checks fail. | Fallback to LiteLLM / OpenAI embedding calculations. | Seamless transition (score generation latency matches target values). |
| **Simplify API Ingestion Offline** | HTTP client returns status 503 or timeout. | Terminate cron run, log connection event, use local cached listings. | Dashboard continues to display existing cached jobs. |
| **Convex database disconnect** | Client websocket listener registers disconnect. | Attempt auto-reconnection for 30s. | Display visual badge warning of lost database connection. |
| **Groq API Rate Limits** | Status `429 Too Many Requests`. | Implement exponential backoff retry. | Display animated matching indicators during delay. |

---

# SECTION 10: Performance Targets

These metrics define the latency and throughput requirements of the system.

*   **Resume Processing:** Parsing, extraction, and vector embedding calculation MUST complete in under 12 seconds for standard 2-page documents.
*   **Semantic Matching Scores:** Batch matrix similarity calculations matching 1,000 job records against candidate vectors MUST execute in under 150 milliseconds.
*   **Kanban Tracker Status Updates:** Moving cards across application stages MUST complete transactional updates in under 200 milliseconds.
*   **Database Index Retrievals:** Convex index reads for user dashboards MUST resolve queries in under 50 milliseconds.

---

# SECTION 11: Testing Strategy

We enforce testing thresholds across all development phases.

### 1. Unit Testing (Backend FastAPI)
*   *Required coverage:* Minimum 80% coverage on parsing utilities and normalizers.
*   *Verification rules:* Test parsing scripts using mock resume layouts and confirm that dates are parsed correctly.

### 2. Integration Testing (Convex Engine)
*   *Required coverage:* Validate that database writes and index lookups trigger correctly.
*   *Verification rules:* Run tests to verify that mutations block requests attempting to modify records owned by other user accounts.

### 3. End-to-End Testing (Next.js Client)
*   *Required coverage:* Validate critical application pipelines.
*   *Verification rules:* Programmatic tests check authentication routes, ensure user profiles save correctly, and confirm that tracking columns render changes successfully.

---

# SECTION 12: Phase Lock (MVP Verification Guidelines)

To maintain a minimal scope, we enforce the following constraints:

*   **No Playwright MCP Auto-Applying:** Browser drivers, captcha bypass structures, and auto-submit features are excluded from the codebase.
*   **No Inbox Synchronizers:** Gmail OAuth integrations, background inbox scrapers, and permission checks are excluded.
*   **No Audio Integrations:** Mock interview engines, speech-to-text parsers, and feedback summary builders are excluded.
*   **No Multi-Source Job Scrapers:** Scrapers for LinkedIn, ZipRecruiter, and Glassdoor are excluded. Ingestion is restricted to Simplify JSON feeds.

---

# SECTION 13: Architectural Decision Records (ADRs)

These records document the reasons behind our core technical decisions.

## ADR 1: Next.js 15 App Router Core Framework
*   **Decision:** Use Next.js 15 with React Server Components (RSC) and App Router for the front-end interface.
*   **Alternatives Considered:** Vite Single Page App (SPA) or Remix.
*   **Why This Was Chosen:** Next.js provides structured routing, simple API proxies, and supports server-side rendering for visual components.
*   **Tradeoffs Accepted:** Next.js 15 has a steep learning curve and requires strict configuration rules.
*   **Revisit Criteria:** If front-end requirements shift to client-only deployment files.

## ADR 2: Convex Database System
*   **Decision:** Use Convex as the transactional database and file storage engine.
*   **Alternatives Considered:** PostgreSQL + Prisma + Redis.
*   **Why This Was Chosen:** Convex handles real-time data synchronization over WebSockets automatically, eliminating the need to set up Prisma migrations, connection pools, or cache layers.
*   **Tradeoffs Accepted:** Vendor lock-in on Convex hosting infrastructure.
*   **Revisit Criteria:** If database scaling costs exceed budget guidelines.

## ADR 3: FastAPI Backend
*   **Decision:** Use FastAPI for document parsing and calculations.
*   **Alternatives Considered:** NestJS (TypeScript) backend.
*   **Why This Was Chosen:** Python is the standard for AI calculations, document parsing, and file manipulations. FastAPI integrates seamlessly with these tools.
*   **Tradeoffs Accepted:** Requires maintaining two runtime languages (TypeScript and Python) across the repository.
*   **Revisit Criteria:** If NodeJS releases equivalent, high-performance vector and document parsing utilities.

## ADR 4: Clerk Auth Infrastructure
*   **Decision:** Outsource authentication to Clerk.
*   **Alternatives Considered:** NextAuth.js or custom JWT setups.
*   **Why This Was Chosen:** Clerk is simple to configure and includes user management interfaces, saving weeks of development time.
*   **Tradeoffs Accepted:** Dependency on Clerk availability.
*   **Revisit Criteria:** If auth pricing models become unviable.

## ADR 5: Reuse of Resume-Matcher Utilities
*   **Decision:** Re-use the parser and diff engine from the Resume-Matcher repository.
*   **Alternatives Considered:** Writing parsing logic from scratch.
*   **Why This Was Chosen:** The Resume-Matcher codebase includes robust Microsoft MarkItDown configurations and diff validation checks that prevent LLM fabrication.
*   **Tradeoffs Accepted:** The path-resolution validation code is complex and requires careful mapping to Pydantic models.
*   **Revisit Criteria:** If validation logic fails to support new resume formats.

## ADR 6: Simplify Ingestion Source
*   **Decision:** Limit MVP job ingestion to Simplify JSON feeds.
*   **Alternatives Considered:** Writing custom web scrapers for job sites.
*   **Why This Was Chosen:** Simplify provides clean, structured job lists, eliminating issues related to rate limits and anti-bot measures.
*   **Tradeoffs Accepted:** We rely on Simplify's listings remaining active and updated.
*   **Revisit Criteria:** If Simplify changes their license or data schema.

## ADR 7: sentence-transformers Embedding Engine
*   **Decision:** Use `sentence-transformers` running local weights (`all-MiniLM-L6-v2`) for embeddings.
*   **Alternatives Considered:** Calling OpenAI Embeddings API (`text-embedding-3-small`).
*   **Why This Was Chosen:** Local models do not incur API costs and allow us to pre-compute embeddings for thousands of jobs for free.
*   **Tradeoffs Accepted:** RAM usage must be managed carefully on free hosting tiers.
*   **Revisit Criteria:** If local hardware limitations cause container crashes.

## ADR 8: Static Cosine Similarity Calculations
*   **Decision:** Perform similarity scoring using NumPy matrix calculations inside FastAPI.
*   **Alternatives Considered:** Using a vector database (Pinecone or pgvector).
*   **Why This Was Chosen:** For 1,000 active jobs, pgvector is over-engineered. Cosine matrix multiplication is fast and runs in memory in under 100 milliseconds.
*   **Tradeoffs Accepted:** We must pass vector arrays in memory, which is unsuited for datasets exceeding 50,000 jobs.
*   **Revisit Criteria:** If active job records exceed 20,000.

## ADR 9: Convex File Storage
*   **Decision:** Use Convex File Storage to store resumes and generated PDFs.
*   **Alternatives Considered:** AWS S3 or Cloudinary.
*   **Why This Was Chosen:** Simplifies deployment by keeping storage and database records in a single service.
*   **Tradeoffs Accepted:** Limited configuration options compared to S3.
*   **Revisit Criteria:** If storage needs outgrow Convex's file limits.

## ADR 10: Stateless FastAPI Worker
*   **Decision:** Maintain FastAPI as a stateless worker service.
*   **Alternatives Considered:** Connecting FastAPI directly to PostgreSQL.
*   **Why This Was Chosen:** Keeps backend logic decoupled, allowing us to scale the Python service independently.
*   **Tradeoffs Accepted:** Data mutations require Convex HTTP requests.
*   **Revisit Criteria:** If network latency on Convex API requests becomes a bottleneck.

---

# SECTION 14: Monorepo Implementation Matrix (What builds What)

This matrix maps components from candidate repositories to their target locations in the ATLAS monorepo.

```
┌───────────────────────────────┐        ┌───────────────────────────────┐
│     Source Repositories       │        │       ATLAS Monorepo          │
├───────────────────────────────┤        ├───────────────────────────────┤
│  ATLAS-Jobs-main (Client UI)  ├───────►│  frontend/src/                │
│  Resume-Matcher (Python Core) ├───────►│  backend/app/services/        │
│  jobsync-main (Tracker Schema)├───────►│  frontend/convex/schema.ts    │
│  Summer2026-Internships (Data)├───────►│  backend/app/pipelines/       │
└───────────────────────────────┘        └───────────────────────────────┘
```

*   **Next.js Frontend Shell:** Built by extracting visual pages, GSAP animations, cursors, and styles from **ATLAS-Jobs-main** and placing them into the `frontend/` directory.
*   **Resume Intel Backend:** Constructed by adapting `parser.py` (MarkItDown configurations) and `improver.py` (diff logic) from **Resume-Matcher-main** into the `backend/app/services/` directory.
*   **Database Schema:** Created by mapping the Prisma models from **jobsync-main** into `frontend/convex/schema.ts` tables.
*   **Simplify Ingest:** Implemented by mapping CLI schema validations from **Summer2026-Internships-dev** into the `backend/app/pipelines/simplify_crawler.py` background tasks.
