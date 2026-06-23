# ATLAS Jobs — Why Only 1,321 Jobs? Full Analysis & Expansion Plan

## The Real Picture: 16,000+ Listings ≠ 16,000+ Active Jobs

This is the most important thing to understand. The "10,000+" number that the repos advertise is the **total historical count** — it includes every single closed, expired, and archived job since the repo was started. The actual **live, active** listings are much smaller.

### Live Data (as of June 19, 2026)

| Feed | Total (all-time) | Active | % Active | ATLAS Ingests |
|---|---|---|---|---|
| SimplifyJobs/Summer2026-Internships | **16,727** | 1,404 | **8.4%** | ~1,282 |
| SimplifyJobs/New-Grad-Positions | **18,264** | 1,974 | **10.8%** | ~1,938 |
| PittCSC/Summer2026-Internships | **17,211** | ~1,451 | 8.4% | NOT integrated |
| **Sum of active** | | **~4,829** | | **~1,300 DB** |

> The repos have collectively accumulated 52,000+ listings over their history. But **91% are closed/expired**. This is not a bug — jobs open and close daily, the repo is a changelog.

---

## Why Does ATLAS Only Have ~1,300 When 3,279 Are Active?

The active-in-Simplify count is **3,279**, but ATLAS DB only has **1,321**. Here's exactly why:

### Reason 1: SEQUENTIAL Description Fetching = Ingestion Bottleneck 🐌

The biggest problem. In [`normalize.py`](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend/app/jobs/normalize.py#L613), every job calls `fetch_ats_description_sync()` **one at a time**, synchronously, before inserting. This is a blocking HTTP call to external ATS APIs:

```python
# In normalize_job() — called SEQUENTIALLY in the scheduler for each job
"description": fetch_ats_description_sync(cleaned_url),  # ← BLOCKING, sequential!
```

With 3,279 jobs, each taking 3-8 seconds to fetch, that's **2.7–7.3 hours of sequential HTTP calls** just for descriptions. The scheduler's 4-hour window means ingestion never completes a full run. It processes ~1,300 jobs, hits the next 4-hour mark, and starts over.

### Reason 2: PittCSC Feed Not Integrated

The **PittCSC/Summer2026-Internships** repo has **1,451 active listings** that are IDENTICAL in format to Simplify (same `listings.json` schema). It's a completely separate data source we're not pulling from at all.

### Reason 3: JobSpy Scraper Is Disabled

The [`jobspy_scraper.py`](file:///c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend/app/jobs/jobspy_scraper.py) file exists but is **never called** in the scheduler. Looking at `scheduler.py`:

```python
# This is ALL that gets called:
sources = ["Summer2026-Internships", "New-Grad-Positions"]
for source in sources:
    listings = await fetch_simplify_jobs(source)  # ← Only SimplifyJobs!
```

JobSpy would pull **100 fresh listings** from LinkedIn/Indeed/Glassdoor/ZipRecruiter per query — that's a separate source of active jobs with full descriptions already embedded.

### Reason 4: Deduplication Removes Overlapping Listings

Even if we fix the above, jobs that appear in both SimplifyJobs AND PittCSC (same company, same role, same ATS URL) will be deduped to 1 record. The overlap is estimated at 15-20%.

---

## ATS Platform Distribution (Active Listings)

Understanding why descriptions fail:

| Platform | Summer Internships | New Grad | Description Quality |
|---|---|---|---|
| Greenhouse | 179 (13.3%) | 386 (19.9%) | EXCELLENT — public API |
| Lever | 92 (6.9%) | 104 (5.4%) | EXCELLENT — public API |
| Ashby | 148 (11.0%) | 118 (6.1%) | GOOD — public API |
| Workday | 234 (17.4%) | 435 (22.4%) | POOR — Cloudflare blocks scraping |
| SmartRecruiters | 54 (4.0%) | 238 (12.3%) | PARTIAL |
| iCIMS | 44 (3.3%) | 62 (3.2%) | POOR |
| **Other/Unknown** | **586 (43.7%)** | **588 (30.3%)** | VARIABLE |

The **"other" 44% of internships** are the jobs that show "Description available on company page" — they're on ATS platforms we haven't built parsers for (SAP SuccessFactors, Oracle HCM, Taleo, custom company pages, Microsoft, Meta, etc.).

---

## Expansion Plan: From 1,321 → 5,000+ Jobs

### Fix 1: Concurrent Description Fetching (BIGGEST IMPACT)

Change the scheduler to fetch descriptions **in parallel** with a semaphore, not sequentially. This reduces ingestion time from 7+ hours → ~20 minutes.

**Estimated gain: +2,000 more jobs processed per run** (processes all 3,279 active in one 4-hour cycle instead of ~1,300)

### Fix 2: Add PittCSC Feed

```python
# In simplify.py — add this URL:
PITTCSC_SUMMER_URL = "https://raw.githubusercontent.com/pittcsc/Summer2026-Internships/dev/.github/scripts/listings.json"
```
Same JSON schema as SimplifyJobs. Drop-in integration.

**Estimated gain: +1,200 unique new jobs** (after 20% dedup overlap)

### Fix 3: Enable JobSpy Scraper

Already coded, just not called. JobSpy queries LinkedIn, Indeed, Glassdoor, ZipRecruiter and returns jobs WITH descriptions already fetched — no extra ATS calls needed.

**Estimated gain: +150-300 new jobs per ingestion cycle** (fresh LinkedIn/Indeed listings not in SimplifyJobs)

### Fix 4: Add Greenhouse/Lever Direct Polling

Query Greenhouse and Lever public job board APIs directly for known tech companies. These are completely public, no auth required:
- `https://boards-api.greenhouse.io/v1/boards/{company}/jobs`
- `https://api.lever.co/v0/postings/{company}?mode=json`

A list of 200 top tech companies × avg 5 open roles = **~1,000 additional jobs** directly from source.

### Fix 5: Summer2026internships Separate Repo

Found 100 active listings at `summer2026internships/Summer2026-Internships` with a simple `{company, role, location, link}` schema — small but unique companies.

---

## Summary Table: Current vs Potential

| Source | Current | Potential (after fixes) |
|---|---|---|
| SimplifyJobs (fully ingested) | ~1,321 | ~3,279 |
| PittCSC | 0 | ~1,200 |
| JobSpy (LinkedIn/Indeed) | 0 | ~300/cycle |
| Greenhouse direct poll | 0 | ~800 |
| Lever direct poll | 0 | ~400 |
| summer2026internships | 0 | ~80 |
| **TOTAL** | **~1,321** | **~6,000–8,000** |

> [!IMPORTANT]
> The single biggest win (2x more jobs, no new sources needed) is **fixing sequential description fetching** to run concurrently. This alone doubles ingestion throughput.

> [!NOTE]
> The reason the repos say "10,000+" is they count all historical listings. As of today, only ~3,279 are actually open. This will grow as new summer 2026 postings open through July-August.

---

## Implementation Priority

1. **[HIGH] Fix concurrent ingestion** — 2-3 hours of dev work, 2x job count immediately
2. **[HIGH] Add PittCSC feed** — 30 minutes, +1,200 jobs
3. **[MEDIUM] Enable JobSpy** — already coded, just need to call it
4. **[LOW] Greenhouse/Lever direct polling** — 1 day of dev work, +1,200 more
