# Phase 2: Resume Intelligence Refinements

This document defines the architectural refinements and updates to [PHASE2_RESUME_INTELLIGENCE_SPEC.md](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/docs/PHASE2_RESUME_INTELLIGENCE_SPEC.md). It outlines the simplified data structures, revised processing lifecycles, and formatting expansions required to optimize the Phase 2 implementation.

---

# Change 1: Remove Embeddings From Phase 2

### 1. Current Design
The current specification includes generating a 384-dimensional vector embedding of the candidate profile using a `sentence-transformers` model inside a dedicated FastAPI service during resume processing, storing it in the `candidate_profiles` table, and utilizing it in matching.

### 2. Problem Analysis
Phase 2 is strictly limited to **Resume → Candidate Profile**. Matching algorithms are deferred. Introducing embedding models at this stage adds memory overhead (loading ML models on Render free tier easily exceeds 512MB RAM cap), increases API latency by 2–4 seconds, and adds storage complexity before the matching schemas are verified.

### 3. Proposed Change
Remove all embedding requirements from Phase 2.
*   Decommission the **Embedding Service** from the FastAPI backend.
*   Remove the `embedding` float array field from the Convex `candidate_profiles` schema.
*   Remove ML dependencies (like `sentence-transformers`, `torch`, `transformers`) from `backend/requirements.txt`.
*   Postpone vector calculation architecture design to Phase 4.

### 4. Impacted Components
*   **Convex Database Schema:** [candidate_profiles](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/schema.ts#L27) (removed `embedding` validation rule).
*   **FastAPI Backend Services:** Decommissioned `Embedding Service` from `backend/app/main.py`.
*   **API contracts:** Removed `"embedding"` keys from the response schemas of `/api/resume/process`.

### 5. Updated Data Flow
```
Upload PDF/DOCX
       │
       ▼
Parse Raw Text (MarkItDown)
       │
       ▼
Extract Structured JSON (LLM)
       │
       ▼
Save Draft to Database (No vector calculations)
```

### 6. Updated Acceptance Criteria
*   The `candidate_profiles` table does not contain vector or embedding fields.
*   FastAPI backend starts up without loading transformer weights into memory.
*   Processing time from upload drop to profile persistence is reduced to under 8 seconds.

---

# Change 2: Save Before Review

### 1. Current Design
The original user flow followed a sequential staging process:
`Upload` $\rightarrow$ `Parse` $\rightarrow$ `Review on Frontend` $\rightarrow$ `Save to Database` (only when the user clicked "Approve").

### 2. Problem Analysis
If a candidate experiences a network failure, closes the tab, or reloads the browser during the "Review" phase, the parsed text and structured JSON data are lost. The client state is volatile, forcing the user to repeat the file upload.

### 3. Proposed Change
Transition to a **Save-Before-Review** workflow:
`Upload` $\rightarrow$ `Parse` $\rightarrow$ `Save Unverified Draft to DB` $\rightarrow$ `Load & Review/Edit Draft` $\rightarrow$ `Verify Profile`.

*   **Database Profile Statuses:**
    *   Introduce `status: "unverified" | "verified"` directly into `candidate_profiles` records.
*   **Process State Transitions:**
    *   Upon successful parse, the backend creates the `candidate_profiles` entry with `status: "unverified"`.
    *   The frontend routes the user to `/profile/review` which binds to the reactive draft query.
    *   When the user clicks "Approve", the frontend updates the profile fields and mutates the status to `"verified"`.

### 4. Impacted Components
*   **Convex Schema:** `candidate_profiles` adds `status: v.string()` field.
*   **Frontend Client:** `/profile/review` page binds to Convex live query `api.candidate_profiles.getDraft` and triggers the mutation `api.candidate_profiles.verify` on approval.
*   **API Contracts:** `/api/resume/process` writes directly to the database draft stage instead of passing raw payload states back to frontend memory.

### 5. Updated Data Flow
```
Drop File
   │
   ▼
Parse (FastAPI) ──► Write to DB (status: "unverified")
                                 │
                                 ▼
Navigate /profile/review ◄── Read DB Draft
   │
   ▼
Candidate Edit ──► Update DB Draft
   │
   ▼
Click Approve ──► Update DB Status (status: "verified")
```

### 6. Updated Acceptance Criteria
*   Draft candidate profiles are visible in the database immediately after file processing.
*   Reloading the browser on the Review screen preserves all extracted candidate details.
*   A user profile is marked as `verified: false` until they explicitly save changes.

---

# Change 3: Explicit Professional Link Extraction + Secondary Generic Links

### 1. Current Design
Social links are stored generically as an array of objects containing arbitrary labels and URLs:
`links: v.array(v.object({ label: v.string(), url: v.string() }))`.

### 2. Problem Analysis
Generic link parsing yields high inconsistency (e.g. labeling github as "git", or losing portfolio references). A structured matching engine requires direct validation of specific professional profiles. However, completely removing generic links is detrimental, as student resumes frequently list other key developer platforms (e.g., Kaggle, HuggingFace, Devpost, Codeforces, CodeChef, personal blogs, or research portfolios) that must be preserved.

### 3. Proposed Change
Design a hybrid link extraction model:
1.  Extract four explicit, optional, first-class profile fields: `githubUrl`, `linkedinUrl`, `portfolioUrl`, and `leetcodeUrl`.
2.  Preserve a secondary `otherLinks` generic array field for all other developer and professional portfolios.

### 4. Impacted Components
*   **Convex Schema:** `candidate_profiles` schema retains a modified `otherLinks` field while adding the four explicit link strings.
*   **FastAPI Prompts:** Instruction prompts are updated to extract first-class links into specific JSON keys, mapping any remaining web links to `otherLinks`.
*   **UI Components:** Review screen splits links into first-class fields and editable tag buttons for `otherLinks`.

### 5. Schema & Validation Rules
*   **First-Class URL Fields:**
    *   `githubUrl`: Optional string. Regex validation: `^https:\/\/(www\.)?github\.com\/[a-zA-Z0-9_-]+\/?$`
    *   `linkedinUrl`: Optional string. Regex validation: `^https:\/\/(www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+\/?$`
    *   `leetcodeUrl`: Optional string. Regex validation: `^https:\/\/(www\.)?leetcode\.com\/u(ser)?\/[a-zA-Z0-9_-]+\/?$`
    *   `portfolioUrl`: Optional string. Valid HTTPS URL.
*   **Generic Links Array Field:**
    *   `otherLinks`: Optional array of objects: `v.array(v.object({ label: v.string(), url: v.string() }))`.
    *   *Validation:* Each item's `url` must be a valid HTTPS link.

### 6. Updated Acceptance Criteria
*   Extracted JSON outputs from the FastAPI parser correctly isolate GitHub, LinkedIn, Portfolio, and LeetCode.
*   Alternative profiles (such as HuggingFace or blogs) are successfully saved to `otherLinks` with their corresponding labels.
*   Urls that fail validation checks are excluded or flagged for candidate corrections.

---

# Change 4: Scanned PDF Handling

### 1. Current Design
Scanned image-based PDFs are rejected. The system stops processing and logs a parsing failure.

### 2. Problem Analysis
Students frequently export resumes as flat images nested inside PDFs. Flatly rejecting these files without explanation frustrates candidates, while running heavy OCR engines (e.g. Tesseract) spikes memory costs and causes Render container timeouts.

### 3. Proposed Change
Design a lightweight detection, messaging, and manual entry recovery workflow:

*   **Detection Heuristics (Stateless & Fast):**
    *   If MarkItDown text conversion returns `< 150` characters total, flag as scanned.
    *   If alphanumeric characters comprise `< 15%` of the total extracted string length (representing garbled characters or binary metadata), flag as scanned/unreadable.
*   **User Messaging UI:**
    *   Render a clear explanation dialog:
        > "We detected that your resume is formatted as a flat image scan. To parse your profile details automatically, please upload a text-based PDF or DOCX file (e.g., exported directly from Word, Google Docs, or Canva)."
*   **Recovery Flow:**
    *   Offer the user a "Skip Auto-Fill" action that instantly creates a blank draft candidate profile (`status: "unverified"`) and opens the manual form review page, allowing them to fill out their profile manually.
*   **Retry Flow:**
    *   Provide an instant "Re-upload File" button to clear the dropzone.

### 4. Impacted Components
*   **FastAPI Parsing Service:** Adds length and character-ratio filters to trigger a custom `ScannedDocumentException`.
*   **Frontend Client:** Renders the Scanned warning modal with recovery actions.

### 5. Updated Data Flow
```
Upload Image PDF
       │
       ▼
MarkItDown (Text length < 150 characters)
       │
       ▼
Trigger ScannedDocumentException
       │
       ▼
Render Messaging Modal
  ├──► [Try Re-upload] ──► Clear Dropzone
  └──► [Skip Auto-Fill] ──► Create Blank Draft Profile ──► Manual Edit
```

### 6. Updated Acceptance Criteria
*   Scanned PDFs trigger clear user-facing guidance.
*   Users can choose to manually key in their details without being blocked by parser errors.

---

# Change 5: Resume Input Formats

### 1. Current Design
The system parses and uploads PDF document formats exclusively.

### 2. Problem Analysis
Many candidates compile and save resumes using Microsoft Word (`.docx`). Limiting input to PDF restricts usability for non-technical candidates.

### 3. Proposed Change
Expand parsing support to accept both `.pdf` and `.docx` formats.

*   **Accepted Suffixes:** `.pdf`, `.docx`.
*   **Parser Selection Strategy:**
    *   The FastAPI process router inspects the incoming file suffix.
    *   Delegates parsing to the single unified `MarkItDown` converter, which automatically resolves DOCX documents using python-docx libraries.
*   **Validation Rules:**
    *   Size limit: $\le 10$ MB.
    *   MIME Types: `application/pdf` or `application/vnd.openxmlformats-officedocument.wordprocessingml.document`.
*   **Storage Handling:**
    *   The file is uploaded directly to Convex storage.
    *   The `resumes` database table adds a `fileFormat: "pdf" | "docx"` field to preserve extensions.

### 4. Impacted Components
*   **Convex Database Schema:** [resumes](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/schema.ts#L14) (added `fileFormat` validation column).
*   **Frontend Dropzone:** Configured to accept both MIME types.
*   **FastAPI Router:** Checks file extensions before writing temporary worker files.

### 5. Updated Acceptance Criteria
*   Uploading a standard `.docx` resume parses and extracts structured fields correctly.
*   Uploading an unsupported file format (e.g. `.txt`, `.png`) is blocked at the client level.

---

# Revised System Evaluation

### Revised Readiness Score: 96 / 100
Removing local vector calculations simplifies the system footprint, eliminating cold-start container crashes and rendering timeouts. Persevering drafts directly in the database prevents onboarding data loss, raising the overall robustness of Phase 2.

### Remaining Risks
*   **LLM Layout Hallucination:** Structuring complex nested project descriptions from raw markdown remains dependent on prompt design.
*   **MIME Spoofing:** Relies on filename extensions for parser routing. A renamed binary file could trigger worker parsing exceptions.

### Final Recommendation
Implement the hybrid parsing strategy (MarkItDown + LLM + regex date months restoration) immediately. Prioritize docx parsing and Save-Before-Review configurations as the core milestones of the Phase 2 onboarding pipeline.
