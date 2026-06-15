# ATLAS MVP: Technical Implementation Blueprint

This document defines the technical implementation blueprint for the Minimum Viable Product (MVP) of **ATLAS**, an AI-powered job acquisition platform. 

This blueprint translates our 10-repository technical audit into concrete, sequential engineering instructions. It defines exactly what is in scope, what is out of scope, the database schemas, the API contracts, the system boundaries, and the step-by-step build order.

---

# 1. Product Definition

### What ATLAS Is
ATLAS is an AI-powered job acquisition workspace designed to automate the initial stages of a candidate's job hunt. It ingests crowdsourced entry-level tech roles from Simplify, matches them semantically against a candidate's resume, grades the fit, identifies skill gaps, and dynamically generates tailored resumes tailored to the job's Applicant Tracking System (ATS) requirements.

### What ATLAS Is Not
ATLAS is **not** a public general-purpose job board (like Indeed or Google Jobs). It is not an aggregator of unverified, stale links. It is not an email newsletter, and for the MVP, it is **not** a fully autonomous browser bot that logs into candidate accounts.

### Job Ingestion Scope (MVP vs. Future)
To quickly validate the product without introducing integration bottlenecks, the scope of job ingestion is split as follows:
* **Primary (MVP):**
  - Simplify Internships
  - Simplify New Grad
* **Future:**
  - Greenhouse direct ingestion
  - Lever direct ingestion
  - Ashby direct ingestion

*Reason for MVP Exclusion:* Simplify already contains jobs aggregated from many ATS systems (Greenhouse, Lever, Ashby, etc.). Adding direct ATS ingestion at the MVP stage immediately introduces deduplication issues, schema normalization complexity, rate limit handling, ATS selector changes, and more bugs, none of which are required to validate the core value proposition.

### Target Users
* **Entry-Level Engineers & Tech Candidates:** New grads, junior SWEs, PMs, and data analysts searching for internships and entry-level positions.
* **ATS-Focused Candidates:** Applicants targeting companies using standard Greenhouse, Lever, or Ashby job boards who need tailored resume documents to pass initial screening.

### Core Value Proposition
The job hunt is highly fragmented. Standard job search engines provide low-quality recommendations, and candidates spend hours manually tailoring resumes for Greenhouse or Lever forms. ATLAS parses a resume, scrapes clean raw job lists, scores candidate compatibility locally, identifies missing skills, and writes target resumes automatically.

### MVP Success Criteria
1. **Resume Processing:** A candidate uploads a PDF resume and receives a structured profile and vector embedding within 15 seconds.
2. **Clean Job Ingestion:** The background scheduler pulls, deduplicates, embeds, and normalizes 1,000+ positions from Simplify listing feeds.
3. **Semantic Relevance:** Candidates receive a ranked list of jobs where the Top 20 scores represent a logical fit for their experience levels, powered by cached database embeddings.
4. **Automated ATS Tailoring:** The system identifies if a job's application URL targets Greenhouse, Lever, or Ashby with high confidence (represented by `atsConfidence >= 0.85`), and if candidate compatibility is low, generates a tailored resume PDF that matches the target JD.
5. **No Visual Compromise:** The premium Next.js client shell (custom cursors, GSAP animations, WebGL canvas) runs without mock bypass layers.

---

# 2. MVP Scope

The MVP is strictly limited to features that establish the core resume-to-job matching loop.

| Feature | Why It Exists | User Benefit | Inputs | Outputs | Dependencies |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Authentication** | Secure candidate data. | Candidates have isolated profiles, resumes, and Kanban boards. | Auth token. | Clerk user ID. | **Clerk** |
| **Resume Extraction** | Read raw candidate profile data. | Candidates don't have to fill out profiles manually. | PDF file stream. | Structured Markdown text. | **Microsoft MarkItDown** |
| **Profile Structuring** | Convert raw text into typed candidate properties and compute embeddings once. | Candidate data becomes structured, embedded, and database-queryable. | Markdown text. | Pydantic JSON schema + 384-dimensional float vector. | **FastAPI + LLM + sentence-transformers** |
| **Job Ingestion** | Compile active tech roles. | Candidates browse a verified database updated every 6 hours, pre-embedded for instant matching. | Raw Simplify JSON (Internships & New Grad). | Convex `jobs` table records (including normalized tags, embeddings, and ATS platform classifications). | **FastAPI + Convex Client** |
| **Semantic Matching** | Fast ranking of job matches. | Candidates immediately identify roles matching their skills, calculated on pre-saved vectors. | User profile embedding + Job embeddings. | Float similarity score (0.0 to 1.0). | **FastAPI + Cosine Matrix Scoring** |
| **Match Analysis** | Explains why a job is matching. | Candidates see reasons and missing skills before applying. | Candidate profile + Job text. | Fit reasons, missing skills, difficulty. | **FastAPI + LLM** |
| **ATS Resume Tailoring** | Optimize resume for target ATS. | Passes initial ATS keyword screenings with grounded modifications. | Original profile + Job description. | Tailored Resume PDF file. | **FastAPI + ReportLab** |
| **Job Saving** | Job bookmarking. | Candidates curate a list of target roles. | `jobId`. | Saved job ID link. | **Convex Mutations** |
| **Manual Kanban Tracker** | Tracks application pipeline. | Candidates track status steps (Applied -> Viewed -> Interview -> Offered -> Rejected). | `applicationId`, Status string. | Updated Kanban state. | **Convex Mutations + dnd-kit** |

### Explicitly OUT OF SCOPE for MVP
* **Direct ATS Job Ingestion:** Scraping or crawling individual Greenhouse, Lever, and Ashby lists is deferred (Simplify already aggregates these; direct ingestion introduces duplication and rate limits).
* **Gmail OAuth Sync:** Auto-syncing status metrics via email notifications is deferred.
* **Browser Automation (Auto-Applying):** Launching Playwright MCP or Selenium bots is deferred.
* **Email Alerts & Digests:** Automated daily newsletters are deferred.
* **Interactive Mock Interviews:** AI audio mock rooms are deferred.
* **Interactive Resume Builder:** A frontend drag-and-drop resume text editor is deferred.

---

# 3. User Flows

### 1. New User Onboarding
1. User visits `/` and clicks **Get Started**.
2. Clerk handles OAuth sign-in / registration redirect.
3. User is authenticated and redirected to `/dashboard`.
4. Layout detects if the user has a profile in Convex; since none is found, it shows the **Upload Resume** modal.

### 2. Resume Upload & Structuring (Embedding Storage Flow)
```
Resume Uploaded
↓
Generate Embedding Once
↓
Store in Convex `candidate_profiles` (embedding field)
↓
Reuse Forever (avoid generating embeddings every match run)
```
1. User drops a PDF resume into the dropzone.
2. Next.js triggers `POST /api/resume/upload` sending the raw file stream.
3. FastAPI writes the file to a temporary location.
4. FastAPI invokes `parser.py` using **MarkItDown** to extract Markdown.
5. Markdown text is sent to the LLM to map sections into a structured JSON schema.
6. The date regex runs to patch any year-only dates with month precision.
7. FastAPI generates a **384-dimensional candidate embedding vector** from the parsed resume text exactly once.
8. The structured JSON profile and candidate embedding are saved to Convex under `candidate_profiles` to be reused for future match calculations.

### 3. Job Ingestion Pipeline (Simplify Only + Embedding Storage)
```
Simplify Feed Ingested
↓
Normalize Markdown Description
↓
Generate Embedding Once
↓
Store in Convex `jobs` (embedding field)
↓
Reuse Forever (avoid generating embeddings during match calculations)
```
1. Background cron scheduler in FastAPI wakes up every 6 hours.
2. Ingests raw JSON lists from Simplify Internships and New Grad dev branches.
3. Normalizer cleans HTML descriptions and runs `detect_ats_platform` on job apply URLs.
4. Identifies if the apply URL links to `greenhouse.io`, `lever.co`, or `ashbyhq.com`, parsing their platform type, company slug, and **assigning an ATS Confidence score** (0.0 to 1.0) because URL patterns can be cloaked or highly customized.
5. FastAPI generates a **384-dimensional job description embedding vector** for each new job exactly once.
6. Deduplicates listings and upserts jobs (with their embeddings, ATS platform, slug, and confidence details) to Convex `jobs` table.

### 4. Job Matching & Grading (Instant Cosine Matrix)
1. Upon successful profile creation, Next.js calls `POST /api/matching/run`.
2. FastAPI pulls all active jobs from Convex, including their **pre-stored embeddings**, and the candidate's active profile embedding.
3. Performs a fast batch matrix dot-product cosine similarity between the **stored candidate embedding** and **stored job embeddings** (takes <100ms; zero embedding generation runtime overhead).
4. Grabs the top 100 matching jobs.
5. For the top 30 jobs, calls a fast LLM to enrich the match with fit reasons, missing skills, and difficulty grades.
6. Saves the ranked scores to Convex `job_matches` table.

### 5. Results & Custom ATS Tailoring
1. User visits `/dashboard/results` and views the ranked listings.
2. User filters by company tier, difficulty, and score.
3. User clicks on a job card. The system checks if the job's `atsPlatform` has high confidence (e.g. `atsConfidence >= 0.85`).
4. If candidate match score is below 80% (or on-demand), user clicks **Tailor Resume**.
5. Client hits `POST /api/resume/tailor` passing the `jobId`.
6. FastAPI fetches the job description and original candidate profile.
7. LLM runs a diff-grounded refinement loop to tailor skills and project descriptions for the specific JD.
8. The backend diff verifier ensures the LLM did not fabricate company names, years, or metrics.
9. ReportLab compiles the tailored resume text into an A4 PDF.
10. Saves the PDF file and inserts the new tailored resume record to Convex, returning the download link.

### 6. Application Tracker Flow
1. User clicks **Apply** on a job card.
2. Visual modal prompts user to complete the application on the company's ATS portal.
3. User clicks the external redirect link. Convex creates an application record under state `"applied"`.
4. User navigates to `/dashboard/tracker` to view their Kanban board.
5. User drags a card from the **Applied** column to the **Interview** column.
6. Next.js triggers the Convex mutation `applications:updateStatus` to save the state.

---

# 4. System Architecture

```
┌────────────────────────────────────────────────────────┐
│                   Next.js 15 Client                    │
│  - Authenticates sessions using Clerk.                 │
│  - Renders visual views (landing, matches, Kanban).   │
│  - Submits file streams directly to FastAPI.           │
│  - Connects to Convex using WebSocket hooks.           │
└──────────────────────────┬─────────────────────────────┘
                           │
             Reads/Writes  │  Proxy API Calls
              via Websocket│  (/api/*)
                           ▼
┌────────────────────────────────────────────────────────┐
│                   Convex Database                      │
│  - Acts as the single source of truth for app state.   │
│  - Stores pre-computed user and job embedding vectors. │
│  - Real-time reactive data engine.                     │
└──────────────────────────▲─────────────────────────────┘
                           │
             Convex Client │ Mutations
             (HTTP Client) │ & Queries
                           ▼
┌────────────────────────────────────────────────────────┐
│                   FastAPI Backend                      │
│  - Stateless worker pipeline.                          │
│  - Microsoft MarkItDown PDF processing.                │
│  - Computes embeddings ONCE (during upload/ingest).    │
│  - Performs fast vector cosine scoring (free).         │
│  - Grounded resume tailoring & ReportLab compilers.    │
│  - Background cron scheduler for job ingestion.        │
└────────────────────────────────────────────────────────┘
```

### System Boundaries

#### Frontend (Next.js) Responsibilities:
* Renders the interactive visual interface.
* Manages candidate auth context using Clerk tokens.
* Handles file drop uploads.
* Queries and triggers mutations on Convex.
* Communicates with FastAPI through proxy paths (`/api/*`).

#### Database (Convex) Responsibilities:
* Stores relational structures (users, candidate profiles, jobs, matches, saved lists, applications).
* Caches structured candidate profiles and pre-computed embedding vectors.
* Serves reactive hooks to real-time sync the client board UI.

#### Backend (FastAPI) Responsibilities:
* Converts candidate PDFs to markdown text (Microsoft `MarkItDown`).
* Maps resume details to structured JSON models.
* Generates embedding vectors **once** during resume upload and job ingestion.
* Performs fast, keyless matrix calculations comparing pre-computed job and candidate vectors.
* Performs grounded resume tailoring and generates ReportLab PDF documents.
* Automatically crawls Simplify CDN listings on a 6-hour cron cycle.

#### Data Ownership:
* **Convex** owns all persistent workspace state (user accounts, matching scores, active profile fields, pre-computed embedding vectors, applications).
* **FastAPI** holds no database connection and acts as a stateless CPU execution engine.

---

# 5. Database Design (Convex Schema)

Create [convex/schema.ts](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/ATLAS-Jobs-main/convex/schema.ts) using the following configuration.

```typescript
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Candidate account record
  users: defineTable({
    clerkId: v.string(),       // Clerk ID reference
    email: v.string(),         // Candidate email
    name: v.string(),          // Candidate display name
    createdAt: v.float(),
  })
  .index("by_clerkId", ["clerkId"])
  .index("by_email", ["email"]),

  // Resume document files
  resumes: defineTable({
    userId: v.id("users"),
    fileName: v.string(),      // "resume_standard.pdf"
    rawText: v.string(),       // Markdown parsed text
    fileUrl: v.optional(v.string()), // Convex file storage URL
    isTailored: v.boolean(),   // True if generated for a specific job match
    jobId: v.optional(v.id("jobs")), // Linked job if tailored
    createdAt: v.float(),
  })
  .index("by_userId", ["userId"]),

  // Candidate structured profiles
  candidate_profiles: defineTable({
    userId: v.id("users"),
    resumeId: v.id("resumes"), // Active resume reference
    summary: v.string(),
    experienceYears: v.float(),
    skills: v.array(v.string()),
    embedding: v.array(v.float()), // 384-dimensional vector (MiniLM) generated ONCE on upload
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

  // Normalized job database (Simplify Ingestion Only)
  jobs: defineTable({
    externalId: v.string(),    // Unique Simplify ID or URL hash
    source: v.string(),        // "Simplify"
    title: v.string(),
    company: v.string(),
    location: v.string(),      // "Remote", "New York, NY"
    url: v.string(),           // External application link
    active: v.boolean(),       // Staleness status flag
    description: v.string(),   // Clean raw description text
    embedding: v.array(v.float()), // 384-dimensional vector calculated ONCE on ingestion
    terms: v.array(v.string()), // ["Summer 2026", "Fall 2025"]
    atsPlatform: v.optional(v.string()),  // "greenhouse", "lever", "ashby"
    atsSlug: v.optional(v.string()),      // Company ATS board slug
    atsConfidence: v.optional(v.float()), // URL parser score (0.0 to 1.0)
    datePosted: v.float(),
  })
  .index("by_externalId", ["externalId"])
  .index("by_active", ["active"]),

### Example Job Record (with ATS Platform & Confidence Attributes)
```json
{
  "externalId": "simplify-figma-swe-intern",
  "source": "Simplify",
  "title": "Software Engineering Intern",
  "company": "Figma",
  "location": "San Francisco, CA (Hybrid)",
  "url": "https://boards.greenhouse.io/figma/jobs/4929281004",
  "active": true,
  "description": "Figma is looking for a Software Engineering Intern...",
  "embedding": [0.0125, -0.0458, 0.0891, "..."],
  "terms": ["Summer 2026"],
  "atsPlatform": "greenhouse",
  "atsSlug": "figma",
  "atsConfidence": 0.98,
  "datePosted": 1718400000.0
}
```
*Note on `atsConfidence`:* URL detection can be messy due to custom domains, redirection chains, or non-standard paths. Storing a confidence score allows the client or downstream workers to verify if they should attempt automated tailoring.

  // Generated job scoring list
  job_matches: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    matchScore: v.float(),     // 0.0 to 1.0
    fitReasons: v.array(v.string()),
    missingSkills: v.array(v.string()),
    difficulty: v.string(),    // "easy", "medium", "hard", "very_hard"
    tailoredResumeId: v.optional(v.id("resumes")), // Linked customized resume
    createdAt: v.float(),
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_score", ["userId", "matchScore"]),

  // Candidate bookmarked jobs
  saved_jobs: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    createdAt: v.float(),
  })
  .index("by_userId", ["userId"])
  .index("by_userId_jobId", ["userId", "jobId"]),

  // Kanban application records
  applications: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    status: v.string(),        // "applied", "viewed", "interview", "offered", "rejected"
    coverLetter: v.optional(v.string()),
    appliedAt: v.float(),
  })
  .index("by_userId", ["userId"])
  .index("by_jobId", ["jobId"])
  .index("by_userId_status", ["userId", "status"]),
});
```

---

# 6. API Design (FastAPI Service)

FastAPI acts as a stateless, sidecar service proxied through Next.js at `/api/*`.

### 1. Resume Parser & Embedder
* **Route:** `/api/resume/upload`
* **Method:** `POST`
* **Request Payload (Multipart Form Data):**
  * `file`: Binary file stream (PDF/docx)
  * `userId`: String (Clerk user ID)
* **Response Payload (JSON):**
  ```json
  {
    "raw_text": "Markdown extracted resume string...",
    "embedding": [0.0125, -0.0458, 0.0891, "..."],
    "profile": {
      "summary": "Full Stack Developer...",
      "experienceYears": 3.0,
      "skills": ["React", "Python", "SQL"],
      "education": [
        {
          "institution": "University of CS",
          "degree": "BS",
          "fieldOfStudy": "Computer Science",
          "years": "2020 - 2024"
        }
      ],
      "projects": [
        {
          "name": "Project A",
          "description": "Built telemetry APIs...",
          "technologies": ["FastAPI", "Docker"]
        }
      ]
    }
  }
  ```
* **Purpose:** Uses Microsoft MarkItDown to extract document text, structures the layout via LLM, generates the candidate's vector embedding embedding once, and returns the entire schema payload to Next.js (which writes it to Convex).

### 2. Job Embedder (Internal Pipeline Helper)
* **Route:** `/api/pipeline/embed`
* **Method:** `POST`
* **Request Payload (JSON):**
  ```json
  {
    "description": "Clean job description text..."
  }
  ```
* **Response Payload (JSON):**
  ```json
  {
    "embedding": [0.0034, -0.0112, 0.0574, "..."]
  }
  ```
* **Purpose:** Submodule helper invoked by the background scheduler to pre-compute vector embeddings for incoming jobs before they are upserted into Convex.

### 3. Score Matcher
* **Route:** `/api/matching/run`
* **Method:** `POST`
* **Request Payload (JSON):**
  ```json
  {
    "userId": "user_2hK8...",
    "profile": {
      "skills": ["React", "Python"],
      "summary": "Developer...",
      "experienceYears": 3.0
    },
    "profileEmbedding": [0.0125, -0.0458, "..."],
    "jobs": [
      {
        "id": "job_3jX9...",
        "embedding": [0.0034, -0.0112, "..."]
      }
    ]
  }
  ```
* **Response Payload (JSON):**
  ```json
  {
    "status": "success",
    "matches": [
      {
        "jobId": "job_3jX9...",
        "score": 0.845
      }
    ]
  }
  ```
* **Purpose:** Takes the cached profile embedding and a batch of job listings with their pre-saved embeddings, performs a dot-product vector matrix calculation, selects the top 100 matching list, runs LLM match details evaluations on the top 30, and returns the values for Convex updates.

### 4. Resume Customizer (ATS Grounded Tailor)
* **Route:** `/api/resume/tailor`
* **Method:** `POST`
* **Request Payload (JSON):**
  ```json
  {
    "userId": "user_2hK8...",
    "jobId": "job_3jX9...",
    "profile": {
      "summary": "React Developer...",
      "skills": ["React", "JavaScript"]
    },
    "jobDescription": "Looking for a Frontend React Engineer with experience in Tailwind..."
  }
  ```
* **Response Payload (JSON):**
  ```json
  {
    "tailoredResumeId": "resume_9xK2...",
    "pdfUrl": "https://storage.convex.dev/resumes/resume_tailored_9xK2.pdf",
    "changes": [
      {
        "path": "additional.technicalSkills",
        "action": "add_skill",
        "value": "Tailwind",
        "reason": "Explicitly requested in job description"
      }
    ]
  }
  ```
* **Purpose:** Runs grounded LLM diffs to inject key job keywords into candidate project bullets and skills. Rejects edits that alter companies, graduation dates, or fabricate metrics. Emits a compiled A4 PDF via ReportLab and writes the file URL back to Convex.

---

# 7. Repository Reuse Plan

We will systematically extract components from target folders, classifying our actions into four categories:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                                REUSE                                    │
│  - Resume-Matcher-main: parser.py (MarkItDown), improver.py (Diffs).   │
├─────────────────────────────────────────────────────────────────────────┤
│                                ADAPT                                    │
│  - ATLAS-Jobs-main: UI pages, layouts, GSAP files, canvas widgets.      │
│  - jobsync-main: prisma configurations -> port schemas into Convex.     │
├─────────────────────────────────────────────────────────────────────────┤
│                           REFERENCE ONLY                                │
│  - Summer2026-Internships-dev: Schema properties for job normalization. │
│  - internship-scraper-main: HTML parent pointer normalization.          │
├─────────────────────────────────────────────────────────────────────────┤
│                               IGNORE                                    │
│  - auto-apply-bot-main: Playwright MCP, CAPTCHA bypass, recruiter message.│
│  - Auto_Jobs_Applier_AIHawk-main: Selenium engines (Banned risk).      │
│  - JobSpy-main: Glassdoor/Indeed scrapers.                              │
│  - jobseeker-analytics-main: Gmail API sync.                            │
└─────────────────────────────────────────────────────────────────────────┘
```

### 1. ATLAS-Jobs-main (Frontend Base)
* **Action:** **Adapt**.
* **Extraction details:** Preserve the entire visual client folder structure, GSAP page stagger animations, custom cursors, floating dock, and WebGL canvases. Modify `tsconfig.json` to delete paths routing to `./src/mocks/*` so standard Convex/Clerk react packages are loaded in production.

### 2. Resume-Matcher-main (Resume Intelligence)
* **Action:** **Reuse & Adapt**.
* **Extraction details:** Copy [parser.py](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/Resume-Matcher-main/Resume-Matcher-main/apps/backend/app/services/parser.py) (uses Microsoft MarkItDown for parsing and date month restoration regex) and [improver.py](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/Resume-Matcher-main/Resume-Matcher-main/apps/backend/app/services/improver.py) (the anti-fabrication diff applier). Wrap them into our stateless FastAPI endpoints.

### 3. auto-apply-bot-main (Browser Agent)
* **Action:** **Ignore for MVP**.
* **Reason:** Playwright browser automation, Telegram CAPTCHAs, and recruiter outreach messaging are deferred to V2.

### 4. Auto_Jobs_Applier_AIHawk-main (Selenium Bot)
* **Action:** **Ignore for MVP**.
* **Reason:** Selenium Easy Apply bot automation is out of scope and introduces high account ban risks.

### 5. JobSpy-main (Scraping Library)
* **Action:** **Ignore for MVP**.
* **Reason:** Scraping general job boards (Indeed, Glassdoor) is out of scope.

### 6. jobsync-main (Prisma Tracker)
* **Action:** **Reference Only**.
* **Extraction details:** Port the database layout (User, Resume, Job, JobMatches, Applications, SavedJobs) from the Prisma schema into `convex/schema.ts`. Reference the Vercel AI SDK structure for Zod match grading prompts.

### 7. jobseeker-analytics-main (Gmail API Parser)
* **Action:** **Ignore for MVP**.
* **Reason:** Background Gmail OAuth inbox syncing is out of scope for the MVP.

### 8. Summer2026-Internships-dev (Simplify List CLI)
* **Action:** **Reference Only**.
* **Extraction details:** Extract the Simplify listing schema validations (`company_name`, `title`, `url`, `locations`) and use them to shape the FastAPI ingestion loaders.

### 9. New-Grad-Positions-dev (Simplify Data)
* **Action:** **Reference Only**.
* **Extraction details:** Target data source branch urls only.

### 10. internship-scraper-main (HTML Parser)
* **Action:** **Reference Only**.
* **Extraction details:** Extract the parent-child line parser rules (`↳` indicators in table lists) to handle nested company names when reading markdown feeds.

---

# 8. Build Order

The MVP construction will progress through six sequential phases.

```
                  ┌──────────────────────────────┐
                  │ Phase 1: Foundation          │
                  │ - Clerk, Convex DB, Next,    │
                  │   FastAPI, CORS, /health.    │
                  └──────────────┬───────────────┘
                                 ▼
                  ┌──────────────────────────────┐
                  │ Phase 2: Resume Intel        │
                  │ - PDF uploads, MarkItDown,   │
                  │   Pydantic structure, Month, │
                  │   Generate & Store Vectors.  │
                  └──────────────┬───────────────┘
                                 ▼
                  ┌──────────────────────────────┐
                  │ Phase 3: Job Ingestion       │
                  │ - Simplify lists GET crons,  │
                  │   ATS slug & Confidence calculations,  │
                  │   Pre-calculate Job Vectors. │
                  └──────────────┬───────────────┘
                                 ▼
                  ┌──────────────────────────────┐
                  │ Phase 4: Matching Engine     │
                  │ - Database vectors query,    │
                  │   Instant Cosine Similarity, │
                  │   Top 30 LLM Match Analysis. │
                  └──────────────┬───────────────┘
                                 ▼
                  ┌──────────────────────────────┐
                  │ Phase 5: Results & Tailoring │
                  │ - Filters, score layout,     │
                  │   diffs, ReportLab PDFs.     │
                  └──────────────┬───────────────┘
                                 ▼
                  ┌──────────────────────────────┐
                  │ Phase 6: Kanban Tracker      │
                  │ - dnd-kit column movements,  │
                  │   Convex mutations.          │
                  └──────────────────────────────┘
```

---

## Phase 1: Foundation

### Goals
Establish Next.js frontend shell connected to Convex/Clerk, paired with a stateless FastAPI backend.

### Files
* `frontend/tsconfig.json` (Delete mock path routes)
* `frontend/convex/schema.ts` (Implement the table schemas)
* `backend/app/main.py` (FastAPI app setup, CORS origins)
* `backend/app/config.py` (Pydantic Settings models)

### APIs
* `GET /health` -> Returns JSON `{"status": "ok"}`

### Database changes
* Initialize Convex schema with tables: `users`, `resumes`, `candidate_profiles`, `jobs`, `job_matches`, `saved_jobs`, `applications`.

### Definition of Done
FastAPI running locally returns status ok on `/health`. Next.js compiles, Clerk protects dashboard routes, and `npx convex dev` connects without typescript compile errors.

---

## Phase 2: Resume Intelligence

### Goals
Extract, structure, and calculate embeddings for candidate profile text from uploaded PDF resumes.

### Files
* `backend/app/resume/parser.py` (Microsoft MarkItDown PDF processing)
* `backend/app/resume/extractor.py` (Structured Pydantic JSON extraction prompt)
* `backend/app/matching/embedder.py` (sentence-transformers generator)
* `backend/app/resume/router.py` (Router exposing the upload POST endpoint)

### Components
* `frontend/src/app/dashboard/upload/page.tsx` (Remove mocks, wire to `POST /api/resume/upload`)

### APIs
* `POST /api/resume/upload` -> Accepts PDF, returns structured candidate JSON data + 384-dimensional float vector.

### Database changes
* Insert new entry to `resumes` and `candidate_profiles` (including the `embedding` float array) tables.

### Definition of Done
Uploading a PDF resume parses text, structures education/skills/projects, computes its vector embedding once, and saves both under the user's Convex profile.

---

## Phase 3: Job Ingestion

### Goals
Download, normalize, pre-embed, and save tech roles from Simplify listing repositories.

### Files
* `backend/app/pipeline/simplify.py` (Downloads dev listings.json files)
* `backend/app/pipeline/normalizer.py` (Cleans job strings, handles `↳` parent indicators, runs `detect_ats_platform`, and evaluates `atsConfidence`)
* `backend/app/pipeline/scheduler.py` (Runs pipeline + embeds new jobs on a 6-hour cron loop)

### APIs
* `POST /api/pipeline/ingest` (Allows manual triggers of the job feed ingestion)

### Database changes
* Ingests Simplify records (with pre-computed descriptions `embedding` and `atsConfidence` values) into Convex `jobs` table.

### Definition of Done
FastAPI cron downloads the Simplify lists, validates schemas, determines if URLs target Greenhouse, Lever, or Ashby, calculates `atsConfidence` scores, pre-computes description embeddings, and upserts everything to Convex.

---

## Phase 4: Matching Engine

### Goals
Generate semantic matches using stored database vectors and evaluate match grades.

### Files
* `backend/app/matching/scorer.py` (Instant matrix dot-product calculations)
* `backend/app/matching/router.py` (Router triggers match updates)

### APIs
* `POST /api/matching/run` -> Performs similarity calculations on stored vectors, writes top 100 matches to Convex.

### Database changes
* Deletes old matches and populates `job_matches` table with scores.

### Definition of Done
FastAPI pulls stored embeddings from Convex, computes dot-product scores instantly in memory (zero on-demand vector generation cost), identifies the top 100 matches, runs LLM analysis on the top 30 (fit reasons, missing skills, difficulty), and updates Convex.

---

## Phase 5: Results & Tailoring

### Goals
Render ranked matches, check target ATS platforms, and generate tailored resumes.

### Files
* `backend/app/resume/tailor.py` (Diff verifier & ReportLab PDF compiler)
* `frontend/src/app/dashboard/results/page.tsx` (Connect filters and MatchScoreRing to Convex queries)

### Components
* `frontend/src/components/jobs/JobCard.tsx` (Add **Tailor Resume** action button for high-confidence Greenhouse/Lever/Ashby roles)

### APIs
* `POST /api/resume/tailor` -> Generates custom A4 PDF and returns file URL.

### Database changes
* Write new record to `resumes` (linked to `job_matches` and `jobs`).

### Definition of Done
Results view renders real matching jobs. Clicking **Tailor Resume** generates customized skills/projects sheets in PDF format via ReportLab, verified against credentials fabrication.

---

## Phase 6: Application Tracking

### Goals
Manage saved job listings and manual Kanban board state updates.

### Files
* `frontend/src/app/dashboard/tracker/page.tsx` (Connect board to Convex application mutations)

### Components
* `frontend/src/components/jobs/ApplyModal.tsx` (Create application record in Convex upon external redirection)

### Database changes
* Write mutations on `saved_jobs` (bookmarking) and `applications` (status transitions).

### Definition of Done
Dragging cards across the Kanban column board (Applied -> Viewed -> Interview -> Offered -> Rejected) runs the Convex status mutation and reflects state changes in the database.

---

# 9. Technical Risks

### 1. Vector Model Cold Starts (Render RAM Limits)
* **Risk:** The sentence-transformer model (`all-MiniLM-L6-v2`) requires loading weights into RAM. Running this on Render's free tier can cause memory limits to exceed (512MB RAM cap) and crash the FastAPI container.
* **Mitigation:** Use a lightweight, pre-warmed model instantiation. Since embeddings are computed **once** during upload/ingest, RAM is freed during matching. If memory caps fail, fallback to using lightweight OpenAI embeddings via `litellm`.

### 2. LLM Tailoring Hallucinations
* **Risk:** LLMs are prone to making up achievements (e.g. "Increased revenue by 50% at Google") when refining resumes.
* **Mitigation:** Run the strict diff-based verifier. Reject any LLM edit where the path targets blocked values (company name, graduation date) or if the modified chunk introduces metrics/keywords not grounded in the original resume.

### 3. Simplify Schema Drifts
* **Risk:** Simplify is a crowdsourced list. If they change the keys in `listings.json` (e.g. renaming `company_name` to `company`), the crawler will break.
* **Mitigation:** Wrap the raw JSON fetch inside a try-catch block and use Pydantic `ValidationError` handlers. If the parse fails, log an error, skip the update, and fallback to the cached listings.

### 4. API Gateway Constraints (Rate Limits)
* **Risk:** Mass matching runs will query LLMs for the top 30 evaluations simultaneously, hitting Groq rate limits.
* **Mitigation:** Implement batch limits. Evaluate matches sequentially with tiny timeouts, or prioritize using cheaper models (e.g. `llama-3.1-8b-instant`) for matching assessments.

---

# 10. Launch Readiness Checklist

- [ ] **Auth Enforcement:** Clerk provider wrappers verify JSON Web Tokens (JWT) on all FastAPI endpoint router guards.
- [ ] **Convex Production Schema:** `npx convex deploy` executed successfully, and indices are verified on tables (`users`, `resumes`, `jobs`, `job_matches`, `saved_jobs`, `applications`).
- [ ] **Microsoft MarkItDown Check:** Verify parser successfully processes double-column and single-column PDF templates without character encoding errors.
- [ ] **Date Restoration Sanity:** Months are restored into year-only dates on parsed resumes (verified via unit test mock strings).
- [ ] **Cached Vector Embeddings:** Verify that `candidate_profiles` and `jobs` tables correctly store the float arrays upon upload and ingestion.
- [ ] **Job Ingestion Scheduler:** FastAPI APScheduler verified running in background, successfully ingesting roles from Simplify feeds.
- [ ] **ATS Platform & Confidence Classification:** Jobs containing greenhouse/lever/ashby paths correctly calculate `atsPlatform`, `atsSlug`, and `atsConfidence` scores.
- [ ] **Dot-Product Similarity Matching:** Cosine score matrix compiles and ranks jobs instantly using stored database vectors.
- [ ] **Strict Diff Verification:** Verify that resume tailoring attempts to edit company names or graduation years are caught and rejected by the diff applier.
- [ ] **ReportLab PDF Outputs:** Verify generated PDFs are formatted correctly, stay within A4 page bounds, and avoid font-missing errors.
- [ ] **Kanban Dnd Testing:** Kanban board card movements correctly trigger database status mutations.
- [ ] **Mock Environment Cleanup:** `tsconfig.json` path overrides targeting local storage mocks are deleted, and client files compile.
