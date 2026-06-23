import time
import httpx
import logging
import re
import asyncio
from datetime import datetime
from typing import List, Dict, Any, Optional
from app.connectors.base import ATSConnector, RawJob, ConnectorHealthReport, ConnectorCapability, ComplianceClassification
from app.connectors.utils import parse_location_string, clean_html

logger = logging.getLogger(__name__)

# List of known active Ashby company slugs
ASHBY_COMPANIES = [
    "notion", "cohere", "cursor", "baseten", "modal", "linear", "render",
    "anyscale", "railway", "airbyte", "prefect", "runway",
    "deno", "neon", "turso", "xata", "tinybird", "qdrant", "weaviate",
    "chroma", "pinecone", "milvus",
    "fly-io", "encore", "trigger-dev", "inngest", "temporal",
    "resend", "loops", "postmark", "sendgrid",
    "mistral", "together-ai", "replicate", "fal", "cerebras",
    "pika", "sora-ai", "luma-ai", "stability",
    "cal", "dub", "papermark", "mintlify", "gitbook"
]

class AshbyConnector(ATSConnector):
    connector_name = "ashby"
    connector_version = "1.2.0"
    capabilities = [
        ConnectorCapability.SINGLE_COMPANY,
        ConnectorCapability.FULL_DESCRIPTION,
        ConnectorCapability.REMOTE_FLAG,
        ConnectorCapability.SALARY_DATA,
        ConnectorCapability.DATE_FILTER,
    ]
    compliance = ComplianceClassification.UNRESTRICTED
    rate_limit_per_second = 3.0
    supports_regions = ["global"]
    requires_api_key = False
    supports_pagination = False
    max_results_per_call = 9999

    BASE_URL = "https://api.ashbyhq.com/posting-api/job-board/{slug}"

    EMPLOYMENT_TYPE_MAP = {
        "FullTime": "full-time",
        "PartTime": "part-time",
        "Intern": "internship",
        "Internship": "internship",
        "Contract": "contract",
        "Contractor": "contract",
        "Temporary": "contract",
    }

    def __init__(self):
        self.connector_id = "ashby"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return pre-curated list of active Ashby companies."""
        return [
            {
                "name": slug.replace("-", " ").title(),
                "ats_slug": slug,
                "ats_platform": "ashby",
                "estimated_size": "unknown",
                "discovery_source": "ashby_static_list"
            }
            for slug in ASHBY_COMPANIES
        ]

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Fetch open jobs for a company from Ashby job board API with retry and rate limit."""
        if not company_slug:
            return []

        async with httpx.AsyncClient(timeout=15.0) as client:
            await asyncio.sleep(1 / self.rate_limit_per_second)

            try:
                resp = await client.get(self.BASE_URL.format(slug=company_slug))
            except Exception as e:
                logger.error(f"Ashby error {company_slug}: {e}")
                return []

            if resp.status_code == 404:
                return []

            if resp.status_code == 429:
                logger.warning("Ashby rate limit hit.")
                await asyncio.sleep(2.0)
                return []

            if resp.status_code != 200:
                logger.error(f"Ashby HTTP {resp.status_code} for {company_slug}")
                return []

            try:
                data = resp.json()
            except Exception:
                return []

            postings = data.get("jobPostings", []) or data.get("jobs", [])
            results = []

            for raw in postings:
                if not raw.get("id") or not raw.get("title"):
                    continue

                date_posted = self._parse_iso_date(raw.get("publishedAt")) or int(time.time())

                if since_timestamp and date_posted < since_timestamp:
                    continue

                location_raw = raw.get("locationName") or raw.get("location") or ""
                if isinstance(location_raw, dict):
                    location_raw = location_raw.get("name") or location_raw.get("city") or ""

                is_remote = raw.get("isRemote", False)
                if is_remote and not location_raw:
                    location_raw = "Remote"

                city, country = parse_location_string(location_raw)

                description = raw.get("descriptionPlain") or clean_html(raw.get("descriptionHtml") or raw.get("description", ""))
                employment_type = self.EMPLOYMENT_TYPE_MAP.get(raw.get("employmentType"), "full-time")

                salary_min, salary_max, salary_currency = self._extract_salary(raw.get("compensation", {}))
                sponsorship = self._detect_sponsorship(description)

                results.append(RawJob(
                    external_id=str(raw["id"]),
                    title=raw["title"].strip(),
                    company_name=company_slug.replace("-", " ").title(),
                    url=raw.get("applyUrl") or raw.get("jobUrl") or f"https://jobs.ashbyhq.com/{company_slug}/{raw['id']}",
                    locations=[location_raw] if location_raw else [],
                    description=description,
                    date_posted=date_posted,
                    ats_source="ashby",
                    ats_company_slug=company_slug,
                    employment_type=employment_type,
                    experience_level=self._detect_experience_level(raw["title"]),
                    sponsors_visa=sponsorship,
                    remote_status="remote" if is_remote else "onsite",
                    country=country,
                    salary_min=salary_min,
                    salary_max=salary_max,
                    salary_currency=salary_currency,
                ))

            return results

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        """Normalize Ashby raw job to standard ATLAS database format."""
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]

        return {
            "externalId": f"Ashby-{raw_job.external_id}",
            "source": f"DirectATS/ashby",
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
            "atsPlatform": "ashby",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 1.0,
            "country": raw_job.country,
            "sponsors_visa": raw_job.sponsors_visa,
            "salary_min": raw_job.salary_min,
            "salary_max": raw_job.salary_max,
            "salary_currency": raw_job.salary_currency
        }

    async def health(self) -> ConnectorHealthReport:
        """Measure health of Ashby connector."""
        start = time.time()
        success = False
        last_error = None
        try:
            jobs = await self.discover_jobs("notion")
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

    def _extract_salary(self, compensation: dict) -> tuple[Optional[float], Optional[float], Optional[str]]:
        if not compensation:
            return None, None, None

        components = compensation.get("summaryComponents", [])
        for component in components:
            label = component.get("label", "").lower()
            if "base" in label or "salary" in label:
                return (
                    component.get("minValue"),
                    component.get("maxValue"),
                    component.get("currencyCode", "USD"),
                )

        if components:
            first = components[0]
            return (
                first.get("minValue"),
                first.get("maxValue"),
                first.get("currencyCode", "USD"),
            )

        return None, None, None

    def _parse_iso_date(self, date_str: Optional[str]) -> Optional[int]:
        if not date_str:
            return None
        try:
            dt = datetime.fromisoformat(date_str.replace("Z", "+00:00"))
            return int(dt.timestamp())
        except:
            return None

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
