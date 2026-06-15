# Phase 2: Resume Intelligence Implementation Plan

This document defines the definitive implementation execution plan for **Phase 2: Resume Intelligence** of ATLAS. It serves as the engineering contract and workflow instructions to build the document ingestion, parsing, extraction, and validation pipeline.

---

# SECTION 1: Scope Lock

### Included Scope
The scope of Phase 2 is strictly bounded to the **Resume $\rightarrow$ Candidate Profile** pipeline:
1.  **Accepted Input Formats:** PDF (`.pdf`) and Word (`.docx`) file uploads up to a maximum size limit of 10MB.
2.  **Stateless PDF/DOCX Parsing:** Text layout parsing using Microsoft `MarkItDown` to extract structural markdown strings.
3.  **Date Precision Restoration:** Regex parsing of raw markdown text to locate month-inclusive date strings and overlay month metrics onto year-only ranges returned by the LLM.
4.  **Structured Information Extraction:** Semantic JSON mapping of candidate details via Groq (Llama-3.1-70b-instant model) using strict Pydantic schemas.
5.  **Professional Profile Link Extraction:** First-class parsing support for `githubUrl`, `linkedinUrl`, `portfolioUrl`, and `leetcodeUrl`, with a secondary fallback array `otherLinks` for Kaggle, HuggingFace, Devpost, personal blogs, etc.
6.  **Save-Before-Review Flow:** Extracted profile data is immediately stored in the database under `status: "unverified"` before the user reviews or edits the details.
7.  **Scanned PDF Detection:** Detection of scanned files via text length and character-ratio checks, rendering an error modal that offers a blank manual profile bypass route.
8.  **Frontend Interface:** Dropzone upload, progress checker, split-pane PDF/DOCX viewer next to editable form card grids, and details pages.

### Excluded Scope (Strictly Out-of-Scope)
*   **Vector Embeddings:** No generation of float embedding arrays.
*   **Semantic Matching Scorer:** No cosine similarity runs, rankings, or match tables.
*   **Job Ingestion Pipeline:** No simplify CDN scrapers, crawler schedules, or ATS platform selectors.
*   **Application Tracking:** No Kanban drag-and-drop card modifications, cover letter creators, or Gmail oauth syncs.
*   **Optical Character Recognition (OCR):** No Tesseract engines or third-party image-to-text calls.
*   **Integrations:** No Google Docs API connectors or LinkedIn OAuth integrations.

### Requirement Conflicts & Resolution
*   *Conflict 1 (Embeddings vs. Scope):* Approved engineering spec includes candidate profile vector generation. Refinement plan decommissioned embedding generation to prevent Render free tier cold-start crashes.
    *   *Resolution:* Decommission embedding calculations and tables schema definitions from Phase 2. All vector calculations are deferred.
*   *Conflict 2 (Upload Size Limit):* Specs restricted file upload limit to 5MB. Refinements expanded it to 10MB to accommodate graphics.
    *   *Resolution:* Enforce 10MB size limit across the client, proxy, and backend routes.
*   *Conflict 3 (Save Trigger Flow):* Original specs parsed and held profiles in frontend state before saving. Refinements forced save-before-review to prevent data loss.
    *   *Resolution:* Parse FastAPI writes directly to Convex draft tables with status `"unverified"`. Review page queries draft from database.

---

# SECTION 2: Deliverables Inventory

```
                         Phase 2 Deliverables
 ┌───────────────────────┐            ┌───────────────────────┐
 │       Convex DB       │───────────►│    FastAPI Backend    │
 │ - resumes table       │            │ - parser service      │
 │ - candidate_profiles  │            │ - extractor builder   │
 │ - processing_jobs     │            │ - API routers         │
 └───────────┬───────────┘            └───────────┬───────────┘
             │                                    │
             ▼                                    ▼
 ┌───────────────────────┐            ┌───────────────────────┐
 │   Frontend Client     │───────────►│     Testing Suite     │
 │ - upload dropzone     │            │ - Pytest units        │
 │ - split-pane review   │            │ - Playwright E2E      │
 │ - details screen      │            │ - Acceptance checks   │
 └───────────────────────┘            └───────────────────────┘
```

### 1. Convex Deliverables
*   **D1.1: Database Schemas Update:** Modify `convex/schema.ts` to implement revised fields for `resumes`, `candidate_profiles`, and `processing_jobs`.
*   **D1.2: Job Processing Mutations:** Create queries and mutations to update processing job state heartbeats.
*   **D1.3: Draft Profile Queries:** Implement Convex queries to fetch unverified profile drafts.
*   **D1.4: Profile Verification Mutation:** Implement mutations to patch profile fields and transition status to `"verified"`.

### 2. FastAPI Deliverables
*   **D2.1: Temporary File Manager:** Core upload service to check file extension, MIME type, and write streams to local disks.
*   **D2.2: Document Parser Module:** Integrates `MarkItDown` to parse PDF/DOCX layouts to markdown strings.
*   **D2.3: Date Restorer Helper:** Implements the regex month search and data-patching algorithm.
*   **D2.4: LLM Structured Extractor:** Prompts Groq to map markdown text blocks to structured candidate JSON profiles.
*   **D2.5: Scanned Document Verifier:** Runs length and alphanumeric content checks to throw scanned exceptions.
*   **D2.6: API Router Integration:** Binds services to the core POST endpoints.

### 3. Frontend Deliverables
*   **D3.1: File Upload Screen:** Interactive dropzone accepting PDF/DOCX up to 10MB with drag hover visuals.
*   **D3.2: Async Status Tracker:** Progress loading components polling status from the Convex task queue.
*   **D3.3: Split-Pane Review Screen:** Layout displaying original document viewer in the left pane, next to editable inputs on the right pane.
*   **D3.4: Details Page Grid:** Timeline components showing saved candidate profile details.

### 4. Storage & Testing Deliverables
*   **D4.1: Convex Storage Reference Map:** Setup file references maps ensuring deleted resumes clean up corresponding binary files.
*   **D4.2: Pytest Backend Suite:** Setup unit test cases testing MarkItDown extraction and date Month calculations.
*   **D4.3: Playwright E2E Spec:** Program flow script testing upload-to-review stages automatically.

---

# SECTION 3: File-by-File Implementation Map

### Convex Files
*   **Path:** `convex/schema.ts`
    *   *Action:* Modify
    *   *Purpose:* Define tables schema structures for `resumes`, `candidate_profiles`, and `processing_jobs`.
    *   *Dependencies:* None
    *   *Acceptance Criteria:* Type compiles successfully without referencing embedding arrays.
*   **Path:** `convex/resumes.ts`
    *   *Action:* Modify
    *   *Purpose:* Implement `resumes:create` (draft state upload), `resumes:get`, and `resumes:delete` mutations.
    *   *Dependencies:* `convex/schema.ts`
    *   *Acceptance Criteria:* Return query values match the target status changes.
*   **Path:** `convex/profiles.ts`
    *   *Action:* Create
    *   *Purpose:* Implement candidate profile operations including `getDraft`, `updateDraft`, and `verifyProfile` mutations.
    *   *Dependencies:* `convex/schema.ts`
    *   *Acceptance Criteria:* Update mutations support saving explicitly mapped professional links and `otherLinks[]` structures.
*   **Path:** `convex/processingJobs.ts`
    *   *Action:* Create
    *   *Purpose:* Implement mutations tracking async background tasks inside the `processing_jobs` table.
    *   *Dependencies:* `convex/schema.ts`
    *   *Acceptance Criteria:* Correctly records failed state traceback strings.

### FastAPI Backend Files
*   **Path:** `backend/app/resume/parser.py`
    *   *Action:* Create (Mining Resume-Matcher)
    *   *Purpose:* Extract text via MarkItDown and restore months using date regex patterns.
    *   *Dependencies:* `markitdown`, `re`
    *   *Acceptance Criteria:* Extracts layout elements from PDF and DOCX formats under 10MB.
*   **Path:** `backend/app/resume/extractor.py`
    *   *Action:* Create
    *   *Purpose:* Set up prompts and invoke the LLM to structure extracted text.
    *   *Dependencies:* `litellm` (or Groq API wrapper), Pydantic schemas
    *   *Acceptance Criteria:* Maps text to structured schema, handling first-class URLs and secondary arrays.
*   **Path:** `backend/app/resume/router.py`
    *   *Action:* Create
    *   *Purpose:* Expose endpoints for processing resumes.
    *   *Dependencies:* `parser.py`, `extractor.py`
    *   *Acceptance Criteria:* Routes PDF and DOCX data streams, handles exceptions, and calls Convex webhooks.
*   **Path:** `backend/requirements.txt`
    *   *Action:* Modify
    *   *Purpose:* Align project dependencies (add `markitdown` and `python-docx`, remove `sentence-transformers` and `torch`).
    *   *Dependencies:* None
    *   *Acceptance Criteria:* Python virtual environment installs packages without conflicts.

### Frontend Files
*   **Path:** `src/app/(app)/upload/page.tsx`
    *   *Action:* Modify
    *   *Purpose:* Connect dropzone to POST upload actions and handle processing polling indicators.
    *   *Dependencies:* Convex mutations, tailwind layouts
    *   *Acceptance Criteria:* File inputs are restricted to PDF and DOCX under 10MB.
*   **Path:** `src/app/(app)/profile/review/page.tsx`
    *   *Action:* Create
    *   *Purpose:* Render split-pane layout showing document and profile card edits.
    *   *Dependencies:* Convex queries, custom CSS
    *   *Acceptance Criteria:* Interactive forms update unverified database records Reactively.
*   **Path:** `src/app/(app)/profile/page.tsx`
    *   *Action:* Modify
    *   *Purpose:* Display final verified profile data.
    *   *Dependencies:* Convex queries
    *   *Acceptance Criteria:* Correctly maps structured sections and displays special link badges.

---

# SECTION 4: Convex Execution Plan

### 1. Schema Upgrades
Convex database tables will be created/updated sequentially:
1.  **Modify Table `resumes`:** Add fields:
    *   `fileStorageId: v.string()`
    *   `status: v.string()` (values: `"processing" | "unverified" | "verified" | "failed"`)
    *   `fileFormat: v.string()` (values: `"pdf" | "docx"`)
2.  **Modify Table `candidate_profiles`:** Add fields:
    *   `githubUrl: v.optional(v.string())`
    *   `linkedinUrl: v.optional(v.string())`
    *   `portfolioUrl: v.optional(v.string())`
    *   `leetcodeUrl: v.optional(v.string())`
    *   `otherLinks: v.optional(v.array(v.object({ label: v.string(), url: v.string() })))`
    *   `status: v.string()` (values: `"unverified" | "verified"`)
    *   `metadata: v.object({ parserVersion: v.string(), extractedAt: v.number(), confidenceScore: v.number() })`
3.  **Create Table `processing_jobs`:** Implement indexing by `userId` and `status` to track async execution states.

### 2. Indexes & Queries
*   **resumes index:** `by_userId` (keys: `["userId"]`) for isolating user files.
*   **profiles index:** `by_userId` (keys: `["userId"]`) and `by_resumeId` (keys: `["resumeId"]`).
*   **jobs index:** `by_userId_status` (keys: `["userId", "status"]`) to track pending tasks.

```
       Step 1: Ingest File ──► resumes:create (status: "processing")
                                             │
                                             ▼
       Step 2: Start Parse ──► processingJobs:create (status: "pending")
                                             │
                                             ▼
       Step 3: Save Output ──► profiles:createDraft (status: "unverified")
                                             │
                                             ▼
       Step 4: Verify Profile ──► profiles:verify (status: "verified")
```

### 3. Execution & Migration Order
1.  **Deploy Schema changes:** Run local dev codegen to rebuild type files.
2.  **Setup Query Stubs:** Implement functions returning placeholder data.
3.  **Migration Script (Optional):** Since Phase 1 contains mock data, old unverified documents can be safely cleared using a clean CLI purge.

---

# SECTION 5: FastAPI Execution Plan

FastAPI pipeline operations are strictly sequential.

```
       Upload File ──► Validate Format & Size (<= 10MB)
                              │
                              ▼
       Parsing Service ──► MarkItDown PDF/DOCX to Markdown
                              │
                              ▼
       Grounding Check ──► Verification (Length & Ratio check)
                              │
                              ▼
       Profile Builder ──► LLM mapping + Regex month restore
                              │
                              ▼
       Save Callback ──► Convex draft save mutation webhook
```

### 1. Upload Service
*   *Implementation Order:* 1
*   *Dependencies:* None
*   *Inputs:* Multipart file stream (`UploadFile`), original filename string.
*   *Outputs:* Path string to local temporary folder.
*   *Error Handling:* Throw `400 Bad Request` if file exceeds 10MB or is not `.pdf`/`.docx`.

### 2. Parsing Service
*   *Implementation Order:* 2
*   *Dependencies:* Upload Service
*   *Inputs:* Local path string.
*   *Outputs:* Markdown text string.
*   *Error Handling:* Catch file access errors and throw `UnreadableDocumentException`.

### 3. Profile Builder
*   *Implementation Order:* 3
*   *Dependencies:* Parsing Service
*   *Inputs:* Markdown text string.
*   *Outputs:* Structured JSON object mapping candidate schema fields.
*   *Error Handling:* Timeout fallback utilizing alternative system keys, Pydantic verification corrections.

### 4. Validation Service (Grounding Check)
*   *Implementation Order:* 4
*   *Dependencies:* Profile Builder
*   *Inputs:* Markdown text + Structured JSON.
*   *Outputs:* Verified Boolean + Confidence Score.
*   *Error Handling:* If character text count is under 150 characters, raise `ScannedDocumentException`.

---

# SECTION 6: Resume-Matcher Reuse Plan

To maximize development velocity, ATLAS directly integrates parser assets from `Resume-Matcher`.

```
/ATLAS-Jobs-main/Resume-Matcher-main/
└── apps/backend/app/services/
    ├── parser.py        ──► REUSE & ADAPT (Extract layout, Date Month restore)
    └── improver.py      ──► IGNORE (Resume refinement is deferred to Phase 5)
```

### Module Analysis
*   **Path:** `apps/backend/app/services/parser.py`
    *   *Action:* Reuse & Adapt.
    *   *Reason:* MarkItDown implementation handles doc structures cleanly. Date month regex restoration fixes LLM calendar truncations.
    *   *Integration Strategy:* Copy parsing methods into `backend/app/resume/parser.py`. Update the custom imports targeting the LLM engine to use ATLAS config systems.
    *   *Adaptation Details:* Refactor dates verification logic to support matching both Work Experience, Education, Projects, and Leadership range fields.
*   **Path:** `apps/backend/app/services/improver.py`
    *   *Action:* Ignore for Phase 2.
    *   *Reason:* Implements resume tailoring. Rebuilding tailored documents is deferred.
*   **Path:** `apps/backend/app/services/refiner.py`
    *   *Action:* Ignore for Phase 2.
    *   *Reason:* Handles formatting refinement checks.
*   **Path:** `apps/backend/app/services/resume_wizard.py`
    *   *Action:* Ignore for Phase 2.
    *   *Reason:* Formats resume templates. PDF compilation is deferred.

---

# SECTION 7: API Implementation Plan

API endpoints are implemented in four steps:

### 1. Process Document (`POST /api/resume/process`)
*   *Order:* 1
*   *Required Backend Files:* `backend/app/resume/router.py`, `backend/app/resume/parser.py`, `backend/app/resume/extractor.py`.
*   *Required Frontend Callers:* `upload/page.tsx` client action wrapper.
*   *Validation:* MIME Type check, PDF/DOCX structure checks, max length checks.
*   *Authentication:* Bearer Token (Clerk JWT token validation).
*   *Test Coverage:* Assert valid PDF returns code 200 and schema payload.

### 2. Check Job Status (`GET /api/resume/status/{resumeId}`)
*   *Order:* 2
*   *Required Backend Files:* `backend/app/resume/router.py`
*   *Required Frontend Callers:* Processing spinner polling hook.
*   *Validation:* Alphanumeric format validations on query parameters.
*   *Authentication:* Bearer Token.
*   *Test Coverage:* Verify returns processing state transitions.

### 3. Save Candidate Profile (`PUT /api/profile/update`)
*   *Order:* 3
*   *Required Backend Files:* None (routed directly through Convex mutations).
*   *Required Frontend Callers:* `profile/review/page.tsx` card update action.
*   *Validation:* Pydantic schemas validations on modified fields.
*   *Authentication:* Convex Clerk Auth validation.
*   *Test Coverage:* Verify updates database draft properties reactive views.

### 4. Skip Auto-Fill Recovery (`POST /api/resume/manual-bypass`)
*   *Order:* 4
*   *Required Backend Files:* `backend/app/resume/router.py`
*   *Required Frontend Callers:* Scanned warnings recovery button.
*   *Validation:* Empty body, verify target user ID.
*   *Authentication:* Bearer Token.
*   *Test Coverage:* Verify inserts empty candidate profile draft state.

---

# SECTION 8: Frontend Implementation Plan

The client layout must adapt the visually premium dark-mode theme established during Phase 1.

### 1. Upload Flow
*   **Components:** Dropzone container with drag-hover pulse visuals, file icon preview card, file size validation alerts.
*   **Hooks:** `useUpload` handling Axios file streams.
*   **Queries:** None.
*   **Mutations:** `api.resumes.create` (inserts resume draft record).

### 2. Processing State
*   **Components:** Line-item checklist tracking steps (Validate -> Parse -> Extract -> Verify), progress spinners.
*   **Hooks:** Polling timer loop subscription checks.
*   **Queries:** `api.processingJobs.status` query hook.
*   **Mutations:* None.

### 3. Review Screen `/profile/review`
*   **Components:** Split-pane container:
    *   *Left Pane:* Scrollable PDF/DOCX document text preview card.
    *   *Right Pane:* Tabbed cards showing Experience, Skills, Projects, and Links forms.
*   **Hooks:** `useFormState` tracking field edits.
*   **Queries:** `api.candidate_profiles.getDraft` query hook.
*   **Mutations:** `api.candidate_profiles.updateDraft` and `api.candidate_profiles.verify`.

### 4. Details Page `/profile`
*   **Components:** Profile summary box, timeline trees for Education/Experience, links grid showing customized platform SVGs.
*   **Hooks:** None.
*   **Queries:** `api.candidate_profiles.getVerified` query hook.
*   **Mutations:** None.

---

# SECTION 9: Storage & Lifecycle Plan

```
  File Upload (<=10MB) ──► Saved in Convex Storage (fileStorageId)
                                 │
                                 ▼
  Extraction Callback ──► Saved in Convex resumes (rawText, status: "unverified")
                                 │
                                 ▼
  Approve Profile ──► Saved in candidate_profiles (status: "verified")
                                 │
                                 ▼
  Replace Upload ──► Soft-deletes old records (deletedAt)
                                 │
                                 ▼
  30-Day Purge Cron ──► Hard-deletes file and records from tables
```

### Lifecycles & State Transitions
1.  **Resume Upload Lifecycle:**
    *   *Source of Truth:* Convex File Storage.
    *   *Actions:* Stream uploaded via Next.js proxy -> written to Convex storage -> `fileStorageId` mapped.
2.  **Resume Replacement Lifecycle:**
    *   *Actions:* Candidate uploads a new file -> Convex creates new resume record -> flags previous active resume `deletedAt` field (soft delete).
3.  **Draft Profile Lifecycle:**
    *   *Source of Truth:* `candidate_profiles` table (`status: "unverified"`).
    *   *Actions:* Created immediately after FastAPI extraction completes -> persists edit states during manual review.
4.  **Verified Profile Lifecycle:**
    *   *Source of Truth:* `candidate_profiles` table (`status: "verified"`).
    *   *Actions:* State transitions upon clicking "Approve". Only verified profiles are mapped to matching algorithms.
5.  **Deletion Lifecycle:**
    *   *Actions:* Deleting profile flags user records. A monthly background cron scans for records where `deletedAt` is older than 30 days, calls `deleteFile` on Convex storage, and deletes matching db rows.

---

# SECTION 10: Error Handling Matrix

| Fail State | Detection Heuristics | Logging Detail | UI Feedback Message | Retry Action | Recovery Action |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Corrupt PDF** | MarkItDown throws conversion error. | `ERROR` parsing trace. | "We had trouble reading this PDF. It may be corrupt." | Prompt select new file. | Clear dropzone. |
| **Scanned PDF** | Char length < 150 or alpha ratio < 15%. | `WARNING` zero-text check. | "We detected that your resume is formatted as a scanned image." | Reset dropzone button. | Display "Skip Auto-Fill" manual forms bypass. |
| **DOCX failure**| Python-docx conversion throws error. | `ERROR` docx convert failure. | "We had trouble reading this Word document." | Prompt convert to PDF first. | Fallback to blank profile. |
| **Empty File** | Extracted markdown is empty. | `INFO` zero-length parse. | "This resume seems to be empty." | Prompt file review. | Reset dropzone. |
| **API Timeout** | Groq / LLM calls exceed 10 seconds. | `ERROR` timeout trace. | "Server is busy. Retrying..." | FastAPI auto-retry (x3). | Save blank draft. |
| **Storage Fail**| Convex storage throws write error. | `CRITICAL` write failed. | "Upload failed. Please try again." | Re-upload stream. | Purge orphaned records. |

---

# SECTION 11: Testing Plan

### 1. Unit Tests (FastAPI / Pytest)
*   **Path:** `backend/tests/test_parser.py`
    *   *Expected Behavior:* Valid PDF/DOCX layouts compile to markdown block layouts.
    *   *Pass Criteria:* 100% of text matches expected layouts.
*   **Path:** `backend/tests/test_date_restore.py`
    *   *Expected Behavior:* Year-only dates are patched with month precision.
    *   *Pass Criteria:* "2020 - 2021" correctly resolves to "Jun 2020 - Aug 2021".
*   **Path:** `backend/tests/test_link_validation.py`
    *   *Expected Behavior:* Explicit links validate correctly against regex patterns.
    *   *Pass Criteria:* Invalid links are rejected or moved to `otherLinks`.

### 2. Integration Tests (Convex / Next.js)
*   **Path:** `backend/tests/test_convex_integration.py`
    *   *Expected Behavior:* Successful parse triggers draft save with status `"unverified"`.
    *   *Pass Criteria:* Mutation writes draft fields to Convex.

### 3. End-to-End Tests (Playwright)
*   **Path:** `frontend/tests/onboarding.spec.ts`
    *   *Expected Behavior:* Complete file upload -> loading progress -> review fields edit -> verify profile.
    *   *Pass Criteria:* Client navigates to `/profile` page containing verified badges.

---

# SECTION 12: Build Order

Assembling Phase 2 proceeds in five sequential, independent steps to prevent code regressions:

```
                  Step 1: Deploy Convex Schema upgrades
                                  │
                                  ▼
                  Step 2: Implement FastAPI Parse Service
                                  │
                                  ▼
                  Step 3: Implement LLM Extractor & Date Restore
                                  │
                                  ▼
                  Step 4: Implement Save-Before-Review Flow
                                  │
                                  ▼
                  Step 5: Implement UI pages, split review, details
```

### Step 1: Deploy Convex Schema Upgrades
*   *Inputs:* Valid `convex/schema.ts` file configurations.
*   *Outputs:* Upgraded database schema maps, compiled TypeScript type targets.
*   *Completion Criteria:* `npx convex dev --once` compiles without typescript validation errors.

### Step 2: Implement FastAPI Parse Service
*   *Inputs:* Local python modules, `MarkItDown` libraries.
*   *Outputs:* File upload and Markdown extraction endpoints.
*   *Completion Criteria:* Pytest validates PDF and DOCX text conversions.

### Step 3: Implement LLM Extractor & Date Restore
*   *Inputs:* Prompts, regex month checks.
*   *Outputs:* API `/api/resume/process` returns month-patched JSON profiles.
*   *Completion Criteria:* Extraction succeeds on 5 test documents with zero data fabrications.

### Step 4: Implement Save-Before-Review Flow
*   *Inputs:* Convex mutations stubs, FastAPI routers.
*   *Outputs:* FastAPI writes draft profiles directly to Convex tables.
*   *Completion Criteria:* File upload creates unverified record draft in Convex `candidate_profiles` table.

### Step 5: Implement UI pages, split review, details
*   *Inputs:* Frontend components files.
*   *Outputs:* Dashboard pages `/upload`, `/profile/review`, and `/profile`.
*   *Completion Criteria:* Complete onboarding flow succeeds inside Playwright E2E.

---

# SECTION 13: Frontend–Backend Integration Contract

### 1. Routes & Contract Summary
*   **Route:** `/upload`
    *   *Queries:* `api.processingJobs.status` (to check active jobs)
    *   *Mutations:* `api.resumes.create` (creates resume draft record), `api.processingJobs.create` (creates task tracking record)
    *   *API endpoints:* `POST /api/resume/process` (called directly by the Frontend Client via standard HTTP `fetch`/`axios` post-upload, utilizing the Next.js rewrite proxy rule)
    *   *States:*
        *   *Loading:* Pulse upload icon when drag hover is active.
        *   *Success:* Triggers redirect to `/profile/review` upon job submission.
*   **Route:** `/profile/review`
    *   *Queries:* `api.candidate_profiles.getDraft`
    *   *Mutations:* `api.candidate_profiles.updateDraft`, `api.candidate_profiles.verify`
    *   *API endpoints:* `POST /api/resume/process`
    *   *States:*
        *   *Loading:* Renders parsing checklist during FastAPI execution.
        *   *Error:* Renders warning modal (for scanned PDFs) or toast alerts.
        *   *Success:* Redirects to `/profile` on verification.
*   **Route:** `/profile`
    *   *Queries:* `api.candidate_profiles.getVerified`
    *   *Mutations:* None.
    *   *API endpoints:* None.
    *   *States:*
        *   *Empty:* Redirects to `/upload` if no profile exists.
        *   *Success:* Displays timeline cards.

### 2. Request & Response Shapes
*   `POST /api/resume/process` Request:
```json
{
  "resumeId": "resume_9xK2",
  "fileStorageId": "fs_3hK7"
}
```
*   `POST /api/resume/process` Response:
```json
{
  "status": "success",
  "resumeId": "resume_9xK2",
  "rawText": "# John Doe\n\nFull Stack...",
  "profile": {
    "summary": "Full Stack Developer...",
    "experienceYears": 3.0,
    "skills": [{ "category": "Languages", "skills": ["Python"] }],
    "education": [{ "institution": "CS University", "degree": "BS", "fieldOfStudy": "CS", "years": "2020-2024" }],
    "metadata": { "parserVersion": "v1.2-hybrid", "extractedAt": 1781500000, "confidenceScore": 0.95 }
  }
}
```

### 3. Dependency Matrix
```
Frontend Component (upload/review page)
   │
   ▼
Convex Action (api.resumes.create / api.profiles.getDraft)
   │
   ▼
FastAPI Endpoint (POST /api/resume/process)
   │
   ▼
Database Table (resumes / candidate_profiles / processing_jobs)
```

---

# SECTION 14: Acceptance Gates

To mark Phase 2 complete, the system must pass four sequential milestone gates.

### Gate 1: Schema Integrity Gate
*   *Required Evidence:* Schema definitions are loaded, and the TypeScript compiler returns exit code 0.
*   *Validation Commands:* `$env:CONVEX_DEPLOY_KEY="..."; npx convex codegen` and `npm run build`.
*   *Success Criteria:* Convex compile completes and generates types without referencing vector embeddings.

### Gate 2: Parsing Service Gate
*   *Required Evidence:* Backend test suite passes, validating text conversion from PDF and DOCX formats up to 10MB.
*   *Validation Commands:* `$env:PYTHONPATH="."; .\venv\Scripts\pytest backend/tests/test_parser.py`.
*   *Success Criteria:* Parser successfully extracts layout markdown and restores month dates.

### Gate 3: Integrity & Verification Gate
*   *Required Evidence:* Grounding validator successfully checks extracted details, blocking fabrication.
*   *Validation Commands:* `$env:PYTHONPATH="."; .\venv\Scripts\pytest backend/tests/test_anti_hallucination.py`.
*   *Success Criteria:* Extracted items match markdown substrings (0 fabrications allowed).

### Final Gate: Onboarding Flow Gate
*   *Required Evidence:* E2E test runs successfully, confirming complete onboarding flow (Upload -> Parse -> Draft Save -> Edit -> Verify).
*   *Validation Commands:* `npx playwright test`.
*   *Success Criteria:* Execution completes with 0 failures, and the verified profile is saved to the database.

---

# SECTION 15: Phase Lock

The technical architecture has been audited to eliminate over-engineering and ensure timely delivery.

### Simplification Recommendations
1.  **Decommissioned Vector calculations:** Removing ML transformer calculations from Phase 2 onboarding saves memory and API costs.
2.  **Save Draft Immediately:** Writing the draft to the database before candidate review prevents data loss due to tab closure.
3.  **Lightweight Scanned Detection:** Detecting flat scans using text length checks keeps the backend lightweight, avoiding heavy OCR dependencies.
4.  **Preserved Links fallback:** Adding `otherLinks` preserves candidate profiles (blogs, Kaggle) without expanding validation rules.
5.  **DOCX Expansion:** Support for Microsoft Word (`.docx`) file formats maximizes target audience onboarding success.
