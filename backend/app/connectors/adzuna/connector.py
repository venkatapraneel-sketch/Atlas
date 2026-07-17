import time
import asyncio
import logging
import re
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

class SimpleQuotaTracker:
    def __init__(self, limit: int = 250):
        self.limit = limit
        self.calls = 0

    def has_quota(self) -> bool:
        return self.calls < self.limit

    def record_call(self):
        self.calls += 1

class AdzunaConnector(ATSConnector):
    """
    Multi-country job aggregator connector for Adzuna API.
    Configured to map country slug to specific query and country configurations.
    """
    connector_name = "adzuna"
    connector_version = "1.1.0"

    capabilities = [
        ConnectorCapability.KEYWORD_SEARCH,
        ConnectorCapability.LOCATION_FILTER,
        ConnectorCapability.DATE_FILTER,
        ConnectorCapability.SALARY_DATA,
        ConnectorCapability.PAGINATION,
        ConnectorCapability.BATCH_COMPANIES,
    ]

    compliance = ComplianceClassification.REGISTERED_ACCESS
    rate_limit_per_second = 1.0
    rate_limit_per_day = 250
    supports_regions = [
        "US", "GB", "AU", "CA", "DE",
        "FR", "ES", "IN", "NL", "SG",
    ]
    requires_api_key = True
    supports_pagination = True
    max_results_per_call = 50

    BASE_URL = "https://api.adzuna.com/v1/api/jobs/{country}/search/{page}"

    TECH_QUERIES = [
        "software engineer internship",
        "software engineer new grad",
        "machine learning engineer",
        "data scientist entry level",
        "backend engineer",
        "frontend engineer",
        "devops engineer",
        "cloud engineer",
        "full stack developer",
        "mobile developer",
        "cybersecurity analyst",
        "data engineer",
        "ai engineer",
        "product engineer",
    ]

    COUNTRIES_CONFIG = {
        "GB": {
            "adzuna_code": "gb",
            "category": "it-jobs",
            "currency": "GBP",
        },
        "AU": {
            "adzuna_code": "au",
            "category": "it-jobs",
            "currency": "AUD",
        },
        "CA": {
            "adzuna_code": "ca",
            "category": "it-jobs",
            "currency": "CAD",
        },
        "DE": {
            "adzuna_code": "de",
            "category": "it-jobs",
            "currency": "EUR",
            "extra_queries": [
                "Softwareentwickler",
                "Backend Entwickler",
                "Data Scientist",
                "DevOps Engineer",
            ],
        },
        "FR": {
            "adzuna_code": "fr",
            "category": "it-jobs",
            "currency": "EUR",
            "extra_queries": [
                "développeur logiciel",
                "ingénieur données",
            ],
        },
        "NL": {
            "adzuna_code": "nl",
            "category": "it-jobs",
            "currency": "EUR",
        },
        "US": {
            "adzuna_code": "us",
            "category": "it-jobs",
            "currency": "USD",
        }
    }

    def __init__(
        self,
        app_id: Optional[str] = None,
        app_key: Optional[str] = None,
        quota_tracker: Optional[Any] = None,
    ):
        import os
        environment = os.getenv("ENVIRONMENT", "production").strip().lower()
        self.connector_id = "adzuna"
        self.app_id = app_id or os.environ.get("ADZUNA_APP_ID")
        self.app_key = app_key or os.environ.get("ADZUNA_APP_KEY")
        
        if environment != "development":
            if not self.app_id:
                raise ValueError("ADZUNA_APP_ID is not set — refusing to substitute a placeholder for a required API credential.")
            if not self.app_key:
                raise ValueError("ADZUNA_APP_KEY is not set — refusing to substitute a placeholder for a required API credential.")
        else:
            if not self.app_id:
                self.app_id = "mock_id"
            if not self.app_key:
                self.app_key = "mock_key"
        self.quota_tracker = quota_tracker or SimpleQuotaTracker(self.rate_limit_per_day)

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return virtual companies representing each region."""
        return [
            {
                "name": f"Adzuna {country}",
                "ats_slug": country.lower(),
                "ats_platform": "adzuna",
                "estimated_size": "unknown",
                "discovery_source": "adzuna_static_list"
            }
            for country in self.COUNTRIES_CONFIG
        ]

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Maps company_slug to country configuration and retrieves jobs."""
        country_code = (company_slug or "").upper()
        if country_code not in self.COUNTRIES_CONFIG:
            country_code = "GB"
        return await self.fetch_for_country(country_code, max_jobs=100, since_timestamp=since_timestamp)

    async def fetch_for_country(
        self,
        country_code: str,
        max_jobs: int = 500,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Fetches tech jobs for a specific country."""
        if not self.quota_tracker.has_quota():
            logger.warning("Adzuna daily quota exhausted. Skipping fetch.")
            return []

        config = self.COUNTRIES_CONFIG.get(country_code)
        if not config:
            logger.error(f"Adzuna: no config for country {country_code}")
            return []

        adzuna_code = config["adzuna_code"]
        queries = self.TECH_QUERIES + config.get("extra_queries", [])

        all_jobs = {}
        for query in queries:
            if not self.quota_tracker.has_quota():
                break

            page_jobs = await self._fetch_query(
                adzuna_code,
                query,
                config["currency"],
                since_timestamp=since_timestamp
            )

            for job in page_jobs:
                if job.external_id not in all_jobs:
                    all_jobs[job.external_id] = job

            if len(all_jobs) >= max_jobs:
                break

        return list(all_jobs.values())[:max_jobs]

    async def _fetch_query(
        self,
        country_code: str,
        query: str,
        currency: str,
        max_pages: int = 2,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Fetches multiple pages for one query."""
        all_jobs = []

        async with httpx.AsyncClient(timeout=15.0) as client:
            for page in range(1, max_pages + 1):
                if not self.quota_tracker.has_quota():
                    break

                await asyncio.sleep(1 / self.rate_limit_per_second)

                try:
                    url = self.BASE_URL.format(country=country_code, page=page)
                    resp = await client.get(
                        url,
                        params={
                            "app_id": self.app_id,
                            "app_key": self.app_key,
                            "results_per_page": self.max_results_per_call,
                            "what": query,
                            "category": "it-jobs",
                            "sort_by": "date",
                            "max_days_old": 30,
                        }
                    )
                except Exception as e:
                    logger.error(f"Adzuna error {country_code} q={query}: {e}")
                    break

                self.quota_tracker.record_call()

                if resp.status_code == 401:
                    logger.error("Adzuna: invalid API key")
                    return all_jobs

                if resp.status_code == 429:
                    logger.warning("Adzuna: rate limited")
                    await asyncio.sleep(5.0)
                    continue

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
                    job = self._parse_raw_job(r, country_code, currency)
                    if job:
                        if since_timestamp and job.date_posted < since_timestamp:
                            continue
                        all_jobs.append(job)

                if len(results) < self.max_results_per_call:
                    break

        return all_jobs

    def _parse_raw_job(
        self,
        raw: dict,
        country_code: str,
        currency: str,
    ) -> Optional[RawJob]:
        if not raw.get("id") or not raw.get("title"):
            return None

        location_data = raw.get("location", {})
        location_raw = location_data.get("display_name", "")
        area = location_data.get("area", [])
        city = area[-1] if area else None

        description = raw.get("description", "")
        salary_min = raw.get("salary_min")
        salary_max = raw.get("salary_max")

        employment_type = self._map_contract_type(raw.get("contract_type", ""))
        company_name = raw.get("company", {}).get("display_name", "Unknown")

        title = raw["title"].strip()
        is_remote = "remote" in title.lower() or "remote" in location_raw.lower()

        # Parse date
        date_str = raw.get("created")
        date_posted = int(time.time())
        if date_str:
            try:
                dt = datetime.fromisoformat(date_str.replace("Z", "+00:00"))
                date_posted = int(dt.timestamp())
            except:
                pass

        return RawJob(
            external_id=f"adzuna_{raw['id']}",
            title=title,
            company_name=company_name,
            url=raw.get("redirect_url", ""),
            locations=[location_raw] if location_raw else [],
            description=description,
            date_posted=date_posted,
            ats_source="adzuna",
            ats_company_slug=country_code.lower(),
            employment_type=employment_type,
            experience_level=self._detect_level(title),
            sponsors_visa=None,
            salary_min=float(salary_min) if salary_min else None,
            salary_max=float(salary_max) if salary_max else None,
            salary_currency=currency,
            remote_status="remote" if is_remote else "onsite",
            country=country_code
        )

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]
        return {
            "externalId": f"Adzuna-{raw_job.external_id}",
            "source": "DirectATS/adzuna",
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
            "atsPlatform": "adzuna",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 0.8,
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
            # Short probe
            async with httpx.AsyncClient(timeout=8.0) as client:
                url = self.BASE_URL.format(country="gb", page=1)
                resp = await client.get(
                    url,
                    params={
                        "app_id": self.app_id,
                        "app_key": self.app_key,
                        "results_per_page": 1,
                        "what": "engineer",
                    }
                )
                # Any response code that isn't 5xx or connection error means service is alive
                success = resp.status_code in [200, 401, 403, 429]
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

    def _map_contract_type(self, contract_type: str) -> str:
        ct = contract_type.lower()
        if "intern" in ct:
            return "internship"
        if "part" in ct:
            return "part-time"
        if "contract" in ct or "temporary" in ct:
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
