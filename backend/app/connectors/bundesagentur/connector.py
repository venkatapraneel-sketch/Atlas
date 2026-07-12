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

class BundesagenturConnector(ATSConnector):
    connector_name = "bundesagentur"
    connector_version = "1.0.0"

    capabilities = [
        ConnectorCapability.KEYWORD_SEARCH,
        ConnectorCapability.LOCATION_FILTER,
        ConnectorCapability.PAGINATION,
        ConnectorCapability.DATE_FILTER,
    ]

    compliance = ComplianceClassification.GOVERNMENT_OPEN_DATA
    rate_limit_per_second = 1.0
    supports_regions = ["DE"]
    requires_api_key = False
    supports_pagination = True
    max_results_per_call = 100

    TOKEN_URL = "https://rest.arbeitsagentur.de/oauth/token"
    BASE_URL = "https://rest.arbeitsagentur.de/jobboerse/jobsuche-service/pc/v4/jobs"

    PUBLIC_CLIENT_ID = "jobboerse-jobsuche"
    PUBLIC_CLIENT_SECRET = "dd1b2ea6-b2ef-4f42-bd87-efa84f2b4be1"

    SEARCH_TERMS = [
        "Softwareentwickler",
        "Software Engineer",
        "Backend Entwickler",
        "Backend Developer",
        "Frontend Entwickler",
        "Frontend Developer",
        "Data Scientist",
        "Machine Learning",
        "DevOps Engineer",
        "Cloud Architect",
        "Fullstack Developer",
        "iOS Entwickler",
        "Android Entwickler",
        "Cybersecurity",
        "Datenbankentwickler",
        "Python Entwickler",
        "Java Entwickler",
        "Kotlin Developer",
        "TypeScript Developer",
    ]

    _token: Optional[str] = None
    _token_expires_at: float = 0

    def __init__(self):
        self.connector_id = "bundesagentur"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return Germany federal static virtual company representation."""
        return [
            {
                "name": "Bundesagentur für Arbeit",
                "ats_slug": "bundesagentur",
                "ats_platform": "bundesagentur",
                "estimated_size": "unknown",
                "discovery_source": "ba_static_list"
            }
        ]

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Discover jobs by calling the Bundesagentur search API across tech categories."""
        return await self.fetch_all_tech_jobs(max_jobs=100, since_timestamp=since_timestamp)

    async def _get_token(self) -> Optional[str]:
        """Gets OAuth access token. Caches and refreshes automatically."""
        if self._token and time.time() < self._token_expires_at - 60:
            return self._token

        try:
            async with httpx.AsyncClient(timeout=10.0) as c:
                resp = await c.post(
                    self.TOKEN_URL,
                    data={
                        "grant_type": "client_credentials",
                        "client_id": self.PUBLIC_CLIENT_ID,
                        "client_secret": self.PUBLIC_CLIENT_SECRET,
                    }
                )
                if resp.status_code == 200:
                    token_data = resp.json()
                    self._token = token_data.get("access_token")
                    expires_in = token_data.get("expires_in", 3600)
                    self._token_expires_at = time.time() + expires_in
                    return self._token
                else:
                    logger.error(f"Bundesagentur token request status: {resp.status_code}")
        except Exception as e:
            logger.error(f"Bundesagentur token error: {e}")

        return None

    async def fetch_all_tech_jobs(
        self,
        max_jobs: int = 500,
        since_timestamp: Optional[int] = None,
    ) -> List[RawJob]:
        token = await self._get_token()
        if not token:
            logger.error("Bundesagentur: could not get token")
            return []

        all_jobs = {}
        for term in self.SEARCH_TERMS:
            if len(all_jobs) >= max_jobs:
                break

            jobs = await self._fetch_search(term, token, since_timestamp=since_timestamp)
            for job in jobs:
                if job.external_id not in all_jobs:
                    all_jobs[job.external_id] = job

        return list(all_jobs.values())[:max_jobs]

    async def _fetch_search(
        self,
        search_term: str,
        token: str,
        since_timestamp: Optional[int] = None,
    ) -> List[RawJob]:
        all_jobs = []
        page = 0

        async with httpx.AsyncClient(timeout=15.0) as client:
            # We limit to 2 pages per query to keep the execution times fast
            for _ in range(2):
                await asyncio.sleep(1 / self.rate_limit_per_second)

                try:
                    resp = await client.get(
                        self.BASE_URL,
                        headers={
                            "Authorization": f"Bearer {token}",
                            "X-API-Key": token,
                        },
                        params={
                            "was": search_term,
                            "angebotsart": 1,
                            "page": page,
                            "size": self.max_results_per_call,
                        }
                    )
                except Exception as e:
                    logger.error(f"Bundesagentur error: {e}")
                    break

                if resp.status_code == 401:
                    # Token expired — refresh and retry
                    token = await self._get_token()
                    if not token:
                        break
                    continue

                if resp.status_code != 200:
                    break

                try:
                    data = resp.json()
                except Exception:
                    break

                stellenangebote = data.get("stellenangebote", [])
                if not stellenangebote:
                    break

                for s in stellenangebote:
                    job = self._parse_raw_job(s)
                    if job:
                        if since_timestamp and job.date_posted < since_timestamp:
                            continue
                        all_jobs.append(job)

                max_ergebnisse = data.get("maxErgebnisse", 0)
                fetched = (page + 1) * self.max_results_per_call

                if fetched >= max_ergebnisse or len(stellenangebote) < self.max_results_per_call:
                    break

                page += 1

        return all_jobs

    def _parse_raw_job(self, raw: dict) -> Optional[RawJob]:
        job_id = raw.get("hashId")
        title = raw.get("titel")

        if not job_id or not title:
            return None

        employer = raw.get("arbeitgeber", "Unknown Employer")
        arbeitsort = raw.get("arbeitsort", {})
        city = arbeitsort.get("ort")

        location_raw = ", ".join(filter(None, [city, arbeitsort.get("region"), "Germany"]))

        description = raw.get("stellenbeschreibung", raw.get("beruf", ""))
        is_remote = raw.get("homeOffice", False) or "remote" in title.lower() or "homeoffice" in title.lower()

        # Try to parse start date
        date_posted = int(time.time())
        ref_date = raw.get("modifikationsTimestamp") or raw.get("eintrittsdatum")
        if ref_date:
            try:
                # format can be YYYY-MM-DD
                dt = datetime.fromisoformat(ref_date.split("T")[0])
                date_posted = int(dt.timestamp())
            except:
                pass

        return RawJob(
            external_id=f"bundesagentur_{job_id}",
            title=title.strip(),
            company_name=employer,
            url=f"https://www.arbeitsagentur.de/jobsuche/jobdetail/{job_id}",
            locations=[location_raw] if location_raw else [],
            description=description,
            date_posted=date_posted,
            ats_source="bundesagentur",
            ats_company_slug="bundesagentur",
            employment_type="full-time",
            experience_level=self._detect_level(title),
            sponsors_visa=None,
            remote_status="remote" if is_remote else "onsite",
            country="DE"
        )

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]
        return {
            "externalId": f"BA-{raw_job.external_id}",
            "source": "DirectATS/bundesagentur",
            "title": raw_job.title,
            "company": canonicalize_company_name(raw_job.company_name),
            "location": raw_job.locations[0] if raw_job.locations else "Germany",
            "url": raw_job.url,
            "active": True,
            "description": raw_job.description,
            "terms": terms,
            "datePosted": raw_job.date_posted,
            "remoteStatus": raw_job.remote_status or "onsite",
            "experienceLevel": raw_job.experience_level,
            "employmentType": raw_job.employment_type,
            "atsPlatform": "bundesagentur",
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
            token = await self._get_token()
            success = token is not None
            if not success:
                last_error = "OAuth Token request failed"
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
        if any(k in t for k in ["intern", "praktikant", "co-op", "studentenjob", "werkstudent"]):
            return "intern"
        if any(k in t for k in ["entry", "junior", "jr.", "associate", "berufseinstieg"]):
            return "entry"
        if any(k in t for k in ["senior", "sr.", "lead", "principal", "staff", "leiter", "chief"]):
            return "senior"
        return "mid"
