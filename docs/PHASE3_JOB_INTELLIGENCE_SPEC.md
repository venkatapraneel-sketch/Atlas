# Phase 3: Job Intelligence & Ingestion Specification

This document defines the technical and product implementation specification for **Phase 3: Job Intelligence & Ingestion** of ATLAS. It serves as the approved blueprint for collecting, normalizing, validating, deduplicating, storing, and browsing job listings from external sources to establish a reliable foundation for future resume-matching phases.

---

## SECTION 1 — PRODUCT DEFINITION

### Purpose of Phase 3
The primary purpose of Phase 3 is to construct a clean, self-updating, high-integrity database of tech jobs. This phase abstracts external data feeds, normalizes heterogeneous schemas, resolves location and platform indicators, strips duplicates, and exposes an administrative dashboard alongside a robust job browser. 

By standardizing incoming job data, Phase 3 provides the clean data layer necessary for downstream AI matching, resume tailoring, and auto-applying stages.

### Success Criteria
Phase 3 is considered successful if and only if:
1. **Automated Synchronization:** Ingestion runs pull listings from primary sources every 6 hours without human intervention.
2. **Reliable ATS Parsing:** High confidence platform flags (`atsPlatform` as `greenhouse`, `lever`, or `ashby`) and target workspace identification identifiers (`atsSlug`) are correctly resolved for >95% of incoming applications.
3. **Deterministic Deduplication:** Reposts, duplicates, and spelling variations of the same role within the same company are consolidated, avoiding database clutter.
4. **Data Quality Integrity:** Non-conforming or corrupted job records (e.g. missing urls, invalid company names) are intercepted and logged without entering the live database.
5. **No AI/Matching Leakage:** Zero match scores, vector calculations (other than placeholders), or AI ranking filters are implemented. The interface functions strictly as a high-performance, filterable job browser.

### Boundaries
* **In-Scope (Acquisition & Storage):**
  * Crawling, parsing, and storing listings from SimplifyJobs datasets.
  * Standardizing job locations, remote status, experience levels, and salaries.
  * Storing and querying historical ingestion runs for debugging.
  * Exposing `/results` (browsing) and `/system` (ingestion logging) UI components.
* **Out-of-Scope (Deferred to Future Phases):**
  * Semantic vector matching, cosine matrix computations, and compatibility score rendering.
  * AI-powered resume matching, ATS profile ranking, or candidate fit analyses.
  * ReportLab tailored resume compilation or cover letter synthesis.
  * Automated job application submission (Playwright MCP or Selenium).
  * Direct synchronization with email services (Gmail API tracking).

### Definition of Done (DoD)
* The specification is reviewed and locked.
* Convex database schema is upgraded with `companies` and `job_ingestion_runs` tables while keeping backwards compatibility.
* FastAPI backend hosts independent, stateless crawler submodules in `backend/app/jobs/`.
* Location, salary, and ATS platform normalizations pass unit test validation suites.
* `/results` and `/system` views compile cleanly on Next.js 16.2.9 without mock overlays.
* Comprehensive E2E tests verify that a complete crawl run successfully populates the database and handles exceptions.

---

## SECTION 2 — DATA SOURCE STRATEGY

### Data Source Matrix Comparison
The table below compares the seven potential job sources evaluated for the ATLAS platform:

| Source | Target Audience | Data Format | Reliability | Update Frequency | Normalization Difficulty | Maintenance Burden |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SimplifyJobs/Summer2026-Internships** | Interns / Entry-Level | JSON / Markdown | High | Continuous (daily) | Low | Low (Single repository CDN) |
| **SimplifyJobs/New-Grad-Positions** | Junior SWE / PMs | JSON / Markdown | High | Continuous (daily) | Low | Low (Single repository CDN) |
| **Greenhouse Board API** | Corporate Applicants | API JSON | Very High | Real-time | Medium | High (Requires per-company board tokens) |
| **Lever Postings API** | Corporate Applicants | API JSON | Very High | Real-time | Medium | High (Requires per-company board tokens) |
| **Ashby Board API** | Corporate Applicants | API JSON | Very High | Real-time | Medium | High (Requires per-company board tokens) |
| **Remotive** | Remote Workers | JSON API | High | Daily | Low | Medium (Broad listings out-of-scope) |
| **Arbeitnow** | European Tech | JSON API | Moderate | Weekly | Medium | Medium (Not entry-level specific) |

### MVP Recommendation
The MVP will **exclusively** ingest from:
1. `SimplifyJobs/Summer2026-Internships` (via the raw dev branch JSON feed)
2. `SimplifyJobs/New-Grad-Positions` (via the raw dev branch JSON feed)

All direct ATS crawler integrations (Greenhouse, Lever, Ashby) and general job API boards (Remotive, Arbeitnow) are **deferred** to V2.

### Justification for SimplifyJobs Only Launch
Ingesting directly from the SimplifyJobs GitHub repositories is sufficient and optimal for the MVP launch because:
* **High Concentration of Targets:** These lists are community-curated, highly active, and strictly focused on internships and entry-level developer roles, directly aligning with the target candidate profiles.
* **Aggregated Reach:** The Simplify listings act as an aggregator. Over 90% of the job links in these lists redirect directly to companies' standard Greenhouse, Lever, or Ashby board pages. 
* **Zero Authentication/Token Discovery Costs:** Public Greenhouse/Lever/Ashby queries require knowing the corporate ID or slug beforehand. Parsing Simplify URLs allows ATLAS to discover these slugs automatically without scanning the Web.
* **Negligible Maintenance Overhead:** Instead of querying 100+ company endpoints, the system calls a single raw GitHub repository endpoint. This prevents rate limits, proxy rotation costs, and breaks from layout changes on target career portals.

---

## SECTION 3 — JOB INGESTION ARCHITECTURE

The ingestion architecture distributes tasks between the stateless FastAPI worker and the persistent Convex database, leveraging Next.js as the administrative interface.

### High-Level System Architecture

```
                               ┌────────────────────────┐
                               │     GitHub Feeds /     │
                               │   External API Feeds   │
                               └───────────┬────────────┘
                                           │
                                           │ HTTPS GET JSON
                                           ▼
                               ┌────────────────────────┐
                               │   FastAPI Ingestor     │
                               │  - Downloads feeds     │
                               │  - Normalizes fields   │
                               │  - Validates schemas   │
                               └───────────┬────────────┘
                                           │
                                           │ HTTPS POST Batch Write
                                           ▼
┌────────────────────────┐     ┌────────────────────────┐
│     Next.js Client     │◄───►│    Convex Database     │
│  - /results (browser)  │     │  - jobs                │
│  - /system (scheduler) │     │  - companies           │
│  - Clerk Auth Token    │     │  - job_ingestion_runs  │
└────────────────────────┘     └────────────────────────┘
```

### Data Flow Diagram

The step-by-step processing of a single job listing:

```
[GitHub API]             [FastAPI Backend]            [Convex Database]            [Next.js Client]
     │                           │                            │                            │
     │◄─── Ingest Trigger ───────┤                            │                            │
     ├─► (Raw JSON Feed Bytes)──►│                            │                            │
     │                           ├─► [Normalize Strings]      │                            │
     │                           ├─► [Parse ATS Slugs]        │                            │
     │                           ├─► [Validate Pydantic]      │                            │
     │                           │                            │                            │
     │                           ├─► [Query Duplicate check]─►│                            │
     │                           │◄─ (Existing Record Match)──┤                            │
     │                           │                            │                            │
     │                           ├─► (Upsert mutations) ─────►│                            │
     │                           │                            ├─► (WebSocket Sync) ───────►│
     │                           │                            │                            ├─► Rerender
```

### Ingestion Sequence Diagram

This sequence detail outlines execution logs, concurrency controls, and transaction saves:

```mermaid
sequenceDiagram
    autonumber
    participant S as Scheduler/Admin
    participant F as FastAPI Ingestion
    participant C as Convex Database
    participant G as GitHub JSON Feeds

    S->>F: Trigger Ingestion (POST /api/pipeline/ingest)
    activate F
    F->>C: Check Concurrency (Query Active Ingestion Runs)
    C-->>F: Concurrency Status (No running executions)
    F->>C: Create Log Record (Mutation: job_ingestion_runs "running")
    C-->>F: Ingestion Run ID (run_id)
    
    F->>G: Fetch Feeds (GET raw listings.json)
    activate G
    G-->>F: Raw JSON Array (Payload containing job items)
    deactivate G

    loop Process Each Job Item
        F->>F: normalize_job() (Clean text, Standardize location/enums)
        F->>F: detect_ats_platform() (Extract platform, slug, confidence)
        F->>F: validate_schema() (Run Pydantic constraints)
        
        alt Schema Validation Passes
            F->>C: Check Duplicate (Query jobs by externalId/Signature)
            C-->>F: Duplicate Status (No duplicate found OR older repost)
            
            alt Is Unique or Repost
                F->>C: Upsert Job & Company (Mutations: jobs, companies)
                C-->>F: Confirm Write
            else Is Duplicate
                F->>F: Log skipped duplicate
            end
        else Validation Fails
            F->>F: Log invalid item & increment skipped counter
        end
    end

    F->>C: Complete Run Log (Mutation: job_ingestion_runs "completed")
    C-->>F: Confirm Ingestion Saved
    F-->>S: Return Ingestion Execution Metrics (jobsFetched, jobsUpserted, etc.)
    deactivate F
```

---

## SECTION 4 — CANONICAL JOB MODEL

The canonical job model defines the unified output generated by normalizers. It ensures every source is stored in an identical format.

### Required Fields
* `externalId` (String): A deterministic unique identifier from the source (e.g. `simplify-2026-swe-intern-google`).
* `source` (String): The original feed source namespace (e.g. `SimplifyJobs/Summer2026-Internships`).
* `title` (String): The cleaned job title (e.g. `Software Engineering Intern`).
* `company` (String): The normalized company name (e.g. `Google`).
* `location` (String): Cleaned city/state string (e.g. `San Francisco, CA`).
* `url` (String): Validated application URL redirecting directly to the ATS.
* `active` (Boolean): Active status flag. Set to `true` on creation.
* `description` (String): Sanitized text contents of the job description.
* `datePosted` (Number): Epoch timestamp (seconds) representing when the role was posted.
* `createdAt` (Number): Epoch timestamp (seconds) of database insertion.
* `updatedAt` (Number): Epoch timestamp (seconds) of the last update run.

### Optional Fields
* `remoteStatus` (String): Remote type classification. Enum values: `"remote"`, `"hybrid"`, `"onsite"`.
* `experienceLevel` (String): Target seniority classification. Enum values: `"intern"`, `"entry"`, `"mid"`, `"senior"`, `"lead"`.
* `employmentType` (String): Nature of hiring agreement. Enum values: `"full-time"`, `"part-time"`, `"internship"`, `"contract"`.
* `atsPlatform` (String): Target platform. Enum values: `"greenhouse"`, `"lever"`, `"ashby"`, `"workday"`, `"other"`.
* `atsSlug` (String): The identifier slug parsed from the application link.
* `atsConfidence` (Number): Real number (0.0 to 1.0) representing the URL parsing success probability.
* `salary` (Object):
  * `min` (Number, Optional): Minimum compensation threshold.
  * `max` (Number, Optional): Maximum compensation threshold.
  * `currency` (String, Optional): ISO 3-letter code (e.g., `"USD"`).
  * `interval` (String, Optional): Enum: `"hourly"`, `"monthly"`, `"yearly"`.

### Validation Rules
1. **URL Format:** URLs must pass regex checks matching `^(https?:\/\/)[^\s$.?#].[^\s]*$`.
2. **Text Sanitization:** Titles and company names must be stripped of whitespace, HTML tags, and trailing punctuation.
3. **Location Mapping:** Locations must resolve to standard city lists or fallback to a standard `"Remote"` status indicator if no city exists.

### Data Ownership
* **Source Feeds:** Owns initial values.
* **FastAPI Backend (Worker):** Owns validation, cleaning, normalization mapping, and structure verification.
* **Convex (Database):** Holds ownership of persistent canonical tables, metadata matching records, and transaction commits.

---

## SECTION 4.5 — FUTURE MATCHING READINESS

To support the rapid addition of semantic scoring, keyword matching, and ATS resume adjustments in future development phases, the schema includes landing pad attributes today. This prevents structural database migrations.

### Schema Fields Ready for Downstream Matching

The job schema includes:

1. **`embedding` (v.array(v.number()))**
   * *Status:* Already in schema, currently initialized as a dummy array `[0.0, ..., 0.0]` of length 384.
   * *Future Role:* In Phase 4, the FastAPI backend will run `sentence-transformers` on descriptions and write the float vector array here. Instant cosine score matrix queries will run directly against this index.
2. **`requiredSkills` (v.optional(v.array(v.string())))**
   * *Status:* Proactively defined as an optional string list.
   * *Future Role:* Enables direct keyword intersect matching. E.g., `["React", "TypeScript"]` comparing candidate skills directly to JD requirements.
3. **`preferredSkills` (v.optional(v.array(v.string())))**
   * *Status:* Proactively defined as an optional string list.
   * *Future Role:* Used to highlight candidate bonus skills in dashboard cards.
4. **`experienceYearsRequired` (v.optional(v.number()))**
   * *Status:* Proactively defined.
   * *Future Role:* Used to filter candidate experience against job requirements (e.g., rejecting mid-level roles if candidate has 0 years of experience).
5. **`educationRequired` (v.optional(v.string()))**
   * *Status:* Proactively defined. Enum values: `"none"`, `"bachelors"`, `"masters"`, `"phd"`.
   * *Future Role:* Allows automated check filters to confirm degree criteria match (e.g., check for B.S. CS).
6. **`companyId` (v.optional(v.id("companies")))**
   * *Status:* Proactively defined.
   * *Future Role:* Links jobs directly to consolidated corporate profiles for cross-role aggregations.

> [!IMPORTANT]
> Phase 3 code MUST NOT implement embedding vector generation, LLM keyword extraction, or similarity matrix scoring. These fields exist solely in the database schema definition to support Phase 4 matching without database upgrades.

---

## SECTION 5 — CONVEX DATABASE DESIGN

The Convex database must support job searching, ingestion status tracking, and company indexing. To prevent schema alterations, the additions are designed to support Phase 1/2 systems.

### Convex Schema Blueprint Update (`convex/schema.ts`)

```typescript
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Users and resumes tables exist here unchanged (Phase 1 & 2 locked)...
  users: defineTable({
    clerkId: v.string(),
    email: v.string(),
    name: v.string(),
    createdAt: v.number(),
  })
  .index("by_clerkId", ["clerkId"]),

  resumes: defineTable({
    userId: v.id("users"),
    fileName: v.string(),
    rawText: v.string(),
    fileStorageId: v.string(),
    isTailored: v.boolean(),
    jobId: v.optional(v.id("jobs")),
    status: v.string(),
    fileFormat: v.string(),
    createdAt: v.number(),
  })
  .index("by_userId", ["userId"]),

  // JOBS TABLE (Phase 3 Updated - Backwards Compatible)
  jobs: defineTable({
    externalId: v.string(),                 // Unique source reference key
    source: v.string(),                     // Ingestion feed origin
    title: v.string(),                      // Cleaned job title
    company: v.string(),                    // Cleaned company text name
    location: v.string(),                   // Cleaned location string
    url: v.string(),                        // Cleaned application redirect URL
    active: v.boolean(),                    // Job staleness indicator
    description: v.string(),                // Clean description text
    embedding: v.optional(v.array(v.number())), // Proactively marked optional; left undefined in Phase 3 until real embeddings are computed in Phase 4 (avoids fake vector noise & migrations)
    terms: v.array(v.string()),             // Terms e.g. ["Summer 2026"]
    datePosted: v.number(),                 // Epoch seconds when posted
    createdAt: v.number(),                  // Ingestion insert timestamp
    updatedAt: v.number(),                  // Ingestion edit timestamp
    
    // Ingestion normalizations (optional in schema to support Phase 2 stubs)
    remoteStatus: v.optional(v.string()),   // "remote" | "hybrid" | "onsite"
    experienceLevel: v.optional(v.string()),// "intern" | "entry" | "mid" | "senior" | "lead"
    employmentType: v.optional(v.string()), // "full-time" | "part-time" | "internship" | "contract"
    atsPlatform: v.optional(v.string()),    // "greenhouse" | "lever" | "ashby" | "workday" | "other"
    atsSlug: v.optional(v.string()),        // Company token extracted from URL
    atsConfidence: v.optional(v.number()),  // Score rating URL parsing (0.0 to 1.0)
    salary: v.optional(
      v.object({
        min: v.optional(v.number()),
        max: v.optional(v.number()),
        currency: v.optional(v.string()),
        interval: v.optional(v.string()),
      })
    ),
    
    // Future Matching Readiness placeholders (optional)
    companyId: v.optional(v.id("companies")),
    requiredSkills: v.optional(v.array(v.string())),
    preferredSkills: v.optional(v.array(v.string())),
    experienceYearsRequired: v.optional(v.number()),
    educationRequired: v.optional(v.string()),
  })
  .index("by_externalId", ["externalId"])
  .index("by_active", ["active"])
  .index("by_company", ["company"])
  .index("by_atsPlatform", ["atsPlatform"])
  .index("by_datePosted", ["datePosted"]),

  // COMPANIES TABLE (Phase 3 New)
  companies: defineTable({
    name: v.string(),                       // Normalized unique company name
    website: v.optional(v.string()),        // Clean corporate portal URL
    logoUrl: v.optional(v.string()),        // Logo asset link
    industry: v.optional(v.string()),       // Corporate category tag
    description: v.optional(v.string()),    // Copied description summary
    atsPlatform: v.optional(v.string()),    // Identified ATS type
    atsSlug: v.optional(v.string()),        // Company identifier for the ATS
    createdAt: v.number(),                  
    updatedAt: v.number(),                  
  })
  .index("by_name", ["name"])
  .index("by_atsSlug", ["atsPlatform", "atsSlug"]),

  // INGESTION RUNS TABLE (Phase 3 New)
  job_ingestion_runs: defineTable({
    source: v.string(),                     // Source file/API namespace
    status: v.string(),                     // "pending" | "running" | "completed" | "failed"
    jobsFetched: v.number(),                // Items retrieved in this stream
    jobsUpserted: v.number(),               // Total records committed
    jobsSkipped: v.number(),                // Total records ignored (duplicates/errors)
    error: v.optional(v.string()),          // Stack error outputs if failed
    startedAt: v.number(),                  // Run trigger epoch
    completedAt: v.optional(v.number()),    // Run completion epoch
  })
  .index("by_status", ["status"])
  .index("by_startedAt", ["startedAt"]),
});
```

### Explanations of Indexes
* **`jobs.by_externalId`:** Enforces fast, O(1) deduplication queries during bulk crawls.
* **`jobs.by_active`:** Retrieves active roles immediately, filtering out closed postings for the results view.
* **`jobs.by_company`:** Supports text queries filtering for specific company listings.
* **`jobs.by_atsPlatform`:** Scans for targets matching high-confidence ATS filters (Greenhouse/Lever/Ashby) for resuming tailoring.
* **`jobs.by_datePosted`:** Enables fast date sorting to display the newest postings first.
* **`companies.by_name`:** Links newly ingested jobs to their parent company entities in real time.
* **`companies.by_atsSlug`:** Queries if a corporate ATS reference signature has already been saved.
* **`job_ingestion_runs.by_status`:** Enforces execution locks to prevent overlapping runs.
* **`job_ingestion_runs.by_startedAt`:** Fetches chronologically sorted logs for display on the `/system` page.

### Relational Database Mappings
```
┌─────────────────┐             ┌─────────────────┐
│    companies    │◄────────────╣      jobs       ║
│  - _id          │             ║  - companyId    ║
│  - name         │             ║  - externalId   ║
└─────────────────┘             ╚═════════════════╝
                                         │
                                         ▼
                                ┌─────────────────┐
                                │   saved_jobs    │
                                │  - jobId        │
                                └─────────────────┘
```

### Query Execution Patterns
1. **List Active Jobs (Paginated):**
   ```typescript
   ctx.db.query("jobs")
     .withIndex("by_active", (q) => q.eq("active", true))
     .order("desc")
     .paginate(paginationOpts);
   ```
2. **Batch Upsert Deduplication Check:**
   ```typescript
   ctx.db.query("jobs")
     .withIndex("by_externalId", (q) => q.eq("externalId", externalId))
     .unique();
   ```
3. **Log Run Concurrency Lock:**
   ```typescript
   ctx.db.query("job_ingestion_runs")
     .withIndex("by_status", (q) => q.eq("status", "running"))
     .first();
   ```

### Large Job Description Storage Strategy (Scaling Optimization)
> [!NOTE]
> Many ATS job description payloads exceed 10KB–30KB of text. Storing descriptions inline inside the main `jobs` table can degrade document read performance and increase database footprint.
> 
> While inline storage in `jobs.description` is sufficient for the SimplifyJobs MVP datasets, the system is designed to support the following optimizations in V2/production scaling:
> 1. **Description Segregation:** Split descriptions into a separate `job_descriptions` table linked by `jobId: v.id("jobs")`, ensuring paginated job browse queries do not fetch heavy description columns.
> 2. **File Storage Offloading:** Save text payloads as `.txt` files in Convex File Storage and reference them via `descriptionStorageId` in the `jobs` table.

---

## SECTION 6 — FASTAPI INGESTION SERVICES

Ingestion logic will reside in a new subfolder in the Python backend: `backend/app/jobs/`.

### Directory Layout
```
backend/app/jobs/
├── __init__.py
├── router.py               # REST API paths for manual triggers and log status queries
├── simplify.py             # Fetching and parsing the SimplifyJobs GitHub listings
├── normalize.py            # Locations cleaning, salary standardization, and ATS detection
├── greenhouse.py           # Interface structures for Greenhouse board API (deferred to V2)
├── lever.py                # Interface structures for Lever API (deferred to V2)
└── ashby.py                # Interface structures for Ashby board API (deferred to V2)
```

### Submodule Responsibilities

#### 1. `router.py`
Exposes the entry routes for crawler control. It validates the request auth tokens (Clerk JWT for administrators) and coordinates execution tasks.
* *Endpoints:*
  * `POST /api/pipeline/ingest` (Manual crawl launch)
  * `GET /api/pipeline/runs` (Paginated run statistics list)
  * `GET /api/pipeline/runs/{run_id}` (Detail logs for a specific ingestion run)
* *Behavior:* Spawns the crawl in an asynchronous task execution queue and returns the run ID immediately.

#### 2. `simplify.py`
Fetches raw payloads from Simplify's dev branch endpoints:
* *Summer 2026 Internships URL:* `https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/listings.json`
* *New Grad Positions URL:* `https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/listings.json`
* *Behavior:* Executes GET HTTP streams, performs parent-child normalizations (resolving sub-listings that point to parents via `↳` symbols in crowdsourced tables), and formats rows into key-value collections.

#### 3. `normalize.py`
Standardizes raw attributes into canonical values.
* *Location Parser:* Parses locations like `"New York, NY (Hybrid)"` into clean location strings (`"New York, NY"`) and assigns the remote status (`"hybrid"`).
* *ATS Platform Finder:* Analyzes URLs (e.g. `https://boards.greenhouse.io/stripe/...`) to flag `atsPlatform` (`"greenhouse"`), extract board slugs (`"stripe"`), and assign `atsConfidence` scores.
* *Salary Normalizer:* Standardizes formats like `"$40 - $60 / hr"` or `"$120,000 / year"` into min/max bounds and intervals.

#### 4. `greenhouse.py`, `lever.py`, `ashby.py` (Architecture Templates)
Defined as abstract driver classes. They implement standard fetch schemas (e.g., mapping corporate job boards) to enforce structural compliance.
* *Methods:* `fetch_jobs(slug: str) -> List[dict]`
* *Status:* Stubbed to return empty lists in the MVP; acts as an architectural template for direct board scraping in future phases.

---

## SECTION 7 — DEDUPLICATION STRATEGY

To keep the jobs database accurate, Phase 3 implements strict, deterministic deduplication rules. These resolve same-job reposts, company variations, and URL query parameter drift.

```
Incoming Ingestion Stream
       │
       ▼
[Strip URL Trackers]  ──►  Clean: "https://boards.greenhouse.io/figma/jobs/123"
       │
       ▼
[ExternalId Match]   ──►  If Match: Update datePosted & status. Do not duplicate.
       │
       ▼
[Signature Match]    ──►  Hash: company_slug + title_slug + location_slug
                          If Signature Match: Check datePosted.
                          - Diff < 7 days: Update existing entry (datePosted).
                          - Diff >= 7 days: Mark old inactive, insert new.
```

### Deduplication Protocols

#### 1. Application URL Canonicalization
Query string tokens (e.g. `?utm_source=simplify`, `?gh_jid=...`, `?ref=...`) and trailing slashes are stripped.
* *Target Input:* `https://boards.greenhouse.io/figma/jobs/40192?utm_source=simplifyJobs&ref=dev#section-1`
* *Cleaned Output:* `https://boards.greenhouse.io/figma/jobs/40192`

#### 2. First-Class Signature Deduplication (Signature Matching)
To avoid reliance on unstable external source IDs (which change if a feed schema modifies or if a different source is integrated), the pipeline treats the composite job signature as the **primary deduplication and identification mechanism**.
* *Composite Signature Key:* `normalized_company_slug + normalized_title_slug + normalized_location_slug`
* *First-Class Normalization Rules (Early Canonicalization):*
  * **Company Name Cleanse:** Lowercase, remove trailing legal designations, abbreviations, and symbols (e.g., `"Google LLC"`, `"Google Inc."`, `"Google, Inc."`, `"GOOGLE"` all normalize to `"google"`). This prevents fragmented listings and consolidates all roles under clean company entities.
  * **Title Cleanse:** Lowercase, remove trailing seniority, level, or team tags (e.g., `"Software Engineer - Backend"`, `"Backend Software Engineer (L3)"`, `"Junior Backend Developer"` normalize to `"softwareengineerbackend"`).
  * **Location Cleanse:** Standardize to lowercase and strip whitespace (e.g., `"San Francisco, CA (Hybrid)"`, `"SF, CA"`, `"San Francisco"` resolve to `"sanfranciscoca"`).
* *Signature Verification Rules:*
  * Before writing to Convex, the worker queries existing jobs by signature.
  * **If Signature Match & Date posted difference < 7 days:** Treat it as a refresh bump. Update the existing record's `datePosted` and `updatedAt` timestamps. Do not insert a duplicate.
  * **If Signature Match & Date posted difference >= 7 days:** Treat it as a repost. Mark the older database record as inactive (`active: false`) and insert the incoming job as a new active record.

#### 3. Backup External ID Mapping
If no signature match is flagged, the worker checks against the `by_externalId` index to catch secondary duplicate cases (e.g., same job, different URL redirection). If the external ID is found, update the matching record rather than writing a new one.

#### 4. Handling Title & Location Variants
If a job is posted for the same company with minor title variants (e.g., "Software Engineer - Backend" vs. "Backend Software Engineer") in the same city, resolve to a single signature mapping. If locations are listed as `"Multiple Cities"`, create unique records for each main location, linking them via the `externalId` root hash.

---

## SECTION 8 — DATA QUALITY PIPELINE

To prevent corrupt or incomplete records from entering the Convex database, incoming jobs pass through a multi-stage validation, cleaning, and normalization pipeline in FastAPI.

```
       [Raw Data Source]
               │
               ▼
┌──────────────────────────────┐
│       1. VALIDATION          │  --> Fails if title/company/url missing.
└──────────────┬───────────────┘
               ▼
┌──────────────────────────────┐
│       2. CLEANUP             │  --> Strips script/HTML tags, fixes typos.
└──────────────┬───────────────┘
               ▼
┌──────────────────────────────┐
│       3. NORMALIZATION       │  --> Standardizes locations/enums.
└──────────────┬───────────────┘
               ▼
┌──────────────────────────────┐
│    4. MISSING FIELDS         │  --> Applies defaults for missing values.
└──────────────┬───────────────┘
               ▼
┌──────────────────────────────┐
│      5. RELIABILITY          │  --> Calculates source quality score.
└──────────────┬───────────────┘
               ▼
      [Convex Database]
```

### Data Pipeline Stages

#### 1. Schema Validation (Pydantic Layer)
Before processing, raw listings are validated against a strict Pydantic model (`JobIngestSchema`). If validation fails, the job is logged, counted as skipped, and skipped.
* *Required Fields Validation:* Reject the record if `title`, `company`, or `url` is missing or empty.
* *URL Validation:* Reject if the application link is malformed or does not start with HTTP/HTTPS protocols.

#### 2. Text Cleanup & HTML Stripping
Crowdsourced descriptions often contain embedded HTML tags, raw styling scripts, or escape characters.
* *Action:* Run descriptions through a BeautifulSoup sanitization parser. Strip `<script>`, `<style>`, and iframe tags. Convert HTML entities (e.g., `&amp;`, `&lt;`) to plain unicode formatting, and trim excessive whitespace.

#### 3. Standardizing Normalizations
* **Locations:** Map variant location names using a lookup dictionary:
  * `"SF"`, `"San Francisco Bay Area"`, `"San Francisco, California"` -> `"San Francisco, CA"`.
  * If the location text contains keywords like `"Remote"`, `"Work from Home"`, or `"WFH"`, set `remoteStatus` to `"remote"`. If it contains hybrid keywords, set to `"hybrid"`, otherwise `"onsite"`.
* **Experience Level:** Map listings to the experience level enum:
  * Contain `"Intern"`, `"Co-op"` -> `"intern"`.
  * Contain `"Junior"`, `"Entry"`, `"Associate"`, `"New Grad"`, `"L3"` -> `"entry"`.
  * Fallback -> `"entry"` (since Simplify focus is entry-level tech roles).
* **Employment Type:** Map to the employment type enum:
  * If `terms` contains `"Summer 2026"`, `"Fall 2025"`, `"Internship"` -> `"internship"`.
  * Default -> `"full-time"`.

#### 4. Handling Missing Fields
* **Salary:** If salary is missing from the feed, initialize `salary` as `null` (optional). Do not attempt to guess or hallucinate compensation ranges.
* **datePosted:** If a listing lacks a post date, default to the current timestamp.
* **description:** If the description field is empty, attempt a silent fallback fetch of the target apply page to extract meta tags. If that fails, populate with a standard stub: `"Description available on company application page."`

#### 5. Source Reliability Scoring
Maintain ingestion metadata logs. If a source feed starts returning >15% stale URLs (links returning 404/500 errors) or >30% duplicate postings, drop the source's confidence rank. Notify administrators via system warnings on the `/system` page.

---

## SECTION 9 — FRONTEND REQUIREMENTS

The frontend updates are restricted to the job search results browser (`/results`) and the administrative ingestion monitoring page (`/system`).

### `/results` Interface (Job Browser)
A responsive grid for finding and exploring jobs. The interface uses reactively bound query limits to maintain high-performance rendering.

```
┌────────────────────────────────────────────────────────┐
│ [ Search Title or Company... ]        [Filter: Remote] │
├────────────────────────────────────────────────────────┤
│ Active Filters: [ Intern x ] [ Remote x ]  [Clear All] │
├────────────────────────────────────────────────────────┤
│                                                        │
│ ┌──────────────────────────┐  ┌──────────────────────┐ │
│ │ Figma                    │  │ Stripe               │ │
│ │ Software Engineer Intern │  │ New Grad SWE         │ │
│ │ San Francisco, CA        │  │ Remote (US)          │ │
│ │ [Internship] [Hybrid]    │  │ [Full-time] [Remote] │ │
│ │ Ingested: 2 hours ago    │  │ Ingested: 1 day ago  │ │
│ │ [ Greenhouse Platform ]  │  │ [ Lever Platform ]   │ │
│ └──────────────────────────┘  └──────────────────────┘ │
│                                                        │
│ Paginated Page Control:  [ First ]  [ < ]  Page 1  [ > ]│
└────────────────────────────────────────────────────────┘
```

#### 1. Interactive Elements & Layout
* **Search Bar:** Real-time text filter bound to `jobs` query fields (searching company name and job title, debounced by 250ms).
* **Faceted Filter Tags:** Dropdown options for `remoteStatus` (Remote, Hybrid, Onsite), `experienceLevel` (Intern, Entry-Grad), and `atsPlatform` (Greenhouse, Lever, Ashby).
* **Sort Controls:** Sort order selections (Newest posted first, Alphabetical by Company).
* **Paginated Controls:** Standard pagination blocks (Prev/Next page buttons) consuming Convex's paginated cursor outputs.

#### 2. Job Card UI Layout
* Displays company name, corporate logo placeholder, job title, normalized location string, and date posted.
* Renders category tags (e.g. `[Internship]`, `[Remote]`, `[Hybrid]`).
* Displays an identified ATS badge if `atsPlatform` is verified (e.g., `[Greenhouse Platform]`).
* Displays an external "Apply" link redirecting the candidate to the company's application page in a new browser tab.
* **No Match Score:** Match percentage rings or fit score badges are hidden.

#### 3. Empty & Loading States
* **Loading State:** Skeleton card loaders that mimic the grid layout while data is fetching.
* **Empty State:** A clean visual card displaying: `"No jobs found matching your filters. Try clearing some tags."` with a "Reset Filters" action button.

---

### `/system` Interface (Ingestion Monitoring)
A restricted dashboard view for administrators to monitor crawlers, check status codes, and run updates.

```
┌────────────────────────────────────────────────────────┐
│ SYSTEM INGESTION CONTROL PANEL                         │
├────────────────────────────────────────────────────────┤
│ Ingestion Status: [ IDLE ]      [ Run Ingestion Now ]  │
├────────────────────────────────────────────────────────┤
│ HISTORICAL INGESTION RUNS LOGS                         │
│ ┌──────────┬───────────┬─────────┬─────────┬─────────┐ │
│ │ Run Date │ Source    │ Status  │ Fetched │ Created │ │
│ ├──────────┼───────────┼─────────┼─────────┼─────────┤ │
│ │ 06-15-26 │ Simplify  │ SUCCESS │ 1,240   │ 112     │ │
│ │ 06-15-26 │ Simplify  │ FAILED  │ 0       │ 0       │ │
│ └──────────┴───────────┴─────────┴─────────┴─────────┘ │
│ ERROR OUTPUT LOG (Last Run):                           │
│ > HTTP Connection Timeout downloading listings.json    │
└────────────────────────────────────────────────────────┘
```

#### 1. Components
* **Ingestion Action Banner:** Displays the current crawler state (Idle, Fetching, Normalizing, Saving).
* **Manual Trigger Button:** "Run Ingestion Now". Pressing this sends a POST query to the FastAPI worker route `/api/pipeline/ingest` and disables the button during execution.
* **Historical Run Table:** Displays fields from the `job_ingestion_runs` table:
  * Start Time, Source, Status Badge (Green "Success", Yellow "Running", Red "Failed").
  * Total fetched, inserted, and skipped records.
  * Runtime duration (seconds).
* **Error Log Terminal Console:** A styled markdown box displaying stack traces or error descriptions if the last run failed.

---

## SECTION 10 — BACKGROUND PROCESSING

The pipeline relies on background processes to run regular crawls. It tracks these operations using status logs.

### `job_ingestion_runs` Table States
```
               [Trigger event]
                      │
                      ▼
               ┌──────────────┐
               │   pending    │
               └──────┬───────┘
                      ▼
               ┌──────────────┐
               │   running    │
               └──────┬───────┘
                      │
             ┌────────┴────────┐
             ▼                 ▼
      ┌──────────────┐  ┌──────────────┐
      │  completed   │  │    failed    │
      └──────────────┘  └──────────────┘
```

### Ingestion Lifecycle

1. **Scheduling:** The FastAPI scheduler runs a cron job every 6 hours. Alternatively, an administrator can manually trigger a run from the `/system` dashboard page.
2. **Pending Initialization:** FastAPI writes a record to `job_ingestion_runs` with `status: "pending"` and the start time.
3. **Execution Lock Check:** Before proceeding, the worker queries Convex for any runs with `status: "running"`. If an active run is found:
   * Terminate the new request immediately.
   * Write an error log stating `"Skipped. Ingestion run currently executing."` to avoid concurrency collisions.
4. **Transition to Running:** Update the run's status field in Convex to `"running"`.
5. **Fetch and Process:** The worker downloads listings, normalizes fields, checks for duplicates, and upserts jobs and companies to Convex.
6. **Success Transition:** If the crawl finishes without errors:
   * Set status to `"completed"`.
   * Save the execution counts (`jobsFetched`, `jobsUpserted`, `jobsSkipped`).
   * Record the completion timestamp.
7. **Failure Transition (Error Recovery):** If an uncaught HTTP exception, database write timeout, or validation error aborts the run:
   * Catch the exception.
   * Set status to `"failed"`.
   * Save the error details to the log record.
   * Release the execution lock to allow future runs.

---

## SECTION 11 — TESTING STRATEGY

To verify reliability before launching Phase 3, tests are required across all backend services, database migrations, and frontend components.

### Test Suites

#### 1. Unit Testing (Backend FastAPI)
Tests isolated helper functions with mock inputs.
* *Location Normalization:* Verify that strings like `"Austin, TX (Remote)"` or `"SF Bay Area"` map to the correct canonical representations and enums.
* *URL parsing:* Verify Greenhouse/Lever/Ashby detection and ensure tracking query parameters are removed.
* *Pydantic validations:* Verify that records missing required fields (e.g. titles or application links) fail validation and are rejected.

#### 2. Integration Testing (FastAPI to Convex Connection)
Tests interaction boundaries between services.
* *Convex mock writes:* Verify that FastAPI can make successful write requests to Convex mutation endpoints.
* *Concurrency locking:* Trigger two ingestion requests simultaneously. Confirm the second request is blocked and logged as skipped.

#### 3. E2E Ingestion Pipeline Tests
Runs complete workflows using static local JSON files instead of external network calls.
* *Flow:* Mock Simplify listings JSON feed -> Trigger FastAPI pipeline -> Perform normalization checks -> Verify records are successfully written to Convex -> Assert page displays mock results.

#### 4. Failure Recovery Tests
Tests how the system handles network issues and connection drops.
* *Network Failure during Fetch:* Mock a 503 error on the GitHub endpoint. Verify the active run transitions to `"failed"`, logs the error, and does not alter existing database records.
* *Database Timeout during Write:* Simulate a write timeout when saving to Convex. Verify the transaction rolls back, preventing partial or corrupted saves.

### Acceptance Criteria

| Feature Block | Target Check | Pass Metric |
| :--- | :--- | :--- |
| **Normalizer** | ATS Identification | Extracted platforms (Greenhouse, Lever, Ashby) and slug names match manual checks with >95% accuracy. |
| **Deduplicator** | Repost Check | Identical job records ingested in duplicate streams update the existing record's `datePosted` timestamp instead of inserting a new row. |
| **Concurrency** | Lock check | Parallel ingestion runs terminate with `jobsSkipped` increments, preventing duplicate processing. |
| **Results Page** | Reactive sync | Frontend updates dynamically when new items are added to the database. |
| **System logs** | Error logging | Failed crawls save stack traces to the `job_ingestion_runs` table, displaying them in the administrative console. |

---

## SECTION 12 — REPOSITORY REUSE PLAN

We will reuse and adapt code from existing repositories in the workspace to build Phase 3 efficiently.

### Reuse Decisions

#### 1. `ATLAS-Jobs-main` (Frontend Templates)
* **Adapt:** The page layouts and dashboard frames from the visual shell.
* **Action:** Update the static `/results` mock listing routes to consume paginated reactive Convex queries (`jobs:listActive`). Update `/system` layout designs to bind to database tables (`job_ingestion_runs`).

#### 2. `jobsync-main` (Scheduling and Schema Patterns)
* **Adapt:** Prisma schema designs and normalizer patterns.
* **Action:** Convert the Prisma database relationships for `Job` and `Company` into Convex TypeScript schema tables. Port the normalizer logic structure (`mapper.ts`) to FastAPI.

#### 3. `internship-scraper-main` (Parsing and Scraper Scripts)
* **Adapt:** Scraping helpers and parsing logic.
* **Action:** Extract the parent-child normalization algorithm (resolving company names pointing to parents via `↳` symbols) and the Guest LinkedIn API crawler configurations.

#### 4. `Summer2026-Internships-dev` & `New-Grad-Positions-dev` (Simplify JSON Schema)
* **Reference Only:** Raw fields schemas and list configurations.
* **Action:** Use their field types as the base models to define the Pydantic validator schemas.

### Ignore List
* **`auto-apply-bot-main`:** Playwright agents and CAPTCHA solvers are ignored (deferred to auto-apply phases).
* **`Auto_Jobs_Applier_AIHawk-main`:** Selenium automations and profile scrapers are ignored (high ban risk).
* **`JobSpy-main`:** Indeed/Glassdoor scrapers are ignored (out of scope).

---

## SECTION 12.5 — MVP VS V2 BREAKDOWN

To build a reliable foundation for Phase 4 matching, Phase 3 is split into a streamlined MVP launch and future enhancements.

```
       [ MVP LAUNCH ]                             [ V2 ENHANCEMENTS ]
┌───────────────────────────────┐          ┌───────────────────────────────────┐
│ - Ingest Simplify Feeds only  │          │ - Direct Greenhouse/Lever/Ashby   │
│ - Basic location normalizer   │          │   career board scraping API loops │
│ - URL platform parsing        │  ──────► │ - Automated salary extraction     │
│ - Exact ID duplicate checks   │          │   via LLM parsing models          │
│ - Results Page job list       │          │ - Advanced resume skill tagging   │
│ - System page run history     │          │ - Automated dead link checkers    │
└───────────────────────────────┘          └───────────────────────────────────┘
```

### MVP Ingestion Stack (Smallest Possible Phase 3)
* **Data Sources:** Simplify Summer 2026 Internships and Simplify New Grad JSON files.
* **Normalizer:** Clean locations, identify remote status (Remote, Hybrid, Onsite), and parse Greenhouse, Lever, and Ashby platform types and company slugs from application URLs.
* **Deduplication:** Match against the `externalId` index and run exact-string signature checks.
* **Frontend:** Simple paginated results board (`/results`) and an admin control page (`/system`) showing crawler runs and manual triggers.

### V2 Enhancements (Post-Launch)
* **Direct ATS Board Crawlers:** Query company Greenhouse/Lever/Ashby APIs directly, using the slugs discovered during MVP runs.
* **Advanced Location Normalization:** Integrate geographical APIs to resolve complex city/state mappings.
* **Automated Salary Extraction:** Use an LLM to parse raw description texts, extract salary bounds, and structure salary data.
* **Dead Link Verification Checker:** Run background checks on application links to verify page availability. Automatically mark jobs returning 404 or 500 status codes as inactive.

---

## SECTION 13 — PHASE LOCK

To prevent scope creep and ensure timely delivery, Phase 3 contains strict development locks.

> [!WARNING]
> Implementing matching algorithms, semantic ranking vectors, resume tailoring, or application automations in Phase 3 is **PROHIBITED**.

### Prohibited Scope Matrix

| Feature | Locked Status | Target Phase |
| :--- | :--- | :--- |
| **Vector Matrix Similarity Scorer** | **LOCKED** | Phase 4 (Job Matching) |
| **Resume tailor diff engines** | **LOCKED** | Phase 5 (Tailoring Engine) |
| **AI Fit Explanation Summaries** | **LOCKED** | Phase 4 (Job Matching) |
| **Automated Playwright MCP Agents** | **LOCKED** | Phase 6 (Auto-Apply Bot) |
| **Gmail OAuth Sync Service** | **LOCKED** | Phase 7 (Inbox Tracking) |
| **Cover Letter Generators** | **LOCKED** | Phase 5 (Tailoring Engine) |
| **Interactive AI Audio Mock Interviews** | **LOCKED** | Phase 8 (Mock Prep) |

This specification is locked. Developers must not implement matching calculations, AI scoring, resume edits, or browser automations during Phase 3.

---
