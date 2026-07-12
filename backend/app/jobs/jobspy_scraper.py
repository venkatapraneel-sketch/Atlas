"""
JobSpy Scraper — fetches real job listings with descriptions and direct ATS URLs
from LinkedIn, Indeed, Glassdoor, and ZipRecruiter using python-jobspy.

Designed as a Phase 3 supplemental source alongside SimplifyJobs.
"""

import logging
import time
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)

# Search configurations per ATLAS source type
JOBSPY_CONFIGS = {
    "Summer2026-Internships": {
        "search_term": "software engineer intern 2026",
        "results_wanted": 50,
        "hours_old": 168,  # 7 days
        "job_type": "internship",
    },
    "New-Grad-Positions": {
        "search_term": "software engineer new grad 2024 2025",
        "results_wanted": 50,
        "hours_old": 168,
        "job_type": "fulltime",
    },
}

# Sites to scrape from — ordered by reliability
SITES = ["linkedin", "indeed", "glassdoor", "zip_recruiter"]


def _safe_str(val: Any) -> Optional[str]:
    """Safely convert a value to stripped string."""
    if val is None:
        return None
    s = str(val).strip()
    return s if s else None


def _safe_float(val: Any) -> Optional[float]:
    """Safely convert a value to float."""
    try:
        return float(val) if val is not None else None
    except (TypeError, ValueError):
        return None


def _normalize_jobspy_listing(row: Any, source_type: str) -> Optional[Dict[str, Any]]:
    """
    Convert a JobSpy DataFrame row into ATLAS raw-job dict format
    compatible with normalize_job().
    """
    try:
        # Extract core fields
        title = _safe_str(getattr(row, "title", None))
        company = _safe_str(getattr(row, "company", None))
        job_url = _safe_str(getattr(row, "job_url", None))

        if not title or not company or not job_url:
            return None

        # Location
        city = _safe_str(getattr(row, "city", None))
        state = _safe_str(getattr(row, "state", None))
        country = _safe_str(getattr(row, "country", None))
        is_remote = getattr(row, "is_remote", False)

        if is_remote:
            location = "Remote"
        elif city and state:
            location = f"{city}, {state}"
        elif city:
            location = city
        elif state:
            location = state
        elif country:
            location = country
        else:
            location = "Unknown"

        # Description — JobSpy fetches this directly
        description = _safe_str(getattr(row, "description", None)) or ""

        # Salary
        min_amount = _safe_float(getattr(row, "min_amount", None))
        max_amount = _safe_float(getattr(row, "max_amount", None))
        currency = _safe_str(getattr(row, "currency", None)) or "USD"
        interval_raw = _safe_str(getattr(row, "interval", None))

        # Date
        date_posted = getattr(row, "date_posted", None)
        date_epoch = None
        if date_posted is not None:
            try:
                import datetime
                if hasattr(date_posted, "timestamp"):
                    date_epoch = int(date_posted.timestamp())
                elif isinstance(date_posted, str):
                    dt = datetime.datetime.fromisoformat(date_posted.replace("Z", "+00:00"))
                    date_epoch = int(dt.timestamp())
                else:
                    date_epoch = int(date_posted)
            except Exception:
                pass

        # Build ATLAS-compatible raw dict
        raw_job = {
            "id": f"jobspy-{hash(job_url) & 0x7FFFFFFF}",
            "title": title,
            "company_name": company,
            "url": job_url,
            "locations": [location],
            "description": description[:8000] if description else "",
            "date_posted": date_epoch or int(time.time()),
            "active": True,
            "terms": [],
            # Jobspy-specific extras stored for normalization
            "_jobspy_salary": {
                "min": min_amount,
                "max": max_amount,
                "currency": currency,
                "interval": interval_raw,
            } if (min_amount or max_amount) else None,
        }

        return raw_job

    except Exception as e:
        logger.warning(f"Failed to normalize JobSpy row: {e}")
        return None


async def fetch_jobspy_jobs(source_type: str) -> List[Dict[str, Any]]:
    """
    Scrape job listings from LinkedIn, Indeed, Glassdoor, and ZipRecruiter
    using JobSpy for the given ATLAS source type.

    Returns list of raw job dicts compatible with normalize_job().
    """
    config = JOBSPY_CONFIGS.get(source_type)
    if not config:
        raise ValueError(f"No JobSpy config for source_type: {source_type}")

    logger.info(f"[JobSpy] Starting scrape for '{source_type}' — term: '{config['search_term']}'")

    try:
        from jobspy import scrape_jobs

        # Run synchronously (JobSpy is sync) in thread-safe manner
        import asyncio
        loop = asyncio.get_event_loop()

        def _scrape():
            return scrape_jobs(
                site_name=SITES,
                search_term=config["search_term"],
                results_wanted=config["results_wanted"],
                hours_old=config["hours_old"],
                country_indeed="USA",
                linkedin_fetch_description=True,  # Get full descriptions from LinkedIn
                verbose=0,
            )

        df = await loop.run_in_executor(None, _scrape)

        if df is None or len(df) == 0:
            logger.warning(f"[JobSpy] No results returned for '{source_type}'")
            return []

        logger.info(f"[JobSpy] Raw results: {len(df)} listings scraped for '{source_type}'")

        # Convert DataFrame rows to ATLAS raw dicts
        jobs = []
        for row in df.itertuples(index=False):
            normalized = _normalize_jobspy_listing(row, source_type)
            if normalized:
                jobs.append(normalized)

        logger.info(f"[JobSpy] Normalized {len(jobs)} valid listings for '{source_type}'")
        return jobs

    except ImportError:
        logger.error("[JobSpy] python-jobspy not installed. Run: pip install python-jobspy")
        return []
    except Exception as e:
        logger.error(f"[JobSpy] Scrape failed for '{source_type}': {e}")
        return []


async def scrape_jobs_via_jobspy(
    search_term: str,
    location: str,
    results_wanted: int = 20,
    site_names: List[str] = None,
) -> List[Dict[str, Any]]:
    """Generic wrapper for direct search terms, utilized by seed runner."""
    site_names = site_names or ["linkedin", "indeed", "glassdoor", "zip_recruiter"]
    logger.info(f"[JobSpy] Searching '{search_term}' in '{location}' across {site_names}")
    try:
        from jobspy import scrape_jobs
        import asyncio
        loop = asyncio.get_event_loop()

        def _scrape():
            return scrape_jobs(
                site_name=site_names,
                search_term=search_term,
                location=location,
                results_wanted=results_wanted,
                hours_old=168,
                country_indeed="USA",
                linkedin_fetch_description=True,
                verbose=0,
            )

        df = await loop.run_in_executor(None, _scrape)
        if df is None or len(df) == 0:
            return []

        jobs = []
        for row in df.itertuples(index=False):
            normalized = _normalize_jobspy_listing(row, "New-Grad-Positions")
            if normalized:
                jobs.append(normalized)
        return jobs
    except Exception as e:
        logger.error(f"[JobSpy] scrape_jobs_via_jobspy error: {e}")
        return []
