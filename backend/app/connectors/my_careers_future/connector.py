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

logger = logging.getLogger(__name__)

class SimpleMCFQuotaTracker:
    def has_quota(self) -> bool:
        return True

    def record_call(self):
        pass

class MyCareersFutureConnector(ATSConnector):
    connector_name = "my_careers_future"
    connector_version = "1.0.0"

    capabilities = [
        ConnectorCapability.KEYWORD_SEARCH,
        ConnectorCapability.FULL_DESCRIPTION,
        ConnectorCapability.SALARY_DATA,
        ConnectorCapability.REMOTE_FLAG,
        ConnectorCapability.PAGINATION,
        ConnectorCapability.DATE_FILTER,
    ]

    compliance = ComplianceClassification.GOVERNMENT_OPEN_DATA
    rate_limit_per_second = 2.0
    supports_regions = ["SG"]
    requires_api_key = False
    supports_pagination = True
    max_results_per_call = 100

    BASE_URL = "https://api.mycareersfuture.gov.sg/v2/jobs"

    TECH_SEARCHES = [
        "software engineer",
        "software developer",
        "data scientist",
        "machine learning",
        "artificial intelligence",
        "cloud engineer",
        "devops",
        "cybersecurity",
        "product manager technology",
        "data engineer",
        "backend developer",
        "frontend developer",
        "mobile developer",
        "full stack developer",
        "site reliability engineer",
    ]

    def __init__(self):
        self.connector_id = "my_careers_future"
        self.quota_tracker = SimpleMCFQuotaTracker()

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return Singapore static virtual company representation."""
        return [
            {
                "name": "MyCareersFuture SG",
                "ats_slug": "mycareersfuture",
                "ats_platform": "my_careers_future",
                "estimated_size": "unknown",
                "discovery_source": "mcf_static_list"
            }
        ]

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Discover jobs by calling the MCF search API across tech categories."""
        return await self.fetch_all_tech_jobs(max_jobs=100, since_timestamp=since_timestamp)

    async def fetch_all_tech_jobs(
        self,
        max_jobs: int = 500,
        since_timestamp: Optional[int] = None,
    ) -> List[RawJob]:
        """Primary method for MyCareersFuture. Fetches tech jobs across all search terms."""
        all_jobs = {}
        for search_term in self.TECH_SEARCHES:
            if len(all_jobs) >= max_jobs:
                break

            jobs = await self._fetch_search(search_term, since_timestamp=since_timestamp)
            for job in jobs:
                if job.external_id not in all_jobs:
                    all_jobs[job.external_id] = job

        return list(all_jobs.values())[:max_jobs]

    async def _fetch_search(
        self,
        search_term: str,
        since_timestamp: Optional[int] = None,
    ) -> List[RawJob]:
        all_jobs = []
        page = 0

        async with httpx.AsyncClient(timeout=15.0) as client:
            # We limit to 3 pages per query to keep the execution times fast
            for _ in range(3):
                await asyncio.sleep(1 / self.rate_limit_per_second)

                try:
                    resp = await client.get(
                        self.BASE_URL,
                        params={
                            "search": search_term,
                            "limit": self.max_results_per_call,
                            "offset": page * self.max_results_per_call,
                            "sortBy": "new_posting_date",
                        }
                    )
                except Exception as e:
                    logger.error(f"MyCareersFuture error: {e}")
                    break

                if resp.status_code != 200:
                    break

                try:
                    data = resp.json()
                except Exception:
                    break

                results = data.get("results", [])
                if not results:
                    break

                for r in results:
                    job = self._parse_raw_job(r)
                    if job:
                        if since_timestamp and job.date_posted < since_timestamp:
                            continue
                        all_jobs.append(job)

                total = data.get("total", 0)
                fetched_so_far = (page + 1) * self.max_results_per_call

                if fetched_so_far >= total or len(results) < self.max_results_per_call:
                    break

                page += 1

        return all_jobs

    def _parse_raw_job(self, raw: dict) -> Optional[RawJob]:
        uuid = raw.get("uuid")
        # In some versions it could be id
        if not uuid:
            uuid = raw.get("id")
        
        # positionTitle is in miniJD or root
        mini = raw.get("miniJD", {})
        title = mini.get("positionTitle") or raw.get("positionTitle")

        if not uuid or not title:
            return None

        company_name = mini.get("postedCompany", {}).get("name") or raw.get("postedCompany", {}).get("name", "Singapore Company")
        salary_data = mini.get("salary", {}) or raw.get("salary", {})
        salary_min = salary_data.get("minimum")
        salary_max = salary_data.get("maximum")
        salary_type = salary_data.get("type", "Monthly")

        # Convert monthly to annual
        if salary_type == "Monthly" and salary_min:
            salary_min = salary_min * 12
            salary_max = salary_max * 12 if salary_max else None

        employment_types = raw.get("employmentTypes", []) or mini.get("employmentTypes", [])
        emp_type_str = employment_types[0] if isinstance(employment_types, list) and employment_types else str(employment_types)
        employment_type = self._map_employment_type(emp_type_str)

        workplace_type = raw.get("workplaceType", "") or mini.get("workplaceType", "")
        is_remote = "remote" in workplace_type.lower()

        metadata = raw.get("metadata", {}) or mini.get("metadata", {})
        posted_str = metadata.get("originalPostingDate") or metadata.get("newPostingDate", "")
        date_posted = int(time.time())
        if posted_str:
            try:
                # MCF strings look like 2026-05-01
                dt = datetime.fromisoformat(posted_str.split("T")[0])
                date_posted = int(dt.timestamp())
            except:
                pass

        description = mini.get("description") or raw.get("description", "")

        return RawJob(
            external_id=f"mcf_{uuid}",
            title=title.strip(),
            company_name=company_name,
            url=f"https://www.mycareersfuture.gov.sg/job/{uuid}",
            locations=["Singapore"],
            description=description,
            date_posted=date_posted,
            ats_source="my_careers_future",
            ats_company_slug="mycareersfuture",
            employment_type=employment_type,
            experience_level=self._detect_level(title),
            sponsors_visa=None,
            salary_min=float(salary_min) if salary_min else None,
            salary_max=float(salary_max) if salary_max else None,
            salary_currency="SGD",
            remote_status="remote" if is_remote else "onsite",
            country="SG"
        )

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]
        return {
            "externalId": f"MCF-{raw_job.external_id}",
            "source": "DirectATS/my_careers_future",
            "title": raw_job.title,
            "company": canonicalize_company_name(raw_job.company_name),
            "location": raw_job.locations[0] if raw_job.locations else "Singapore",
            "url": raw_job.url,
            "active": True,
            "description": raw_job.description,
            "terms": terms,
            "datePosted": raw_job.date_posted,
            "remoteStatus": raw_job.remote_status or "onsite",
            "experienceLevel": raw_job.experience_level,
            "employmentType": raw_job.employment_type,
            "atsPlatform": "my_careers_future",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 0.9,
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
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(
                    self.BASE_URL,
                    params={
                        "search": "software engineer",
                        "limit": 1,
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

    def _map_employment_type(self, raw: str) -> str:
        r = raw.lower()
        if "intern" in r:
            return "internship"
        if "part" in r:
            return "part-time"
        if "contract" in r or "temp" in r:
            return "contract"
        return "full-time"

    def _detect_level(self, title: str) -> str:
        t = title.lower()
        if any(k in t for k in ["intern", "internship", "co-op", "graduate"]):
            return "intern"
        if any(k in t for k in ["entry", "junior", "jr.", "associate", "new grad"]):
            return "entry"
        if any(k in t for k in ["senior", "sr.", "lead", "principal", "staff", "director", "vp", "head"]):
            return "senior"
        return "mid"
