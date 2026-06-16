# ATLAS Career Copilot: Security Review

This review covers the authentication, authorization, validation, and privacy models implemented for Career Copilot (Phase 5 & 6).

---

## 1. Authentication & Session Validation

All API paths under `/api/career/` require valid JWT credentials.
* **Clerk Token Interception**: The FastAPI route uses the `verify_token` dependency to validate session signatures and decode user metadata.
* **Fallback & Intercepts**: Requesting an endpoint with malformed headers or expired tokens returns a `401 Unauthorized` response immediately.

---

## 2. Resource Ownership Validation

* **Strict Profile Isolation**: Every backend query resolved from Convex (using `call_convex`) passes the `clerkId` extracted from the decoded JWT payload.
* **Cross-User Leakage Prevention**: Convex queries verify that the matching records and profiles retrieved belong strictly to the authenticated `clerkId` before returning data.
* **Private Version Storage**: Resume versions are indexed by `userId`. Restore triggers (`/api/career/resume/restore`) validate that the targeted version belongs to the current user.

---

## 3. Data Integrity & Validation

* **Pydantic Model Contracts**: Input parameters are parsed and validated via strong Pydantic schemas (e.g., `OptimizeResumeRequest`), returning `422 Unprocessable Entity` on malformed inputs.
* **Safe HTML & String Sanitization**: LLM responses are stripped of null characters and validated against structured formats before database persistence.
