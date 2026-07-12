# 🔭 ATLAS Career Copilot

**Free, open-source AI job-matching for early-career candidates fighting automated ATS filters.**

*Semantic matching • Resume tailoring • Assisted application fill • No fabrication, ever*

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js)](https://nextjs.org)
[![Groq](https://img.shields.io/badge/LLM-Groq%20Llama%203-F27321?logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI+PC9zdmc+)](https://groq.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## What is ATLAS?

Most job-seekers send the same resume to every listing. ATS (Applicant Tracking System) filters screen out good candidates before a human ever sees them , not because the person isn't qualified, but because their resume doesn't use the right words for that specific role.

**ATLAS solves this in four steps:**

1. **Find jobs** : a curated live pool of ~500+ active listings, scraped from 15+ ATS platforms and kept fresh with a 4-hour link validator.
2. **Score your fit** : semantic matching that reads the *intent* behind requirements, not just exact keyword counts.
3. **Tailor your resume** : rewrites your existing bullet points to better match the role. It never makes up experience you don't have.
4. **Fill the form** : a Chrome extension that pre-fills the application form on Greenhouse, Lever, and Ashby. You review and click Submit.

---

## Why does this exist?

Early-career candidates have a specific problem that most job tools don't address:

- They *have* the skills but their resume doesn't signal it in ATS-readable language.
- Paid tools like LinkedIn Premium are $40/mo , a barrier when you don't have an income yet.
- Generic "AI resume rewriters" hallucinate experience, which gets candidates caught in background checks.
- Most open-source projects try to *automate* applications, which violates ATS ToS and harms candidates when caught.

ATLAS's design philosophy is different:
> **AI does the analysis and preparation. The human makes every decision and every submission.**

---

## System Architecture

![ATLAS Architecture](docs/images/architecture.png)

### Technology Stack

| Layer | Technology | Why |
|---|---|---|
| **Backend** | Python 3.11 + FastAPI | Async-native, excellent typing, Pydantic schema validation |
| **LLM** | Groq (Llama 3, free tier) | Free API with low latency; swappable via env var |
| **Primary DB** | Convex | Real-time reactivity for live job feed and user profiles |
| **Secondary DB** | Supabase (PostgreSQL) | Job ingestion writes, scraping history, contribution moderation |
| **Embeddings** | `all-MiniLM-L6-v2` | Fast, small, runs on CPU , works in a free cloud container |
| **Frontend** | Next.js 14 + Clerk | SSR job feed, Clerk auth, GSAP animations |
| **Extension** | Chrome MV3 | Job contribution scraper + assisted application fill |

---

## The Matching Pipeline

This is the core of ATLAS. Here's how it turns a raw resume and a job posting into a scored match with tailored bullets.

![Matching Pipeline](docs/images/matching_pipeline.png)

### Stage A: Heuristic Extraction (always runs first)

The system parses your resume and the job description using fast regex-based rules. No LLM call yet. Each extracted field gets a `ConfidenceScore`:

```
HIGH   → heuristic matched cleanly, unambiguous
MEDIUM → escalated to LLM, resolved with confidence  
LOW    → escalated, still ambiguous
ESTIMATED → LLM was unavailable; heuristic-only fallback
```

**Why heuristics first?** LLMs are slow and cost money (even on free tiers, there are rate limits). For a well-formatted resume with an "Experience" section and clear dates, the regex parser gets it right 90% of the time without any LLM call.

### Stage B: The Escalation Gate

If more than 30% of extracted requirements are `LOW` confidence , or if the job title or seniority level is ambiguous , the pipeline escalates to the LLM.

**Key design decision:** The LLM is only asked to fix the specific fields that failed, not to re-do the entire extraction. This means a typical escalation adds ~200ms and ~150 tokens instead of a full re-parse.

### Stage C: Semantic Matching

Each job requirement is compared to every resume bullet using cosine similarity on sentence embeddings:

- `similarity ≥ 0.72` → **MET** ✅
- `0.50 ≤ similarity < 0.72` → **PARTIAL** 🟡 (gets partial credit)
- `similarity < 0.50` → **MISSING** ❌

Skills listed in an explicit "Skills" section of the resume are **forced to MET** without checking similarity : if you say you know Python and the job needs Python, we trust you.

The final match score weights requirements by necessity:
- Hard requirements: 3× weight
- Preferred: 2× weight
- Bonus: 1× weight

### Stage D: Tailoring with Fabrication Guardrails

ATLAS rewrites your existing resume bullets to better match the target role. It does **not** invent experience you don't have.

How the guardrails work:
1. The LLM is instructed to only rephrase what's already there.
2. Every tailored bullet goes through a validation pass that checks:
   - No new numbers were added (e.g., "improved performance by 40%" when the original said nothing).
   - No technology names were added that weren't in the original.
   - The tailored version is traceable back to the original via `original_bullet_id`.
3. If validation fails, the original bullet is returned unchanged.

> "Missing" gaps are surfaced to the user honestly : ATLAS never fills in experience you don't have.

---

## The Chrome Extension

![Extension Flow](docs/images/extension_flow.png)

The extension has two modes:

### Mode 1: Contribute a Listing

When you browse a job on LinkedIn, Greenhouse, Lever, or Ashby, a floating HUD appears. One click sends the job listing to the ATLAS pool and earns you contribution credits.

- Supports 4 platforms: LinkedIn, Greenhouse, Lever, Ashby
- Falls back to `document.body.innerText` if specific selectors fail
- SPA-aware: detects URL changes (LinkedIn's React router) and re-scrapes

### Mode 2: Assisted Application Fill

When you're on a job application page:
1. Click **"Auto-Fill Application"** in the extension popup.
2. The extension fetches your ATLAS profile (name, contact, tailored bullets).
3. It detects the form fields on the page using platform-specific CSS selectors.
4. It fills every field it recognizes using native DOM events (compatible with React, Vue, and plain HTML forms).
5. Fields it couldn't map are highlighted in **amber** with a tooltip: `⚠️ ATLAS: this field needs manual input`.
6. You review everything and click **Submit yourself**.

If the form can't be detected (unknown ATS), a fallback overlay appears with your profile data in a copy-paste-ready format.

> **ATLAS fills. You submit. This is not a bot.**

---

## Cold-Start Supply Strategy

A job board with no jobs is useless. Here's how ATLAS bootstraps its pool before it has users.

### Phase 1: Seed Runner

```bash
python -m backend.app.jobs.seed_runner --target 500 --sources linkedin,greenhouse,lever
```

This script scrapes 10 tech job roles × 8 locations across the configured ATS connectors. Each scraped listing goes through:

1. **Trust scoring** (0-10): checks description length, known ATS domain, sensible title, location, salary.
2. **Auto-approve gate**: trust ≥ 4 → inserted directly. trust < 4 → held for manual review.
3. **Full normalization** via the same `normalize.py` pipeline the live scheduler uses.

Run with `--dry-run` to preview without writing anything.

### Phase 2: 4-Hour Link Validator

The scheduler runs a link health check every 4 hours. It fetches the URL of each active job and checks for "job is no longer available", "listing has expired", etc. Dead listings are archived, not deleted, preserving history.

### Phase 3: Community Contributions

Every extension user contributes listings they encounter naturally. The contribution moderation system:
- Deduplicates within a 1-hour window (same URL = same job).
- Applies the same trust scoring used in the seed runner.
- Tracks `contributor_reputation` : high-reputation contributors (≥3 approved listings) get auto-approval.

### Metric: Are Contributions Outpacing Decay?

The seed runner reports `net_gain = pool_after - pool_before`. The target is for community contributions to produce a positive net gain even accounting for daily link decay. Once this metric is consistently positive, the cold-start phase is over.

---

## Confidence Telemetry

Every parse and match event is recorded as a structured JSON log line:

```json
{"ts": 1720686402.1, "event": "job_extraction", "job_id": "abc123",
 "escalated": true, "llm_failed": false,
 "low_conf_fields": ["seniority", "location"], "duration_ms": 312.4}
```

The in-process counters are exposed at:

```
GET /api/matching/pipeline-metrics
```

Response:
```json
{
  "escalations_total": 142,
  "heuristic_only_total": 891,
  "llm_failures_total": 3,
  "resume_parses_total": 280,
  "job_extractions_total": 753,
  "escalation_rate_pct": 13.7
}
```

**What to watch:** If `escalation_rate_pct` climbs above ~25%, the heuristic patterns may be degrading on a new type of job description. If `llm_failures_total` climbs, Groq may be hitting rate limits.

---

## Project Structure

```
ATLAS-Jobs-main/
├── backend/
│   └── app/
│       ├── main.py                    # FastAPI app + router registration
│       ├── config.py                  # Environment config (Pydantic settings)
│       ├── matching_engine/           # Core pipeline
│       │   ├── models.py              # ConfidenceScore, MatchResult, etc.
│       │   ├── resume_parser.py       # Heuristic + LLM resume parsing
│       │   ├── job_requirements.py    # Heuristic + LLM requirement extraction
│       │   ├── semantic_matcher.py    # Embedding-based gap analysis
│       │   ├── tailoring.py          # Resume bullet rewriting + validation
│       │   ├── confidence.py          # Confidence aggregation (weakest-link)
│       │   ├── telemetry.py           # Escalation rate + LLM failure tracking
│       │   └── pipeline_config.py    # All thresholds in one config object
│       ├── matching/
│       │   └── router.py              # /api/matching/* endpoints
│       ├── jobs/
│       │   ├── orchestrator.py        # Supabase write orchestrator
│       │   ├── scheduler.py           # 4-hour ingestion + link validation
│       │   ├── jobspy_scraper.py      # Public job board scraper
│       │   ├── seed_runner.py         # Cold-start seed script (§4)
│       │   └── normalize.py           # Field normalization (30+ transformers)
│       ├── connectors/                # 15+ ATS platform connectors
│       │   ├── greenhouse/
│       │   ├── lever/
│       │   ├── ashby/
│       │   ├── workday/
│       │   └── ...
│       ├── resume/
│       │   └── router.py              # /api/resume/* endpoints
│       ├── routers/
│       │   ├── admin.py               # Admin dashboard APIs
│       │   ├── extension.py           # Extension contribution + stats APIs
│       │   └── profiles.py            # /api/profiles/assisted-fill-profile
│       └── tests/                     # 21 test files, 18+ passing tests
├── extension/
│   ├── manifest.json                  # MV3, registered content scripts
│   ├── content_script.js              # Job scraping HUD
│   ├── assisted_fill.js               # Form detection + pre-fill (§3)
│   ├── popup.html / popup.js          # Extension popup UI + fill trigger
│   └── background.js                  # Service worker (contribution relay)
├── ATLAS-Jobs-main/                   # Next.js frontend
│   └── src/components/jobs/
│       └── FitAnalysisModal.tsx       # Match score visualization
└── docs/
    └── images/                        # Architecture diagrams
```

---

## Setup & Running

### Prerequisites

- Python 3.11+
- Node.js 18+
- A [Groq](https://groq.com) API key (free)
- A [Convex](https://convex.dev) deployment
- A [Supabase](https://supabase.com) project (free tier works)
- A [Clerk](https://clerk.dev) application (auth)

### Backend

```bash
# 1. Install dependencies
cd backend
pip install -r requirements.txt

# 2. Set environment variables
cp .env.example .env
# Fill in: GROQ_API_KEY, CONVEX_URL, CONVEX_DEPLOY_KEY,
#           SUPABASE_URL, SUPABASE_KEY, CLERK_SECRET_KEY

# 3. Run the development server
uvicorn app.main:app --reload --port 8000

# 4. (Optional) Seed the job pool
python -m backend.app.jobs.seed_runner --target 500 --dry-run
# Remove --dry-run when ready to write
```

### Frontend

```bash
cd ATLAS-Jobs-main
npm install
npm run dev
# Runs on http://localhost:3000
```

### Chrome Extension

1. Open Chrome → `chrome://extensions`
2. Enable "Developer mode"
3. Click "Load unpacked" → select the `extension/` folder
4. Open the popup, enter your ATLAS API URL and Clerk JWT token
5. Browse a job on LinkedIn or Greenhouse : the contribution HUD should appear

### Seed the Job Pool

```bash
# Preview (no writes)
python -m backend.app.jobs.seed_runner --target 500 --dry-run

# Run for real
python -m backend.app.jobs.seed_runner --target 500 --sources linkedin,greenhouse,lever

# Custom sources and per-role limit
python -m backend.app.jobs.seed_runner --target 1000 --max-per-role 30
```

### Configuration (all thresholds are env-var overridable)

```env
# Escalation gate
ATLAS_ESCALATION_LOW_CONF_RATIO=0.30

# Semantic similarity thresholds
ATLAS_SIMILARITY_THRESHOLD_MET=0.72
ATLAS_SIMILARITY_THRESHOLD_PARTIAL=0.50

# Cold-start
ATLAS_SEED_TARGET_JOB_COUNT=500
ATLAS_SEED_INTERVAL_HOURS=6
```

---

## Running Tests

```bash
cd backend
pytest tests/ -v
```

21 test files covering: matching engine, connector matrix, ATS detection, career copilot, company intelligence, discovery pipeline, link validation, parser hardening, caching, and user acceptance flows.

---

## API Quick Reference

| Endpoint | What it does |
|---|---|
| `POST /api/matching/run-match` | Score a resume against a job |
| `POST /api/matching/run-bulk-match` | Score a resume against all active jobs |
| `POST /api/matching/tailor` | Get tailored bullets for a specific match |
| `GET /api/matching/pipeline-metrics` | Escalation rate + LLM failure counters |
| `GET /api/profiles/assisted-fill-profile` | Profile payload for Chrome extension |
| `POST /api/resume/process` | Parse and store a resume |
| `GET /api/jobs/search` | Search the live job pool |
| `POST /api/extension/contribute` | Submit a community job listing |
| `GET /api/extension/contributions/stats` | Your contribution stats |

---

## What's Done vs. What's Next

### ✅ Fully Done

- **Resume matching pipeline**: parse → extract → gap-analyze → score → tailor → validate. 18/18 tests pass.
- **Confidence scoring**: every extracted field carries a `ConfidenceScore`. Low-confidence fields trigger LLM escalation, not a full re-parse.
- **Fabrication guardrails**: structural (not just prompt instructions) : numbers and tech names are validated against the original bullet.
- **Telemetry**: escalation rate, LLM failures, throughput tracked and exposed via API.
- **Chrome extension**: job contribution scraping (4 platforms) + assisted application fill (Greenhouse/Lever/Ashby) + fallback copy overlay.
- **Cold-start seed runner**: scrapes 10 roles × 8 locations, trust-scores each listing, supports dry-run.
- **15+ ATS connectors**: Greenhouse, Lever, Ashby, Workday, SmartRecruiters, SAP SuccessFactors, Darwinbox, and more.
- **4-hour link validator**: archives stale job listings automatically.

### 🔄 In Progress / Planned

| Item | Priority | Notes |
|---|---|---|
| Supabase as primary write | High | All writes still go to Convex; Supabase migration needed |
| Frontend match card confidence UI | Medium | Backend data is ready; needs rendering in FitAnalysisModal |
| Resume version history persistence | Medium | Blocked on Supabase migration |
| Workday + SAP connector hardening | Medium | Basic versions exist; need auth refresh handling |
| Contribution reputation system | Low | Trust scoring exists; leaderboard UI not built |
| Cover letter generation | Low | Backend uses matching + tailoring data; needs dedicated route |
| Mock interview feature | Future | Out of scope for current milestone |

---

## Contributing

ATLAS is open-source and early-stage. The best ways to contribute:

1. **Install the extension and contribute job listings** : every contribution helps other candidates.
2. **Fix a failing connector** : the ATS landscape changes constantly. If Workday breaks, open a PR.
3. **Add a new connector** : see `backend/app/connectors/base.py` for the interface.
4. **Improve heuristic patterns** : `job_requirements.py` has pattern lists at the top that could be extended.

---

## License

MIT : see [LICENSE](LICENSE).

---

<div align="center">
<sub>Built for candidates who are good enough but whose resume doesn't say so yet.</sub>
</div>
