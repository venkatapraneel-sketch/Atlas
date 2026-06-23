import time
import httpx
import logging
import re
from typing import List, Dict, Any, Optional
from app.connectors.base import ATSConnector, RawJob, ConnectorHealthReport

logger = logging.getLogger(__name__)

# Major companies on SmartRecruiters — curated list
# SmartRecruiters company IDs appear in their career page URLs:
# https://careers.smartrecruiters.com/{company_id}/
SMARTRECRUITERS_COMPANIES = [
    # Banking / Finance (heavy India presence)
    "MorganStanley", "Societe-Generale", "BNY-Mellon", "NatWest-Group",
    "Nomura", "Standard-Chartered", "Credit-Suisse",
    # Tech giants
    "Twitter", "Airtel", "Ericsson", "Nokia", "Philips",
    "Siemens-Healthineers", "ABB", "Schneider-Electric",
    # Indian companies
    "Mahindra", "L-and-T-Technology-Services", "Mphasis",
    "Hexaware-Technologies",
    # Global tech
    "Booking-Holdings", "Just-Eat-Takeaway", "trivago",
    "Zalando", "OLX", "Prosus",
    # Healthcare
    "Fresenius", "Danaher", "Becton-Dickinson",
    # Manufacturing
    "Saint-Gobain", "Michelin", "ArcelorMittal",
]


class SmartRecruitersConnector(ATSConnector):
    """
    SmartRecruiters public job board connector.
    Uses the official SmartRecruiters Jobs API (no authentication required for public listings).
    Docs: https://dev.smartrecruiters.com/customer-api/live-docs/job-posting-api/
    """

    BASE_URL = "https://api.smartrecruiters.com/v1/companies"

    def __init__(self):
        self.connector_id = "smartrecruiters"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return the curated list of SmartRecruiters companies."""
        return [
            {
                "name": slug.replace("-", " ").title(),
                "ats_slug": slug,
                "ats_platform": "smartrecruiters",
                "estimated_size": "unknown",
                "discovery_source": "smartrecruiters_static_list"
            }
            for slug in SMARTRECRUITERS_COMPANIES
        ]

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Fetch open jobs from the SmartRecruiters public postings API."""
        results = []
        offset = 0
        limit = 100

        async with httpx.AsyncClient(timeout=20.0) as client:
            while True:
                try:
                    url = f"{self.BASE_URL}/{company_slug}/postings"
                    params = {
                        "limit": limit,
                        "offset": offset,
                        "status": "PUBLIC"
                    }

                    # Add India country filter if needed
                    r = await client.get(url, params=params)

                    if r.status_code == 404:
                        logger.debug(f"SmartRecruiters: {company_slug} not found (404)")
                        break
                    if r.status_code != 200:
                        logger.debug(f"SmartRecruiters: {company_slug} HTTP {r.status_code}")
                        break

                    data = r.json()
                    postings = data.get("content", [])

                    if not postings:
                        break

                    for posting in postings:
                        ref = posting.get("ref", "")
                        job_id = ref.split("/")[-1] if ref else posting.get("id", "")

                        # Parse date
                        created = posting.get("releasedDate") or posting.get("createdOn", "")
                        job_ts = int(time.time())
                        if created:
                            try:
                                from dateutil import parser
                                job_ts = int(parser.parse(created).timestamp())
                            except Exception:
                                pass

                        if since_timestamp and job_ts < since_timestamp:
                            continue

                        location_obj = posting.get("location") or {}
                        city = location_obj.get("city", "")
                        country_code = location_obj.get("country", "")
                        region = location_obj.get("region", "")
                        location_str = ", ".join(filter(None, [city, region, country_code]))

                        title = posting.get("name", "")
                        department = posting.get("department", {}).get("label", "")
                        description = posting.get("jobAd", {}).get("sections", {})
                        desc_text = self._extract_description(description, title, department)

                        country = self._country_from_code(country_code, location_str)
                        employment_type = self._map_type(posting.get("typeOfEmployment", {}).get("id", ""))

                        apply_url = ref or f"https://careers.smartrecruiters.com/{company_slug}/{job_id}"

                        results.append(RawJob(
                            external_id=str(job_id),
                            title=title,
                            company_name=company_slug.replace("-", " ").title(),
                            url=apply_url,
                            locations=[location_str] if location_str else [],
                            description=desc_text[:8000],
                            date_posted=job_ts,
                            ats_source="smartrecruiters",
                            ats_company_slug=company_slug,
                            employment_type=employment_type,
                            experience_level=self._detect_experience_level(title),
                            sponsors_visa=None,
                            salary_min=None,
                            salary_max=None,
                            salary_currency=None,
                            remote_status=self._detect_remote(location_str, title),
                            country=country
                        ))

                    # Pagination
                    total = data.get("totalFound", 0)
                    offset += limit
                    if offset >= total or len(postings) < limit:
                        break

                except Exception as e:
                    logger.debug(f"SmartRecruiters: {company_slug} error: {e}")
                    break

        return results

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        """Normalize SmartRecruiters raw job to standard ATLAS database format."""
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]
        return {
            "externalId": f"SmartRecruiters-{raw_job.external_id}",
            "source": "DirectATS/smartrecruiters",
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
            "atsPlatform": "smartrecruiters",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 1.0,
            "country": raw_job.country,
            "sponsors_visa": raw_job.sponsors_visa,
        }

    async def health(self) -> ConnectorHealthReport:
        """Check SmartRecruiters API health."""
        start = time.time()
        success = False
        last_error = None
        try:
            jobs = await self.discover_jobs("MorganStanley")
            success = len(jobs) > 0
        except Exception as e:
            last_error = str(e)
        latency = (time.time() - start) * 1000
        return ConnectorHealthReport(
            connector_id=self.connector_id,
            status="healthy" if success else "degraded",
            last_check=time.time(),
            avg_response_ms=latency,
            success_rate_7d=1.0 if success else 0.0,
            jobs_fetched_7d=50 if success else 0,
            last_error=last_error
        )

    def supports_incremental_sync(self) -> bool:
        return False

    # ── Private helpers ──────────────────────────────────────────────────────

    def _extract_description(self, sections: dict, title: str, dept: str) -> str:
        if not sections:
            return f"{title} — {dept}" if dept else title
        parts = []
        for key in ("jobDescription", "qualifications", "additionalInformation"):
            section = sections.get(key) or {}
            text = section.get("text", "")
            if text:
                clean = re.sub(r"<[^>]*>", " ", text)
                clean = re.sub(r"\s+", " ", clean).strip()
                parts.append(clean)
        return " ".join(parts)

    def _country_from_code(self, code: str, location: str) -> Optional[str]:
        mapping = {
            "IN": "India", "US": "USA", "GB": "UK", "DE": "Germany",
            "SG": "Singapore", "AU": "Australia", "CA": "Canada",
            "FR": "France", "NL": "Netherlands", "JP": "Japan",
            "AE": "UAE", "HK": "Hong Kong", "PL": "Poland",
        }
        if code and code.upper() in mapping:
            return mapping[code.upper()]
        loc = location.lower()
        if "india" in loc or "bengaluru" in loc or "hyderabad" in loc or "mumbai" in loc or "pune" in loc:
            return "India"
        if "united states" in loc or "usa" in loc or "new york" in loc:
            return "USA"
        return None

    def _map_type(self, sr_type: str) -> str:
        mapping = {
            "PERMANENT": "full-time",
            "CONTRACT": "contract",
            "TEMPORARY": "contract",
            "PART_TIME": "part-time",
            "INTERN": "internship",
            "FREELANCE": "contract",
        }
        return mapping.get(sr_type.upper() if sr_type else "", "full-time")

    def _detect_experience_level(self, title: str) -> str:
        t = title.lower()
        if any(k in t for k in ["intern", "internship", "co-op"]):
            return "intern"
        if any(k in t for k in ["entry", "junior", "jr.", "associate", "new grad", "graduate"]):
            return "entry"
        if any(k in t for k in ["senior", "sr.", "lead", "principal", "staff", "director", "vp", "head of"]):
            return "senior"
        return "mid"

    def _detect_remote(self, location: str, title: str) -> str:
        combined = f"{location} {title}".lower()
        if any(k in combined for k in ["remote", "work from home", "wfh", "anywhere"]):
            return "remote"
        if any(k in combined for k in ["hybrid", "flexible"]):
            return "hybrid"
        return "onsite"
