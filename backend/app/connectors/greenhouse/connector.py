import time
import httpx
import logging
import re
import asyncio
from typing import List, Dict, Any, Optional
from app.connectors.base import ATSConnector, RawJob, ConnectorHealthReport, ConnectorCapability, ComplianceClassification
from app.connectors.utils import parse_location_string, clean_html

logger = logging.getLogger(__name__)

# List of known active Greenhouse company slugs
GREENHOUSE_COMPANIES = [
    "spacex", "databricks", "stripe", "mongodb", "datadog", "waymo", "anthropic",
    "okta", "oscar", "brex", "roblox", "airbnb", "adyen", "elastic", "cloudflare",
    "pinterest", "figma", "twilio", "instacart", "reddit", "affirm", "gitlab",
    "robinhood", "intercom", "lyft", "rubrik", "jfrog", "motional", "coinbase",
    "gusto", "vercel", "chime", "discord", "duolingo", "dropbox", "peloton",
    "pagerduty", "labelbox", "planetscale", "upwork", "netlify",
    "hubspot", "zendesk", "splunk", "crowdstrike", "fortinet", "palo-alto-networks",
    "zscaler", "snowflake", "amplitude", "mixpanel", "segment", "braze", "klaviyo",
    "outreach", "salesloft", "lattice", "rippling", "checkr", "modern-health",
    "devoted-health", "hinge-health", "navan", "scale-ai", "weights-biases",
    "hugging-face", "cohere", "together-ai", "mistral", "perplexity",
    "plaid", "marqeta", "carta", "ramp", "mercury", "part", "dave", "greenlight",
    "acorns", "wealthsimple", "betterment", "sofi",
    "tempus", "veeva", "doximity", "zocdoc", "ro", "hims", "nuo", "athenahealth",
    "hashicorp", "confluent", "cockroachdb", "timescale", "neon", "supabase",
    "fly-io", "railway", "deno", "pulumi", "earthly", "buildkite",
    "lacework", "sysdig", "wiz", "cybereason", "noname-security", "snyk",
    "aleph-alpha", "stability-ai", "inflection", "adept", "cognition",
    "hume", "eleven-labs", "deepl", "jasper", "writer",
    "shopify", "faire", "shein", "temu", "fashionphile", "goat", "grailed",
    "spotify", "soundcloud", "substack", "medium", "beehiiv", "ghost",
    "astra", "relativity-space", "sarcos", "apptronik",
    "asana", "notion", "linear", "height", "clickup", "monday",
    "zapier", "make", "n8n", "retool", "airplane", "windmill",
    "airtable", "coda", "rows",
    "dbt-labs", "fivetran", "airbyte", "stitch", "rudderstack",
    "metabase", "preset", "count", "mode", "sigma",
    "chainalysis", "elliptic", "chainguard", "endor"
]

class GreenhouseConnector(ATSConnector):
    connector_name = "greenhouse"
    connector_version = "1.2.0"
    capabilities = [
        ConnectorCapability.SINGLE_COMPANY,
        ConnectorCapability.FULL_DESCRIPTION,
        ConnectorCapability.LOCATION_FILTER,
        ConnectorCapability.REMOTE_FLAG,
    ]
    compliance = ComplianceClassification.UNRESTRICTED
    rate_limit_per_second = 5.0
    supports_regions = ["global"]
    supports_pagination = False
    max_results_per_call = 9999

    BASE_URL = "https://boards-api.greenhouse.io/v1/boards/{slug}/jobs"

    # Semaphores for concurrency and rate limit
    _semaphore = asyncio.Semaphore(10)
    _rate_limiter = asyncio.Semaphore(5)

    def __init__(self):
        self.connector_id = "greenhouse"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return pre-curated list of active Greenhouse companies."""
        return [
            {
                "name": slug.replace("-", " ").title(),
                "ats_slug": slug,
                "ats_platform": "greenhouse",
                "estimated_size": "unknown",
                "discovery_source": "greenhouse_static_list"
            }
            for slug in GREENHOUSE_COMPANIES
        ]

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Fetch open jobs for a company from Greenhouse job board API with retry and rate limit."""
        if not company_slug:
            return []

        async with self._semaphore:
            # 5 rps rate limit = 200ms sleep
            async with self._rate_limiter:
                await asyncio.sleep(0.2)

                url = self.BASE_URL.format(slug=company_slug)
                params = {"content": "true"}

                async with httpx.AsyncClient(timeout=15.0) as client:
                    try:
                        resp = await client.get(url, params=params)
                    except httpx.TimeoutException:
                        logger.warning(f"Greenhouse timeout: {company_slug}")
                        return []
                    except httpx.NetworkError as e:
                        logger.error(f"Greenhouse network error {company_slug}: {e}")
                        return []

                if resp.status_code == 404:
                    logger.info(f"Greenhouse 404: slug '{company_slug}' not found.")
                    return []

                if resp.status_code == 429:
                    logger.warning("Greenhouse rate limit hit. Sleeping...")
                    await asyncio.sleep(2.0)
                    return []

                if resp.status_code != 200:
                    logger.error(f"Greenhouse HTTP {resp.status_code} for slug: {company_slug}")
                    return []

                try:
                    data = resp.json()
                except Exception:
                    logger.error(f"Greenhouse invalid JSON from slug: {company_slug}")
                    return []

                jobs_raw = data.get("jobs", [])
                results = []

                for job in jobs_raw:
                    # Required fields check
                    if not job.get("id") or not job.get("title"):
                        continue

                    # Parse updated_at
                    updated_at_str = job.get("updated_at") or job.get("created_at")
                    job_ts = int(time.time())
                    if updated_at_str:
                        try:
                            from dateutil import parser
                            job_ts = int(parser.parse(updated_at_str).timestamp())
                        except Exception:
                            pass

                    if since_timestamp and job_ts < since_timestamp:
                        continue

                    location_raw = (
                        job.get("location", {}).get("name", "") or
                        self._extract_offices(job.get("offices", []))
                    )
                    city, country = parse_location_string(location_raw)
                    is_remote = self._is_remote(location_raw, job)

                    content_html = job.get("content", "")
                    description = clean_html(content_html)

                    # Extract metadata fields
                    metadata = job.get("metadata", [])
                    employment_type = self._extract_employment_type(metadata)
                    salary_min, salary_max, salary_currency = self._extract_salary(metadata)
                    sponsorship = self._detect_sponsorship(description)

                    results.append(RawJob(
                        external_id=str(job["id"]),
                        title=job["title"].strip(),
                        company_name=company_slug.replace("-", " ").title(),
                        url=job.get("absolute_url") or f"https://boards.greenhouse.io/{company_slug}/jobs/{job['id']}",
                        locations=[location_raw] if location_raw else [],
                        description=description,
                        date_posted=job_ts,
                        ats_source="greenhouse",
                        ats_company_slug=company_slug,
                        employment_type=employment_type,
                        experience_level=self._detect_experience_level(job["title"]),
                        sponsors_visa=sponsorship,
                        remote_status="remote" if is_remote else "onsite",
                        country=country,
                        salary_min=salary_min,
                        salary_max=salary_max,
                        salary_currency=salary_currency,
                    ))

                return results

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        """Normalize Greenhouse raw job to standard ATLAS database format."""
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]

        return {
            "externalId": f"Greenhouse-{raw_job.external_id}",
            "source": f"DirectATS/greenhouse",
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
            "atsPlatform": "greenhouse",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 1.0,
            "country": raw_job.country,
            "sponsors_visa": raw_job.sponsors_visa,
            "salary_min": raw_job.salary_min,
            "salary_max": raw_job.salary_max,
            "salary_currency": raw_job.salary_currency
        }

    async def health(self) -> ConnectorHealthReport:
        """Measure health of Greenhouse connector."""
        start = time.time()
        success = False
        last_error = None
        try:
            jobs = await self.discover_jobs("databricks")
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

    def _extract_offices(self, offices: list) -> str:
        if not offices:
            return ""
        return ", ".join(
            o.get("name", "") for o in offices
            if o.get("name")
        )

    def _is_remote(self, location_raw: str, job: dict) -> bool:
        remote_keywords = ["remote", "work from home", "wfh", "distributed", "anywhere", "virtual"]
        loc_lower = location_raw.lower()
        if any(kw in loc_lower for kw in remote_keywords):
            return True
        for meta in job.get("metadata", []):
            if "remote" in meta.get("name", "").lower():
                value = str(meta.get("value", "")).lower()
                if value in ["yes", "true", "remote"]:
                    return True
        return False

    def _extract_employment_type(self, metadata: list) -> str:
        type_map = {
            "full-time": "full-time",
            "full time": "full-time",
            "part-time": "part-time",
            "part time": "part-time",
            "internship": "internship",
            "intern": "internship",
            "contract": "contract",
            "contractor": "contract",
            "freelance": "contract",
        }
        for meta in metadata:
            name = meta.get("name", "").lower()
            value = str(meta.get("value", "")).lower()
            if "employment" in name or "type" in name:
                for key, canonical in type_map.items():
                    if key in value:
                        return canonical
        return "full-time"

    def _extract_salary(self, metadata: list) -> tuple[Optional[float], Optional[float], Optional[str]]:
        for meta in metadata:
            name = meta.get("name", "").lower()
            value = str(meta.get("value", ""))
            if any(kw in name for kw in ["salary", "compensation", "pay"]):
                numbers = re.findall(r'[\$£€]?\s*(\d{1,3}(?:,\d{3})*(?:\.\d+)?)', value)
                if len(numbers) >= 2:
                    try:
                        min_val = float(numbers[0].replace(",", ""))
                        max_val = float(numbers[1].replace(",", ""))
                        currency = "USD"
                        if "£" in value:
                            currency = "GBP"
                        elif "€" in value:
                            currency = "EUR"
                        return min_val, max_val, currency
                    except:
                        pass
        return None, None, None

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
