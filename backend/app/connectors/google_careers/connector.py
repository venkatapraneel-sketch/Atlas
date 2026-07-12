import time
import asyncio
import logging
from datetime import datetime
from typing import List, Dict, Any, Optional
import httpx

from app.connectors.base import (
    ATSConnector,
    RawJob,
    ConnectorHealthReport,
    ConnectorCapability,
    ComplianceClassification
)
from app.connectors.utils import parse_location_string

logger = logging.getLogger(__name__)

class GoogleCareersConnector(ATSConnector):
    connector_name = "google_careers"
    connector_version = "1.0.0"

    capabilities = [
        ConnectorCapability.KEYWORD_SEARCH,
        ConnectorCapability.LOCATION_FILTER,
        ConnectorCapability.PAGINATION,
        ConnectorCapability.FULL_DESCRIPTION,
    ]

    compliance = ComplianceClassification.RATE_LIMITED
    rate_limit_per_second = 0.3
    supports_regions = ["global"]
    requires_api_key = False
    supports_pagination = True
    max_results_per_call = 100

    BASE_URL = "https://careers.google.com/api/v3/search/"
    GOOGLE_CANONICAL_ID = "comp_google_001"

    TECH_QUERIES = [
        {
            "query": "software engineer",
            "employment_type": ["FULL_TIME", "INTERN"]
        },
        {
            "query": "software engineer intern",
            "employment_type": ["INTERN"]
        },
        {
            "query": "machine learning engineer",
            "employment_type": ["FULL_TIME"]
        },
        {
            "query": "data scientist",
            "employment_type": ["FULL_TIME"]
        },
        {
            "query": "devops site reliability",
            "employment_type": ["FULL_TIME"]
        },
    ]

    def __init__(self):
        self.connector_id = "google_careers"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return Google static representation."""
        return [
            {
                "name": "Google",
                "ats_slug": "google",
                "ats_platform": "google_careers",
                "estimated_size": "100000+",
                "discovery_source": "google_static_list"
            }
        ]

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Discover Google engineering jobs using Google's public search API."""
        return await self.fetch_all_google_jobs(max_jobs=100, since_timestamp=since_timestamp)

    async def fetch_all_google_jobs(
        self,
        max_jobs: int = 500,
        since_timestamp: Optional[int] = None,
    ) -> List[RawJob]:
        all_jobs = {}
        for query_config in self.TECH_QUERIES:
            if len(all_jobs) >= max_jobs:
                break

            jobs = await self._fetch_query(query_config, since_timestamp=since_timestamp)
            for job in jobs:
                if job.external_id not in all_jobs:
                    all_jobs[job.external_id] = job

        return list(all_jobs.values())[:max_jobs]

    async def _fetch_query(
        self,
        query_config: dict,
        max_pages: int = 2,
        since_timestamp: Optional[int] = None,
    ) -> List[RawJob]:
        all_jobs = []
        page_token = None

        async with httpx.AsyncClient(
            timeout=20.0,
            headers={
                "User-Agent": "ATLASBot/1.0 (+https://atlasjobs.com/bot)"
            }
        ) as client:
            for _ in range(max_pages):
                await asyncio.sleep(1 / self.rate_limit_per_second)

                params = {
                    "q": query_config["query"],
                    "hl": "en_US",
                    "employment_type": ",".join(query_config.get("employment_type", ["FULL_TIME"])),
                    "num": self.max_results_per_call,
                }
                if page_token:
                    params["page_token"] = page_token

                try:
                    resp = await client.get(self.BASE_URL, params=params)
                except Exception as e:
                    logger.error(f"Google Careers error: {e}")
                    break

                if resp.status_code == 429:
                    logger.warning("Google Careers rate limited")
                    await asyncio.sleep(10.0)
                    continue

                if resp.status_code != 200:
                    break

                try:
                    data = resp.json()
                except Exception:
                    break

                jobs_raw = data.get("jobs", [])
                if not jobs_raw:
                    break

                for r in jobs_raw:
                    job = self._parse_raw_job(r)
                    if job:
                        if since_timestamp and job.date_posted < since_timestamp:
                            continue
                        all_jobs.append(job)

                page_token = data.get("nextPageToken")
                if not page_token:
                    break

        return all_jobs

    def _parse_raw_job(self, raw: dict) -> Optional[RawJob]:
        job_id = raw.get("requisitionId")
        title = raw.get("title")

        if not job_id or not title:
            return None

        locations = raw.get("locations", [])
        location_raw = ", ".join(locations) if locations else "Remote"
        city, country = parse_location_string(location_raw)

        is_remote = any("remote" in loc.lower() for loc in locations)

        description = raw.get("description", "")
        responsibilities = "\n".join(raw.get("responsibilities", []))
        qualifications = "\n".join(
            raw.get("minimumQualifications", []) +
            raw.get("preferredQualifications", [])
        )

        full_description = "\n\n".join(filter(None, [
            description,
            "Responsibilities:\n" + responsibilities if responsibilities else None,
            "Qualifications:\n" + qualifications if qualifications else None,
        ]))

        employment_types = raw.get("employmentTypes", [])
        employment_type = "full-time"
        if "INTERN" in employment_types:
            employment_type = "internship"
        elif "PART_TIME" in employment_types:
            employment_type = "part-time"

        # Parse date
        date_posted = int(time.time())
        publish_time = raw.get("publishTime")
        if publish_time:
            try:
                dt = datetime.fromisoformat(publish_time.replace("Z", "+00:00"))
                date_posted = int(dt.timestamp())
            except:
                pass

        return RawJob(
            external_id=f"google_{job_id}",
            title=title.strip(),
            company_name="Google",
            url=f"https://careers.google.com/jobs/results/{job_id}",
            locations=[location_raw] if location_raw else [],
            description=full_description,
            date_posted=date_posted,
            ats_source="google_careers",
            ats_company_slug="google",
            employment_type=employment_type,
            experience_level=self._detect_level(title),
            sponsors_visa=None,
            remote_status="remote" if is_remote else "onsite",
            country=country
        )

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]
        return {
            "externalId": f"Google-{raw_job.external_id}",
            "source": "DirectATS/google_careers",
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
            "atsPlatform": "google_careers",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 1.0,
            "country": raw_job.country,
            "sponsors_visa": raw_job.sponsors_visa,
            "salary_min": raw_job.salary_min,
            "salary_max": raw_job.salary_max,
            "salary_currency": raw_job.salary_currency
        }

    async def health(self) -> ConnectorHealthReport:
        start = time.time()
        success = False
        last_error = None
        try:
            async with httpx.AsyncClient(timeout=8.0, headers={"User-Agent": "ATLASBot/1.0"}) as client:
                resp = await client.get(
                    self.BASE_URL,
                    params={
                        "q": "engineer",
                        "num": 1,
                        "hl": "en_US"
                    }
                )
                success = resp.status_code == 200
                if not success:
                    last_error = f"HTTP status {resp.status_code}"
        except Exception as e:
            last_error = str(e)

        latency = (time.time() - start) * 1000
        return ConnectorHealthReport(
            connector_id=self.connector_name,
            status="healthy" if success else "degraded",
            last_check=time.time(),
            avg_response_ms=latency,
            success_rate_7d=1.0 if success else 0.0,
            jobs_fetched_7d=10 if success else 0,
            last_error=last_error
        )

    def supports_incremental_sync(self) -> bool:
        return False

    def _detect_level(self, title: str) -> str:
        t = title.lower()
        if any(k in t for k in ["intern", "internship", "co-op", "graduate"]):
            return "intern"
        if any(k in t for k in ["entry", "junior", "jr.", "associate", "new grad"]):
            return "entry"
        if any(k in t for k in ["senior", "sr.", "lead", "principal", "staff", "director", "vp", "head"]):
            return "senior"
        return "mid"
