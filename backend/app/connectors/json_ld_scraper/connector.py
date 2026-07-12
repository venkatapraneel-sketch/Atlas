import time
import asyncio
import logging
import json
import re
from datetime import datetime
from typing import List, Dict, Any, Optional
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser
import httpx
from bs4 import BeautifulSoup

from app.connectors.base import (
    ATSConnector,
    RawJob,
    ConnectorHealthReport,
    ConnectorCapability,
    ComplianceClassification
)

logger = logging.getLogger(__name__)

COUNTRY_NAME_TO_ISO = {
    "united states": "US",
    "usa": "US",
    "united kingdom": "GB",
    "uk": "GB",
    "germany": "DE",
    "deutschland": "DE",
    "france": "FR",
    "spain": "ES",
    "espana": "ES",
    "india": "IN",
    "netherlands": "NL",
    "singapore": "SG",
    "canada": "CA",
    "australia": "AU",
}

class JsonLdScraperConnector(ATSConnector):
    connector_name = "json_ld"
    connector_version = "1.0.0"

    capabilities = [
        ConnectorCapability.SINGLE_COMPANY,
        ConnectorCapability.FULL_DESCRIPTION,
        ConnectorCapability.SALARY_DATA,
        ConnectorCapability.DATE_FILTER,
    ]

    compliance = ComplianceClassification.UNRESTRICTED
    rate_limit_per_second = 0.5
    supports_regions = ["global"]
    requires_api_key = False
    supports_pagination = False
    max_results_per_call = 100

    HEADERS = {
        "User-Agent": (
            "ATLASBot/1.0 "
            "(+https://atlasjobs.com/bot; "
            "reads publicly published job schema markup)"
        ),
        "Accept": "text/html,application/xhtml+xml",
    }

    def __init__(self):
        self.connector_id = "json_ld"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """JSON-LD scraper is general-purpose, returns empty discover list."""
        return []

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Scrapes JSON-LD jobs for a specific company URL target."""
        # In a real scrape, company_slug is the website URL or careers URL
        if not company_slug or not company_slug.startswith("http"):
            return []
        return await self._scrape_careers_page(company_slug, company_slug, since_timestamp=since_timestamp)

    async def fetch_for_company(
        self,
        company: dict,
        ats_connection: dict,
    ) -> List[RawJob]:
        base_url = ats_connection.get("baseUrl")
        if not base_url:
            return []

        if not await self._check_robots(base_url):
            logger.info(f"JSON-LD: robots.txt blocks {company.get('canonicalName')}")
            return []

        return await self._scrape_careers_page(
            base_url,
            company.get("canonicalId", "unknown"),
            company.get("canonicalName", "Unknown"),
        )

    async def _check_robots(self, url: str) -> bool:
        """Checks robots.txt before scraping. Returns True if scraping is permitted."""
        try:
            parsed = urlparse(url)
            robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"

            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(robots_url)
                if resp.status_code == 200:
                    rp = RobotFileParser()
                    rp.parse(resp.text.splitlines())
                    return rp.can_fetch("ATLASBot", url)
        except:
            pass
        return True

    async def _scrape_careers_page(
        self,
        url: str,
        canonical_id: str,
        company_name: str = "Unknown",
        since_timestamp: Optional[int] = None,
    ) -> List[RawJob]:
        await asyncio.sleep(1 / self.rate_limit_per_second)

        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            try:
                resp = await client.get(url, headers=self.HEADERS)
            except Exception as e:
                logger.error(f"JSON-LD scrape error {company_name}: {e}")
                return []

            if resp.status_code != 200:
                return []

            return self._extract_from_html(resp.text, canonical_id, url, company_name, since_timestamp=since_timestamp)

    def _extract_from_html(
        self,
        html: str,
        canonical_id: str,
        source_url: str,
        company_name: str,
        since_timestamp: Optional[int] = None,
    ) -> List[RawJob]:
        soup = BeautifulSoup(html, "html.parser")
        jobs = []

        scripts = soup.find_all("script", type="application/ld+json")
        for script in scripts:
            try:
                raw_text = script.string
                if not raw_text:
                    continue

                data = self._safe_parse_json_ld(raw_text)
                if not data:
                    continue

                schemas = data if isinstance(data, list) else [data]
                for schema in schemas:
                    schema_type = schema.get("@type", "")

                    if schema_type == "JobPosting":
                        job = self._parse_schema(schema, canonical_id, source_url, company_name)
                        if job:
                            if since_timestamp and job.date_posted < since_timestamp:
                                continue
                            jobs.append(job)

                    elif schema_type == "ItemList":
                        for item in schema.get("itemListElement", []):
                            if isinstance(item, dict) and item.get("@type") == "JobPosting":
                                job = self._parse_schema(item, canonical_id, source_url, company_name)
                                if job:
                                    if since_timestamp and job.date_posted < since_timestamp:
                                        continue
                                    jobs.append(job)

            except Exception as e:
                logger.debug(f"JSON-LD parse error: {e}")
                continue

        return jobs

    def _safe_parse_json_ld(self, text: str) -> Optional[dict]:
        if not text:
            return None
        text = text.lstrip("\ufeff").strip()
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            pass

        try:
            # Remove trailing commas before } and ]
            fixed = re.sub(r',\s*([}\]])', r'\1', text)
            return json.loads(fixed)
        except json.JSONDecodeError:
            pass

        return None

    def _parse_schema(
        self,
        schema: dict,
        canonical_id: str,
        source_url: str,
        company_name: str,
    ) -> Optional[RawJob]:
        title = schema.get("title")
        if not title:
            return None

        description_raw = schema.get("description", "")
        if description_raw:
            description = BeautifulSoup(description_raw, "html.parser").get_text(separator="\n").strip()
        else:
            description = ""

        # Location
        location_data = schema.get("jobLocation", {})
        if isinstance(location_data, list):
            location_data = location_data[0] if location_data else {}

        address = location_data.get("address", {}) if isinstance(location_data, dict) else {}
        city = None
        country = None
        location_raw = "Remote"
        if isinstance(address, str):
            location_raw = address
        elif isinstance(address, dict):
            city = address.get("addressLocality")
            state = address.get("addressRegion")
            country_name = address.get("addressCountry")
            country = self._normalize_country(country_name)
            location_raw = ", ".join(filter(None, [city, state, country_name]))

        # Salary
        salary_min, salary_max, salary_currency = self._extract_salary(schema.get("baseSalary", {}))

        # Employment type
        emp_type_raw = schema.get("employmentType", "")
        employment_type = self._map_employment_type(emp_type_str(emp_type_raw))

        # Dates
        date_posted = int(time.time())
        posted_str = schema.get("datePosted")
        if posted_str:
            try:
                dt = datetime.fromisoformat(posted_str.split("T")[0])
                date_posted = int(dt.timestamp())
            except:
                pass

        # URL
        job_url = schema.get("url") or schema.get("applyUrl") or source_url

        # Remote
        remote_type = schema.get("jobLocationType", "")
        is_remote = (
            isinstance(remote_type, str) and "TELECOMMUTE" in remote_type.upper() or
            "remote" in location_raw.lower()
        )

        job_match = re.search(r'/(\d+)/?$', job_url)
        external_id = f"json_ld_{job_match.group(1)}" if job_match else f"json_ld_{canonical_id}_{abs(hash(title + job_url))}"

        if len(description) < 20:
            return None

        return RawJob(
            external_id=external_id,
            title=title.strip(),
            company_name=company_name,
            url=job_url,
            locations=[location_raw] if location_raw else [],
            description=description,
            date_posted=date_posted,
            ats_source="json_ld",
            ats_company_slug=canonical_id,
            employment_type=employment_type,
            experience_level=self._detect_level(title),
            sponsors_visa=None,
            salary_min=salary_min,
            salary_max=salary_max,
            salary_currency=salary_currency,
            remote_status="remote" if is_remote else "onsite",
            country=country
        )

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]
        return {
            "externalId": f"JSONLD-{raw_job.external_id}",
            "source": "DirectATS/json_ld",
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
            "atsPlatform": "json_ld",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 0.7,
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
                resp = await client.get("https://www.google.com", headers=self.HEADERS)
                success = resp.status_code == 200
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

    def _extract_salary(self, salary_data: dict) -> tuple[Optional[float], Optional[float], Optional[str]]:
        if not salary_data or not isinstance(salary_data, dict):
            return None, None, None

        currency = salary_data.get("currency", "USD")
        value = salary_data.get("value", {})

        if isinstance(value, dict):
            min_val = value.get("minValue")
            max_val = value.get("maxValue")
            single_val = value.get("value")

            if min_val:
                return float(min_val), float(max_val) if max_val else None, currency
            elif single_val:
                return float(single_val), None, currency

        elif isinstance(value, (int, float)):
            return float(value), None, currency

        return None, None, None

    def _map_employment_type(self, raw: str) -> str:
        r = raw.upper()
        if "INTERN" in r:
            return "internship"
        if "PART_TIME" in r or "PART-TIME" in r:
            return "part-time"
        if "CONTRACT" in r or "TEMP" in r:
            return "contract"
        return "full-time"

    def _normalize_country(self, country: Optional[str]) -> Optional[str]:
        if not country:
            return None
        if len(country) == 2:
            return country.upper()
        return COUNTRY_NAME_TO_ISO.get(country.lower(), country[:2].upper())

    def _detect_level(self, title: str) -> str:
        t = title.lower()
        if any(k in t for k in ["intern", "internship", "co-op", "graduate"]):
            return "intern"
        if any(k in t for k in ["entry", "junior", "jr.", "associate", "new grad"]):
            return "entry"
        if any(k in t for k in ["senior", "sr.", "lead", "principal", "staff", "director", "vp", "head"]):
            return "senior"
        return "mid"

def emp_type_str(val) -> str:
    if isinstance(val, list):
        return " ".join(str(v) for v in val)
    return str(val or "")
