# ATLAS Phase A — Global Company Discovery & Multi-Source Job Ingestion
## Implementation Research Document

> **Version:** 1.0 — June 2026  
> **Authors:** ATLAS Engineering Team  
> **Status:** Research & Planning Phase  
> **Scope:** Ingestion architecture only — Candidate Intelligence, Matching, Resume Intelligence, and Career Intelligence are frozen.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Current State Audit](#2-current-state-audit)
3. [Target Architecture](#3-target-architecture)
4. [Company Registry Design](#4-company-registry-design)
5. [ATS Platform Analysis & Connector Strategy](#5-ats-platform-analysis--connector-strategy)
6. [Company Discovery Pipeline](#6-company-discovery-pipeline)
7. [India-First Coverage Strategy](#7-india-first-coverage-strategy)
8. [Global Coverage — Top 40 Countries](#8-global-coverage--top-40-countries)
9. [Smart Change Detection & Incremental Sync](#9-smart-change-detection--incremental-sync)
10. [Active/Archive Separation](#10-activearchive-separation)
11. [Canonical Grouping](#11-canonical-grouping)
12. [Data Acquisition Pipeline — How to Get All These Jobs](#12-data-acquisition-pipeline--how-to-get-all-these-jobs)
13. [Database Schema Changes](#13-database-schema-changes)
14. [Connector Implementation Specifications](#14-connector-implementation-specifications)
15. [Observability & Dashboards](#15-observability--dashboards)
16. [Testing Strategy](#16-testing-strategy)
17. [Performance Targets](#17-performance-targets)
18. [Implementation Roadmap](#18-implementation-roadmap)
19. [Known Limitations & Risks](#19-known-limitations--risks)
20. [Completion Report Template](#20-completion-report-template)

---

## 1. Executive Summary

ATLAS currently ingests ~1,300 active jobs from two static GitHub JSON feeds (SimplifyJobs/Summer2026-Internships and SimplifyJobs/New-Grad-Positions). While functional, this approach is fundamentally limited:

- **Static dependency** on third-party curated repos that update irregularly
- **No company-first thinking** — companies are side effects of jobs, not first-class entities
- **USA-only coverage** — zero systematic coverage of India or any other country
- **No incremental sync** — full reprocessing every cycle
- **No ATS connector architecture** — each source is ad-hoc code

**Phase A transforms ATLAS** from a static dataset consumer into a production-grade global job aggregation engine centered around a **Company Registry** — a living, growing database of tracked companies that automatically drives job discovery without requiring any changes to the ingestion pipeline.

### Key Numbers After Phase A

| Metric | Before | After Phase A |
|--------|--------|---------------|
| Active Jobs | ~1,300 | 100,000+ |
| Companies Tracked | ~1,276 (passive) | 10,000+ (active) |
| Countries Covered | 1 (USA) | 40+ |
| ATS Connectors | 3 (GH/Lever/Ashby) | 13+ |
| Data Freshness | ~6 hours | 15-minute incremental |
| India Coverage | 0% | 40%+ |

---

## 2. Current State Audit

### What Exists Today

```
backend/app/jobs/
├── ats_poller.py      # Hardcoded list of 200 company slugs per ATS
├── company.py         # Company name canonicalization helpers
├── dedupe.py          # Signature-based deduplication
├── jobspy_scraper.py  # JobSpy (LinkedIn/Indeed) — EXISTS but NOT called
├── normalize.py       # Job normalization + location parsing
├── router.py          # FastAPI ingestion pipeline router
├── scheduler.py       # Background scheduler
├── simplify.py        # SimplifyJobs GitHub feed fetcher

backend/app/company/
├── router.py          # Company REST endpoints
└── service.py         # CompanyIntelligenceService — AI enrichment
```

### Critical Gaps

#### Gap 1: Static Company List in ats_poller.py
`ats_poller.py` has ~200 hardcoded company slugs for Greenhouse, Lever, and Ashby. This list never grows automatically. Adding a new company requires a code change.

#### Gap 2: No Company Registry
Companies are created as side effects of job ingestion. There is no company entity with crawl scheduling, health tracking, or ATS metadata.

#### Gap 3: Sequential Description Fetching
Each job fetches its description one at a time (blocking HTTP). With 3,000+ jobs, this takes 7+ hours, causing the scheduler to never complete a full cycle.

#### Gap 4: No India Coverage
Zero connectors for Naukri, LinkedIn India, Darwinbox, Freshteam, or any India-first ATS. No Indian company slugs in ats_poller.py.

#### Gap 5: No Workday/SuccessFactors/iCIMS Connectors
These three platforms cover 60%+ of Fortune 500 hiring. No connectors exist.

#### Gap 6: No Incremental Sync
Every run re-downloads and re-processes every job. The change detection logic (dedupe.py) is good but is never used efficiently because all data is re-fetched.

#### Gap 7: No Startup Discovery
No integration with Y Combinator, Techstars, Peak XV, Accel, or any VC portfolio to discover new companies.

---

## 3. Target Architecture

### The Mental Model Shift

**BEFORE (Dataset-Driven):**
```
Static GitHub Feed → Raw Jobs → Normalize → Dedupe → DB → Matching
```

**AFTER (Company-Registry-Driven):**
```
Company Registry (10,000+ companies)
        ↓
ATS Detection (per company)
        ↓
Connector Selection (Greenhouse/Lever/Workday/etc.)
        ↓
Incremental Job Discovery (only new/changed)
        ↓
Normalization + Canonicalization
        ↓
Job Intelligence
        ↓
Company Intelligence
        ↓
Canonical Grouping
        ↓
Storage (Active / Archive)
        ↓
Matching (existing, unchanged)
```

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                        ATLAS Ingestion Engine                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                                       │
│   ┌──────────────────────────────────────────────────────────────┐  │
│   │                    Company Registry                           │  │
│   │   India First │ GCCs │ Unicorns │ Global Product │ Services  │  │
│   │   Startups │ Government │ Universities │ Healthcare          │  │
│   └──────────────────────┬───────────────────────────────────────┘  │
│                           │                                           │
│                    ┌──────▼──────┐                                   │
│                    │ ATS Detector│                                   │
│                    └──────┬──────┘                                   │
│                           │                                           │
│         ┌─────────────────┼─────────────────┐                       │
│         ▼                 ▼                 ▼                       │
│   ┌───────────┐    ┌───────────┐    ┌───────────┐                   │
│   │Greenhouse │    │  Workday  │    │   Lever   │   ... 10 more     │
│   │ Connector │    │ Connector │    │ Connector │                   │
│   └─────┬─────┘    └─────┬─────┘    └─────┬─────┘                   │
│         └─────────────────┼─────────────────┘                       │
│                           ▼                                           │
│                  ┌─────────────────┐                                 │
│                  │  Job Normalizer │  (existing normalize.py)        │
│                  └────────┬────────┘                                 │
│                           ▼                                           │
│                  ┌─────────────────┐                                 │
│                  │ Change Detector │  (hash-based diff)              │
│                  └────────┬────────┘                                 │
│                           ▼                                           │
│              ┌────────────┴────────────┐                             │
│              ▼                         ▼                             │
│      ┌──────────────┐        ┌──────────────────┐                   │
│      │  Active Jobs │        │  Archived Jobs   │                   │
│      └──────┬───────┘        └──────────────────┘                   │
│             ▼                                                         │
│      ┌──────────────┐                                                │
│      │   Canonical  │                                                │
│      │   Grouping   │                                                │
│      └──────┬───────┘                                                │
│             ▼                                                         │
│      ┌──────────────┐                                                │
│      │  Job + Comp  │                                                │
│      │ Intelligence │  (existing engines, unchanged)                 │
│      └──────┬───────┘                                                │
│             ▼                                                         │
│      ┌──────────────┐                                                │
│      │   Matching   │  (existing, unchanged)                         │
│      └──────────────┘                                                │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 4. Company Registry Design

### Core Concept

The Company Registry is a Postgres/Supabase table (replacing the passive `companies` table) where every company is a **first-class tracked entity** with its own crawl schedule, health metrics, and ATS configuration.

### Registry Table Schema

```sql
CREATE TABLE company_registry (
    id                  VARCHAR(255) PRIMARY KEY,
    
    -- Identity
    canonical_name      TEXT NOT NULL UNIQUE,
    display_name        TEXT NOT NULL,
    aliases             TEXT[],                    -- ["Google LLC", "Google Inc", "Alphabet"]
    slug                VARCHAR(255) UNIQUE,        -- "google" for URL usage
    
    -- Web Presence
    website             TEXT,
    careers_page        TEXT,                       -- direct careers URL
    logo_url            TEXT,
    
    -- Geography
    headquarters        TEXT,
    country             VARCHAR(100),              -- "India", "USA", "UK"
    city                TEXT,
    hiring_countries    TEXT[],                    -- ["India", "USA", "Singapore"]
    
    -- Classification
    company_type        VARCHAR(100),              -- "product", "service", "gcc", "startup",
                                                   -- "government", "university", "research",
                                                   -- "fintech", "healthtech", "manufacturing"
    industry            TEXT,
    sub_industry        TEXT,
    tier                INT,                        -- 1=BigTech, 2=GCC, 3=Unicorn, 4=Product, 5=SaaS
                                                   -- 6=IT Services, 7=Consulting, 8=Semiconductor
    layer               INT,                        -- maps to the 13 layers in the spec
    
    -- Company Size
    estimated_size      VARCHAR(100),              -- "1-50", "51-200", "201-1000", "1001-5000", "5000+"
    founded_year        INT,
    
    -- ATS Configuration  
    ats_platform        VARCHAR(100),              -- "greenhouse", "lever", "ashby", "workday",
                                                   -- "smartrecruiters", "icims", "successfactors",
                                                   -- "taleo", "oracle_recruiting", "darwinbox",
                                                   -- "custom_api", "custom_rss", "custom_json"
    ats_slug            VARCHAR(255),              -- company slug on the ATS platform
    ats_api_url         TEXT,                       -- direct API endpoint (if known)
    connector_type      VARCHAR(100),              -- "greenhouse_api", "lever_api", "workday_scraper"
    ats_confidence      FLOAT,                     -- 0.0 to 1.0 detection confidence
    ats_detected_at     BIGINT,
    
    -- Crawl Configuration
    crawl_frequency_hours INT DEFAULT 6,           -- how often to crawl (hours)
    crawl_priority      INT DEFAULT 5,             -- 1=highest, 10=lowest
    supports_incremental BOOLEAN DEFAULT FALSE,
    last_crawled_at     BIGINT,
    next_crawl_at       BIGINT,
    
    -- Crawl Health
    crawl_status        VARCHAR(50) DEFAULT 'pending',  -- "pending", "ok", "failing", "dead"
    consecutive_failures INT DEFAULT 0,
    last_error          TEXT,
    last_success_at     BIGINT,
    
    -- Counters
    active_jobs_count   INT DEFAULT 0,
    historical_jobs_count INT DEFAULT 0,
    
    -- Source Tracking
    discovery_source    TEXT,                      -- "manual", "ycombinator", "greenhouse_discovery"
                                                   -- "simplify_feed", "csv_import"
    
    -- Status
    is_active           BOOLEAN DEFAULT TRUE,
    is_verified         BOOLEAN DEFAULT FALSE,
    
    -- Timestamps
    created_at          BIGINT NOT NULL,
    updated_at          BIGINT NOT NULL,
    creation_time       BIGINT NOT NULL
);

CREATE INDEX idx_registry_country ON company_registry(country);
CREATE INDEX idx_registry_ats ON company_registry(ats_platform);
CREATE INDEX idx_registry_tier ON company_registry(tier);
CREATE INDEX idx_registry_crawl ON company_registry(next_crawl_at, is_active);
CREATE INDEX idx_registry_layer ON company_registry(layer);
```

### Alias Resolution

The alias system ensures Google LLC, Google Inc, and Google resolve to one canonical entity:

```python
# backend/app/company/registry.py

def resolve_company_alias(name: str, registry: dict) -> Optional[str]:
    """
    Given a raw company name string, resolve to canonical_name via:
    1. Exact match on canonical_name
    2. Match on any alias
    3. Fuzzy slug match
    """
    slug = make_company_slug(name)
    
    # Check canonical slug
    if slug in registry["by_slug"]:
        return registry["by_slug"][slug]
    
    # Check aliases
    if name.lower() in registry["by_alias"]:
        return registry["by_alias"][name.lower()]
    
    return None
```

---

## 5. ATS Platform Analysis & Connector Strategy

### ATS Platform Coverage Matrix

| ATS Platform | Global Market Share | India Presence | API Available | Auth Required | Reverse Engineering |
|---|---|---|---|---|---|
| **Greenhouse** | ~15% | Medium | ✅ Public | No | Not needed |
| **Lever** | ~8% | Low | ✅ Public | No | Not needed |
| **Ashby** | ~5% | Growing | ✅ Public | No | Not needed |
| **Workday** | ~20% | Very High | ❌ No public API | Yes | Required |
| **SmartRecruiters** | ~7% | Medium | ✅ Public | API Key | Needed |
| **iCIMS** | ~6% | Low | ⚠️ Partial | Yes | Required |
| **Oracle Recruiting** | ~4% | Medium (GCCs) | ❌ | Yes | Required |
| **SAP SuccessFactors** | ~8% | Very High | ❌ | Yes | Required |
| **Taleo** | ~5% | Medium | ❌ | Yes | Required |
| **Darwinbox** | ~3% | Very High (India) | ⚠️ Partial | Varies | Needed |
| **Freshteam/Zoho Recruit** | ~2% | Very High (India) | ✅ | API Key | Not needed |
| **Company JSON Feeds** | — | — | ✅ Custom | Varies | Sometimes |
| **Company RSS** | — | — | ✅ RSS | No | Not needed |

### Connector Interface

Every connector must implement this Python abstract interface:

```python
# backend/app/connectors/base.py

from abc import ABC, abstractmethod
from typing import List, Dict, Any, Optional
from dataclasses import dataclass

@dataclass  
class ConnectorHealthReport:
    connector_id: str
    status: str                     # "healthy" | "degraded" | "dead"
    last_check: float
    avg_response_ms: float
    success_rate_7d: float
    jobs_fetched_7d: int
    last_error: Optional[str]

@dataclass
class RawJob:
    external_id: str
    title: str
    company_name: str
    url: str
    locations: List[str]
    description: str
    date_posted: int                # Unix timestamp
    ats_source: str
    ats_company_slug: str
    employment_type: str
    experience_level: str
    sponsors_visa: Optional[bool]
    salary_min: Optional[float]
    salary_max: Optional[float]
    salary_currency: Optional[str]
    remote_status: Optional[str]
    country: Optional[str]          # NEW — critical for India/global

class ATSConnector(ABC):
    
    @abstractmethod
    async def discover_companies(self) -> List[Dict[str, Any]]:
        """
        Auto-discover companies available on this ATS platform.
        Returns list of company metadata dicts.
        """
        ...
    
    @abstractmethod
    async def discover_jobs(
        self, 
        company_slug: str,
        since_timestamp: Optional[int] = None     # For incremental sync
    ) -> List[RawJob]:
        """
        Fetch all open jobs for a specific company.
        If since_timestamp provided, only return jobs newer than that timestamp.
        """
        ...
    
    @abstractmethod
    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        """
        Transform RawJob into ATLAS normalized job dict.
        Calls into existing normalize.py functions.
        """
        ...
    
    @abstractmethod
    async def health(self) -> ConnectorHealthReport:
        """
        Check the health of this connector.
        """
        ...
    
    @abstractmethod
    def supports_incremental_sync(self) -> bool:
        """
        Returns True if this connector supports fetching only new/changed jobs.
        """
        ...
```

---

## 6. Company Discovery Pipeline

### Discovery Sources — Priority Order

```
Priority 1: ATS Platform Self-Discovery (free, automatic)
Priority 2: Funded Startup Directories (YC, Techstars, VC portfolios)
Priority 3: Manual Curated Lists (India unicorns, GCCs, Fortune lists)
Priority 4: Public Company Directories (LinkedIn industry pages)
Priority 5: CSV Bulk Import (for enterprise onboarding)
```

### Priority 1: ATS Self-Discovery

Greenhouse and Ashby both expose a "board directory" endpoint that lists ALL companies using their platform. This gives us automatic company discovery for free:

```python
# backend/app/company/discovery.py

async def discover_greenhouse_companies() -> List[Dict]:
    """
    Greenhouse exposes a board directory. Not officially documented but
    accessible via: https://boards-api.greenhouse.io/v1/boards
    We can also discover via their public sitemap.
    """
    # Method 1: Known slug enumeration from SimplifyJobs + PittCSC data
    # Method 2: Greenhouse company directory page scraping
    # Method 3: Industry-specific searches
    
    # For MVP: use the existing 120+ slugs + expand to 500+ via:
    # https://www.greenhouse.io/customers (public case studies)
    pass

async def discover_lever_companies() -> List[Dict]:
    """
    Lever's job board: https://jobs.lever.co/{company}
    Discovery via: https://lever.co/customers
    """
    pass

async def discover_ashby_companies() -> List[Dict]:
    """
    Ashby: https://jobs.ashbyhq.com/{company}
    Ashby publishes their customer list publicly.
    """
    pass
```

### Priority 2: Y Combinator Discovery

YC publishes a public API for all their funded companies:

```python
async def discover_yc_companies() -> List[Dict]:
    """
    Y Combinator Companies API:
    https://www.ycombinator.com/companies.json (unofficial but accessible)
    
    Alternative: YC API via Algolia search index:
    https://45bwzj1sgc-dsn.algolia.net/1/indexes/*/queries
    
    Returns: 4000+ YC-funded companies with:
    - company name, website, one-liner, batch (S24, W24, etc.)
    - team_size, country, industries, tags
    """
    url = "https://yc-oss.github.io/api/batches/all.json"
    # This is the official YC OSS API — completely public and free
    # Returns all companies across all batches with metadata
    async with httpx.AsyncClient() as client:
        r = await client.get(url, timeout=30.0)
        companies = r.json()
    
    results = []
    for company in companies:
        if company.get("status") == "Active":
            results.append({
                "name": company["name"],
                "website": company.get("url"),
                "country": company.get("country"),
                "industry": company.get("industries", []),
                "discovery_source": f"ycombinator_{company.get('batch', '')}",
                "tier": 3,          # Startup tier
                "layer": 1,         # Product company layer
                "estimated_size": company.get("team_size", "1-50"),
            })
    return results
```

### Priority 3: Techstars & VC Portfolio Discovery

```python
# Sources to integrate:

YC_API = "https://yc-oss.github.io/api/batches/all.json"           # Free, public
TECHSTARS_COMPANIES = "https://www.techstars.com/companies"         # Scraping needed

# Indian VC Portfolios (scraping or public pages)
PEAK_XV_PORTFOLIO = "https://www.peakxv.com/portfolio"            # Sequoia India
ACCEL_INDIA = "https://www.accel.com/companies"
NEXUS_PORTFOLIO = "https://nexusvp.com/portfolio"
BLUME_PORTFOLIO = "https://blume.vc/portfolio"
ELEVATION_PORTFOLIO = "https://www.elevationcapital.com/companies"

# Fortune Lists (CSV available)
FORTUNE_500_CSV = "https://fortune.com/fortune500"                  # Annual list
FORTUNE_1000_CSV = "https://fortune.com/fortune1000"

# India-specific lists
NASSCOM_MEMBERS = "https://nasscom.in/member-companies"            # Scraping
STARTUP_INDIA_DB = "https://www.startupindia.gov.in"               # DPIIT registered startups
UNICORN_LIST = "static curated list"                               # From spec
```

### Priority 4: Crunchbase / LinkedIn (Rate-limited)

> **Warning:** These require careful rate limiting and respect for ToS. ATLAS should only use official APIs where available, never aggressive scraping.

```python
# APPROVED approach: Public funding round announcements
# Techcrunch / Economic Times / Mint articles about funding rounds
# These are completely public news articles that announce company names + websites

# NOT APPROVED: Scraping LinkedIn profiles, company databases behind paywalls
```

---

## 7. India-First Coverage Strategy

### India Coverage by Layer

#### Layer 1 — Global Product Companies with India Offices

These all use Greenhouse, Workday, or SuccessFactors. All have major India centers.

```python
INDIA_LAYER_1_GREENHOUSE = [
    # Already in existing ats_poller.py — expand with India-specific slugs
    "google", "microsoft", "amazon", "apple", "meta", "nvidia", "oracle",
    "salesforce", "servicenow", "atlassian", "adobe", "cisco", "intel",
    "qualcomm", "ibm", "sap", "broadcom",
]

INDIA_LAYER_1_WORKDAY = [
    # These require Workday scraper — highest ROI target
    "walmart", "target", "lowes", "jpmorgan", "goldman-sachs", "morgan-stanley",
    "visa", "mastercard", "american-express", "boeing", "honeywell", "ge",
    "ubs", "deutsche-bank", "barclays", "wells-fargo", "citibank",
]

INDIA_LAYER_1_ASHBY = [
    # Ashby is growing in India — check regularly
    "notion", "linear", "render", "baseten",
]
```

#### Layer 2 — Global Capability Centers (GCCs)

GCCs are the biggest engineering hiring engine in India. They typically use:
- Parent company ATS (Workday for Walmart, SuccessFactors for SAP, Oracle for many)
- OR they have a separate India-specific careers page

```python
INDIA_GCCS = {
    # Retail GCCs
    "Walmart Global Tech India": {
        "ats": "workday",
        "careers_url": "https://careers.walmart.com",
        "india_filter": "India",
        "size": "5000+",
        "cities": ["Bengaluru", "Chennai"]
    },
    "Target India": {
        "ats": "workday",
        "careers_url": "https://india.target.com/careers",
        "size": "5000+",
        "cities": ["Bengaluru"]
    },
    "Lowe's India": {
        "ats": "workday",
        "careers_url": "https://careers.lowes.com",
        "india_filter": "India",
        "cities": ["Bengaluru"]
    },
    "Tesco Bengaluru": {
        "ats": "workday",
        "careers_url": "https://www.tescoplc.com/careers",
        "cities": ["Bengaluru"]
    },
    # Banking GCCs
    "JPMorgan Chase India": {"ats": "workday", "cities": ["Bengaluru", "Mumbai", "Hyderabad"]},
    "Goldman Sachs India": {"ats": "workday", "cities": ["Bengaluru", "Hyderabad"]},
    "Morgan Stanley India": {"ats": "smartrecruiters", "cities": ["Mumbai", "Bengaluru"]},
    "BlackRock India": {"ats": "workday", "cities": ["Mumbai", "Bengaluru", "Gurgaon"]},
    "Citi India": {"ats": "workday", "cities": ["Mumbai", "Pune", "Chennai"]},
    "UBS India": {"ats": "successfactors", "cities": ["Pune", "Hyderabad"]},
    "Deutsche Bank India": {"ats": "successfactors", "cities": ["Pune", "Mumbai"]},
    "American Express India": {"ats": "workday", "cities": ["Gurgaon"]},
    "Fidelity India": {"ats": "workday", "cities": ["Chennai", "Bengaluru"]},
    # Aerospace / Industrial GCCs
    "Boeing India": {"ats": "workday", "cities": ["Bengaluru"]},
    "Honeywell India": {"ats": "successfactors", "cities": ["Chennai", "Hyderabad", "Bengaluru"]},
    "GE Aerospace India": {"ats": "workday", "cities": ["Bengaluru", "Hyderabad"]},
    "Bosch India": {"ats": "successfactors", "cities": ["Bengaluru", "Chennai", "Pune"]},
    "Siemens India": {"ats": "successfactors", "cities": ["Mumbai", "Bengaluru"]},
    "ABB India": {"ats": "successfactors", "cities": ["Bengaluru", "Chennai"]},
    # Healthcare GCCs
    "Philips India": {"ats": "workday", "cities": ["Pune", "Bengaluru"]},
    "GE Healthcare India": {"ats": "workday", "cities": ["Bengaluru"]},
    "UnitedHealth Group India": {"ats": "workday", "cities": ["Hyderabad", "Bengaluru"]},
}
```

#### Layer 3 — Indian Unicorns

These companies mostly use:
- **Darwinbox** (Razorpay, Meesho, Groww, PhonePe, CRED)
- **Freshteam / Zoho Recruit** (SME unicorns)
- **Custom in-house ATS** (Flipkart, Swiggy, Zomato have their own)
- **Greenhouse/Lever** (a few westernized startups)

```python
INDIA_UNICORNS = {
    "Razorpay": {"ats": "darwinbox", "ats_slug": "razorpay"},
    "PhonePe": {"ats": "workday", "careers_url": "https://careers.phonepe.com"},
    "CRED": {"ats": "lever", "ats_slug": "cred"},
    "Groww": {"ats": "darwinbox", "ats_slug": "groww"},
    "Meesho": {"ats": "greenhouse", "ats_slug": "meesho"},
    "Zepto": {"ats": "custom", "careers_url": "https://jobs.zepto.com"},
    "Swiggy": {"ats": "custom", "careers_url": "https://careers.swiggy.com"},
    "Zomato": {"ats": "custom", "careers_url": "https://www.zomato.com/careers"},
    "Dream11": {"ats": "lever", "ats_slug": "dream-sports"},
    "BrowserStack": {"ats": "greenhouse", "ats_slug": "browserstack"},
    "Postman": {"ats": "greenhouse", "ats_slug": "postman"},
    "Freshworks": {"ats": "greenhouse", "ats_slug": "freshworks"},
    "ShareChat": {"ats": "lever", "ats_slug": "sharechat"},
    "InMobi": {"ats": "greenhouse", "ats_slug": "inmobi"},
    "Darwinbox": {"ats": "custom", "careers_url": "https://darwinbox.com/careers"},
    "Chargebee": {"ats": "greenhouse", "ats_slug": "chargebee"},
    "Flipkart": {"ats": "custom", "careers_url": "https://careers.flipkart.com"},
    "Myntra": {"ats": "custom", "careers_url": "https://careers.myntra.com"},
    "Paytm": {"ats": "custom", "careers_url": "https://paytm.com/careers"},
    "CoinDCX": {"ats": "lever", "ats_slug": "coindcx"},
    "Upstox": {"ats": "lever", "ats_slug": "upstox"},
    "HighRadius": {"ats": "greenhouse", "ats_slug": "highradius"},
    "Whatfix": {"ats": "greenhouse", "ats_slug": "whatfix"},
    "Perfios": {"ats": "custom", "careers_url": "https://perfios.com/careers"},
    "Juspay": {"ats": "custom", "careers_url": "https://juspay.io/careers"},
    "Pine Labs": {"ats": "workday", "careers_url": "https://pinelabs.com/careers"},
    "Navi": {"ats": "custom", "careers_url": "https://navi.com/careers"},
    "ACKO": {"ats": "greenhouse", "ats_slug": "acko"},
    "Cashfree": {"ats": "lever", "ats_slug": "cashfree"},
    "Fi Money": {"ats": "lever", "ats_slug": "fi-money"},
    "Unacademy": {"ats": "lever", "ats_slug": "unacademy"},
    "MPL": {"ats": "lever", "ats_slug": "mobilepremierleague"},
}
```

#### Layer 4 — Indian Product Companies

```python
INDIA_PRODUCT = {
    "Zoho": {"ats": "custom", "careers_url": "https://careers.zohocorp.com"},
    "Kissflow": {"ats": "custom", "careers_url": "https://kissflow.com/careers"},
    "Wingify": {"ats": "greenhouse", "ats_slug": "wingify"},
    "CleverTap": {"ats": "lever", "ats_slug": "clevertap"},
    "MoEngage": {"ats": "lever", "ats_slug": "moengage"},
    "WebEngage": {"ats": "custom", "careers_url": "https://webengage.com/careers"},
    "LeadSquared": {"ats": "custom", "careers_url": "https://leadsquared.com/careers"},
    "Capillary": {"ats": "greenhouse", "ats_slug": "capillary-technologies"},
    "Kovai": {"ats": "custom", "careers_url": "https://kovai.co/careers"},
    "Urban Company": {"ats": "lever", "ats_slug": "urban-company"},
    "Ninjacart": {"ats": "lever", "ats_slug": "ninjacart"},
    "Porter": {"ats": "custom", "careers_url": "https://porter.in/careers"},
    "Lenskart": {"ats": "custom", "careers_url": "https://lenskart.com/careers"},
}
```

#### Layers 5-12 (IT Services, Consulting, Semiconductor, AI, Government, Universities)

```python
INDIA_IT_SERVICES = {
    # All major IT services use SuccessFactors or custom ATS
    "TCS": {"ats": "custom", "careers_url": "https://ibegin.tcs.com"},
    "Infosys": {"ats": "successfactors", "careers_url": "https://career.infosys.com"},
    "Wipro": {"ats": "successfactors", "careers_url": "https://careers.wipro.com"},
    "HCLTech": {"ats": "successfactors", "careers_url": "https://careers.hcltech.com"},
    "Tech Mahindra": {"ats": "successfactors"},
    "LTIMindtree": {"ats": "successfactors"},
    "Mphasis": {"ats": "successfactors"},
    "Persistent": {"ats": "greenhouse", "ats_slug": "persistent-systems"},
    "Coforge": {"ats": "successfactors"},
    "Hexaware": {"ats": "successfactors"},
    "Capgemini India": {"ats": "successfactors"},
    "Accenture India": {"ats": "successfactors"},
    "Cognizant": {"ats": "successfactors"},
    "DXC Technology": {"ats": "successfactors"},
}

INDIA_SEMICONDUCTOR = {
    "Qualcomm India": {"ats": "workday", "india_filter": "India"},
    "Intel India": {"ats": "workday", "india_filter": "India"},
    "AMD India": {"ats": "workday", "india_filter": "India"},
    "Texas Instruments India": {"ats": "workday", "india_filter": "India"},
    "Synopsys India": {"ats": "workday", "india_filter": "India"},
    "Cadence India": {"ats": "workday", "india_filter": "India"},
    "Nvidia India": {"ats": "workday", "india_filter": "India"},
    "MediaTek India": {"ats": "custom", "careers_url": "https://careers.mediatek.com"},
    "ARM India": {"ats": "workday", "india_filter": "India"},
    "Broadcom India": {"ats": "workday", "india_filter": "India"},
}

INDIA_AI_STARTUPS = {
    "Sarvam AI": {"ats": "lever", "discovery_source": "india_ai"},
    "Krutrim": {"ats": "custom", "discovery_source": "india_ai"},
    "E42 AI": {"ats": "custom", "discovery_source": "india_ai"},
    "Mad Street Den": {"ats": "lever", "discovery_source": "india_ai"},
    "Observe.AI": {"ats": "greenhouse", "ats_slug": "observe-ai"},
    "Uniphore": {"ats": "greenhouse", "ats_slug": "uniphore"},
    "Yellow.ai": {"ats": "lever", "ats_slug": "yellow-ai"},
    "Haptik": {"ats": "lever", "ats_slug": "haptik"},
}

INDIA_GOVERNMENT = {
    # Government organizations use custom portals — Scraping/RSS where available
    "NIC": {"ats": "custom", "careers_url": "https://nic.in/recruitment"},
    "ISRO": {"ats": "custom", "careers_url": "https://www.isro.gov.in/careers.html"},
    "DRDO": {"ats": "custom", "careers_url": "https://www.drdo.gov.in/join-drdo"},
    "CDAC": {"ats": "custom", "careers_url": "https://www.cdac.in/index.aspx?id=careers"},
    "BEL": {"ats": "custom", "careers_url": "https://bel-india.in/Careers"},
    "BARC": {"ats": "custom", "careers_url": "https://barc.gov.in/recruitment.html"},
}

INDIA_UNIVERSITIES = {
    # IITs, IISc, IIITs post research and faculty positions
    "IIT Bombay": {"ats": "custom", "careers_url": "https://www.iitb.ac.in/en/careers"},
    "IIT Delhi": {"ats": "custom", "careers_url": "https://home.iitd.ac.in/jobs.php"},
    "IIT Madras": {"ats": "custom", "careers_url": "https://careers.iitm.ac.in"},
    "IISc Bengaluru": {"ats": "custom", "careers_url": "https://iisc.ac.in/opportunities"},
}
```

### MSME Strategy

Direct crawling of millions of MSMEs is not feasible. Instead:

1. **Naukri.com API** (official partner API where legally available) — MSMEs predominantly post here
2. **Indeed India** (via JobSpy scraper) — aggregates MSME jobs
3. **Startup India DPIIT Registry** — funded startups with verified details
4. **Allow company self-registration** in future via ATLAS company claim feature

---

## 8. Global Coverage — Top 40 Countries

### Coverage Priority Matrix

| Tier | Countries | Primary ATS Platforms | Strategy |
|---|---|---|---|
| **Priority 1** | 🇮🇳 India | Darwinbox, SuccessFactors, custom | India-first dedicated connectors |
| **Priority 2** | 🇺🇸 USA | Greenhouse, Lever, Ashby, Workday | Existing + expand |
| **Priority 3** | 🇬🇧 UK, 🇩🇪 Germany, 🇨🇦 Canada, 🇦🇺 Australia | Workday, SmartRecruiters | Country-filtered queries |
| **Priority 4** | 🇸🇬 Singapore, 🇯🇵 Japan, 🇰🇷 South Korea, 🇦🇪 UAE | Mixed | Targeted company lists |
| **Priority 5** | 🇫🇷 France, 🇳🇱 Netherlands, 🇸🇪 Sweden, 🇨🇭 Switzerland | Workday, Personio | European connectors |
| **Priority 6** | 🇧🇷 Brazil, 🇲🇽 Mexico, 🇦🇷 Argentina, 🇨🇴 Colombia | LinkedIn, Workday | LatAm connector |
| **Priority 7** | 🇵🇱 Poland, 🇨🇿 Czech, 🇷🇴 Romania, 🇺🇦 Ukraine | Workday, Greenhouse | Eastern Europe |
| **Priority 8** | 🇿🇦 South Africa, 🇳🇬 Nigeria, 🇰🇪 Kenya, 🇪🇬 Egypt | LinkedIn, SmartRecruiters | Africa connector |

### Country-Specific ATS Notes

- **UK**: Reed, Totaljobs aggregators alongside Greenhouse/Lever/Workday
- **Germany**: StepStone, XING Jobs, Personio (German HR SaaS)
- **Singapore**: MyCareersFuture.sg (government job portal, has an API)
- **UAE**: Bayt.com, GulfTalent (both have APIs)
- **Japan**: Recruit Holdings (Glassdoor parent) — Japan job data
- **Brazil**: Catho, VAGAS.com.br — Portuguese job portals
- **Poland**: Pracuj.pl — dominant Polish job board with API

### Implementation: Country Filter on Global ATS

Most global companies on Greenhouse/Workday post for multiple countries. The connector must support a `country_filter` parameter:

```python
async def fetch_greenhouse_jobs(
    company_slug: str,
    country_filter: Optional[str] = None    # "India", "UK", "Germany"
) -> List[RawJob]:
    url = f"https://boards-api.greenhouse.io/v1/boards/{company_slug}/jobs"
    params = {"content": "true"}
    r = await client.get(url, params=params)
    jobs = r.json().get("jobs", [])
    
    if country_filter:
        jobs = [j for j in jobs if country_filter.lower() in 
                (j.get("location", {}).get("name", "")).lower()]
    
    return [_parse_greenhouse_job(j, company_slug) for j in jobs]
```

---

## 9. Smart Change Detection & Incremental Sync

### Job Hash Strategy

Every job gets a content hash computed from its meaningful fields. If the hash hasn't changed since last crawl, we skip it entirely.

```python
import hashlib
import json

def compute_job_hash(job: Dict[str, Any]) -> str:
    """
    Compute a deterministic hash of job content for change detection.
    Only include fields that, if changed, require re-processing.
    """
    content = {
        "title": job.get("title", ""),
        "description": job.get("description", ""),
        "location": job.get("location", ""),
        "salary_min": job.get("salary_min"),
        "salary_max": job.get("salary_max"),
        "employment_type": job.get("employment_type", ""),
        "experience_level": job.get("experience_level", ""),
        "requirements": job.get("requirements", []),
    }
    serialized = json.dumps(content, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(serialized.encode()).hexdigest()[:16]
```

### Change Action Table

| Change Detected | Action |
|---|---|
| Nothing changed (same hash) | `SKIP` — no DB write |
| New job (hash not in DB) | `INSERT` → run Job Intelligence |
| Description changed | `UPDATE description` → rerun Job Intelligence |
| Requirements changed | `UPDATE requirements` → recompute matching for affected users |
| Salary changed | `UPDATE salary` only — no intelligence rerun needed |
| Job URL changed | `UPDATE url` only — minimal update |
| Job disappeared from ATS | `ARCHIVE` → move to archive |
| Job reappeared (was archived) | `RESTORE` → move back to active |

```python
# backend/app/jobs/change_detector.py

class ChangeAction(str, Enum):
    SKIP = "skip"
    INSERT = "insert"
    UPDATE_DESCRIPTION = "update_description"
    UPDATE_REQUIREMENTS = "update_requirements"
    UPDATE_SALARY = "update_salary"
    UPDATE_URL = "update_url"
    ARCHIVE = "archive"
    RESTORE = "restore"

def detect_change(
    incoming: Dict[str, Any],
    existing: Optional[Dict[str, Any]]
) -> ChangeAction:
    if existing is None:
        return ChangeAction.INSERT
    
    incoming_hash = compute_job_hash(incoming)
    if incoming_hash == existing.get("content_hash"):
        return ChangeAction.SKIP
    
    # Fine-grained change detection
    if incoming.get("description") != existing.get("description"):
        return ChangeAction.UPDATE_DESCRIPTION
    
    if (incoming.get("salary_min") != existing.get("salary_min") or
            incoming.get("salary_max") != existing.get("salary_max")):
        return ChangeAction.UPDATE_SALARY
    
    if incoming.get("url") != existing.get("url"):
        return ChangeAction.UPDATE_URL
    
    return ChangeAction.UPDATE_REQUIREMENTS
```

### Company-Level Incremental Sync

Track the last successful crawl per company. On next crawl, only fetch jobs posted/modified since that timestamp where the ATS supports it:

```python
# Greenhouse supports since_id parameter for incremental fetching
# Lever supports created_at_after parameter
# Ashby supports updatedAfter parameter
# Workday does NOT support incremental — must full-scan

async def fetch_greenhouse_incremental(
    company_slug: str,
    since_timestamp: Optional[int]  # Unix seconds
) -> List[RawJob]:
    if since_timestamp:
        # Greenhouse doesn't have a "since" param, but jobs are returned
        # ordered by date. We can stop early when we hit old jobs.
        # For now: full fetch + client-side filter
        pass
```

---

## 10. Active/Archive Separation

### Why This Matters

With 100,000+ jobs tracked over time, the DB will accumulate millions of historical records. Without separation, every candidate query scans the entire table.

### Schema Design

```sql
-- Active jobs: fast, indexed, small table, always queried
CREATE TABLE jobs_active (
    -- Same schema as current jobs table
    -- Only contains jobs where active = TRUE
);

-- Archive jobs: large, partitioned by year, never queried for matching
CREATE TABLE jobs_archive (
    -- Same schema but partitioned
    archived_at BIGINT NOT NULL,
    archive_reason VARCHAR(100),     -- "job_closed", "company_defunct", "duplicate"
) PARTITION BY RANGE (archived_at);

-- Archive partitions per year
CREATE TABLE jobs_archive_2024 PARTITION OF jobs_archive
    FOR VALUES FROM (1704067200000) TO (1735689600000);
    
CREATE TABLE jobs_archive_2025 PARTITION OF jobs_archive
    FOR VALUES FROM (1735689600000) TO (1767225600000);

CREATE TABLE jobs_archive_2026 PARTITION OF jobs_archive
    FOR VALUES FROM (1767225600000) TO (1798761600000);
```

### Archive Policy

```python
# Jobs are archived when:
# 1. They disappear from their source ATS (job closed, filled, or expired)
# 2. They are older than 90 days and have not been updated
# 3. The company marks a hiring freeze

ARCHIVE_RULES = {
    "disappeared_from_ats": True,     # Immediate archive
    "older_than_days": 90,            # 90-day TTL for stale listings
    "company_hiring_freeze": True,    # Archive all jobs from frozen companies
}
```

---

## 11. Canonical Grouping

### Problem Being Solved

When "Software Engineer — New York", "Software Engineer — San Francisco", and "Software Engineer — Remote" are all posted by Google for the same team, they are 3 different jobs from a matching standpoint but should share:
- The same Job Intelligence analysis (requirements, skills, description)
- The same ATS score computation
- The same company intelligence linkage

### Canonical Group Schema (already exists in DB — extend it)

```sql
ALTER TABLE canonical_groups ADD COLUMN IF NOT EXISTS
    content_hash VARCHAR(32),                   -- hash of normalized title+requirements
    intel_inherited_from VARCHAR(255),          -- representative job ID
    group_quality_score FLOAT,                  -- data completeness score
    location_count INT,                         -- how many location variants
    total_openings INT;                         -- how many total openings in this group
```

### Grouping Algorithm

```python
def compute_canonical_key(job: Dict) -> str:
    """
    Two jobs are canonical equivalents if they share:
    - Same company (canonical)
    - Same normalized title (slug)
    - Same employment type
    """
    company_slug = make_company_slug(job["company"])
    title_slug = make_title_slug(job["title"])
    emp_type = job.get("employment_type", "full-time")
    return f"{company_slug}::{title_slug}::{emp_type}"
```

### Intelligence Inheritance

```
CanonicalGroup (Google :: Software Engineer :: full-time)
    ├── Representative Job (richest description, best location)
    │       └── Job Intelligence (computed once)
    │               └── Matching (computed once per user)
    ├── Opening: Google SWE — New York        (inherits intelligence)
    ├── Opening: Google SWE — San Francisco   (inherits intelligence)
    ├── Opening: Google SWE — Hyderabad       (inherits intelligence)
    └── Opening: Google SWE — Remote          (inherits intelligence)
```

---

## 12. Data Acquisition Pipeline — How to Get All These Jobs

### The Complete Acquisition Guide

This section answers the most critical question: **exactly how do we get jobs from each source?**

#### Source 1: Greenhouse (Public API — No Auth)

```
HOW: Direct REST API call
AUTH: None required
DOCS: https://developers.greenhouse.io/job-board.html
RATE LIMIT: ~60 req/min per IP
INCREMENTAL: No native support (must full-scan per company)
INDIA SUPPORT: Filter by location field containing "India"

ENDPOINT: GET https://boards-api.greenhouse.io/v1/boards/{company_slug}/jobs?content=true
RESPONSE: JSON with jobs array, each job has:
  - id, title, location.name, absolute_url, content (HTML description)
  - departments, offices

COMPANIES: 500+ on Greenhouse. Auto-discover via:
  1. https://boards.greenhouse.io/ (company directory)
  2. Existing 120-company list in ats_poller.py
  3. YC company websites → detect Greenhouse URL pattern
```

#### Source 2: Lever (Public API — No Auth)

```
HOW: Direct REST API call
AUTH: None required
DOCS: https://hire.lever.co/developer/postings
RATE LIMIT: Generous, ~100 req/min
INCREMENTAL: YES — ?created_at_after=TIMESTAMP parameter

ENDPOINT: GET https://api.lever.co/v0/postings/{company_slug}?mode=json
RESPONSE: JSON array of postings, each has:
  - id, text (title), descriptionPlain, categories.location, hostedUrl
  - lists (sections), createdAt (milliseconds)

INCREMENTAL: GET https://api.lever.co/v0/postings/{company_slug}?mode=json&created_at_after=TIMESTAMP
```

#### Source 3: Ashby (Public API — No Auth)

```
HOW: Direct REST API call
AUTH: None required
ENDPOINT: GET https://api.ashbyhq.com/posting-api/job-board/{company_slug}
RESPONSE: JSON with jobs array, each job has:
  - id, title, location, descriptionPlain, jobUrl, updatedAt

INCREMENTAL: YES — use updatedAt field for comparison
COMPANY DISCOVERY: https://jobs.ashbyhq.com/ lists all companies
```

#### Source 4: Workday (CRITICAL — 20% of market, 0% covered)

```
HOW: Structured reverse-engineering of Workday job board API
AUTH: No auth for public job listings (read-only public jobs)
RATE LIMIT: Strict — must use human-like delays

WORKDAY API PATTERN (discovered via browser network inspection):
POST https://{company}.wd{N}.myworkdayjobs.com/wday/cxs/{company}/{board}/jobs

BODY:
{
  "appliedFacets": {},
  "limit": 20,
  "offset": 0,
  "searchText": ""
}

RESPONSE: JSON with jobPostings array, each has:
  - title, locationsText, externalPath (apply URL), postedOn, bulletFields

PAGINATION: offset + limit (up to 20 per page)
INDIA FILTER: appliedFacets with location facet = "India"

COMPANY-SPECIFIC URLS (examples):
  Microsoft: https://microsoft.wd1.myworkdayjobs.com/...
  Walmart:   https://walmart.wd5.myworkdayjobs.com/...
  Target:    https://target.wd1.myworkdayjobs.com/...
  Amazon:    amazon.jobs (does NOT use Workday — uses custom ATS)

STRATEGY: 
  1. Maintain a lookup table of company → Workday subdomain + board name
  2. Use async concurrent fetching with rate limiting (max 3 concurrent per company)
  3. Parse HTML for description (Workday embeds description in separate page call)
```

#### Source 5: SmartRecruiters (Public API)

```
HOW: REST API — public job postings require no auth
ENDPOINT: GET https://api.smartrecruiters.com/v1/companies/{company_id}/postings
DOCS: https://dev.smartrecruiters.com/customer-api/live-docs/job-posting-api/
COMPANY ID: discoverable from career page URL
             https://careers.smartrecruiters.com/{company_id}/

INDIA FILTER: ?countryCode=IN parameter
```

#### Source 6: iCIMS

```
HOW: Varies by company. iCIMS has no standard public API.
STRATEGY: 
  1. Each company has a unique iCIMS portal URL
  2. Many have JSON feeds at /jobs/feed/json or /api/jobs
  3. Requires company-specific URL pattern lookup table
  
EXAMPLES:
  Akamai: https://akamai.icims.com/jobs/search
  Humana:  https://careers.humana.com (iCIMS-powered)
```

#### Source 7: SAP SuccessFactors

```
HOW: Reverse-engineered OData API
AUTH: No auth for public job listings

ENDPOINT PATTERN:
GET https://{company}.successfactors.com/odata/v2/JobRequisitionLocale
    ?$format=json
    &$filter=...

COMPANY PORTAL: https://{company}.successfactors.eu/career?company={company_id}

INDIA FILTER: country filter in OData query

TOP COMPANIES ON SUCCESSFACTORS IN INDIA:
  Infosys, Wipro, HCLTech, TCS, Tech Mahindra, Honeywell,
  Siemens, Bosch, SAP India, Deutsche Bank India

NOTE: SuccessFactors has multiple data centers (SF1, SF2, SF3, EU, etc.)
      Each company may be on a different data center. Must detect this.
```

#### Source 8: Darwinbox (India's #1 HR Platform)

```
HOW: Darwinbox has a public careers portal API
ENDPOINT: https://careers.darwinbox.com/ms/{company_slug}
          The page loads job data via API call to:
          POST https://careers.darwinbox.com/ms/api/jobOpenings
          
BODY: {"limit": 50, "offset": 0, "company": "{company_slug}"}
RESPONSE: JSON with list of job openings

COMPANIES ON DARWINBOX (India):
  Razorpay, Meesho, Groww, PhonePe, CRED, Paytm Money,
  Nykaa, Zetwerk, Shiprocket, Udaan, BharatPe
  (2000+ companies — Darwinbox is massive in India)

COMPANY DISCOVERY:
  Darwinbox lists their customers at https://darwinbox.com/customers
  Also discoverable via careers.darwinbox.com company directory
```

#### Source 9: Custom Company Career Pages

```
For companies with custom ATS or no known ATS:

STRATEGY 1: JSON Feed Detection
  Many companies publish a jobs.json or careers.json at a predictable path:
  https://careers.{company}.com/jobs.json
  https://{company}.com/api/jobs
  https://about.{company}.com/careers/jobs.json

STRATEGY 2: RSS Feed Detection
  Some companies publish job RSS feeds:
  https://careers.{company}.com/feed/rss
  https://{company}.com/jobs.rss

STRATEGY 3: Structured Data (Schema.org JobPosting)
  Companies with good SEO embed schema.org/JobPosting structured data
  in their career pages. This is machine-readable without scraping.
  
STRATEGY 4: Sitemap-based Discovery
  https://{company}.com/sitemap.xml → find job posting URLs
  
IMPLEMENTATION:
  AutoDetect class runs all 4 strategies in parallel with a timeout.
  Whichever returns results first becomes the connector.
```

#### Source 10: Free Public Job APIs (Tier 3)

```
These are completely free, no auth required, and return full descriptions:

1. REMOTIVE
   URL: https://remotive.com/api/remote-jobs?category=software-dev&limit=500
   Jobs: Remote tech jobs (~500 per call)
   Auth: None
   Countries: Global (mostly USA/Europe)
   
2. ARBEITNOW
   URL: https://www.arbeitnow.com/api/job-board-api?page={N}
   Jobs: Remote + European jobs (up to 500 per page)
   Auth: None
   Countries: Europe, Remote
   
3. JOBICY
   URL: https://jobicy.com/api/v2/remote-jobs?count=50&industry=engineering
   Jobs: Remote engineering jobs
   Auth: None
   Countries: Remote

4. WE WORK REMOTELY
   URL: https://weworkremotely.com/categories/{category}.json
   Jobs: Remote programming jobs by category
   Auth: None
   Countries: Remote

5. MYCAREERSFUTURE (Singapore government)
   URL: https://api.mycareersfuture.gov.sg/v2/search?search=&sortBy=new_posting_date
   Jobs: All Singapore jobs
   Auth: None
   Countries: Singapore

6. AUTHENTIC JOBS
   URL: http://feeds.authenticjobs.com/authenticjobs
   Jobs: Design + dev jobs
   Auth: None
   
7. NODESK
   URL: https://nodesk.co/remote-jobs/engineering/feed/
   Jobs: Remote engineering jobs (RSS)
   Auth: None

8. GITHUB JOBS (Archive feeds — SimplifyJobs, PittCSC)
   CURRENTLY USED — expand to include PittCSC and other community repos
```

#### Source 11: LinkedIn (Carefully)

```
STATUS: LinkedIn does NOT have a public jobs API.
        Their official API requires partnership approval.

APPROACH: JobSpy (already exists in codebase — jobspy_scraper.py)
  JobSpy uses Playwright to emulate a browser and extract job listings
  from LinkedIn's public job search pages (not profile pages).
  
  This is used by millions of people and is generally considered
  acceptable for personal/research use, but:
  - Never use personal accounts
  - Respect rate limits
  - Never store personal data about job posters
  - Maximum 100 jobs per query

INDIA SPECIFIC:
  LinkedIn India search: location=India in query params
  Naukri.com: India's #1 job board — has a partner API program
  Shine.com: Another major India board
  TimesJobs: Print Media owned India job board
```

#### Source 12: Startup & VC Discovery APIs

```
1. Y COMBINATOR (Free, Official)
   URL: https://yc-oss.github.io/api/batches/all.json
   Returns: All YC companies across all batches
   Fields: name, url, status, country, team_size, industries, batch
   
2. PRODUCTIVI (Startup funding data)
   Various public APIs track funding rounds.
   
3. CRUNCHBASE (Paid — $29/mo for Basic API)
   Returns: Company name, website, funding, HQ, employee count
   Decision: Could be worth it for comprehensive discovery
   
4. TRACXN (Indian startup database)
   India-focused startup tracking
   Has an API for licensed partners

5. INC42 (Indian startup news)
   Covers Indian unicorns and funded startups
   
6. NASSCOM EMERGE 50
   Annual list of top emerging tech companies in India
   Public list, manually maintained as CSV

7. ECONOMIC TIMES STARTUP AWARDS
   Annual list of India's top startups
```

### Data Source Composition Targets

After Phase A, the job data should come from:

| Source | Target Share | Quality |
|---|---|---|
| Official company career APIs (Greenhouse/Lever/Ashby) | 30% | ⭐⭐⭐⭐⭐ |
| Workday scraper (GCCs, Fortune 500) | 20% | ⭐⭐⭐⭐ |
| SuccessFactors/Darwinbox (India IT + Unicorns) | 15% | ⭐⭐⭐⭐ |
| SmartRecruiters / iCIMS | 10% | ⭐⭐⭐ |
| Curated startup connectors (YC, unicorns) | 10% | ⭐⭐⭐⭐ |
| Free public APIs (Remotive, Arbeitnow) | 5% | ⭐⭐⭐ |
| Government/university custom pages | 5% | ⭐⭐⭐ |
| SimplifyJobs + PittCSC (existing) | 5% | ⭐⭐⭐⭐ |

---

## 13. Database Schema Changes

### New Tables Required

```sql
-- 1. Company Registry (replaces passive companies table)
-- (See Section 4 above for full schema)

-- 2. Content hash tracking for incremental sync
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS content_hash VARCHAR(32);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS last_hash_change BIGINT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS archived_at BIGINT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS archive_reason VARCHAR(100);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS country VARCHAR(100);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS registry_company_id VARCHAR(255);

-- 3. Connector health tracking
CREATE TABLE connector_health (
    id VARCHAR(255) PRIMARY KEY,
    connector_name VARCHAR(100) NOT NULL,
    company_registry_id VARCHAR(255),
    last_check BIGINT,
    status VARCHAR(50),               -- "healthy", "degraded", "dead"
    avg_response_ms FLOAT,
    success_rate_7d FLOAT,
    jobs_fetched_7d INT,
    last_error TEXT,
    creation_time BIGINT NOT NULL
);

-- 4. Ingestion run details (expand existing)
ALTER TABLE job_ingestion_runs ADD COLUMN IF NOT EXISTS
    connector_name VARCHAR(100),
    companies_crawled INT DEFAULT 0,
    companies_failed INT DEFAULT 0,
    countries_covered TEXT[],
    incremental BOOLEAN DEFAULT TRUE;

-- 5. Company discovery queue
CREATE TABLE company_discovery_queue (
    id VARCHAR(255) PRIMARY KEY,
    company_name TEXT NOT NULL,
    website TEXT,
    discovery_source TEXT,
    ats_detected VARCHAR(100),
    priority INT DEFAULT 5,
    status VARCHAR(50) DEFAULT 'pending',  -- "pending", "processing", "done", "failed"
    created_at BIGINT NOT NULL,
    processed_at BIGINT
);
```

---

## 14. Connector Implementation Specifications

### File Structure for Connectors

```
backend/app/connectors/
├── __init__.py
├── base.py                    # ATSConnector abstract base class
├── registry.py                # ConnectorRegistry — maps ATS name to connector class
├── greenhouse/
│   ├── __init__.py
│   ├── connector.py           # GreenhouseConnector(ATSConnector)
│   ├── discovery.py           # Company discovery from Greenhouse
│   └── tests/
│       ├── test_connector.py
│       └── test_discovery.py
├── lever/
│   ├── connector.py           # LeverConnector(ATSConnector)
│   └── ...
├── ashby/
│   ├── connector.py           # AshbyConnector(ATSConnector)
│   └── ...
├── workday/
│   ├── connector.py           # WorkdayConnector(ATSConnector)
│   ├── url_resolver.py        # Resolve company to Workday URL
│   └── ...
├── smartrecruiters/
│   ├── connector.py
│   └── ...
├── successfactors/
│   ├── connector.py
│   └── ...
├── darwinbox/
│   ├── connector.py           # INDIA CRITICAL
│   └── ...
├── custom_api/
│   ├── connector.py           # For companies with JSON/RSS feeds
│   ├── autodetect.py          # Auto-detect what type of feed a company has
│   └── ...
└── free_apis/
    ├── remotive.py
    ├── arbeitnow.py
    ├── jobicy.py
    ├── mycareersfuture.py     # Singapore government portal
    └── weworkremotely.py
```

### Connector Registry

```python
# backend/app/connectors/registry.py

CONNECTOR_MAP = {
    "greenhouse":       "app.connectors.greenhouse.connector.GreenhouseConnector",
    "lever":            "app.connectors.lever.connector.LeverConnector",
    "ashby":            "app.connectors.ashby.connector.AshbyConnector",
    "workday":          "app.connectors.workday.connector.WorkdayConnector",
    "smartrecruiters":  "app.connectors.smartrecruiters.connector.SmartRecruitersConnector",
    "icims":            "app.connectors.icims.connector.ICIMSConnector",
    "successfactors":   "app.connectors.successfactors.connector.SuccessFactorsConnector",
    "taleo":            "app.connectors.taleo.connector.TaleoConnector",
    "oracle_recruiting": "app.connectors.oracle.connector.OracleRecruitingConnector",
    "darwinbox":        "app.connectors.darwinbox.connector.DarwinboxConnector",
    "custom_api":       "app.connectors.custom_api.connector.CustomAPIConnector",
    "custom_rss":       "app.connectors.custom_api.connector.CustomRSSConnector",
    "custom_json":      "app.connectors.custom_api.connector.CustomJSONConnector",
}

def get_connector(ats_platform: str) -> ATSConnector:
    class_path = CONNECTOR_MAP.get(ats_platform)
    if not class_path:
        raise ValueError(f"No connector found for ATS: {ats_platform}")
    module_path, class_name = class_path.rsplit(".", 1)
    module = importlib.import_module(module_path)
    return getattr(module, class_name)()
```

### Registry-Driven Orchestrator

```python
# backend/app/ingestion/orchestrator.py

class IngestionOrchestrator:
    """
    The master ingestion coordinator. Reads from company_registry,
    selects the right connector per company, runs incremental sync,
    and dispatches to Job Intelligence.
    """
    
    async def run_cycle(self, force_full: bool = False) -> IngestionReport:
        # 1. Load companies due for crawl
        due_companies = await self._get_due_companies()
        
        # 2. Group by ATS platform (batch same-connector companies)
        by_platform = self._group_by_platform(due_companies)
        
        # 3. Run each platform concurrently (but throttle per platform)
        results = await asyncio.gather(*[
            self._run_platform(platform, companies, force_full)
            for platform, companies in by_platform.items()
        ])
        
        return IngestionReport.from_results(results)
    
    async def _run_platform(
        self, 
        platform: str, 
        companies: List[CompanyRegistryEntry],
        force_full: bool
    ) -> PlatformResult:
        connector = get_connector(platform)
        semaphore = asyncio.Semaphore(
            MAX_CONCURRENT_PER_PLATFORM.get(platform, 10)
        )
        
        async def crawl_company(company: CompanyRegistryEntry):
            async with semaphore:
                since = None if force_full else company.last_crawled_at
                try:
                    raw_jobs = await connector.discover_jobs(
                        company.ats_slug, 
                        since_timestamp=since
                    )
                    await self._process_jobs(raw_jobs, company)
                    await self._update_company_crawl_status(company.id, "ok")
                except Exception as e:
                    await self._update_company_crawl_status(company.id, "failing", str(e))
        
        await asyncio.gather(*[crawl_company(c) for c in companies])
```

---

## 15. Observability & Dashboards

### Metrics to Track

```python
# Connector Health Metrics
connector_health_status         # "healthy" | "degraded" | "dead" per connector
connector_avg_response_ms       # P50, P95, P99 response times
connector_success_rate          # 7-day rolling success rate
connector_jobs_fetched          # Total jobs fetched per crawl cycle

# Coverage Metrics
companies_in_registry           # Total companies tracked
companies_actively_crawled      # Companies with successful crawls in last 7 days
companies_failing               # Companies with consecutive failures
country_coverage                # Breakdown by country
ats_platform_distribution       # % of companies per ATS platform

# Data Quality Metrics
jobs_with_descriptions          # % of jobs with full descriptions
jobs_with_salary                # % of jobs with salary data
jobs_with_country               # % of jobs with country tag
duplicate_rate                  # % of incoming jobs that are duplicates
archive_rate                    # % of jobs archived per cycle

# Freshness Metrics
avg_job_age_days                # Average age of active jobs
oldest_job_in_db_days           # Oldest active job
last_full_cycle_duration_mins   # Time for last full ingestion cycle

# Performance Metrics
jobs_per_minute                 # Ingestion throughput
api_calls_per_minute            # Rate of external API calls
db_writes_per_minute            # Storage write rate
```

### Dashboard Design (FastAPI Admin Endpoints)

```
GET /admin/ingestion/status         # Current scheduler state
GET /admin/ingestion/health         # Connector health matrix
GET /admin/registry/stats           # Registry coverage stats
GET /admin/registry/companies       # Paginated company list with crawl status
GET /admin/jobs/coverage            # Country × ATS coverage heatmap
GET /admin/jobs/freshness           # Data freshness histogram
GET /admin/jobs/sources             # Jobs by source breakdown
```

---

## 16. Testing Strategy

### Test Categories

```
tests/
├── unit/
│   ├── test_company_registry.py      # Registry CRUD, alias resolution
│   ├── test_change_detector.py       # Hash computation, change detection logic
│   ├── test_connector_interface.py   # Base class contract validation
│   ├── test_normalization.py         # Job normalization (existing, extend)
│   └── test_deduplication.py        # Dedupe logic (existing, extend)
│
├── connectors/
│   ├── test_greenhouse_connector.py  # Live or recorded API responses
│   ├── test_lever_connector.py
│   ├── test_ashby_connector.py
│   ├── test_workday_connector.py
│   ├── test_darwinbox_connector.py
│   └── test_free_apis.py
│
├── integration/
│   ├── test_full_ingestion_cycle.py  # End-to-end pipeline test
│   ├── test_incremental_sync.py      # Verify incremental works correctly
│   └── test_archive_policy.py        # Verify archiving logic
│
├── performance/
│   ├── bench_ingestion_throughput.py  # Jobs per minute benchmark
│   └── bench_connector_latency.py     # Per-connector latency
│
└── fixtures/
    ├── greenhouse_response.json       # Recorded API responses for offline testing
    ├── lever_response.json
    ├── ashby_response.json
    └── workday_response.json
```

### Connector Test Pattern

```python
# tests/connectors/test_greenhouse_connector.py

import pytest
from unittest.mock import AsyncMock, patch
from app.connectors.greenhouse.connector import GreenhouseConnector

# Recorded fixture from real API
FIXTURE = {
    "jobs": [
        {
            "id": 7555520,
            "title": "Software Engineer, New Grad",
            "location": {"name": "San Francisco, CA"},
            "absolute_url": "https://boards.greenhouse.io/databricks/jobs/7555520",
            "content": "<p>We are looking for...</p>",
            "departments": [{"name": "Engineering"}]
        }
    ]
}

@pytest.mark.asyncio
async def test_greenhouse_basic_fetch():
    connector = GreenhouseConnector()
    with patch("httpx.AsyncClient.get", return_value=AsyncMock(
        status_code=200,
        json=lambda: FIXTURE
    )):
        jobs = await connector.discover_jobs("databricks")
        assert len(jobs) == 1
        assert jobs[0].title == "Software Engineer, New Grad"
        assert jobs[0].ats_source == "greenhouse"

@pytest.mark.asyncio
async def test_greenhouse_health():
    connector = GreenhouseConnector()
    report = await connector.health()
    assert report.status in ["healthy", "degraded", "dead"]

def test_greenhouse_supports_incremental():
    connector = GreenhouseConnector()
    # Greenhouse does not natively support incremental — must be false
    assert connector.supports_incremental_sync() == False
```

---

## 17. Performance Targets

| Metric | Target | Notes |
|---|---|---|
| Active Jobs in DB | 100,000+ | After full Phase A |
| Companies in Registry | 10,000+ | Across all layers and countries |
| Countries Covered | 40+ | India = Priority 1 |
| Ingestion Cycle Time | < 30 minutes | For incremental (most companies) |
| Full Resync Time | < 4 hours | For forced full refresh |
| Jobs/Minute (ingestion) | > 500 | Concurrent connector execution |
| API Rate Compliance | 100% | Never exceed per-platform limits |
| Description Coverage | > 80% | % of jobs with full descriptions |
| India Job Coverage | > 40% | % of active jobs from India |
| Deduplication Rate | < 10% | Incoming duplicate rate after hashing |
| Connector Uptime | > 95% | Per connector 7-day success rate |

---

## 18. Implementation Roadmap

### Phase A.1 — Foundation (Week 1-2)

**Priority: CRITICAL**

1. Create `company_registry` table in Supabase (schema above)
2. Build `ATSConnector` abstract base class (`backend/app/connectors/base.py`)
3. Migrate existing `ats_poller.py` Greenhouse/Lever/Ashby code into proper connector classes
4. Add content hash column to `jobs` table
5. Build `ChangeDetector` class
6. Seed registry with India Tier 1-4 companies (~500 companies)
7. Seed registry with existing 200 companies from `ats_poller.py`

### Phase A.2 — Workday Connector (Week 3)

**Priority: HIGH — Unlocks GCCs and Fortune 500**

1. Reverse-engineer Workday API for 50 top companies
2. Build `WorkdayConnector` with rate limiting and pagination
3. Test on: Walmart, Target, JPMorgan, Goldman Sachs, Honeywell
4. Add country filter support (`appliedFacets.country = "IN"`)
5. Estimated new jobs: +20,000

### Phase A.3 — SuccessFactors Connector (Week 3-4)

**Priority: HIGH — Unlocks IT Services in India**

1. Discover SuccessFactors API pattern (OData endpoint)
2. Build `SuccessFactorsConnector`
3. Test on: Infosys, Wipro, HCLTech, Tech Mahindra
4. Add support for multiple SuccessFactors data centers
5. Estimated new jobs: +15,000

### Phase A.4 — Darwinbox Connector (Week 4)

**Priority: CRITICAL for India — #1 India ATS**

1. Reverse-engineer Darwinbox careers portal API
2. Build `DarwinboxConnector`
3. Test on: Razorpay, Groww, Meesho, PhonePe
4. Seed registry with all Darwinbox companies discoverable from their directory
5. Estimated new jobs: +10,000 India-specific

### Phase A.5 — YC Company Discovery (Week 4-5)

**Priority: MEDIUM — Startup coverage**

1. Integrate YC OSS API (`yc-oss.github.io/api/batches/all.json`)
2. Auto-detect ATS for each YC company (visit their website, detect URL pattern)
3. Add to registry with tier=3 (startup)
4. Estimated new companies: +2,000

### Phase A.6 — Incremental Sync Engine (Week 5)

**Priority: HIGH — Performance**

1. Implement `IngestionOrchestrator` class
2. Replace scheduler with orchestrator
3. Add `next_crawl_at` scheduling per company
4. Test incremental correctness
5. Expected improvement: 30-min cycles instead of 4-hour cycles

### Phase A.7 — Active/Archive Separation (Week 6)

**Priority: MEDIUM — Scalability**

1. Add `is_archived`, `archived_at`, `archive_reason` to jobs table
2. Implement archive policy runner
3. Ensure matching never queries archived jobs
4. Add archive analytics endpoints

### Phase A.8 — Global Coverage (Week 7-8)

**Priority: MEDIUM**

1. Add SmartRecruiters connector
2. Add Singapore MyCareersFuture connector
3. Add UAE/Gulf connector
4. Add European free job APIs
5. Seed registry with global company list

### Phase A.9 — Observability (Week 8)

**Priority: MEDIUM**

1. Build admin dashboard endpoints
2. Add connector health tracking
3. Set up alerting for failing connectors
4. Build coverage heatmap data endpoint

---

## 19. Known Limitations & Risks

### Risk 1: Workday Anti-Scraping
**Risk Level: HIGH**  
Workday uses Cloudflare and bot detection. Some companies may block our IP.  
**Mitigation:** Use rotating request headers, respect `Retry-After` headers, add jitter to request timing, never hammer the same company faster than 1 req/5 sec.

### Risk 2: Darwinbox API Stability
**Risk Level: MEDIUM**  
Darwinbox's public API is not officially documented. It may change without notice.  
**Mitigation:** Version the API contract in our connector, add health checks, alert immediately on connector degradation.

### Risk 3: LinkedIn ToS
**Risk Level: HIGH**  
JobSpy accesses LinkedIn job search pages in a browser-emulated manner.  
**Mitigation:** Use only public search pages, never access user profiles, limit to 100 jobs per session, add randomized delays.

### Risk 4: Rate Limiting at Scale
**Risk Level: MEDIUM**  
With 10,000+ companies and 13 connectors, we will generate significant API traffic.  
**Mitigation:** Per-connector rate limiters, exponential backoff, crawl frequency reduced for small companies, prioritize active/large companies.

### Risk 5: Description Quality for IT Services
**Risk Level: MEDIUM**  
IT services companies (TCS, Infosys) often post generic job descriptions.  
**Mitigation:** Flag low-quality descriptions in job intelligence, use role-level templates where descriptions are empty.

### Risk 6: Government Portals Are Unstable
**Risk Level: LOW**  
Government job portals (ISRO, DRDO) have poor uptime and inconsistent formats.  
**Mitigation:** Very low crawl priority (weekly), graceful failure handling, manual review before publishing.

### Risk 7: Free Plan Database Limits
**Risk Level: HIGH**  
Supabase free plan has a 500MB database limit. 100,000 jobs with descriptions will exceed this.  
**Mitigation:** Upgrade to Supabase Pro ($25/mo) before Phase A goes live. Store descriptions in separate table (already done). Consider compressing job descriptions.

---

## 20. Completion Report Template

When Phase A is complete, generate `COMPANY_DISCOVERY_COMPLETED.md` with:

```markdown
# ATLAS Phase A: Company Discovery — Completion Report

## Summary
- Total companies in registry: {N}
- Total active jobs: {N}
- Countries covered: {N}
- ATS platforms supported: {N}

## Architecture Changes
- New files: {list}
- Modified files: {list}
- New Supabase tables: {list}

## Connector Coverage
| ATS | Status | Companies | Jobs |
|---|---|---|---|
| Greenhouse | ✅ | {N} | {N} |
| Lever | ✅ | {N} | {N} |
| Ashby | ✅ | {N} | {N} |
| Workday | ✅ | {N} | {N} |
| SuccessFactors | ✅ | {N} | {N} |
| Darwinbox | ✅ | {N} | {N} |
| SmartRecruiters | ✅ | {N} | {N} |
| iCIMS | ⚠️ Partial | {N} | {N} |
| Oracle Recruiting | ❌ | 0 | 0 |
| Taleo | ❌ | 0 | 0 |

## India Coverage
- Indian companies: {N}
- Indian jobs: {N} ({%} of total)
- Cities covered: Bengaluru, Mumbai, Hyderabad, Pune, Chennai, NCR/Delhi, Kolkata
- Layers covered: 1-12

## Performance Benchmarks
- Full ingestion cycle: {N} minutes
- Incremental cycle: {N} minutes
- Jobs/minute: {N}
- Description coverage: {N}%
- India job coverage: {N}%

## Known Limitations
{list}

## Next Steps
{list}
```

---

*This document is the living specification for ATLAS Phase A. All decisions documented here are subject to revision as implementation reveals new constraints. The architecture must remain extensible, incremental, and India-first.*

*Do not begin implementation until this document is reviewed and approved.*
