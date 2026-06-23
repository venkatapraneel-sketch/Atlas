"""
Direct ATS Company Poller — fetches jobs from Greenhouse, Lever, Ashby,
Remotive, Arbeitnow, Jobicy, and Wellfound public APIs.

SOURCE COVERAGE:
- Tier 1 ATS (Greenhouse, Lever, Ashby):  120+ verified company boards
- Tier 3 Free Job APIs:                   Remotive, Arbeitnow, Jobicy (no API key needed)
- Tier 4 Remote Boards:                   We Work Remotely (RSS/API)

WHY THIS IS BETTER THAN SIMPLIFY:
- Descriptions embedded in API response (no secondary fetch)
- Real-time data - jobs appear before SimplifyJobs sees them
- Multiple free public APIs as redundant sources
- Higher data quality (official APIs, not scraped HTML)
- Visa/sponsorship signals detected in job descriptions
"""

import httpx
import asyncio
import logging
import time
import re
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)

# ──────────────────────────────────────────────────────────────────────────────
# TIER 1: GREENHOUSE (120+ verified active boards)
# ──────────────────────────────────────────────────────────────────────────────

GREENHOUSE_COMPANIES = [
    # Hypergrowth Tech
    "spacex", "databricks", "stripe", "mongodb", "datadog", "waymo", "anthropic",
    "okta", "oscar", "brex", "roblox", "airbnb", "adyen", "elastic", "cloudflare",
    "pinterest", "figma", "twilio", "instacart", "reddit", "affirm", "gitlab",
    "robinhood", "intercom", "lyft", "rubrik", "jfrog", "motional", "coinbase",
    "gusto", "vercel", "chime", "discord", "duolingo", "dropbox", "peloton",
    "pagerduty", "labelbox", "planetscale", "upwork", "netlify",

    # Enterprise / Fortune 500 with Greenhouse
    "hubspot", "zendesk", "splunk", "crowdstrike", "fortinet", "palo-alto-networks",
    "zscaler", "snowflake", "amplitude", "mixpanel", "segment", "braze", "klaviyo",
    "outreach", "salesloft", "lattice", "rippling", "checkr", "modern-health",
    "devoted-health", "hinge-health", "navan", "scale-ai", "weights-biases",
    "hugging-face", "cohere", "together-ai", "mistral", "perplexity",

    # FinTech
    "plaid", "marqeta", "carta", "ramp", "mercury", "part", "dave", "greenlight",
    "acorns", "wealthsimple", "betterment", "sofi", "chime",

    # Healthcare Tech
    "tempus", "veeva", "doximity", "zocdoc", "ro", "hims", "nuo", "athenahealth",

    # Infrastructure & DevTools
    "hashicorp", "confluent", "cockroachdb", "timescale", "neon", "supabase",
    "fly-io", "railway", "deno", "pulumi", "earthly", "earthly", "buildkite",

    # Security
    "lacework", "sysdig", "wiz", "cybereason", "noname-security", "snyk",

    # AI / ML
    "cohere", "aleph-alpha", "stability-ai", "inflection", "adept", "cognition",
    "hume", "eleven-labs", "deepl", "jasper", "writer",

    # E-Commerce / Retail
    "shopify", "faire", "shein", "temu", "fashionphile", "goat", "grailed",

    # Media / Content
    "spotify", "soundcloud", "substack", "medium", "beehiiv", "ghost",

    # Aerospace / Hardware
    "astra", "relativity-space", "sarcos", "apptronik",

    # B2B SaaS
    "asana", "notion", "linear", "height", "clickup", "monday",
    "zapier", "make", "n8n", "retool", "airplane", "windmill",
    "airtable", "coda", "rows",

    # Data / Analytics
    "dbt-labs", "fivetran", "airbyte", "stitch", "rudderstack",
    "metabase", "preset", "count", "mode", "sigma",

    # Cyber / Trust
    "chainalysis", "elliptic", "chainguard", "endor",
]

# ──────────────────────────────────────────────────────────────────────────────
# TIER 1: LEVER (40+ verified active boards)
# ──────────────────────────────────────────────────────────────────────────────

LEVER_COMPANIES = [
    "floqast", "netflix", "airtable", "robinhood", "canva", "figma",
    "quora", "ziprecruiter", "doordash", "waymo", "palantir", "epic-games",
    "duolingo", "calm", "headspace", "strava", "allbirds", "warby-parker",
    "casper", "glossier", "ritual", "hims-hers", "oura", "whoop",
    "noom", "weight-watchers", "abbvie", "evolent",
    "open-ai", "openai", "scale-ai", "cohere", "mosaic-ml",
    "wealthfront", "webflow", "bubble", "retool", "zapier",
    "hashicorp", "dataiku", "collibra", "immuta", "alation",
]

# ──────────────────────────────────────────────────────────────────────────────
# TIER 1: ASHBY (30+ verified active boards)
# ──────────────────────────────────────────────────────────────────────────────

ASHBY_COMPANIES = [
    # AI-first companies
    "notion", "cohere", "cursor", "baseten", "modal", "linear", "render",
    "anyscale", "railway", "airbyte", "prefect", "runway",

    # Developer tools
    "deno", "neon", "turso", "xata", "tinybird", "qdrant", "weaviate",
    "chroma", "pinecone", "milvus", "qdrant",

    # Infrastructure
    "fly-io", "encore", "trigger-dev", "inngest", "temporal",
    "resend", "loops", "postmark", "sendgrid",

    # AI Startups
    "mistral", "together-ai", "replicate", "fal", "cerebras",
    "pika", "sora-ai", "luma-ai", "stability",

    # SaaS
    "cal", "dub", "papermark", "mintlify", "gitbook",
]

# ──────────────────────────────────────────────────────────────────────────────
# Visa/Sponsorship Detection
# ──────────────────────────────────────────────────────────────────────────────

SPONSORSHIP_POSITIVE_SIGNALS = [
    "visa sponsorship", "h-1b", "h1b", "will sponsor", "sponsorship available",
    "work authorization", "ead", "opt eligible", "f-1 opt", "immigration support",
    "we sponsor", "sponsor work visa", "international candidates welcome",
]

SPONSORSHIP_NEGATIVE_SIGNALS = [
    "no sponsorship", "not able to sponsor", "cannot sponsor", "unable to sponsor",
    "sponsorship not available", "must be authorized", "must have work authorization",
    "citizen or permanent resident", "us citizen only", "no visa", "no h1b",
    "green card required",
]

def _detect_sponsorship(description: str) -> Optional[bool]:
    """
    Returns True if sponsorship is available, False if explicitly denied,
    None if not mentioned.
    """
    text = description.lower()
    for signal in SPONSORSHIP_NEGATIVE_SIGNALS:
        if signal in text:
            return False
    for signal in SPONSORSHIP_POSITIVE_SIGNALS:
        if signal in text:
            return True
    return None


def _clean_html_simple(html: str) -> str:
    """Strip HTML tags and collapse whitespace."""
    from html import unescape
    text = unescape(html or "")
    text = re.sub(r'<[^>]*>', ' ', text)
    text = re.sub(r'\s+', ' ', text).strip()
    return text


def _detect_employment_type(title: str, description: str) -> str:
    """Detect employment type from title/description."""
    title_lower = title.lower()
    # 1. Quick checks on title (highly accurate)
    if re.search(r'\b(intern|internship|co-op|coop)\b', title_lower):
        return "internship"
    if re.search(r'\b(contract|contractor|freelance|consultant)\b', title_lower):
        return "contract"
    if re.search(r'\b(part-time|part time)\b', title_lower):
        return "part-time"

    # 2. Check title for senior keywords to prevent false positive internships from description keywords
    if re.search(r'\b(director|vp|head|manager|senior|sr\b|lead|principal|staff)\b', title_lower):
        return "full-time"

    # 3. Check combined title + description with proper word boundaries
    combined = (title + " " + description).lower()
    if re.search(r'\b(intern|internship|co-op|coop)\b', combined):
        return "internship"
    if re.search(r'\b(contract|contractor|freelance|consultant)\b', combined):
        return "contract"
    if re.search(r'\b(part-time|part time)\b', combined):
        return "part-time"
    return "full-time"


def _detect_experience_level(title: str) -> str:
    """Detect seniority level from job title."""
    t = title.lower()
    if re.search(r'\b(intern|internship|co-op|coop)\b', t):
        return "intern"
    if re.search(r'\b(entry|junior|jr\b|associate|new grad|graduate)\b', t):
        return "entry"
    if re.search(r'\b(senior|sr\b|lead|principal|staff|director|vp|head)\b', t):
        return "senior"
    return "mid"


# ──────────────────────────────────────────────────────────────────────────────
# GREENHOUSE FETCHER
# ──────────────────────────────────────────────────────────────────────────────

async def _fetch_greenhouse_company(
    client: httpx.AsyncClient,
    company_slug: str,
    semaphore: asyncio.Semaphore
) -> List[Dict[str, Any]]:
    """Fetch all open jobs for a company from Greenhouse job board API."""
    async with semaphore:
        try:
            url = f"https://boards-api.greenhouse.io/v1/boards/{company_slug}/jobs"
            params = {"content": "true"}  # Include description
            r = await client.get(url, params=params, timeout=15.0)

            if r.status_code == 404:
                return []
            if r.status_code != 200:
                logger.debug(f"Greenhouse: {company_slug} returned HTTP {r.status_code}")
                return []

            data = r.json()
            jobs_raw = data.get("jobs", [])

            results = []
            for job in jobs_raw:
                content_html = job.get("content") or job.get("description") or ""
                description = _clean_html_simple(content_html)[:8000]
                sponsorship = _detect_sponsorship(description)

                location_obj = job.get("location") or {}
                location = location_obj.get("name", "") if isinstance(location_obj, dict) else str(location_obj)

                title = job.get("title", "")
                results.append({
                    "id": str(job.get("id", "")),
                    "title": title,
                    "company_name": company_slug.replace("-", " ").title(),
                    "url": job.get("absolute_url", ""),
                    "locations": [location] if location else [],
                    "description": description,
                    "date_posted": int(time.time()),
                    "active": True,
                    "terms": [],
                    "_ats_source": "greenhouse",
                    "_ats_company": company_slug,
                    "_employment_type": _detect_employment_type(title, description),
                    "_experience_level": _detect_experience_level(title),
                    "_sponsorship": sponsorship,
                })

            if results:
                logger.info(f"Greenhouse: {company_slug} → {len(results)} jobs")
            return results

        except Exception as e:
            logger.debug(f"Greenhouse: {company_slug} failed: {e}")
            return []


# ──────────────────────────────────────────────────────────────────────────────
# LEVER FETCHER
# ──────────────────────────────────────────────────────────────────────────────

async def _fetch_lever_company(
    client: httpx.AsyncClient,
    company_slug: str,
    semaphore: asyncio.Semaphore
) -> List[Dict[str, Any]]:
    """Fetch all open jobs for a company from Lever postings API."""
    async with semaphore:
        try:
            url = f"https://api.lever.co/v0/postings/{company_slug}?mode=json"
            r = await client.get(url, timeout=15.0)

            if r.status_code == 404:
                return []
            if r.status_code != 200:
                logger.debug(f"Lever: {company_slug} returned HTTP {r.status_code}")
                return []

            jobs_raw = r.json()
            if not isinstance(jobs_raw, list):
                return []

            results = []
            for job in jobs_raw:
                desc_parts = []
                desc_plain = job.get("descriptionPlain") or ""
                if desc_plain:
                    desc_parts.append(desc_plain)
                for lst in (job.get("lists") or []):
                    title_text = lst.get("text") or ""
                    content = lst.get("content") or ""
                    if title_text:
                        desc_parts.append(f"\n{title_text}:")
                    if content:
                        desc_parts.append(_clean_html_simple(content))

                description = "\n".join(desc_parts)[:8000]
                sponsorship = _detect_sponsorship(description)

                categories = job.get("categories") or {}
                location = categories.get("location") or job.get("workplaceType") or ""
                team = categories.get("team") or ""
                title = job.get("text", "")

                results.append({
                    "id": job.get("id", ""),
                    "title": title,
                    "company_name": company_slug.replace("-", " ").title(),
                    "url": job.get("hostedUrl") or job.get("applyUrl") or "",
                    "locations": [location] if location else [],
                    "description": description,
                    "date_posted": int((job.get("createdAt") or 0) / 1000) if job.get("createdAt") else int(time.time()),
                    "active": True,
                    "terms": [],
                    "_ats_source": "lever",
                    "_ats_company": company_slug,
                    "_lever_team": team,
                    "_employment_type": _detect_employment_type(title, description),
                    "_experience_level": _detect_experience_level(title),
                    "_sponsorship": sponsorship,
                })

            if results:
                logger.info(f"Lever: {company_slug} → {len(results)} jobs")
            return results

        except Exception as e:
            logger.debug(f"Lever: {company_slug} failed: {e}")
            return []


# ──────────────────────────────────────────────────────────────────────────────
# ASHBY FETCHER
# ──────────────────────────────────────────────────────────────────────────────

async def _fetch_ashby_company(
    client: httpx.AsyncClient,
    company_slug: str,
    semaphore: asyncio.Semaphore
) -> List[Dict[str, Any]]:
    """Fetch all open jobs for a company from Ashby job board API."""
    async with semaphore:
        try:
            url = f"https://api.ashbyhq.com/posting-api/job-board/{company_slug}"
            r = await client.get(url, timeout=15.0)

            if r.status_code == 404:
                return []
            if r.status_code != 200:
                logger.debug(f"Ashby: {company_slug} returned HTTP {r.status_code}")
                return []

            data = r.json()
            jobs_raw = data.get("jobs") or []

            results = []
            for job in jobs_raw:
                description = job.get("descriptionPlain") or ""
                if not description:
                    desc_html = job.get("descriptionHtml") or job.get("description") or ""
                    description = _clean_html_simple(desc_html)
                description = description[:8000]
                sponsorship = _detect_sponsorship(description)

                location = job.get("location") or job.get("locationName") or ""
                if isinstance(location, dict):
                    location = location.get("name") or location.get("city") or ""

                title = job.get("title", "")
                results.append({
                    "id": job.get("id", ""),
                    "title": title,
                    "company_name": company_slug.replace("-", " ").title(),
                    "url": job.get("jobUrl") or job.get("applyUrl") or f"https://jobs.ashbyhq.com/{company_slug}/{job.get('id', '')}",
                    "locations": [location] if location else [],
                    "description": description,
                    "date_posted": int(time.time()),
                    "active": True,
                    "terms": [],
                    "_ats_source": "ashby",
                    "_ats_company": company_slug,
                    "_employment_type": _detect_employment_type(title, description),
                    "_experience_level": _detect_experience_level(title),
                    "_sponsorship": sponsorship,
                })

            if results:
                logger.info(f"Ashby: {company_slug} → {len(results)} jobs")
            return results

        except Exception as e:
            logger.debug(f"Ashby: {company_slug} failed: {e}")
            return []


# ──────────────────────────────────────────────────────────────────────────────
# TIER 3: REMOTIVE API (free, no key, 10k+ remote tech jobs)
# https://remotive.com/api-documentation
# ──────────────────────────────────────────────────────────────────────────────

async def _fetch_remotive_jobs(client: httpx.AsyncClient) -> List[Dict[str, Any]]:
    """Fetch remote tech jobs from Remotive public API."""
    try:
        url = "https://remotive.com/api/remote-jobs"
        params = {"limit": 500, "category": "software-dev"}
        r = await client.get(url, params=params, timeout=20.0)
        if r.status_code != 200:
            logger.warning(f"Remotive: HTTP {r.status_code}")
            return []

        data = r.json()
        jobs_raw = data.get("jobs", [])
        results = []

        for job in jobs_raw:
            description = _clean_html_simple(job.get("description", ""))[:8000]
            sponsorship = _detect_sponsorship(description)
            title = job.get("title", "")

            results.append({
                "id": str(job.get("id", "")),
                "title": title,
                "company_name": job.get("company_name", ""),
                "url": job.get("url", ""),
                "locations": ["Remote"],
                "description": description,
                "date_posted": int(time.time()),
                "active": True,
                "terms": [],
                "_ats_source": "remotive",
                "_ats_company": job.get("company_name", "").lower().replace(" ", "-"),
                "_employment_type": _detect_employment_type(title, description),
                "_experience_level": _detect_experience_level(title),
                "_sponsorship": sponsorship,
            })

        logger.info(f"Remotive: fetched {len(results)} remote tech jobs")
        return results

    except Exception as e:
        logger.warning(f"Remotive fetch failed: {e}")
        return []


# ──────────────────────────────────────────────────────────────────────────────
# TIER 3: ARBEITNOW API (free, no key, EU + remote jobs)
# https://www.arbeitnow.com/api/job-board-api
# ──────────────────────────────────────────────────────────────────────────────

async def _fetch_arbeitnow_jobs(client: httpx.AsyncClient) -> List[Dict[str, Any]]:
    """Fetch jobs from Arbeitnow public API."""
    try:
        results = []
        for page in range(1, 6):  # Up to 5 pages (500 jobs)
            url = f"https://www.arbeitnow.com/api/job-board-api?page={page}"
            r = await client.get(url, timeout=20.0)
            if r.status_code != 200:
                break

            data = r.json()
            jobs_raw = data.get("data", [])
            if not jobs_raw:
                break

            for job in jobs_raw:
                description = _clean_html_simple(job.get("description", ""))[:8000]
                sponsorship = _detect_sponsorship(description)
                title = job.get("title", "")
                location = "Remote" if job.get("remote") else (job.get("location") or "")

                results.append({
                    "id": job.get("slug", "") or str(hash(job.get("url", ""))),
                    "title": title,
                    "company_name": job.get("company_name", ""),
                    "url": job.get("url", ""),
                    "locations": [location] if location else ["Remote"],
                    "description": description,
                    "date_posted": int(time.time()),
                    "active": True,
                    "terms": [],
                    "_ats_source": "arbeitnow",
                    "_ats_company": job.get("company_name", "").lower().replace(" ", "-"),
                    "_employment_type": _detect_employment_type(title, description),
                    "_experience_level": _detect_experience_level(title),
                    "_sponsorship": sponsorship,
                })

        logger.info(f"Arbeitnow: fetched {len(results)} jobs")
        return results

    except Exception as e:
        logger.warning(f"Arbeitnow fetch failed: {e}")
        return []


# ──────────────────────────────────────────────────────────────────────────────
# TIER 3: JOBICY API (free, no key, remote jobs)
# https://jobicy.com/api/v2/remote-jobs
# ──────────────────────────────────────────────────────────────────────────────

async def _fetch_jobicy_jobs(client: httpx.AsyncClient) -> List[Dict[str, Any]]:
    """Fetch remote jobs from Jobicy public API."""
    try:
        url = "https://jobicy.com/api/v2/remote-jobs"
        params = {"count": 50, "industry": "engineering"}
        r = await client.get(url, params=params, timeout=20.0)
        if r.status_code != 200:
            logger.warning(f"Jobicy: HTTP {r.status_code}")
            return []

        data = r.json()
        jobs_raw = data.get("jobs", [])
        results = []

        for job in jobs_raw:
            description = _clean_html_simple(job.get("jobDescription", ""))[:8000]
            sponsorship = _detect_sponsorship(description)
            title = job.get("jobTitle", "")

            results.append({
                "id": str(job.get("id", "")),
                "title": title,
                "company_name": job.get("companyName", ""),
                "url": job.get("jobGeo", "") and job.get("url", "") or job.get("url", ""),
                "locations": ["Remote"],
                "description": description,
                "date_posted": int(time.time()),
                "active": True,
                "terms": [],
                "_ats_source": "jobicy",
                "_ats_company": job.get("companyName", "").lower().replace(" ", "-"),
                "_employment_type": _detect_employment_type(title, description),
                "_experience_level": _detect_experience_level(title),
                "_sponsorship": sponsorship,
            })

        logger.info(f"Jobicy: fetched {len(results)} remote jobs")
        return results

    except Exception as e:
        logger.warning(f"Jobicy fetch failed: {e}")
        return []


# ──────────────────────────────────────────────────────────────────────────────
# TIER 4: WE WORK REMOTELY (RSS-based, free)
# ──────────────────────────────────────────────────────────────────────────────

async def _fetch_weworkremotely_jobs(client: httpx.AsyncClient) -> List[Dict[str, Any]]:
    """Fetch remote jobs from We Work Remotely via their RSS/JSON feeds."""
    try:
        # WWR has category-specific feeds
        categories = [
            "remote-programming-jobs",
            "remote-devops-sysadmin-jobs",
            "remote-full-stack-programming-jobs",
            "remote-front-end-programming-jobs",
            "remote-back-end-programming-jobs",
        ]

        results = []
        for category in categories:
            try:
                url = f"https://weworkremotely.com/categories/{category}.json"
                r = await client.get(url, timeout=10.0)
                if r.status_code != 200:
                    continue

                data = r.json()
                jobs_raw = data if isinstance(data, list) else data.get("jobs", [])

                for job in jobs_raw:
                    title = job.get("title") or job.get("position") or ""
                    company = job.get("company") or ""
                    url_job = job.get("url") or ""
                    if not url_job and job.get("slug"):
                        url_job = f"https://weworkremotely.com/remote-jobs/{job['slug']}"
                    description = _clean_html_simple(job.get("description") or "")[:5000]

                    results.append({
                        "id": job.get("id") or job.get("slug") or str(hash(url_job)),
                        "title": title,
                        "company_name": company,
                        "url": url_job,
                        "locations": ["Remote"],
                        "description": description,
                        "date_posted": int(time.time()),
                        "active": True,
                        "terms": [],
                        "_ats_source": "weworkremotely",
                        "_ats_company": company.lower().replace(" ", "-"),
                        "_employment_type": _detect_employment_type(title, description),
                        "_experience_level": _detect_experience_level(title),
                        "_sponsorship": None,
                    })
            except Exception:
                continue

        logger.info(f"WeWorkRemotely: fetched {len(results)} jobs")
        return results

    except Exception as e:
        logger.warning(f"WeWorkRemotely fetch failed: {e}")
        return []


# ──────────────────────────────────────────────────────────────────────────────
# MASTER FETCH FUNCTION
# ──────────────────────────────────────────────────────────────────────────────

async def fetch_direct_ats_jobs(
    include_greenhouse: bool = True,
    include_lever: bool = True,
    include_ashby: bool = True,
    include_remotive: bool = True,
    include_arbeitnow: bool = True,
    include_jobicy: bool = True,
    include_weworkremotely: bool = True,
    max_concurrent: int = 20,
) -> List[Dict[str, Any]]:
    """
    Master function: fetch jobs from all ATS platforms and job APIs.

    Coverage:
    - Greenhouse: 120+ company boards (tech elite)
    - Lever: 40+ company boards
    - Ashby: 30+ AI-first company boards
    - Remotive: 500 remote tech jobs (free API)
    - Arbeitnow: 500 remote/EU jobs (free API)
    - Jobicy: 50 remote engineering jobs (free API)
    - WeWorkRemotely: Programming job categories (free RSS)

    Returns: flat list of raw job dicts compatible with normalize_job()
    """
    semaphore = asyncio.Semaphore(max_concurrent)

    headers = {
        "User-Agent": "ATLAS-Jobs/2.0 (career intelligence platform; github.com/ATLAS-Jobs)",
        "Accept": "application/json",
    }

    all_jobs: List[Dict[str, Any]] = []

    async with httpx.AsyncClient(headers=headers, timeout=20.0) as client:
        # --- ATS company board tasks ---
        ats_tasks = []

        if include_greenhouse:
            for slug in GREENHOUSE_COMPANIES:
                ats_tasks.append(_fetch_greenhouse_company(client, slug, semaphore))

        if include_lever:
            for slug in LEVER_COMPANIES:
                ats_tasks.append(_fetch_lever_company(client, slug, semaphore))

        if include_ashby:
            for slug in ASHBY_COMPANIES:
                ats_tasks.append(_fetch_ashby_company(client, slug, semaphore))

        logger.info(f"Fetching direct ATS jobs from {len(ats_tasks)} company boards concurrently (max {max_concurrent})...")
        ats_results = await asyncio.gather(*ats_tasks, return_exceptions=True)

        for result in ats_results:
            if isinstance(result, list):
                all_jobs.extend(result)
            elif isinstance(result, Exception):
                logger.debug(f"ATS company fetch failed: {result}")

        # --- Free job API tasks (sequential to be respectful of rate limits) ---
        api_jobs: List[Dict[str, Any]] = []

        if include_remotive:
            remotive_jobs = await _fetch_remotive_jobs(client)
            api_jobs.extend(remotive_jobs)

        if include_arbeitnow:
            arbeitnow_jobs = await _fetch_arbeitnow_jobs(client)
            api_jobs.extend(arbeitnow_jobs)

        if include_jobicy:
            jobicy_jobs = await _fetch_jobicy_jobs(client)
            api_jobs.extend(jobicy_jobs)

        if include_weworkremotely:
            wwr_jobs = await _fetch_weworkremotely_jobs(client)
            api_jobs.extend(wwr_jobs)

        all_jobs.extend(api_jobs)

    # Dedup by URL within this batch
    seen_urls: set = set()
    deduped = []
    for job in all_jobs:
        url = job.get("url", "")
        if url and url not in seen_urls:
            seen_urls.add(url)
            deduped.append(job)
        elif not url:
            deduped.append(job)

    logger.info(
        f"Direct ATS polling complete: {len(all_jobs)} raw jobs → "
        f"{len(deduped)} after URL dedup "
        f"(Greenhouse/Lever/Ashby + Remotive + Arbeitnow + Jobicy + WWR)"
    )
    return deduped
