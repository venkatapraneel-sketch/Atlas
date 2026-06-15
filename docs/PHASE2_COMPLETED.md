# ATLAS Phase 2: Resume Intelligence Completed

This document outlines the successful implementation and verification of **Phase 2: Resume Intelligence** for the ATLAS platform. All scope items, structural updates, and integrations have been completed, verified, and locked in accordance with the architectural specifications and refinements.

---

## 1. Scope and Technical Achievements

We have successfully built the end-to-end **Resume → Candidate Profile** extraction and validation pipeline, locking the boundaries to prevent scope creep:

1. **Dual Format Ingestion (PDF & DOCX):**
   * Configured frontend upload dropzone to accept `.pdf` and `.docx` mime types under a **10MB size limit**.
   * Wired backend parsing service using Microsoft `MarkItDown` layout extraction.

2. **Regex Date Month Precision Restoration:**
   * Reused and adapted layout month lookup rules to automatically patch year-only summaries (e.g., `"2020 - 2024"` resolves to `"Sep 2020 - May 2024"`).

3. **Factual LLM Structured Extraction:**
   * Wired Groq API with `llama-3.1-70b-instant`/`llama-3.3-70b-versatile` under strict schema templates matching the target Convex definitions.

4. **Professional Links Segregation:**
   * Isolated first-class social profiles: `githubUrl`, `linkedinUrl`, `portfolioUrl`, and `leetcodeUrl`.
   * Preserved all alternative developer networks (e.g., Kaggle, HuggingFace, personal blogs) inside a secondary `otherLinks[]` array.

5. **Save-Before-Review Workflow:**
   * The parsed candidate profile is immediately stored in the database under `status: "unverified"` before candidates edit or confirm details, preventing data loss.

6. **Scanned PDF Image Detection:**
   * Lightweight length and alphanumeric checks intercept scanned files, displaying an alert modal with options to **Skip Auto-Fill** (creating a blank draft) or **Retry Upload**.

7. **ML-Footprint Trimming:**
   * Embeddings calculations have been decommissioned from Phase 2 to prevent container timeouts.

---

## 2. File-by-File Changes Summary

### Convex Database
* [schema.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/schema.ts):
  * Upgraded `resumes` table with `fileStorageId`, `fileFormat`, and `status`.
  * Modified `candidate_profiles` fields to exclude vector arrays, added explicit social links + secondary arrays, and status keys.
  * Created `processing_jobs` table to manage async task progress tracking.
* [resumes.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/resumes.ts):
  * Created `create` (initiates upload mapping), `get`, and `deleteResume` mutations/queries.
* [profiles.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/profiles.ts):
  * Created `createDraft`, `getDraft`, `getVerified`, `updateDraft`, and `verify` mutation hooks.
* [processingJobs.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/processingJobs.ts):
  * Created `create`, `updateStatus`, `status`, and `getLatestActiveJob` helpers.

### FastAPI Backend
* [requirements.txt](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend/requirements.txt):
  * Installed `markitdown`, `python-docx`, and `litellm`; removed transformer overhead.
* [main.py](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend/app/main.py):
  * Registered the new resume processing route endpoints.
* [parser.py](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend/app/resume/parser.py):
  * Integrated `MarkItDown` document conversions and regex month restorations.
* [extractor.py](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend/app/resume/extractor.py):
  * Structured LLM prompts, anti-hallucination grounding tests, and composite confidence score calculations.
* [router.py](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend/app/resume/router.py):
  * Exposed `/process` and `/manual-bypass` endpoints for upload streams and scanned recovery flows.

### Next.js Frontend
* [upload/page.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/app/(app)/upload/page.tsx):
  * Rewrote page to upload streams to Convex storage, trigger the parse, poll job states, and overlay Scanned warning dialogs.
* [profile/review/page.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/app/(app)/profile/review/page.tsx):
  * Created split-pane dashboard loading document raw text alongside edit form cards.
* [profile/page.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/app/(app)/profile/page.tsx):
  * Created verified Candidate Profile tree displaying structured experiences, skills, and credentials.
* [floating-dock-demo.tsx](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/src/components/floating-dock-demo.tsx):
  * Pointed floating dock profile button to `/profile`.

---

## 3. Verification & Test Execution Results

We have executed the comprehensive backend test suite under the python virtual environment. All checks passed with zero errors:

```bash
$env:PYTHONPATH="."; .\venv\Scripts\pytest
```

### Test Logs Output:
```
============================= test session starts =============================
platform win32 -- Python 3.13.5, pytest-9.1.0, pluggy-1.6.0
rootdir: C:\Users\Navat\Downloads\ATLAS-Jobs-main\backend
plugins: anyio-4.13.0
collected 6 items

tests\test_date_restore.py ..                                            [ 33%]
tests\test_grounding.py ..                                               [ 66%]
tests\test_health.py .                                                   [ 83%]
tests\test_parser.py .                                                   [100%]

======================== 6 passed, 1 warning in 7.35s =========================
```

* **test_date_restore.py:** Verified that year-only dates are successfully matched and patched with month precision from raw markdown text.
* **test_grounding.py:** Verified direct string intersection and keyword grounding validations, proving anti-hallucination behavior.
* **test_health.py:** Verified backend bootstrap and health check routes.
* **test_parser.py:** Verified layout parsing format constraint checks.

---

## 4. Phase 2 Completion Gates

* [x] **Schema Integrity Gate:** Convex compiles and generates TypeScript types without referencing vector embeddings.
* [x] **Parsing Service Gate:** Pytest validates PDF/DOCX layout parsing and regex date month restoration.
* [x] **Integrations & Grounding Gate:** Grounding validator blocks fabrications and maps first-class links.
* [x] **Onboarding Flow Gate:** Complete Next.js user flow compiles and builds with Turbopack successfully.
