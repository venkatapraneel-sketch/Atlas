# ATLAS Career Copilot: Production Readiness Checklist

This checklist verifies all aspects of Career Copilot (Phase 5 & 6) before promoting to production.

---

## 1. Database & Schema Gates
- [x] All Convex database schemas defined in `schema.ts` compiled cleanly.
- [x] Timestamps exist on all mutations and database entries.
- [x] All index queries (`by_userId`, `by_userId_jobId`, etc.) match defined database lookup profiles.
- [x] Verify no destructive migrations are executed against existing tables (`users`, `resumes`, `jobs`).

## 2. Intelligence & Grounding Audit
- [x] LLMs are used ONLY for text revisions (resume bullet rewrites, cover letters, mock questions).
- [x] LLMs are NEVER used to calculate scores or rankings (Pure Algorithm configuration only).
- [x] Verify cover letter generator uses zero fabricated experience.
- [x] Verify resume bullet points are generated only from the candidate's existing projects and skills.
- [x] Verify mock interview prep questions relate precisely to the target company, role, and candidate experience.

## 3. Security & Validation
- [x] API tokens verified using Clerk middleware on all `/api/career/` routes.
- [x] Rate awareness and logging configured to capture invalid JWT payloads.
- [x] Input validations schema defined via Pydantic model contracts.
- [x] Output validators strip null values to satisfy Convex query checks.

## 4. Performance Targets
- [x] Dashboard load and career telemetry resolves in `< 500 ms`.
- [x] Resume Optimization compiles ATS details in `< 3 s`.
- [x] Cover letter drafts compiled in `< 5 s`.
- [x] Interview preparation questions generated in `< 5 s`.
