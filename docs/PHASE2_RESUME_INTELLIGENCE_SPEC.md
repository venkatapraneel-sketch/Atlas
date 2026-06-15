# Phase 2: Resume Intelligence Specification

This document defines the definitive technical and product implementation specification for **Phase 2: Resume Intelligence** of ATLAS. It serves as the approved blueprint for extracting, structuring, validating, and embedding candidate profiles from uploaded PDF resume documents.

---

# SECTION 1: Product Definition

### What Resume Intelligence Is
Resume Intelligence is the automated document parsing, content extraction, and profile-embedding subsystem of ATLAS. It ingests a candidate's resume PDF, extracts the raw text while preserving formatting layout, maps the contents into a strictly structured JSON profile, verifies the accuracy of the output against the source document, and generates a vector embedding for downstream match calculations.

### What Resume Intelligence Is Not
Resume Intelligence is **not**:
*   A resume visual builder or PDF styler (it does not generate or compile custom designs).
*   A resume editing console (it does not support direct frontend rich-text editing of the source PDF).
*   A job matching scheduler (it does not score profiles against job descriptions; it only compiles the candidate's queryable profile).
*   A portfolio scraper (it does not crawl external personal website links or GitHub repos).

### User Value
Onboarding onto job platforms is historically high-friction, requiring candidates to manually copy-paste experiences, bullet points, and dates into web forms. Resume Intelligence automates this onboarding entirely. Within 15 seconds of uploading a PDF, candidates receive a complete, structured dashboard profile pre-computed for semantic job matching.

### Success Criteria
A profile extraction is considered successful only if:
1.  **Layout Parsing Integrity:** The raw text parser processes single/double column resume layouts, tables, and headers without character corruption or field alignment overlap.
2.  **Date Resolution Precision:** Month and year fields are correctly matched (e.g., "Jun 2021" rather than just "2021"), using regex-based month restoration to override LLM temporal summaries.
3.  **Fact Grounding (Zero Fabrication):** 100% of extracted text in the profile (companies, institutions, project descriptions, skills) exists as substrings or direct semantic paraphrases in the source markdown.
4.  **Schema Validity:** Extracted profiles conform to the strict Convex and Pydantic schemas, and are pre-computed with a 384-dimensional vector embedding.
5.  **Execution Latency:** The end-to-end pipeline (Upload -> Parse -> Extract -> Embed -> Store) completes in under 15 seconds.

---

# SECTION 2: Resume Intelligence Architecture

The architecture segregates responsibilities across systems to prevent overlap, keeping the frontend client visually premium, the database reactive and secure, and the backend stateless.

| Component | Primary Responsibility | Ownership | Inputs | Outputs |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend (Next.js)** | Dropzone file upload, polling state hooks, review views, profile state management. | Client UI | User PDF file stream, Auth session token. | Multipart form-data, profile review mutations. |
| **Convex Database** | Relational state persistence, task queue reactive records, file metadata. | Database | Authenticated JSON queries and mutations. | Caching profiles, tokenized document links, task statuses. |
| **Convex Storage** | Secure storage of original PDF documents. | File Hosting | Binary file stream. | Storage reference ID (`fileStorageId`), download URL. |
| **FastAPI Backend** | Stateless execution worker pipeline for parsing, structuring, and embedding. | Worker Backend | PDF stream, task configuration. | Parsed Markdown text, structured JSON payload, 384-d vector. |
| **Resume-Matcher** | Layout extraction engine (MarkItDown) and regex date month restoration logic. | Extracted Python Modules | Raw PDF bytes. | Restored Markdown + Month-corrected dates list. |
| **LLM Layer (Groq)** | Structuring raw text into Pydantic target JSON objects. | Core AI Model | Prompt templates + parsed Markdown. | Structured raw JSON mapping candidate profile fields. |
| **Embedding Layer** | Generates candidate profile semantic vectors. | sentence-transformers | Extracted profile text string. | 384-dimensional float vector array. |

---

# SECTION 3: End-to-End Data Flow

The following flows outline the exact steps, databases, APIs, and failures across each state transition.

### 1. Resume Upload Flow
1.  **User Trigger:** User drops a PDF into the dashboard upload zone.
2.  **Frontend Request:** Client requests a secure upload URL from Convex.
3.  **File Upload:** Client uploads the PDF file directly to Convex Storage, receiving a `fileStorageId`.
4.  **Job Creation:** Client invokes Convex mutation `resumes:create` which inserts a record with status `"processing"` and triggers a background task in `processing_jobs` table.
5.  **Failure Points:** Network timeout during file upload, invalid file format (non-PDF), or unauthenticated Clerk session token.

### 2. Resume Processing & Profile Extraction Flow
1.  **FastAPI Invocation:** Next.js server actions call the FastAPI endpoint `POST /api/resume/process` passing the `fileStorageId` and `resumeId`.
2.  **PDF Download:** FastAPI downloads the PDF file from Convex Storage using the internal secure URL.
3.  **Layout Parsing:** FastAPI passes the bytes to the `parser.py` module, which runs Microsoft `MarkItDown` to extract structural markdown.
4.  **Regex Match:** `parser.py` runs `_extract_markdown_dates` regex to map all month-inclusive ranges in the raw text.
5.  **LLM Map:** FastAPI queries the LLM via Groq using the parsed text and a structured schema template prompt to extract structured JSON.
6.  **Date Restoration:** `restore_dates_from_markdown` compares the LLM output with the regex mappings, correcting year-only ranges to month precision.
7.  **Embedding Generation:** FastAPI passes the structured summary and skills list to `sentence-transformers` (`all-MiniLM-L6-v2`) to generate a 384-d float vector.
8.  **Convex Save:** FastAPI sends the completed structured JSON, raw markdown text, and vector embedding back to Convex.
9.  **Failure Points:** PDF layout extraction crash, LLM API rate limit / timeout, or embedding memory limit exceeded.

### 3. Profile Storage Flow
1.  **Convex Mutation:** Convex mutation `resumes:complete` is invoked.
2.  **Database Updates:**
    *   Updates the `resumes` record status from `"processing"` to `"ready"`.
    *   Saves the raw text in the `resumes` table.
    *   Creates a new record in the `candidate_profiles` table, storing the structured fields and the embedding float array.
    *   Updates the `processing_jobs` task record to `"completed"`.
3.  **Failure Points:** Database write timeout, index constraints validation crash, or vector format mismatches.

### 4. Profile Retrieval Flow
1.  **Reactive Query:** Frontend queries Convex using `useQuery(api.candidate_profiles.getByUser)`.
2.  **State Render:** Renders structured details (Skills, Projects, Education) on the Profile Review screen.
3.  **Failure Points:** Latency in WebSocket connection, missing profile record returning null.

### 5. Profile Update Flow
1.  **Manual Edit:** User corrects a typo or date in a profile field on the review screen.
2.  **Frontend Trigger:** Client calls Convex mutation `candidate_profiles:update`.
3.  **Re-Embedding Check:** If skills or summary are modified, Convex triggers an asynchronous webhook to FastAPI to regenerate the vector embedding.
4.  **Failure Points:** Validation errors (e.g. empty fields), webhook failure leaving embedding stale.

### 6. Profile Replacement Flow
1.  **Upload New Resume:** User uploads a new PDF to overwrite their active profile.
2.  **Soft Delete:** Convex mutation updates the old resume record `deletedAt` field (soft delete support).
3.  **Run Pipeline:** Executes the process flow again, updating `candidate_profiles` fields and embedding arrays with the new values.
4.  **Failure Points:** Old references not updated, database cleanups leaving orphaned profile rows.

---

# SECTION 4: Resume Storage Strategy

ATLAS relies on Convex Storage for binary documents and Convex Tables for document representations.

### Upload & Format Constraints
*   **Storage Location:** Convex File Storage (accessed via `ctx.storage`).
*   **File Size Limit:** 10MB maximum. Files exceeding 10MB are rejected at the client dropzone level.
*   **Accepted Formats:** PDF (`.pdf`) is the primary format. DOCX (`.docx`) is supported as a secondary fallback. RTF, TXT, or image formats are blocked.
*   **Upload Restrictions:** Only authenticated candidates (verified via Clerk session JWT) can upload. Maximum of one active resume file processed at a time.

### Lifecycles & Ownership
```
                       ┌──────────────────────────────┐
                       │      Original PDF Resume     │
                       │   Stored in Convex Storage   │
                       │   Owner: Convex File System  │
                       └──────────────┬───────────────┘
                                      ▼
                       ┌──────────────────────────────┐
                       │     Parsed Markdown Text     │
                       │   Saved in Convex resumes    │
                       │      Owner: FastAPI Parser   │
                       └──────────────┬───────────────┘
                                      ▼
                       ┌──────────────────────────────┐
                       │  Structured Candidate Profile│
                       │  Saved in candidate_profiles │
                       │    Owner: Convex Database    │
                       └──────────────────────────────┘
```

*   **Original PDF Lifecycle:**
    *   *Storage:* Convex File Storage.
    *   *Retention:* Permanent until the user soft-deletes the resume, uploads a replacement, or deletes their account.
    *   *Ownership:* Convex File System.
*   **Parsed Text Lifecycle:**
    *   *Storage:* `rawText` field in the Convex `resumes` table.
    *   *Retention:* Synthesized alongside the original PDF.
    *   *Ownership:* FastAPI Parser Service (writes once upon successful extraction).
*   **Candidate Profile Lifecycle:**
    *   *Storage:* Convex `candidate_profiles` table.
    *   *Retention:* Permanent. Can be directly updated by the candidate through the frontend interface.
    *   *Ownership:* Convex Database (acts as the single source of truth for downstream vector matching engines).

---

# SECTION 5: Resume Parsing Strategy

ATLAS adapts elements of the **Resume-Matcher** repository to structure extracted text.

### Resume-Matcher Code Audit Decisions
*   **REUSE:**
    *   `markitdown` implementation inside `parser.py`: Excellent structural text layout parser that outperforms PyMuPDF on dual-column formats.
    *   `_MD_DATE_RE` and `restore_dates_from_markdown` inside `parser.py`: Crucial regex date recovery filter that overrides LLM summary date truncations.
*   **ADAPT:**
    *   `PARSE_RESUME_PROMPT` inside `app/prompts`: Refactor the target JSON schema formatting template to align directly with the Convex `candidate_profiles` table model.
*   **IGNORE:**
    *   `improver.py` and `refiner.py` for extraction: These modules perform resume modification/tailoring diff calculations. They are ignored during the extraction stage of Phase 2.
    *   `database.py` and SQLite configuration: Local DB code is ignored; all data writes target Convex mutations.

### Comparison of Parsing Methodologies

| Methodology | Pros | Cons | Decision |
| :--- | :--- | :--- | :--- |
| **Regex & Rule-Based** | Extremely fast, cheap. | Crashes on custom layouts, misses semantic mappings. | **Ignored** |
| **Pure LLM Parsing** | High semantic understanding. | Extremely expensive, misses tiny layout dates, hallucinates. | **Ignored** |
| **Hybrid (MarkItDown + LLM + Regex Month Restore)** | Layout preserved, strict JSON schema output, dates guaranteed. | Medium token cost, multi-step pipeline. | **SELECTED** |

**Justification for Hybrid Approach:** 
Direct PDF-to-LLM parsers are prone to drop detailed months, transforming "Jun 2021 - Aug 2023" to "2021 - 2023". This loss of information reduces experience duration metrics. By first converting to Markdown using Microsoft `MarkItDown`, running date regex matching, parsing with the LLM, and finally running the regex restoration post-processor, ATLAS guarantees chronological accuracy while maintaining high semantic schema structures.

---

# SECTION 6: Candidate Profile Schema

This is the definitive structure for the Candidate Profile. It is optimized to map cleanly to both the database and matching algorithms.

### 1. Personal Information (Object, Required)
| Field | Type | Required/Optional | Validation Rules |
| :--- | :--- | :--- | :--- |
| `name` | String | Required | Minimum 2 characters, alphanumeric. |
| `email` | String | Required | Valid RFC 5322 email regex verification. |
| `phone` | String | Optional | E.164 international phone number format. |
| `location` | String | Required | "City, State" or "City, Country" format. |

### 2. Education (Array of Objects, Required)
| Field | Type | Required/Optional | Validation Rules |
| :--- | :--- | :--- | :--- |
| `institution` | String | Required | Organization name. |
| `degree` | String | Required | BS, MS, PhD, High School, etc. |
| `fieldOfStudy` | String | Required | Major title. |
| `years` | String | Required | Normalized range (e.g. "Sep 2020 - May 2024"). |
| `gpa` | String | Optional | Format "X.XX/4.00" or raw float. |

### 3. Experience (Array of Objects, Optional)
| Field | Type | Required/Optional | Validation Rules |
| :--- | :--- | :--- | :--- |
| `company` | String | Required | Company or Organization name. |
| `role` | String | Required | Job title. |
| `location` | String | Optional | "City, State" format. |
| `years` | String | Required | Range format with month precision or "Present". |
| `description` | Array of Strings | Required | Bullet points detailing responsibilities. |
| `technologies` | Array of Strings | Optional | Tools used in this role. |

### 4. Projects (Array of Objects, Optional)
| Field | Type | Required/Optional | Validation Rules |
| :--- | :--- | :--- | :--- |
| `name` | String | Required | Project title. |
| `description` | Array of Strings | Required | Bullet points explaining achievements. |
| `technologies` | Array of Strings | Required | Tools/frameworks used. |
| `url` | String | Optional | Valid URL string. |

### 5. Skills (Array of Objects, Required)
| Field | Type | Required/Optional | Validation Rules |
| :--- | :--- | :--- | :--- |
| `category` | String | Required | "Languages", "Frameworks", "Databases", etc. |
| `skills` | Array of Strings | Required | Skill keywords list. |

### 6. Leadership (Array of Objects, Optional)
| Field | Type | Required/Optional | Validation Rules |
| :--- | :--- | :--- | :--- |
| `organization` | String | Required | Organization name. |
| `role` | String | Required | Leadership title. |
| `years` | String | Required | Range format. |
| `description` | Array of Strings | Required | Responsibilities bullet list. |

### 7. Certifications (Array of Objects, Optional)
| Field | Type | Required/Optional | Validation Rules |
| :--- | :--- | :--- | :--- |
| `name` | String | Required | Certificate name. |
| `issuer` | String | Required | Issuing body. |
| `date` | String | Optional | Issue date. |
| `credentialId` | String | Optional | Verification code string. |

### 8. Achievements (Array of Strings, Optional)
| Field | Type | Required/Optional | Validation Rules |
| :--- | :--- | :--- | :--- |
| `achievement` | String | Required | Award, hackathon win, or recognition detail. |

### 9. Links (Array of Objects, Optional)
| Field | Type | Required/Optional | Validation Rules |
| :--- | :--- | :--- | :--- |
| `label` | String | Required | "GitHub", "LinkedIn", "Portfolio", etc. |
| `url` | String | Required | Valid URL string. |

### 10. Metadata (Object, Required)
| Field | Type | Required/Optional | Validation Rules |
| :--- | :--- | :--- | :--- |
| `parserVersion` | String | Required | Hardcoded e.g. "v1.2-hybrid". |
| `extractedAt` | Number | Required | Epoch timestamp. |
| `confidenceScore` | Number | Required | Float between 0.0 and 1.0. |

---

# SECTION 7: Convex Schema Changes

The database schema must be updated to incorporate files, async task statuses, and structured candidate profiles.

```
       ┌────────────────────────┐         ┌────────────────────────┐
       │         users          │◄────────│        resumes         │
       │  clerkId, email, name  │         │  fileName, rawText,    │
       └────────────────────────┘         │  fileStorageId, status │
                   ▲                      └────────────────────────┘
                   │                                  ▲
                   │                                  │
                   │                                  │
       ┌───────────┴────────────┐                     │
       │   candidate_profiles   │─────────────────────┘
       │  skills, summary,      │
       │  embedding, education  │
       └────────────────────────┘
```

### Table: `resumes` (Modified)
```typescript
resumes: defineTable({
  userId: v.id("users"),           // Link to user owning the resume
  fileName: v.string(),            // Filename (e.g. "resume_john.pdf")
  rawText: v.string(),             // Raw extracted markdown text from parsing
  fileStorageId: v.string(),       // Reference key to Convex Storage item
  isTailored: v.boolean(),         // Flag representing standard vs tailored document
  jobId: v.optional(v.id("jobs")), // Link to job if tailored
  status: v.string(),              // "processing" | "ready" | "failed"
  deletedAt: v.optional(v.number()), // Epoch timestamp for soft delete support
  createdAt: v.number(),           // Upload timestamp
})
.index("by_userId", ["userId"])
.index("by_status", ["status"]),
```

### Table: `candidate_profiles` (Modified)
```typescript
candidate_profiles: defineTable({
  userId: v.id("users"),           // Link to user owning the profile
  resumeId: v.id("resumes"),       // Link to source resume document
  summary: v.string(),             // Professional profile summary statement
  experienceYears: v.number(),     // Calculated total years of experience
  skills: v.array(v.object({       // Grouped skill keywords
    category: v.string(),
    skills: v.array(v.string())
  })),
  embedding: v.array(v.number()),  // 384-dimensional float vector embedding
  education: v.array(
    v.object({
      institution: v.string(),
      degree: v.string(),
      fieldOfStudy: v.string(),
      years: v.string(),
      gpa: v.optional(v.string())
    })
  ),
  projects: v.array(
    v.object({
      name: v.string(),
      description: v.array(v.string()),
      technologies: v.array(v.string()),
      url: v.optional(v.string())
    })
  ),
  leadership: v.optional(v.array(
    v.object({
      organization: v.string(),
      role: v.string(),
      years: v.string(),
      description: v.array(v.string())
    })
  )),
  certifications: v.optional(v.array(
    v.object({
      name: v.string(),
      issuer: v.string(),
      date: v.optional(v.string()),
      credentialId: v.optional(v.string())
    })
  )),
  links: v.optional(v.array(
    v.object({
      label: v.string(),
      url: v.string()
    })
  )),
  metadata: v.object({
    parserVersion: v.string(),
    extractedAt: v.number(),
    confidenceScore: v.number()
  }),
  createdAt: v.number(),
})
.index("by_userId", ["userId"])
.index("by_resumeId", ["resumeId"]),
```

### Table: `processing_jobs` (New)
*Why this exists:* Decouples long-running asynchronous worker pipelines (in FastAPI) from Next.js render loops, allowing real-time progress bars, retry logic, timeout tracking, and failure diagnostics to be persisted and queried via Convex reactive hooks.
```typescript
processing_jobs: defineTable({
  userId: v.id("users"),           // Link to user owning the task
  jobType: v.string(),             // E.g. "resume_parse"
  status: v.string(),              // "pending" | "processing" | "completed" | "failed"
  error: v.optional(v.string()),   // Text traceback details if failed
  targetId: v.optional(v.string()),// Reference to target resumeId or profileId
  createdAt: v.number(),           // Job start epoch
  updatedAt: v.number(),           // Last status heartbeat epoch
})
.index("by_userId_status", ["userId", "status"])
.index("by_status", ["status"]),
```

---

# SECTION 8: FastAPI Service Design

FastAPI acts as a stateless compute sidecar, executing CPU-intensive document processing and ML workloads.

### 1. Upload Service
*   **Purpose:** Receives PDF upload requests, stores temporary files locally, and validates binary signatures.
*   **Inputs:** Multipart form data (`file: UploadFile`).
*   **Outputs:** Local temporary filepath string.
*   **Dependencies:** `tempfile`, `pathlib`.
*   **Failure Modes:** Disk space full, invalid file extensions (non-PDF).

### 2. Parsing Service
*   **Purpose:** Extracts markdown layout blocks and processes regex date restorations.
*   **Inputs:** Local temporary filepath string.
*   **Outputs:** Extracted raw markdown text string.
*   **Dependencies:** `markitdown.MarkItDown`, `re`.
*   **Failure Modes:** Encrypted/password-protected PDFs, corrupt files causing conversion loop crashes.

### 3. Profile Builder
*   **Purpose:** Maps markdown strings to structured Pydantic object instances.
*   **Inputs:** Raw markdown text string.
*   **Outputs:** Structured profile JSON matching Section 6 models.
*   **Dependencies:** `litellm` (or Groq SDK client), Pydantic validator schemas.
*   **Failure Modes:** LLM API rate limit, invalid JSON format output, validation formatting errors.

### 4. Validation Service
*   **Purpose:** Performs anti-hallucination string checking and computes confidence scores.
*   **Inputs:** Raw markdown text + structured JSON profile.
*   **Outputs:** Boolean validation check + Float confidence score (0.0 to 1.0).
*   **Dependencies:** Substring validation checks, date verification filters.
*   **Failure Modes:** Strict validation failure on paroled formatting structures.

### 5. Embedding Service
*   **Purpose:** Generates a 384-dimensional vector representation.
*   **Inputs:** Normalized text string (concatenating profile summary, skills list, and experience titles).
*   **Outputs:** Array of 384 float numbers.
*   **Dependencies:** `sentence-transformers` (`all-MiniLM-L6-v2`).
*   **Failure Modes:** GPU/CPU memory spike crash, model loading timeout.

---

# SECTION 9: API Contracts

### 1. Run Processing Pipeline
*   **Route:** `/api/resume/process`
*   **Method:** `POST`
*   **Auth:** Bearer Token (Clerk JWT)
*   **Request Schema:**
```json
{
  "resumeId": "resume_9xK2hJ8s7tY6",
  "fileStorageId": "fs_3hK7wP1s9m0a"
}
```
*   **Response Schema (Success - 200 OK):**
```json
{
  "status": "success",
  "resumeId": "resume_9xK2hJ8s7tY6",
  "rawText": "# John Doe\n\nFull Stack Developer...",
  "embedding": [0.0125, -0.0458, 0.0891, 0.0034],
  "profile": {
    "summary": "Full Stack Developer with experience in React and Python.",
    "experienceYears": 3.0,
    "skills": [
      {
        "category": "Languages",
        "skills": ["JavaScript", "TypeScript", "Python"]
      }
    ],
    "education": [
      {
        "institution": "University of Technology",
        "degree": "BS",
        "fieldOfStudy": "Computer Science",
        "years": "Sep 2020 - May 2024",
        "gpa": "3.85/4.00"
      }
    ],
    "projects": [
      {
        "name": "E-Commerce API",
        "description": [
          "Developed high-concurrency payment integrations.",
          "Optimized query responses by 45% using redis."
        ],
        "technologies": ["Python", "FastAPI", "Redis"]
      }
    ],
    "metadata": {
      "parserVersion": "v1.2-hybrid",
      "extractedAt": 1781500000,
      "confidenceScore": 0.94
    }
  }
}
```
*   **Error Response (Invalid Token - 401 Unauthorized):**
```json
{
  "detail": "Invalid or expired authentication credentials."
}
```
*   **Error Response (Processing Fail - 500 Internal Error):**
```json
{
  "detail": "LLM mapping execution failed: API rate limit exceeded."
}
```

### 2. Manual Profile Update
*   **Route:** `/api/profile/update`
*   **Method:** `PUT`
*   **Auth:** Bearer Token (Clerk JWT)
*   **Request Schema:**
```json
{
  "profileId": "cp_8hJ7s2w9m0a1",
  "summary": "Updated summary detail...",
  "skills": [
    {
      "category": "Languages",
      "skills": ["Python", "Go", "C++"]
    }
  ]
}
```
*   **Response Schema (Success - 200 OK):**
```json
{
  "status": "success",
  "profileId": "cp_8hJ7s2w9m0a1",
  "updatedAt": 1781500500,
  "embeddingUpdated": true
}
```

---

# SECTION 10: Anti-Hallucination Strategy

Maintaining strict document grounding is essential. The system must never invent metrics, skills, certifications, or past employments.

```
       Candidate PDF Upload
                │
                ▼
      ┌──────────────────┐
      │   MarkItDown     │ ──► Raw Markdown Text
      └──────────────────┘
                │
                ▼
      ┌──────────────────┐
      │  LLM Extraction  │ ──► Structured Profile Draft
      └──────────────────┘
                │
                ▼
      ┌──────────────────┐
      │  Date Month Regx │ ──► Restored Date precision
      └──────────────────┘
                │
                ▼
   ┌────────────────────────┐
   │ Substring verification │ ──► Reject fabricated elements
   └────────────────────────┘
```

### Grounding & Substring Verification Rules
1.  **Direct String Intersection:** For every extracted item in `experience.company`, `education.institution`, and `projects.name`, the string must match a case-insensitive substring of the raw parsed markdown. If a matching string cannot be found, the parser service checks for common synonyms or acronyms (e.g. "Google LLC" mapping to "Google"). If unresolved, it triggers an validation warning flag.
2.  **Bullet Grounding Check:** Every string inside `experience.description` and `projects.description` is checked against the raw markdown. The validation service checks that at least 80% of the keywords in the extracted description bullet exist in the raw markdown text sentence blocks. This allows for clean formatting changes while preventing the LLM from inventing metrics (e.g. "Increased load speed by 80%").
3.  **Strict Prompt Boundaries:** The LLM system instructions explicitly state:
    > "You are a factual extractor. If a field (e.g. GPA, Phone, Projects) is not explicitly present in the source text, leave it blank or output null. Do not use external knowledge or invent facts."

### Handlers for Rejected Output
*   **Auto-Rejection (Blocking Save):** If a candidate's structured profile contains a company name or university not present in the original markdown, the entire extraction pipeline fails with state `"failed"`, logging a `discrepancy_error`.
*   **User-Review Flagging (Warning Gate):** If a skill is extracted but cannot be found directly in the raw text, it is flagged as `unverifiedSkill` and displayed in yellow on the frontend review screen, allowing the candidate to manually verify or delete the skill.

---

# SECTION 11: Confidence Scoring

To ensure transparency, every profile is assigned a composite score.

$$Confidence = 0.3 \times P_{decode} + 0.3 \times S_{alignment} + 0.2 \times D_{precision} + 0.2 \times M_{completeness}$$

### Calculation Components
1.  **Parser Decoding Success ($P_{decode}$):** The ratio of clean printable characters to overall characters extracted by MarkItDown. Lower scores indicate corrupted PDF encoding or bad OCR.
2.  **Semantic Alignment ($S_{alignment}$):** The percentage of extracted entity names (companies, roles, schools) that are successfully grounded as substrings in the source Markdown text.
3.  **Date Precision ($D_{precision}$):** Calculated as:
    $$\frac{\text{Entries with Month Precision}}{\text{Total Profile Entries}}$$
    Entries with only years are penalized.
4.  **Metadata Completeness ($M_{completeness}$):** Checks for missing critical categories (Summary, Education, Skills, and Experience).

### Thresholds & Actions

```
       Confidence Score Scale
  0.0            0.60           0.85            1.0
   ├──────────────┼──────────────┼──────────────┤
   │     LOW      │    MEDIUM    │     HIGH     │
   │  Block Save  │ Review Gate  │ Auto-Approve │
```

*   **HIGH CONFIDENCE ($\ge 0.85$):** Auto-approval. Profile is immediately generated, embedded, saved, and matched.
*   **MEDIUM CONFIDENCE ($0.60 \le Score < 0.85$):** Review Gate. Profile is saved but marked as `needsReview`. Renders validation warnings on the dashboard, prompting the candidate to review unverified skills or year-only dates.
*   **LOW CONFIDENCE ($< 0.60$):** Processing Failure. Blocks saving. Prompts user:
    > "We had trouble parsing your resume layout accurately. Please verify your file format is a standard PDF text layout and try again."

---

# SECTION 12: Frontend Requirements

The Next.js client visual flow must preserve the premium dark aesthetics, GSAP animations, and Three.js setups created during Phase 1.

### 1. Upload Page `/upload`
*   **Purpose:** Simple file upload dropzone.
*   **Visual Design:** Dark backdrop, absolute radial ambient glow, drag-and-drop container with micro-interactions.
*   **Action Flow:** Drops file -> Client uploads stream -> Polls status from `processing_jobs` table using Convex reactive subscriptions.
*   **GSAP Animation:** Magnetic pulse transition on the upload circle when hover active.

### 2. Resume Processing State `/upload?processing=true`
*   **Purpose:** Live progress screen.
*   **Visual Design:** Renders a clean loading spinner alongside a line-item progress check list:
    *   `[Checking File Format...]` -> `[Extracting Document Layout...]` -> `[Synthesizing Structured Profile...]` -> `[Computing Vector Embedding...]`.
*   **Data Requirement:** Listens to `processing_jobs` status.

### 3. Profile Review Screen `/profile/review`
*   **Purpose:** Manual review dashboard before database finalization.
*   **Visual Design:** Split layout. Left pane shows the uploaded PDF; right pane renders editable text card forms containing the extracted profile fields.
*   **Flagging Highlights:** Unverified skills (confidence warnings) are highlighted in yellow with helper popovers.
*   **Action Flow:** Click "Approve & Complete Onboarding" -> triggers mutation to write profile and run matching.

### 4. Profile Details Screen `/profile`
*   **Purpose:** View active candidate profile attributes.
*   **Visual Design:** Premium grid cards representing Skills tag badges, timeline timeline trees for Education/Experience, and responsive detail lines.

### 5. Error States
*   **Action Handlers:** If processing fails, overlays a toast error window detailing the specific issue (e.g. `"Corrupt PDF: Unable to read characters"`), offering a prominent "Retry Upload" button.

---

# SECTION 13: Error Handling

Every failure state must yield a safe, user-friendly fallback, avoiding unhandled raw tracebacks.

| Error Case | Diagnosis Trigger | User-Facing Behavior | Retry / Healing Action | Logging Requirement |
| :--- | :--- | :--- | :--- | :--- |
| **Corrupt PDF** | MarkItDown throws conversion exception. | "This file is corrupt or unreadable." | Prompt upload of alternative PDF. | Log `ERROR` with filename hash and conversion traceback. |
| **Scanned PDF** | Output markdown has length < 100 characters. | "This resume seems to be a scanned image." | Prompt to upload a text-based PDF or run local OCR warnings. | Log `WARNING` indicating zero-text character extraction. |
| **Empty Resume**| Markdown extracted has zero text content. | "No text detected in resume." | Reject upload, prompt file review. | Log `INFO` file length validation error. |
| **API Timeout** | Groq / LLM calls exceed 10-second limit. | "AI processing timed out. Retrying..." | FastAPI triggers automatic retry (up to 3 times before failing). | Log `ERROR` API timeout with retry attempt index. |
| **Parsing Fail** | Validation fails grounding tests. | "Discrepancies detected in parsing." | Render profile in Review screen with fields highlighted. | Log `WARNING` parsing mismatch containing target fields details. |
| **Storage Fail**| Convex storage throws write error. | "Storage error. Please try uploading again." | Trigger upload cleanup, purge orphaned task. | Log `CRITICAL` Convex storage upload failure. |

---

# SECTION 14: Security & Privacy

ATLAS implements strict access controls and encryption wrappers to protect candidate Personally Identifiable Information (PII).

### Data Access Controls
*   **Route Guards:** All API paths require authentication. Clerk JSON Web Tokens (JWT) are validated by the FastAPI backend on every request.
*   **Isolation:** Convex database query filters guarantee that users can only fetch or modify records where `userId` equals their validated Clerk account reference.

### Deletion Workflows
*   **Soft Delete:** Clicking "Delete Profile" flags `deletedAt` timestamps on the Convex database, instantly hiding the profile from frontend views.
*   **Hard Delete Pipeline:** A monthly background cron task runs:
    1.  Identifies files where `deletedAt` is older than 30 days.
    2.  Purges the PDF from Convex File Storage using `deleteFile`.
    3.  Deletes the records from the `resumes` and `candidate_profiles` tables.

### PII Handling & Upload Sanitization
*   **Sanitization:** FastAPI strips metadata headers (e.g. PDF Author, Creator, Title tags, GPS location flags) during upload processing.
*   **Redaction on Tailor:** When exporting documents for match tailoring, contact numbers and home addresses are omitted or generalized to protect privacy.

---

# SECTION 15: Testing Strategy

To ensure production-grade stability, Phase 2 implementation must be validated by automated suites.

### 1. Unit Tests (FastAPI / Pytest)
*   **Test Cases:**
    *   `test_markitdown_parsing`: Verify that mock PDFs compile to expected markdown layout blocks.
    *   `test_restore_dates_from_markdown`: Verify that year-only dates are patched with month precision.
    *   `test_validate_candidate_schema`: Validate Pydantic schema mappings.
*   **Success Metric:** 100% test pass rate with coverage > 85% on backend services.

### 2. Integration Tests (Convex / Next.js)
*   **Test Cases:**
    *   `test_resume_upload_db_write`: Validate that fileStorageIds insert correctly into `resumes` tables with state `"processing"`.
    *   `test_process_success_callback`: Validate profile creation updates `processing_jobs` status to `"completed"`.
*   **Success Metric:** Database tables record correct states under mock upload scenarios.

### 3. End-to-End Tests (Playwright)
*   **Flows Covered:** Drop PDF -> Poll processing spinner -> Assert Profile Review card fields render correctly -> Click approve -> Verify details page displays matching tags.
*   **Success Metric:** Test pipeline completes onboarding flow without DOM crashes.

### 4. Acceptance Criteria Gates
*   **Accuracy Check:** Ingest 50 target test resumes. Validate that:
    *   0 fact fabrications occur.
    *   > 95% of education degrees map to the correct institutions.
    *   No infinite re-renders or unhandled runtime exceptions are generated.

---

# SECTION 16: Repository Reuse Plan

ATLAS directly integrates elements of the **Resume-Matcher** project. The integration must follow these exact parameters:

### Parser Integration Blueprint
```
/ATLAS-Jobs-main/backend/
├── app/
│   ├── resume/
│   │   ├── parser.py       <-- REUSE: MarkItDown PDF processing + Date Month regex
│   │   ├── extractor.py    <-- ADAPT: Map prompts to candidate_profiles schema
│   │   └── router.py       <-- ADAPT: Wire to processing_jobs Convex task
```

### Exact Reuse Matrix
*   **REUSE `apps/backend/app/services/parser.py`:**
    *   Copy the entire date regex lookup and month patch function: `restore_dates_from_markdown` and `_extract_markdown_dates`.
    *   Keep the `parse_document` method, which utilizes Microsoft `MarkItDown` to convert PDFs to markdown.
*   **ADAPT `apps/backend/app/prompts`:**
    *   Port the `PARSE_RESUME_PROMPT` prompt format template, modifying the target JSON instructions to match the nested education/skills schema of the Convex `candidate_profiles` table instead of the Resume-Matcher configuration.
*   **IGNORE `apps/backend/app/services/improver.py`:**
    *   Ignore entirely during Phase 2. This diff verification file will be audited and adapted during Phase 5 (Resume Tailoring).

---

# SECTION 17: Acceptance Criteria

Phase 2 is ready for production checkouts only if all criteria validate:

### 1. Upload & Parsing
*   PDF/DOCX drop files under 10MB upload cleanly to Convex Storage.
*   MarkItDown parses layout text and correctly preserves structural column tables.
*   Month strings are restored in experience timelines (0 year-only truncation errors).

### 2. Profile Generation & Embeddings
*   FastAPI successfully maps resume JSON into Pydantic models.
*   `sentence-transformers` generates the 384-d float vector embedding, which is successfully saved into Convex `candidate_profiles`.

### 3. Anti-Hallucination
*   100% of university degrees and company titles match source markdown substrings.
*   Extracted profiles pass the grounding tests (0 credentials fabricated).
*   Confidence scores are generated and direct auto-approval vs review gates.

### 4. Frontend Experience
*   The upload screen correctly displays visual feedback spinners.
*   The Profile Review page renders the uploaded PDF alongside editable forms.
*   All GSAP animations and Three.js canvases run smoothly without frame drops.

### 5. Performance & Reliability
*   Parsing and vector storage completes in under 15 seconds.
*   `npm run lint` yields 0 errors.
*   `npm run build` compiles all app router pages with exit code 0.
*   Backend tests run with a 100% pass rate.

---

# SECTION 18: Phase Lock

To prevent scope creep and ensure timely delivery, the design is audited against the following constraints:

### Trimming & De-risking Audit
1.  **Direct Resume Editing:**
    *   *Risk:* Designing a rich-text markdown editor in the browser is complex and high-maintenance.
    *   *Decision:* **TRIMMED**. Candidates edit their profiles via simple form cards on the Profile Review page. PDF text adjustments are deferred.
2.  **Portfolio Scraping:**
    *   *Risk:* Scraping personal candidate sites requires crawling tools that trigger security blocks.
    *   *Decision:* **TRIMMED**. ATLAS only extracts links as strings, leaving validation to candidates.
3.  **Multiple Resume Parsing:**
    *   *Risk:* Supporting multiple active resumes complicates matching logic.
    *   *Decision:* **TRIMMED**. A candidate profile corresponds to exactly one active resume document. Uploading a replacement soft-deletes the old record.
4.  **Auto-OCR for scanned images:**
    *   *Risk:* Processing raw scanned images requires heavy OCR libraries (like Tesseract) which crash lightweight Render host dynos.
    *   *Decision:* **TRIMMED**. ATLAS rejects scanned PDFs, showing a warning prompt requesting a digital text PDF layout.

---
