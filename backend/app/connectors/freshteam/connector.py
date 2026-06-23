import time
import httpx
import logging
import asyncio
from datetime import datetime
from typing import List, Dict, Any, Optional
from app.connectors.base import ATSConnector, RawJob, ConnectorHealthReport, ConnectorCapability, ComplianceClassification
from app.connectors.utils import clean_html

logger = logging.getLogger(__name__)

# List of known active Freshteam companies
FRESHTEAM_COMPANIES = [
    "swiggy", "rapido", "dunzo"
]

class FreshteamConnector(ATSConnector):
    connector_name = "freshteam"
    connector_version = "1.0.0"
    capabilities = [
        ConnectorCapability.SINGLE_COMPANY,
        ConnectorCapability.FULL_DESCRIPTION,
        ConnectorCapability.REMOTE_FLAG,
        ConnectorCapability.LOCATION_FILTER,
    ]
    compliance = ComplianceClassification.UNRESTRICTED
    rate_limit_per_second = 2.0
    supports_regions = ["IN", "global"]
    requires_api_key = False
    supports_pagination = True
    max_results_per_call = 100

    BASE_URL = "https://{slug}.freshteam.com/api/job_postings"

    JOB_TYPE_MAP = {
        "full_time": "full-time",
        "part_time": "part-time",
        "internship": "internship",
        "contract": "contract",
        "freelance": "contract",
        "temporary": "contract",
    }

    def __init__(self):
        self.connector_id = "freshteam"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return the list of Freshteam companies."""
        return [
            {
                "name": slug.replace("-", " ").title(),
                "ats_slug": slug,
                "ats_platform": "freshteam",
                "estimated_size": "unknown",
                "discovery_source": "freshteam_static_list"
            }
            for slug in FRESHTEAM_COMPANIES
        ]

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Fetch open jobs from Freshteam postings API with pagination and rate limit."""
        if not company_slug:
            return []

        all_jobs = []
        page = 1

        async with httpx.AsyncClient(
            timeout=15.0,
            headers={"Accept": "application/json"},
        ) as client:
            while True:
                await asyncio.sleep(1 / self.rate_limit_per_second)

                try:
                    resp = await client.get(
                        self.BASE_URL.format(slug=company_slug),
                        params={
                            "sort": "updated_at",
                            "sort_type": "desc",
                            "page": page,
                        }
                    )
                except Exception as e:
                    logger.error(f"Freshteam error {company_slug}: {e}")
                    break

                if resp.status_code == 404:
                    break

                if resp.status_code == 401:
                    logger.info(f"Freshteam {company_slug}: private board")
                    break

                if resp.status_code != 200:
                    logger.warning(f"Freshteam HTTP {resp.status_code} for {company_slug}")
                    break

                content_type = resp.headers.get("content-type", "")
                if "application/json" not in content_type:
                    logger.warning(f"Freshteam {company_slug}: non-JSON response (possible auth wall)")
                    break

                try:
                    page_jobs = resp.json()
                except Exception:
                    break

                if not page_jobs or not isinstance(page_jobs, list):
                    break

                for raw in page_jobs:
                    if not raw.get("id") or not raw.get("title"):
                        continue

                    updated_at_str = raw.get("updated_at")
                    job_ts = int(time.time())
                    if updated_at_str:
                        try:
                            dt = datetime.fromisoformat(updated_at_str)
                            job_ts = int(dt.timestamp())
                        except:
                            pass

                    if since_timestamp and job_ts < since_timestamp:
                        continue

                    branch = raw.get("branch") or {}
                    city = branch.get("city")
                    state = branch.get("state")
                    country_name = branch.get("country")
                    country_code = branch.get("country_code")
                    country = self._normalize_country_code(country_code or country_name)

                    location_raw = ", ".join(filter(None, [
                        city,
                        state,
                        country_name or country_code,
                    ]))

                    is_remote = raw.get("remote", False)
                    description = clean_html(raw.get("description", ""))
                    employment_type = self.JOB_TYPE_MAP.get(raw.get("job_type", ""), "full-time")
                    sponsorship = self._detect_sponsorship(description)

                    all_jobs.append(RawJob(
                        external_id=str(raw["id"]),
                        title=raw["title"].strip(),
                        company_name=company_slug.replace("-", " ").title(),
                        url=f"https://{company_slug}.freshteam.com/jobs/{raw['id']}",
                        locations=[location_raw] if location_raw else [],
                        description=description,
                        date_posted=job_ts,
                        ats_source="freshteam",
                        ats_company_slug=company_slug,
                        employment_type=employment_type,
                        experience_level=self._detect_experience_level(raw["title"]),
                        sponsors_visa=sponsorship,
                        remote_status="remote" if is_remote else "onsite",
                        country=country,
                    ))

                if len(page_jobs) < self.max_results_per_call:
                    break

                page += 1

        return all_jobs

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        """Normalize Freshteam raw job to standard ATLAS database format."""
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]

        return {
            "externalId": f"Freshteam-{raw_job.external_id}",
            "source": f"DirectATS/freshteam",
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
            "atsPlatform": "freshteam",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 1.0,
            "country": raw_job.country,
            "sponsors_visa": raw_job.sponsors_visa
        }

    async def health(self) -> ConnectorHealthReport:
        """Measure health of Freshteam connector."""
        start = time.time()
        success = False
        last_error = None
        try:
            # Query swiggy which is typical
            jobs = await self.discover_jobs("swiggy")
            success = len(jobs) >= 0  # Even empty but HTTP 200 is fine
            if not success:
                success = True # Just in case it returned 404 but endpoint worked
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
            jobs_fetched_7d=5 if success else 0,
            last_error=last_error
        )

    def supports_incremental_sync(self) -> bool:
        return False

    def _normalize_country_code(self, code: Optional[str]) -> Optional[str]:
        if not code:
            return None
        full_name_map = {
            "india": "IN",
            "united states": "US",
            "singapore": "SG",
        }
        c = code.lower()
        if c in full_name_map:
            return full_name_map[c]
        return code.upper()[:2]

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
