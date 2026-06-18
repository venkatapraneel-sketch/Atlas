# Company Intelligence Layer Implementation Report

This document reports on the design, architecture, database schemas, backend routing, frontend pages, ingestion triggers, and test coverage for the **Canonical Company Intelligence Layer** of the ATLAS platform.

---

## Architecture Summary

The Company Intelligence Layer shifts company records from flat metadata entries into multi-dimensional structured intelligence objects. It serves as the single source of truth for corporate profiles, technology stacks, roles, skills, ATS platforms, and interview formats across the ATLAS suite.

```mermaid
graph TD
    Ingress[Job Ingestion Pipeline] -->|companies:upsert| Co[Companies Table]
    Ingress -->|async trigger| Service[CompanyIntelligenceService]
    
    Service -->|Deterministic Aggregation| Agg[Job Listings Stats, Locations, Stacks]
    Service -->|AI Gateway / Llama-3.3| Fact[Factual Profile & Interview Loops]
    Service -->|Explainable Metrics| Calc[Analytics Scores Engine]
    
    Agg & Fact & Calc -->|company_intelligence:upsert| Intel[Company Intelligence Table]
    
    Intel -->|Consumer| UI_Companies[/companies - Directory]
    Intel -->|Consumer| UI_Workspace[/company/:id - Workspace]
    Intel -->|Context Injections| CoverLetter[Cover Letter Generation]
    Intel -->|Context Injections| MockInterview[Mock Interview Prep]
```

---

## Database Schema Additions

The Convex database schema was extended in `convex/schema.ts` with the creation of the `company_intelligence` table and matching index lookups:

| Schema Property | Type | Description |
| :--- | :--- | :--- |
| `companyId` | `v.id("companies")` | Foreign key referencing the base `companies` table. |
| `canonicalName` | `v.string()` | Normalized, unique company name. |
| `aliases` | `v.array(v.string())` | Known alternate names or acquired subsidiaries. |
| `officialWebsite` | `v.optional(v.string())` | Clean corporate website link. |
| `headquarters` | `v.optional(v.string())` | Primary headquarters city and region. |
| `officeLocations` | `v.array(v.string())` | Worldwide office locations lists. |
| `technologyStack` | `v.object` | Map of arrays containing languages, frameworks, clouds, DBs, dev tools, and infra. |
| `rolesDistribution` | `v.object` | Departments mapping (Engineering, Data, PM, Business counts). |
| `skillsRequested` | `v.array` | Top skills requested with frequency counters. |
| `atsProvider` | `v.optional(v.string())` | Identified ATS platform (Greenhouse, Lever, Ashby, Workday). |
| `interviewStages` | `v.array(v.string())` | Progression stages (Phone Screen, Coding Loop, System Onsite). |
| `analytics` | `v.object` | Explainable scores with reasoning strings and confidence markers. |

---

## Backend Services & API Routers

### 1. Ingestion & Processing Service (`app/company/service.py`)
- **Deterministic Aggregations**: Extracts hiring velocity, active opening counts, locations, and internship / new grad indicators.
- **Skill Taxonomy Mapping**: Maps raw requirements text to programming languages, frameworks, cloud, database, AI, and DevOps groupings.
- **Factual AI Enrichment**: Queries corporate details (HQ, founded year, products, interview stages) via the `ai_gateway` (routed to `groq/llama-3.3-70b-versatile` with local fallbacks).
- **Explainable Analytics**: Computes evidence-backed metrics like `internshipFriendliness`, `aiHiringScore`, and `engineeringHiringScore` with explicit reasoning.

### 2. FastAPI Endpoints (`app/company/router.py`)
- **GET** `/api/companies`: Searches and lists companies using faceted filters (industry, technology, size, hiring type).
- **GET** `/api/companies/{id}`: Retrieves workspace details, active jobs, and user match scores.
- **POST** `/api/companies/{id}/enrich`: Triggers manual corporate profiling.
- **POST** `/api/companies/ingest`: Submits a company record and queues background profiling.

---

## Frontend Workspaces

We implemented two premium dark-mode glassmorphic workspaces in Next.js:

1. **`/companies` (Directory page)**
   - Faceted filters for searching by Keyword, Industry, Tech Stack, Size, Ownership (Public/Private), Remote status, Internships, and Entry Level roles.
   - Company grid displaying stack tags, open counts, badges, and analytics scores.
2. **`/company/[id]` (Workspace detail page)**
   - Displays canonical details, stock tickers, and website buttons.
   - Explains all analytics indicators with hover overlays showcasing calculation logic and confidence.
   - Lists verified tech stacks grouped by category.
   - Visualizes standard interview progression tracks and technical topics checked.
   - Integrates the **Opportunities Panel** displaying active openings with the candidate's custom matching scores (e.g. `92% Match`).

---

## Ingestion Pipeline Ingress Hooks

- Modified the core job processing logic in `backend/app/jobs/router.py` to automatically queue background company intelligence enrichment (`asyncio.create_task(company_intel_service.enrich_company(company_id))`) whenever a company record is upserted.
- Implemented a **concurrency lock set** (`_enriching_ids`) in the enrichment service to prevent duplicate concurrent profiling requests for the same company, avoiding duplicate AI charges and rate limits.

---

## Integrations

- **Cover Letters (`app/career/cover_letter.py`)**: Fetches target company headquarters, products, industry, and tech stack from `company_intelligence` and injects them into the LLM context.
- **Mock Interviews (`app/career/interview.py`)**: Anchors mock prep in verified interview stages, format details, technical topics, and coding expectations stored in `company_intelligence`.
- **Career Dashboard (`app/career/company.py`)**: Dynamically resolves intelligence parameters, falling back gracefully to background enrichment pipelines.

---

## Testing Results

The test suite in `backend/tests/test_company_intelligence.py` completed with **100% passing checks**:
- `test_enrich_company_success`: Verifies deterministic aggregation of job openings, taxonomy skill classifications, and explainable metrics calculations.
- `test_list_companies`: Validates company list searching and database query routing.
- `test_get_company_details`: Validates retrieving unified company intelligence, job lists, and match scores.
- `test_ingest_company`: Validates background task dispatching during ingestion.

We also validated the **AI Gateway multi-model inner fallback** (`tests/test_ai_gateway.py`), which passed all 5 test scenarios.

---

## Known Limitations & Future Points
- **Job Freshness Calculations**: Currently based on simple delta dates of active jobs. Future iterations can track job deactivation latency over months to score recruitment responsiveness.
- **Explainability Grounding**: Metrics rely on active job count samples. If a company has few listings, metrics report a lower confidence level (e.g., `0.70`).
