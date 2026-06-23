"""
Free Public Job APIs Connector
=============================
Aggregates jobs from multiple completely-free, no-auth public APIs:
  1. Remotive       — remote tech jobs (global)
  2. Arbeitnow      — Europe + remote jobs
  3. WeWorkRemotely — remote programming jobs by category
  4. Jobicy         — remote engineering jobs
  5. MyCareersFuture— Singapore government job portal (official API)
  6. Nodesk         — curated remote engineering (RSS)

None require auth. All return structured JSON or RSS.
This connector is registered as platform "public_apis" and uses
slug to select which source(s) to hit.
"""

import time
import asyncio
import logging
import re
import xml.etree.ElementTree as ET
from typing import List, Dict, Any, Optional

import httpx

from app.connectors.base import ATSConnector, RawJob, ConnectorHealthReport

logger = logging.getLogger(__name__)

# ─── Source configs ───────────────────────────────────────────────────────────

REMOTIVE_CATEGORIES = [
    "software-dev", "data", "devops", "qa", "backend", "frontend",
    "fullstack", "mobile", "product", "engineering",
]

ARBEITNOW_MAX_PAGES = 5  # 100 jobs/page — up to 500 jobs

WWR_CATEGORIES = [
    "programming", "devops-sysadmin", "product-management",
    "design", "datascience", "mobile-apps",
]

JOBICY_INDUSTRIES = [
    "engineering", "data-science", "devops", "mobile-development",
    "product-management", "cybersecurity",
]

# Singapore government open API — completely free, official
MCF_URL = "https://api.mycareersfuture.gov.sg/v2/jobs"


class PublicApisConnector(ATSConnector):
    """
    Multi-source aggregator for free public job APIs.
    Each 'ats_slug' maps to a source name:
      remotive | arbeitnow | weworkremotely | jobicy | mycareersfuture
      or 'all' to pull from every source at once.
    """

    def __init__(self):
        self.connector_id = "public_apis"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Static list of virtual 'companies' representing each API source."""
        return [
            {"name": "Remotive Jobs", "ats_slug": "remotive", "ats_platform": "public_apis"},
            {"name": "Arbeitnow Jobs", "ats_slug": "arbeitnow", "ats_platform": "public_apis"},
            {"name": "WeWorkRemotely", "ats_slug": "weworkremotely", "ats_platform": "public_apis"},
            {"name": "Jobicy", "ats_slug": "jobicy", "ats_platform": "public_apis"},
            {"name": "MyCareersFuture SG", "ats_slug": "mycareersfuture", "ats_platform": "public_apis"},
        ]

    async def discover_jobs(
        self,
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """Route to the correct source based on slug."""
        slug = (company_slug or "").lower().strip()
        fetchers = {
            "remotive": self._fetch_remotive,
            "arbeitnow": self._fetch_arbeitnow,
            "weworkremotely": self._fetch_weworkremotely,
            "jobicy": self._fetch_jobicy,
            "mycareersfuture": self._fetch_mycareersfuture,
            "all": self._fetch_all,
        }
        fetcher = fetchers.get(slug, self._fetch_all)
        return await fetcher(since_timestamp)

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]
        return {
            "externalId": f"PublicAPI-{raw_job.ats_source}-{raw_job.external_id}",
            "source": f"PublicAPI/{raw_job.ats_source}",
            "title": raw_job.title,
            "company": canonicalize_company_name(raw_job.company_name),
            "location": raw_job.locations[0] if raw_job.locations else "Remote",
            "url": raw_job.url,
            "active": True,
            "description": raw_job.description,
            "terms": terms,
            "datePosted": raw_job.date_posted,
            "remoteStatus": raw_job.remote_status or "remote",
            "experienceLevel": raw_job.experience_level,
            "employmentType": raw_job.employment_type,
            "atsPlatform": "public_apis",
            "atsSlug": raw_job.ats_source,
            "atsConfidence": 0.9,
            "country": raw_job.country,
            "sponsors_visa": raw_job.sponsors_visa,
        }

    async def health(self) -> ConnectorHealthReport:
        start = time.time()
        try:
            jobs = await self._fetch_remotive(None)
            success = len(jobs) > 0
            err = None
        except Exception as e:
            success = False
            err = str(e)
        return ConnectorHealthReport(
            connector_id=self.connector_id,
            status="healthy" if success else "degraded",
            last_check=time.time(),
            avg_response_ms=(time.time() - start) * 1000,
            success_rate_7d=1.0 if success else 0.0,
            jobs_fetched_7d=100 if success else 0,
            last_error=err
        )

    def supports_incremental_sync(self) -> bool:
        return False

    # ─── Source fetchers ──────────────────────────────────────────────────────

    async def _fetch_all(self, since_ts: Optional[int]) -> List[RawJob]:
        results = await asyncio.gather(
            self._fetch_remotive(since_ts),
            self._fetch_arbeitnow(since_ts),
            self._fetch_weworkremotely(since_ts),
            self._fetch_jobicy(since_ts),
            self._fetch_mycareersfuture(since_ts),
            return_exceptions=True
        )
        jobs = []
        for r in results:
            if isinstance(r, list):
                jobs.extend(r)
        return jobs

    async def _fetch_remotive(self, since_ts: Optional[int]) -> List[RawJob]:
        results = []
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/json",
        }
        async with httpx.AsyncClient(timeout=15.0, headers=headers) as client:
            for category in REMOTIVE_CATEGORIES:
                try:
                    r = await client.get(
                        "https://remotive.com/api/remote-jobs",
                        params={"category": category, "limit": 100}
                    )
                    if r.status_code != 200:
                        continue
                    for job in r.json().get("jobs", []):
                        pub_date = job.get("publication_date", "")
                        ts = self._parse_iso(pub_date)
                        if since_ts and ts < since_ts:
                            continue
                        description = self._strip_html(job.get("description", ""))[:8000]
                        results.append(RawJob(
                            external_id=f"remotive-{job.get('id', '')}",
                            title=job.get("job_title", ""),
                            company_name=job.get("company_name", "Unknown"),
                            url=job.get("url", ""),
                            locations=[job.get("candidate_required_location", "Remote")],
                            description=description,
                            date_posted=ts,
                            ats_source="remotive",
                            ats_company_slug="remotive",
                            employment_type=self._map_remotive_type(job.get("job_type", "")),
                            experience_level=self._detect_level(job.get("job_title", "")),
                            sponsors_visa=None,
                            salary_min=None, salary_max=None, salary_currency=None,
                            remote_status="remote",
                            country=self._detect_country_from_location(job.get("candidate_required_location", ""))
                        ))
                    await asyncio.sleep(0.2)
                except Exception as e:
                    logger.debug(f"Remotive {category}: {e}")
        return results

    async def _fetch_arbeitnow(self, since_ts: Optional[int]) -> List[RawJob]:
        results = []
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/json",
        }
        async with httpx.AsyncClient(timeout=15.0, headers=headers) as client:
            for page in range(1, ARBEITNOW_MAX_PAGES + 1):
                try:
                    r = await client.get(
                        "https://www.arbeitnow.com/api/job-board-api",
                        params={"page": page}
                    )
                    if r.status_code != 200:
                        break
                    jobs = r.json().get("data", [])
                    if not jobs:
                        break
                    for job in jobs:
                        ts = job.get("created_at", int(time.time()))
                        if since_ts and ts < since_ts:
                            continue
                        description = self._strip_html(job.get("description", ""))[:8000]
                        location = job.get("location", "Europe / Remote")
                        results.append(RawJob(
                            external_id=f"arbeitnow-{job.get('slug', '')}",
                            title=job.get("title", ""),
                            company_name=job.get("company_name", "Unknown"),
                            url=job.get("url", ""),
                            locations=[location],
                            description=description,
                            date_posted=ts,
                            ats_source="arbeitnow",
                            ats_company_slug="arbeitnow",
                            employment_type="full-time" if not job.get("remote", False) else "full-time",
                            experience_level=self._detect_level(job.get("title", "")),
                            sponsors_visa=None,
                            salary_min=None, salary_max=None, salary_currency=None,
                            remote_status="remote" if job.get("remote") else "onsite",
                            country=self._detect_country_from_location(location)
                        ))
                    await asyncio.sleep(0.3)
                except Exception as e:
                    logger.debug(f"Arbeitnow page {page}: {e}")
                    break
        return results

    async def _fetch_weworkremotely(self, since_ts: Optional[int]) -> List[RawJob]:
        results = []
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/json",
        }
        async with httpx.AsyncClient(timeout=15.0, headers=headers) as client:
            for category in WWR_CATEGORIES:
                try:
                    r = await client.get(
                        f"https://weworkremotely.com/categories/remote-{category}-jobs.json"
                    )
                    if r.status_code == 200:
                        data = r.json()
                        for job in data if isinstance(data, list) else []:
                            ts = int(time.time())  # WWR JSON doesn't expose created_at
                            if since_ts and ts < since_ts:
                                continue
                            results.append(RawJob(
                                external_id=f"wwr-{job.get('id', '')}",
                                title=job.get("subject", ""),
                                company_name=job.get("company", "Unknown"),
                                url=f"https://weworkremotely.com{job.get('url', '')}",
                                locations=[job.get("region", "Worldwide")],
                                description=self._strip_html(job.get("description", ""))[:8000],
                                date_posted=ts,
                                ats_source="weworkremotely",
                                ats_company_slug="weworkremotely",
                                employment_type="full-time",
                                experience_level=self._detect_level(job.get("subject", "")),
                                sponsors_visa=None,
                                salary_min=None, salary_max=None, salary_currency=None,
                                remote_status="remote",
                                country="Worldwide"
                            ))
                    else:
                        # Fallback to RSS
                        rss_url = f"https://weworkremotely.com/categories/remote-{category}-jobs.rss"
                        rss_resp = await client.get(rss_url)
                        if rss_resp.status_code == 200:
                            results.extend(self._parse_rss(rss_resp.text, "weworkremotely"))
                    await asyncio.sleep(0.3)
                except Exception as e:
                    logger.debug(f"WWR {category}: {e}")
        return results

    async def _fetch_jobicy(self, since_ts: Optional[int]) -> List[RawJob]:
        results = []
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/json",
        }
        async with httpx.AsyncClient(timeout=15.0, headers=headers) as client:
            for industry in JOBICY_INDUSTRIES:
                try:
                    r = await client.get(
                        "https://jobicy.com/api/v2/remote-jobs",
                        params={"count": 50, "industry": industry}
                    )
                    if r.status_code != 200:
                        continue
                    for job in r.json().get("jobs", []):
                        pub = job.get("pubDate", "")
                        ts = self._parse_iso(pub)
                        if since_ts and ts < since_ts:
                            continue
                        description = self._strip_html(job.get("jobDescription", ""))[:8000]
                        results.append(RawJob(
                            external_id=f"jobicy-{job.get('id', '')}",
                            title=job.get("jobTitle", ""),
                            company_name=job.get("companyName", "Unknown"),
                            url=job.get("url", ""),
                            locations=[job.get("jobGeo", "Remote")],
                            description=description,
                            date_posted=ts,
                            ats_source="jobicy",
                            ats_company_slug="jobicy",
                            employment_type=self._map_jobicy_type(job.get("jobType", "")),
                            experience_level=self._detect_level(job.get("jobTitle", "")),
                            sponsors_visa=None,
                            salary_min=self._safe_float(job.get("annualSalaryMin")),
                            salary_max=self._safe_float(job.get("annualSalaryMax")),
                            salary_currency=job.get("salaryCurrency"),
                            remote_status="remote",
                            country=self._detect_country_from_location(job.get("jobGeo", ""))
                        ))
                    await asyncio.sleep(0.2)
                except Exception as e:
                    logger.debug(f"Jobicy {industry}: {e}")
        return results

    async def _fetch_mycareersfuture(self, since_ts: Optional[int]) -> List[RawJob]:
        results = []
        tech_categories = ["software engineer", "data engineer", "devops", "product manager", "cybersecurity"]
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "application/json",
            "Accept-Language": "en-US,en;q=0.9",
        }
        async with httpx.AsyncClient(timeout=15.0, headers=headers) as client:
            for query in tech_categories:
                try:
                    params = {
                        "search": query,
                        "sortBy": "new_posting_date",
                        "limit": 100,
                        "offset": 0,
                    }
                    r = await client.get(MCF_URL, params=params)
                    if r.status_code != 200:
                        continue
                    data = r.json()
                    for job in data.get("results", []):
                        metadata = job.get("metadata", {})
                        mini = job.get("miniJD", {})

                        posted_str = metadata.get("originalPostingDate") or metadata.get("newPostingDate", "")
                        ts = self._parse_iso(posted_str)
                        if since_ts and ts < since_ts:
                            continue

                        title = mini.get("positionTitle") or job.get("positionTitle", "")
                        company = mini.get("postedCompany", {}).get("name", "Singapore Company")
                        description = mini.get("description", "")[:8000]
                        location = "Singapore"
                        salary_info = mini.get("salary", {})

                        results.append(RawJob(
                            external_id=f"mcf-{job.get('uuid', job.get('id', ''))}",
                            title=title,
                            company_name=company,
                            url=f"https://www.mycareersfuture.gov.sg/job/{job.get('uuid', '')}",
                            locations=[location],
                            description=description,
                            date_posted=ts,
                            ats_source="mycareersfuture",
                            ats_company_slug="mycareersfuture",
                            employment_type=self._map_mcf_type(mini.get("employmentType", [])),
                            experience_level=self._detect_level(title),
                            sponsors_visa=None,
                            salary_min=self._safe_float(salary_info.get("minimum")),
                            salary_max=self._safe_float(salary_info.get("maximum")),
                            salary_currency="SGD",
                            remote_status="hybrid" if "remote" in description.lower() else "onsite",
                            country="Singapore"
                        ))
                    await asyncio.sleep(0.3)
                except Exception as e:
                    logger.debug(f"MyCareersFuture {query}: {e}")
        return results

    # ─── RSS parser ───────────────────────────────────────────────────────────

    def _parse_rss(self, xml_text: str, source: str) -> List[RawJob]:
        results = []
        try:
            root = ET.fromstring(xml_text)
            for item in root.iter("item"):
                title = (item.findtext("title") or "").strip()
                link = (item.findtext("link") or "").strip()
                description = self._strip_html(item.findtext("description") or "")[:4000]
                company = (item.findtext("{http://rssnamespace.org/feedburner/ext/1.0}origLink")
                           or item.findtext("author") or "Unknown")
                results.append(RawJob(
                    external_id=f"{source}-{abs(hash(link))}",
                    title=title,
                    company_name=company,
                    url=link,
                    locations=["Remote"],
                    description=description,
                    date_posted=int(time.time()),
                    ats_source=source,
                    ats_company_slug=source,
                    employment_type="full-time",
                    experience_level=self._detect_level(title),
                    sponsors_visa=None,
                    salary_min=None, salary_max=None, salary_currency=None,
                    remote_status="remote",
                    country="Worldwide"
                ))
        except Exception as e:
            logger.debug(f"RSS parse error ({source}): {e}")
        return results

    # ─── Utility helpers ──────────────────────────────────────────────────────

    def _strip_html(self, html: str) -> str:
        from html import unescape
        text = unescape(html or "")
        text = re.sub(r"<[^>]*>", " ", text)
        text = re.sub(r"\s+", " ", text).strip()
        return text

    def _parse_iso(self, date_str: str) -> int:
        if not date_str:
            return int(time.time())
        try:
            from dateutil import parser
            return int(parser.parse(date_str).timestamp())
        except Exception:
            return int(time.time())

    def _safe_float(self, val) -> Optional[float]:
        try:
            return float(val) if val is not None else None
        except Exception:
            return None

    def _detect_level(self, title: str) -> str:
        t = title.lower()
        if any(k in t for k in ["intern", "internship", "co-op", "graduate"]):
            return "intern"
        if any(k in t for k in ["entry", "junior", "jr.", "associate", "new grad"]):
            return "entry"
        if any(k in t for k in ["senior", "sr.", "lead", "principal", "staff", "director", "vp", "head"]):
            return "senior"
        return "mid"

    def _detect_country_from_location(self, location: str) -> Optional[str]:
        loc = (location or "").lower()
        mapping = [
            (["india", "bangalore", "bengaluru", "mumbai", "pune", "hyderabad", "chennai", "delhi", "ncr"], "India"),
            (["united states", "usa", "us only", "new york", "san francisco", "seattle", "austin", "boston"], "USA"),
            (["uk", "united kingdom", "london", "manchester", "edinburgh"], "UK"),
            (["germany", "berlin", "munich", "hamburg", "frankfurt"], "Germany"),
            (["canada", "toronto", "vancouver", "montreal", "ottawa"], "Canada"),
            (["australia", "sydney", "melbourne", "brisbane", "perth"], "Australia"),
            (["singapore"], "Singapore"),
            (["netherlands", "amsterdam", "rotterdam"], "Netherlands"),
            (["france", "paris", "lyon"], "France"),
            (["poland", "warsaw", "krakow", "wroclaw"], "Poland"),
            (["brazil", "são paulo", "rio"], "Brazil"),
            (["remote", "worldwide", "anywhere", "global"], "Remote"),
        ]
        for keywords, country in mapping:
            if any(k in loc for k in keywords):
                return country
        return None

    def _map_remotive_type(self, remotive_type: str) -> str:
        t = remotive_type.lower()
        if "contract" in t:
            return "contract"
        if "part" in t:
            return "part-time"
        if "intern" in t:
            return "internship"
        return "full-time"

    def _map_jobicy_type(self, jt: Any) -> str:
        if isinstance(jt, list):
            t = " ".join(str(x) for x in jt).lower()
        else:
            t = str(jt or "").lower()
        if "contract" in t:
            return "contract"
        if "part" in t:
            return "part-time"
        if "intern" in t:
            return "internship"
        return "full-time"

    def _map_mcf_type(self, types: Any) -> str:
        if not types:
            return "full-time"
        if isinstance(types, list):
            joined = " ".join(str(t).lower() for t in types)
        else:
            joined = str(types).lower()
        if "intern" in joined:
            return "internship"
        if "contract" in joined or "temp" in joined:
            return "contract"
        if "part" in joined:
            return "part-time"
        return "full-time"
