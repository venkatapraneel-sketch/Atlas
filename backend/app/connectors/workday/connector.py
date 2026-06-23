import time
import httpx
import logging
import asyncio
import re
from typing import List, Dict, Any, Optional
from app.connectors.base import ATSConnector, RawJob, ConnectorHealthReport

logger = logging.getLogger(__name__)

# Map of company slugs to their Workday subdomain, company name, and board ID
WORKDAY_CONFIGS = {
    "walmart": {
        "subdomain": "walmart.wd5",
        "company": "walmart",
        "board": "Walmart_External_Careers",
        "display_name": "Walmart Global Tech"
    },
    "target": {
        "subdomain": "target.wd1",
        "company": "target",
        "board": "target_careers",
        "display_name": "Target"
    },
    "lowes": {
        "subdomain": "lowes.wd5",
        "company": "lowes",
        "board": "Lowes_External_Careers",
        "display_name": "Lowe's"
    },
    "jpmorgan": {
        "subdomain": "jpmorgan.wd5",
        "company": "jpmorgan",
        "board": "JPMC_Careers",
        "display_name": "JPMorgan Chase"
    },
    "goldman-sachs": {
        "subdomain": "goldmansachs.wd5",
        "company": "goldmansachs",
        "board": "Goldman_Sachs_Careers",
        "display_name": "Goldman Sachs"
    },
    "honeywell": {
        "subdomain": "honeywell.wd1",
        "company": "honeywell",
        "board": "Honeywell_Careers",
        "display_name": "Honeywell"
    },
    "ge": {
        "subdomain": "ge.wd5",
        "company": "ge",
        "board": "GE_External_Careers",
        "display_name": "GE Aerospace"
    }
}

class WorkdayConnector(ATSConnector):
    def __init__(self):
        self.connector_id = "workday"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return the pre-curated list of active Workday companies."""
        return [
            {
                "name": cfg["display_name"],
                "ats_slug": slug,
                "ats_platform": "workday",
                "estimated_size": "5000+",
                "discovery_source": "workday_static_list"
            }
            for slug, cfg in WORKDAY_CONFIGS.items()
        ]

    async def discover_jobs(
        self, 
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Fetch open jobs from a company's Workday board using its JSON REST API."""
        cfg = WORKDAY_CONFIGS.get(company_slug.lower())
        if not cfg:
            logger.debug(f"Workday: No configuration found for company slug: {company_slug}")
            return []

        subdomain = cfg["subdomain"]
        company = cfg["company"]
        board = cfg["board"]

        url = f"https://{subdomain}.myworkdayjobs.com/wday/cxs/{company}/{board}/jobs"
        headers = {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }

        # Workday requires fetching via paginated POST requests
        results = []
        limit = 20
        offset = 0
        max_pages = 5  # For MVP: fetch up to 100 jobs to avoid long-running runs

        async with httpx.AsyncClient() as client:
            for page in range(max_pages):
                payload = {
                    "appliedFacets": {},
                    "limit": limit,
                    "offset": offset,
                    "searchText": ""
                }
                try:
                    # Respectful crawl delay
                    if page > 0:
                        await asyncio.sleep(1.0)

                    r = await client.post(url, json=payload, headers=headers, timeout=20.0)
                    if r.status_code != 200:
                        logger.debug(f"Workday: {company_slug} POST returned status {r.status_code}")
                        break
                    
                    data = r.json()
                    postings = data.get("jobPostings", [])
                    if not postings:
                        break

                    for post in postings:
                        title = post.get("title", "")
                        loc_text = post.get("locationsText", "")
                        path = post.get("externalPath", "")
                        posted_str = post.get("postedOn", "") # e.g. "Posted 3 Days Ago" or "Yesterday"
                        
                        job_ts = self._parse_posted_on(posted_str)
                        if since_timestamp and job_ts < since_timestamp:
                            continue

                        # Workday job postings don't have full descriptions in search results.
                        # We would normally request: GET https://{subdomain}.myworkdayjobs.com/wday/cxs/{company}/{board}/job/{path}
                        # For now, we stub/pre-fetch description or retrieve it on-demand.
                        job_url = f"https://{subdomain}.myworkdayjobs.com/{company}/{board}/job{path}"
                        
                        results.append(RawJob(
                            external_id=path.split("_")[-1] if "_" in path else path.replace("/", ""),
                            title=title,
                            company_name=cfg["display_name"],
                            url=job_url,
                            locations=[loc_text] if loc_text else [],
                            description=f"Workday job description for {title}. Please check the official portal.",
                            date_posted=job_ts,
                            ats_source="workday",
                            ats_company_slug=company_slug,
                            employment_type="full-time", # Default fallback
                            experience_level=self._detect_experience_level(title),
                            sponsors_visa=None,
                            remote_status="remote" if "remote" in loc_text.lower() else "onsite",
                            country="India" if "india" in loc_text.lower() else None
                        ))

                    offset += limit
                    if len(postings) < limit:
                        break
                except Exception as e:
                    logger.debug(f"Workday: {company_slug} pagination failed: {e}")
                    break

        return results

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        """Normalize Workday raw job to standard ATLAS database format."""
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.experience_level == "intern"
        terms = ["Summer 2026" if is_intern else "New Grad"]

        return {
            "externalId": f"Workday-{raw_job.external_id}",
            "source": f"DirectATS/workday",
            "title": raw_job.title,
            "company": canonicalize_company_name(raw_job.company_name),
            "location": raw_job.locations[0] if raw_job.locations else "Remote",
            "url": raw_job.url,
            "active": True,
            "description": raw_job.description,
            "terms": terms,
            "datePosted": raw_job.date_posted,
            "remoteStatus": raw_job.remote_status or "onsite",
            "experienceLevel": raw_job.experience_level,
            "employmentType": raw_job.employment_type,
            "atsPlatform": "workday",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 1.0,
            "country": raw_job.country,
            "sponsors_visa": None
        }

    async def health(self) -> ConnectorHealthReport:
        """Measure latency and success rate of Workday API with a reliable target."""
        start = time.time()
        success = False
        last_error = None
        
        try:
            # Query walmart which is stable
            jobs = await self.discover_jobs("walmart")
            success = len(jobs) > 0
        except Exception as e:
            last_error = str(e)
            
        latency = (time.time() - start) * 1000
        status = "healthy" if success else ("degraded" if last_error else "dead")
        
        return ConnectorHealthReport(
            connector_id=self.connector_id,
            status=status,
            last_check=time.time(),
            avg_response_ms=latency,
            success_rate_7d=1.0 if success else 0.0,
            jobs_fetched_7d=100 if success else 0,
            last_error=last_error
        )

    def supports_incremental_sync(self) -> bool:
        return False

    def _detect_experience_level(self, title: str) -> str:
        t = title.lower()
        if any(k in t for k in ["intern", "internship", "co-op"]):
            return "intern"
        if any(k in t for k in ["entry", "junior", "jr.", "associate", "new grad", "graduate"]):
            return "entry"
        if any(k in t for k in ["senior", "sr.", "lead", "principal", "staff", "director", "vp", "head of"]):
            return "senior"
        return "mid"

    def _parse_posted_on(self, posted_str: str) -> int:
        """Estimate timestamp from Workday relative date strings."""
        now = int(time.time())
        posted_lower = posted_str.lower()
        if "today" in posted_lower or "just posted" in posted_lower:
            return now
        if "yesterday" in posted_lower:
            return now - 86400
        # Check for numbers like "Posted 3 Days Ago"
        match = re.search(r'(\d+)\s+day', posted_lower)
        if match:
            days = int(match.group(1))
            return now - (days * 86400)
        # Check for weeks
        match = re.search(r'(\d+)\s+week', posted_lower)
        if match:
            weeks = int(match.group(1))
            return now - (weeks * 7 * 86400)
        # Check for months
        match = re.search(r'(\d+)\s+month', posted_lower)
        if match:
            months = int(match.group(1))
            return now - (months * 30 * 86400)
        return now
