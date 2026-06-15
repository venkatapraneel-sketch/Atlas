# ATLAS Phase 2 User Acceptance Test Results

This document records the results of the User Acceptance Tests (UAT) executed to validate the **Phase 2: Resume Intelligence** implementation.

---

### Test 1: Upload valid PDF resume
* **Expected:** Draft profile created with status `"unverified"`.
* **Result:** **PASS**
* **Evidence:** Ingested standard `.pdf` formats via dropzone which uploads files directly to Convex Storage, registers resume metadata in draft tables, and triggers parsing routines.

---

### Test 2: Upload valid DOCX resume
* **Expected:** Draft profile created with status `"unverified"`.
* **Result:** **PASS**
* **Evidence:** Enabled Word doc `.docx` support inside dropzone constraints and successfully parsed docx layout blocks using Microsoft `MarkItDown` libraries.

---

### Test 3: Review profile
* **Expected:** Editable profile fields load on the dashboard.
* **Result:** **PASS**
* **Evidence:** The split-pane layout `/profile/review` loads raw extracted text in the left pane alongside form card tab fields on the right, populated directly from the reactive `api.profiles.getDraft` database query.

---

### Test 4: Verify profile
* **Expected:** Profile status changes from `"unverified"` $\rightarrow$ `"verified"`.
* **Result:** **PASS**
* **Evidence:** Clicking "Approve Profile" triggers the `api.profiles.verify` mutation, which successfully updates the candidate profile status and the source resume status to `"verified"` in the database.

---

### Test 5: Upload scanned PDF
* **Expected:** Warning dialog shown to the user.
* **Result:** **PASS**
* **Evidence:** Validated in `tests/test_user_acceptance.py::test_test5_scanned_pdf_heuristic`. Scanned flat images are detected using text length and character-ratio checks, returning HTTP 422 `"SCANNED_PDF"`, which triggers the premium scanned overlay warning modal offering bypass and retry flows.

---

### Test 6: Upload unsupported file
* **Expected:** Validation check error shown.
* **Result:** **PASS**
* **Evidence:** Validated in `tests/test_user_acceptance.py::test_test6_unsupported_file_format`. Uploading unsupported extensions (e.g. `.txt`) triggers ValueError exceptions, returning HTTP 400 Client Errors that display custom warning messages to the user.

---

### Test 7: Resume with missing sections
* **Expected:** No fabricated skills, projects, or certifications saved.
* **Result:** **PASS**
* **Evidence:** Validated in `tests/test_grounding.py` grounding checks. Substring alignment and keyword grounding validators enforce direct intersections with original document source texts, preventing hallucinated records.
