import time
import httpx
import logging
import re
import asyncio
from typing import List, Dict, Any, Optional
from app.connectors.base import ATSConnector, RawJob, ConnectorHealthReport, ConnectorCapability, ComplianceClassification
from app.connectors.utils import parse_location_string, clean_html

logger = logging.getLogger(__name__)

# List of known active Lever company slugs
LEVER_COMPANIES = [
    "floqast", "netflix", "airtable", "robinhood", "canva", "figma",
    "quora", "ziprecruiter", "doordash", "waymo", "palantir", "epic-games",
    "duolingo", "calm", "headspace", "strava", "allbirds", "warby-parker",
    "casper", "glossier", "ritual", "hims-hers", "oura", "whoop",
    "noom", "weight-watchers", "abbvie", "evolent",
    "open-ai", "openai", "scale-ai", "cohere", "mosaic-ml",
    "wealthfront", "webflow", "bubble", "retool", "zapier",
    "hashicorp", "dataiku", "collibra", "immuta", "alation"
]

class LeverConnector(ATSConnector):
    connector_name = "lever"
    connector_version = "1.2.0"
    capabilities = [
        ConnectorCapability.SINGLE_COMPANY,
        ConnectorCapability.FULL_DESCRIPTION,
        ConnectorCapability.REMOTE_FLAG,
        ConnectorCapability.PAGINATION,
    ]
    compliance = ComplianceClassification.UNRESTRICTED
    rate_limit_per_second = 5.0
    supports_regions = ["global"]
    requires_api_key = False
    supports_pagination = True
    max_results_per_call = 250

    BASE_URL = "https://api.lever.co/v0/postings/{slug}"

    _semaphore = asyncio.Semaphore(10)

    def __init__(self):
        self.connector_id = "lever"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return the pre-curated list of active Lever companies."""
        return [
            {
                "name": slug.replace("-", " ").title(),
                "ats_slug": slug,
                "ats_platform": "lever",
                "estimated_size": "unknown",
                "discovery_source": "lever_static_list"
            }
            for slug in LEVER_COMPANIES
        ]

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Fetch open jobs for a company from Lever postings API with pagination and rate limit."""
        if not company_slug:
            return []

        all_jobs = []
        skip = 0
        limit = 250

        async with httpx.AsyncClient(timeout=15.0) as client:
            while True:
                async with self._semaphore:
                    await asyncio.sleep(0.2)  # 5 rps rate limit

                    try:
                        resp = await client.get(
                            self.BASE_URL.format(slug=company_slug),
                            params={
                                "mode": "json",
                                "skip": skip,
                                "limit": limit,
                            }
                        )
                    except Exception as e:
                        logger.error(f"Lever fetch error {company_slug}: {e}")
                        break

                    if resp.status_code == 404:
                        logger.info(f"Lever 404: slug '{company_slug}'")
                        break

                    if resp.status_code == 429:
                        logger.warning("Lever rate limit hit. Sleeping...")
                        await asyncio.sleep(2.0)
                        continue

                    if resp.status_code != 200:
                        logger.error(f"Lever HTTP {resp.status_code} for {company_slug}")
                        break

                    try:
                        page_jobs = resp.json()
                    except Exception:
                        break

                    if not page_jobs or not isinstance(page_jobs, list):
                        break

                    for job in page_jobs:
                        if not job.get("id") or not job.get("text"):
                            continue

                        created_ms = job.get("createdAt") or 0
                        job_ts = int(created_ms / 1000) if created_ms else int(time.time())

                        if since_timestamp and job_ts < since_timestamp:
                            continue

                        categories = job.get("categories") or {}
                        location_raw = categories.get("location", "")
                        city, country = parse_location_string(location_raw)
                        is_remote = self._is_remote(location_raw, job)

                        description = self._build_description(job)
                        employment_type = self._map_commitment(categories.get("commitment", ""))
                        sponsorship = self._detect_sponsorship(description)

                        all_jobs.append(RawJob(
                            external_id=str(job["id"]),
                            title=job["text"].strip(),
                            company_name=company_slug.replace("-", " ").title(),
                            url=job.get("hostedUrl") or job.get("applyUrl") or "",
                            locations=[location_raw] if location_raw else [],
                            description=description,
                            date_posted=job_ts,
                            ats_source="lever",
                            ats_company_slug=company_slug,
                            employment_type=employment_type,
                            experience_level=self._detect_experience_level(job["text"]),
                            sponsors_visa=sponsorship,
                            remote_status="remote" if is_remote else "onsite",
                            country=country,
                        ))

                    if len(page_jobs) < limit:
                        break

                    skip += limit

        return all_jobs

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        """Normalize Lever raw job to standard ATLAS database format."""
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]

        return {
            "externalId": f"Lever-{raw_job.external_id}",
            "source": f"DirectATS/lever",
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
            "atsPlatform": "lever",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 1.0,
            "country": raw_job.country,
            "sponsors_visa": raw_job.sponsors_visa
        }

    async def health(self) -> ConnectorHealthReport:
        """Measure health of Lever connector."""
        start = time.time()
        success = False
        last_error = None
        try:
            jobs = await self.discover_jobs("webflow")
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

    def _build_description(self, raw: dict) -> str:
        parts = []
        desc = raw.get("descriptionPlain") or clean_html(raw.get("description", ""))
        if desc:
            parts.append(desc)
        for lst in raw.get("lists", []):
            header = lst.get("text", "")
            content = clean_html(lst.get("content", ""))
            if header:
                parts.append(f"\n{header}:")
            if content:
                parts.append(content)
        additional = raw.get("additionalPlain") or clean_html(raw.get("additional", ""))
        if additional:
            parts.append(additional)
        return "\n".join(parts).strip()

    def _map_commitment(self, commitment: str) -> str:
        if not commitment:
            return "full-time"
        c = commitment.lower()
        if "intern" in c:
            return "internship"
        if "part" in c:
            return "part-time"
        if "contract" in c or "freelance" in c:
            return "contract"
        return "full-time"

    def _is_remote(self, location_raw: str, raw: dict) -> bool:
        remote_keywords = ["remote", "work from home", "wfh", "distributed", "anywhere"]
        loc_lower = location_raw.lower()
        return any(kw in loc_lower for kw in remote_keywords)

    def _detect_experience_level(self, title: str) -> str:
        t = title.lower()
        if any(k in t for k in ["intern", "internship", "co-op"]):
            return "intern"
        if any(k in t for k in ["entry", "junior", "jr.", "associate", "new grad", "graduate"]):
            return "entry"
        if any(k in t for k in ["senior", "sr.", "lead", "principal", "staff", "director", "vp", "head of"]):
            return "senior"
        return "mid"

    def _detect_sponsorship(self, description: str) -> Optional[bool]:
        from app.jobs.ats_poller import SPONSORSHIP_POSITIVE_SIGNALS, SPONSORSHIP_NEGATIVE_SIGNALS
        text = description.lower()
        for signal in SPONSORSHIP_NEGATIVE_SIGNALS:
            if signal in text:
                return False
        for signal in SPONSORSHIP_POSITIVE_SIGNALS:
            if signal in text:
                return True
        return None
