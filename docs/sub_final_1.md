# ATLAS Jobs: System Architecture & Feature Report (sub_final_1)

This document provides a comprehensive report of the features, business logic, codebase structure, and bug fixes implemented in the ATLAS Jobs system.

---

## 1. Directory Structure & Architecture

The project is split into a **FastAPI (Python) Backend** and a **Next.js (TypeScript) Frontend** using **Convex** as the cloud database and real-time synchronization engine, and **Clerk** for user authentication.

```
c:\Users\Navat\Downloads\ATLAS-Jobs-main
├── ATLAS-Jobs-main/          # Next.js Frontend Application
│   ├── convex/               # Convex Database Schema, Queries, and Mutations
│   └── src/
│       ├── app/              # Next.js App Router Pages (Profile, Results, Ingestion)
│       ├── components/       # UI Components (JobCard, FloatingDock, Badges)
│       └── lib/              # API Clients and Axios-like fetch wrappers
│ └── backend/                  # FastAPI Backend Application
│     └── app/
│         ├── career/           # Resume Optimization & Career Recommendations
│         ├── matching/         # Core Matching Engines & Intelligence Compilers
│         ├── resume/           # Resume Extraction & Tailoring Services
│         └── schemas/          # Pydantic Schemas for API Requests/Responses
```

---

## 2. Core Features & Business Logic

### A. Real-Time Job Matching Pipeline
- **Candidate Intelligence Compilation**: When a candidate uploads their resume, the backend compiles a `CandidateIntelligence` schema (experience timeline, seniority estimate, location, domain specialization, canonical skills) deterministically from the parsed resume profiles.
- **Job Intelligence Ingestion**: When job listings are scraped or synchronized, they undergo a Pydantic extraction parsing block containing lists of mandatory required skills, preferred qualifications, degree/experience requirements, remote policies, and legal work authorizations.
- **14-Engine Deterministic Coordinator**: The matching coordinator evaluates candidate profiles against active jobs using 14 distinct engines (Skills, Experience, Projects, Education, Leadership, Certifications, Technology Stack, Domain, Job Title, Location, and Employment Type).
- **Match Caching System**: Signatures are calculated using md5 hashes of the candidate's skills and the job requirement list. If signatures match, cached scores are returned instantly to minimize latency.

### B. Unified Job Board with Server-Side Pagination (New)
- **Unified Tab View**: Combines separate Internship and Jobs boards into a single high-performance feed.
- **Filter Chips**: Real-time filtering by role types (Internship, New Grad, Full-Time, Contract) and location types (Remote, Hybrid, Onsite).
- **Cursor-based Pagination**: Employs server-side cursors to retrieve jobs paginated and sorted by match fit descending (Dream Match first) with page limits, preventing large query overheads.
- **Virtualization & Lazy Rendering**: Uses CSS `content-visibility: auto` to optimize rendering performance for lists of matching cards.

### C. Live Match Preview Hover (New)
- **Instant Preview Cards**: Hovering over any job card displays a floating Match Preview Tooltip containing the fit score, match breakdowns (Skills, Experience, Education, Projects), missing/matched canonical skills, and fit explanations.
- **Zero API Call Overhead**: Prevents unnecessary network calls by using the pre-fetched paginated match data directly from the frontend state cache.

### D. Automated Ingestion Scheduler & Link Validator (New)
- **Dynamic Background Scheduler**: A background worker loop runs every 4 hours in the FastAPI application to validate job post status.
- **Parallel Link Validation**: Executes concurrent HTTP validation requests using an async HTTP client to flag 404 pages or expired listings (e.g., matching "is closed" keyword indicators) and archives them instantly in Convex.
- **Caches Purging**: Purges matches associated with archived jobs to guarantee that candidates only see active, valid matches.

### E. Live Ingestion Monitor & Control Dashboard (New)
- **System Dashboard Page (`/system`)**: Displays system health indicators, CPU usage, memory foot-print, parsed jobs metrics, and pipeline logs.
- **Execution State Controls**: Interactive buttons to Pause, Resume, Stop, or trigger a Dry Run of the ingestion and validation loops.

### F. Grounded Bullet Point Recommender & Inline Editor
- **STAR-framed bullet point rewrites**: The backend uses LLM calls to rewrite specific resume/project bullets to frame missing target skills, while strictly grounding output on user accomplishments.
- **Interactive Inline Textareas**: Bullet suggestions are displayed in editable text boxes within the expanded `JobCard` details panel.
- **Direct Database Application**: When a user modifies and accepts a suggestion, the frontend locates the corresponding bullet point inside the projects or experience lists of `activeProfile`, edits it inline, and saves it using the `updateDraft` Convex mutation, instantly invalidating past matches and triggering matching re-computation.

---

## 3. Database Schema Mapping

Convex tables are defined in [schema.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/schema.ts):

| Table Name | Description | Key Indexes |
|---|---|---|
| `users` | User accounts linked to Clerk IDs | `by_clerkId` |
| `resumes` | Resume file metadata and text outputs | `by_userId`, `by_active` |
| `candidate_profiles` | Real-time candidate profiles (summary, education, projects, skills) | `by_userId`, `by_resumeId` |
| `job_intelligence` | Structured details of job listings (skills, degrees, salary bounds) | `by_jobId` |
| `job_matches` | Caching table storing score breakdowns, fit explanation, and signatures | `by_userId`, `by_userId_score` |
| `job_ingestion_runs` | Logs of automated ingestion jobs (added, removed, duration, errors) | `by_status` |

---

## 4. Key Bug Fixes Implemented

### A. Core Job Matching Schema Failures (HTTP 500)
- **Problem**: `CandidateIntelligence` and `JobIntelligence` models required fields like `location` and `education` that are omitted from the database to keep tables lightweight, causing Pydantic validation failures.
- **Fix**: Bypassed database-validation mismatches by creating rule-based compilation functions to enrich profiles and jobs dynamically with default fallbacks before parsing them.

### B. Match Cache Schema validation (HTTP 500)
- **Problem**: In `backend/app/career/service.py`, loading match logs failed with a validation error on `MatchIntelligence.model_validate(match_dict)` because database key names (`matchScore`, `fitExplanation`, flat top-level metadata) mismatched the expected schema names.
- **Fix**: Implemented a safe parsing helper `parse_db_match(m: dict)` in `service.py` that translates database columns into correct nested Pydantic schemas, replacing all direct validations.

### C. Persistent "Confirm Reload" Alert Loops
- **Problem**: The onboarding page checked form dirty states and registered alert event listeners before inputs were populated on load, resulting in prompt warnings on tab switches.
- **Fix**: Delayed event registration until loading flags cleared and form fields fully synchronized.

### D. Hydration Mismatch & Clerk UI Mount Timeouts
- **Problem**: Interactive dropzone elements threw hydration mismatch errors because of client-side browser extensions injecting helper attributes. Stalled page hydration in turn prevented Clerk UI components from mounting.
- **Fix**: Applied `suppressHydrationWarning` to the parent drop-zone `div` wrapper and the header elements to prevent extension-injected attributes from stalling React hydration.

### E. System Monitor `psutil` ModuleNotFoundError
- **Problem**: In `app/jobs/router.py`, `import psutil` was declared before the try/except block. Since the environment did not have `psutil` pre-installed, calling `/api/pipeline/status` raised an unhandled `ModuleNotFoundError`.
- **Fix**: Moved the `psutil` import inside the `try` block to gracefully capture import errors and fall back to the safe system footprint metrics.

### F. Matching Test Cache Mismatch (`assert 0 == 1`)
- **Problem**: In `tests/test_stage5_router.py::test_run_matching_cache_hit`, the mock profile data omitted several fields that are dynamically populated by `compile_candidate_intelligence`. This resulted in different version signatures on the router and the test side, causing cache miss instead of hit.
- **Fix**: Re-structured `test_run_matching_cache_hit` to dynamically compile candidate intelligence in-test with the mock payloads and correctly mock `resumes:get` to align signature hashes.

### G. Hardening Endpoint Authentication Tests (HTTP 401)
- **Problem**: Hardening endpoints on `/api/pipeline/...` expect authorized Clerk tokens. When running testing suites, they failed with `401 Unauthorized`.
- **Fix**: Added a fixture in `test_stage6_hardening.py` to override the `verify_token` dependency, programmatically validating the test client.

---

## 5. Verification Log

- **Backend Pytest Suite**: All 48 tests pass successfully (`48 passed`).
- **Next.js Production Build**: Rebuilt successfully using `npm run build` with zero TypeScript compiler or hydration errors.
- **Frontend App**: Next.js dev server runs cleanly on [http://localhost:3000](http://localhost:3000) and backend server runs on [http://localhost:8000](http://localhost:8000).
