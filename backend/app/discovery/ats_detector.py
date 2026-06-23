import re
import httpx
import time
import json
import logging
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse
from typing import Optional
from dataclasses import dataclass

logger = logging.getLogger(__name__)

@dataclass
class ATSDetectionResult:
    platform: str
    # "greenhouse" | "lever" | "ashby" |
    # "freshteam" | "darwinbox" | "workday" |
    # "taleo" | "smartrecruiters" | "icims" |
    # "workable" | "teamtailor" | "recruitee" |
    # "custom_api" | "json_ld_only" | "unknown"
    
    slug: Optional[str]
    # ATS-specific company identifier
    
    ats_url: Optional[str]
    # Direct URL to the ATS job board
    
    confidence: float
    # 0.0 to 1.0
    
    job_count: int
    # Jobs found during probe. 0 if not verified.
    
    detection_method: str
    # How detection succeeded
    
    detected_at: float
    error: Optional[str]

class ATSDetector:
    """
    Detects which ATS platform a company uses
    by probing their careers page.
    Uses a cascade of detection strategies
    from cheapest (URL pattern) to most expensive
    (API verification).
    """

    # ── URL Patterns ────────────────────────────────────
    # If careers page URL contains these patterns,
    # ATS is identified with high confidence

    URL_PATTERNS = {
        "greenhouse": [
            r"boards\.greenhouse\.io/([^/\?]+)",
            r"boards-api\.greenhouse\.io",
            r"job-boards\.greenhouse\.io/([^/\?]+)",
        ],
        "lever": [
            r"jobs\.lever\.co/([^/\?]+)",
            r"api\.lever\.co/v0/postings/([^/\?]+)",
        ],
        "ashby": [
            r"jobs\.ashbyhq\.com/([^/\?]+)",
            r"api\.ashbyhq\.com/posting-api",
        ],
        "freshteam": [
            r"([^/]+)\.freshteam\.com",
        ],
        "darwinbox": [
            r"([^/]+)\.darwinbox\.in",
            r"([^/]+)\.darwinbox\.com",
        ],
        "workday": [
            r"([^/]+)\.wd\d+\.myworkdayjobs\.com",
            r"([^/]+)\.workday\.com/.*jobs",
        ],
        "taleo": [
            r"([^/]+)\.taleo\.net",
            r"tbe\.taleo\.net",
        ],
        "smartrecruiters": [
            r"careers\.smartrecruiters\.com/([^/\?]+)",
            r"([^/]+)\.smartrecruiters\.com",
        ],
        "icims": [
            r"([^/]+)\.icims\.com/jobs",
            r"careers\.icims\.com",
        ],
        "workable": [
            r"([^/]+)\.workable\.com",
            r"apply\.workable\.com/([^/\?]+)",
        ],
        "teamtailor": [
            r"([^/]+)\.teamtailor\.com",
            r"careers\.([^/]+)\.com.*teamtailor",
        ],
        "recruitee": [
            r"([^/]+)\.recruitee\.com",
        ],
        "jobvite": [
            r"jobs\.jobvite\.com/([^/\?]+)",
        ],
        "bamboohr": [
            r"([^/]+)\.bamboohr\.com/jobs",
        ],
        "rippling": [
            r"app\.rippling\.com.*jobs",
        ],
    }

    # ── HTML Signals ─────────────────────────────────────
    # Strings in HTML that indicate specific ATS

    HTML_SIGNALS = {
        "greenhouse": [
            "greenhouse.io",
            "grnhse_iframe",
            "Grnhse.Loader",
            "greenhouse-job-board",
        ],
        "lever": [
            "jobs.lever.co",
            "lever-job-listing",
            "LeverPostings",
        ],
        "ashby": [
            "ashbyhq.com",
            "ashby-job-board",
            "ashby_embed",
        ],
        "workday": [
            "myworkdayjobs.com",
            "workday.com/en-US/recruiting",
            "wd3.myworkdayjobs",
            "wd5.myworkdayjobs",
        ],
        "taleo": [
            "taleo.net",
            "tbe.taleo.net",
            "TaleoRecruitment",
        ],
        "smartrecruiters": [
            "smartrecruiters.com",
            "SmartRecruiters",
            "sr-widget",
        ],
        "icims": [
            "icims.com",
            "iCIMS",
            "icims-widget",
        ],
        "freshteam": [
            "freshteam.com",
            "freshworks.com/hrms",
            "fthire",
        ],
        "bamboohr": [
            "bamboohr.com",
            "BambooHR",
        ],
    }

    async def detect(
        self,
        company_website: str,
        company_name: str,
    ) -> ATSDetectionResult:
        """
        Main detection entry point.
        Runs cascade from cheapest to most expensive.
        """

        async with httpx.AsyncClient(
            timeout=10.0,
            follow_redirects=True,
            max_redirects=3,
            headers={
                "User-Agent": (
                    "ATLASBot/1.0 "
                    "(+https://atlasjobs.com/bot; "
                    "job aggregator)"
                )
            }
        ) as client:

            # Step 1: Find careers page
            careers_url = await self._find_careers_page(
                company_website, client
            )

            if not careers_url:
                return ATSDetectionResult(
                    platform="unknown",
                    slug=None,
                    ats_url=None,
                    confidence=0.0,
                    job_count=0,
                    detection_method="none",
                    detected_at=time.time(),
                    error="No careers page found"
                )

            # Step 2: URL pattern match (free)
            url_result = self._check_url_patterns(
                careers_url
            )
            if url_result and url_result.confidence >= 0.8:
                # High confidence URL match —
                # verify with API call
                verified = await self._verify_with_api(
                    url_result, client
                )
                if verified:
                    return verified
                # URL match but API verification failed
                # Return URL match at lower confidence
                url_result.confidence = 0.6
                url_result.detection_method = "url_pattern"
                return url_result

            # Step 3: Fetch careers page HTML
            try:
                resp = await client.get(careers_url)
                html = resp.text
            except Exception as e:
                return ATSDetectionResult(
                    platform="unknown",
                    slug=None,
                    ats_url=careers_url,
                    confidence=0.0,
                    job_count=0,
                    detection_method="none",
                    detected_at=time.time(),
                    error=str(e)
                )

            # Step 4: HTML signal check
            html_result = self._check_html_signals(
                html, careers_url
            )
            if html_result and html_result.confidence >= 0.6:
                # Try to extract slug from HTML
                html_result = self._extract_slug_from_html(
                    html_result, html
                )
                # Verify if we have a slug
                if html_result.slug:
                    verified = await self._verify_with_api(
                        html_result, client
                    )
                    if verified:
                        return verified
                html_result.detection_method = "html_signal"
                return html_result

            # Step 5: iframe and script src analysis
            embed_result = self._check_embedded_ats(
                html, careers_url
            )
            if embed_result:
                embed_result.detection_method = "iframe_src"
                return embed_result

            # Step 6: JSON-LD check
            # Even if we can't identify ATS,
            # check if page has structured job data
            has_json_ld = self._check_json_ld(html)
            if has_json_ld:
                return ATSDetectionResult(
                    platform="json_ld_only",
                    slug=None,
                    ats_url=careers_url,
                    confidence=0.7,
                    job_count=0,
                    # Job count unknown until scrape
                    detection_method="meta_tag",
                    detected_at=time.time(),
                    error=None
                )

            return ATSDetectionResult(
                platform="unknown",
                slug=None,
                ats_url=careers_url,
                confidence=0.0,
                job_count=0,
                detection_method="none",
                detected_at=time.time(),
                error="No ATS signals detected"
            )

    async def _find_careers_page(
        self,
        website: str,
        client: httpx.AsyncClient
    ) -> Optional[str]:
        """
        Finds a company's careers page.
        Tries common URL patterns before fetching homepage.
        """
        base = website.rstrip("/")
        if not base.startswith("http"):
            base = f"https://{base}"

        # Common careers URL patterns
        # Ordered by probability
        career_paths = [
            "/careers",
            "/jobs",
            "/work-with-us",
            "/join-us",
            "/we-are-hiring",
            "/open-positions",
            "/about/careers",
            "/company/careers",
            "/en/careers",
            "/en/jobs",
        ]

        for path in career_paths:
            url = f"{base}{path}"
            try:
                resp = await client.head(
                    url, timeout=5.0
                )
                if resp.status_code in [200, 301, 302]:
                    return str(resp.url)
                    # Follows redirects
            except:
                continue

        # Fallback: fetch homepage and look for
        # careers link in navigation
        try:
            resp = await client.get(base, timeout=8.0)
            soup = BeautifulSoup(resp.text, "html.parser")

            career_keywords = [
                "careers", "jobs", "hiring",
                "work with us", "join us",
                "we're hiring", "open roles",
                "open positions",
            ]

            for link in soup.find_all("a", href=True):
                link_text = link.get_text(
                    strip=True
                ).lower()
                link_href = link["href"].lower()

                if any(
                    kw in link_text or kw in link_href
                    for kw in career_keywords
                ):
                    full_url = urljoin(base, link["href"])
                    if self._is_same_domain(
                        full_url, base
                    ):
                        return full_url
        except:
            pass

        return None

    def _check_url_patterns(
        self,
        url: str
    ) -> Optional[ATSDetectionResult]:
        """
        Checks URL against known ATS patterns.
        Extracts slug from URL if pattern matches.
        """
        for platform, patterns in self.URL_PATTERNS.items():
            for pattern in patterns:
                match = re.search(pattern, url)
                if match:
                    slug = None
                    if match.lastindex and match.lastindex >= 1:
                        slug = match.group(1)

                    return ATSDetectionResult(
                        platform=platform,
                        slug=slug,
                        ats_url=url,
                        confidence=0.85,
                        job_count=0,
                        detection_method="url_pattern",
                        detected_at=time.time(),
                        error=None
                    )
        return None

    async def _verify_with_api(
        self,
        detection: ATSDetectionResult,
        client: httpx.AsyncClient
    ) -> Optional[ATSDetectionResult]:
        """
        Verifies detection by making actual API call
        and counting jobs returned.
        Upgrades confidence to 1.0 on success.
        """
        if not detection.slug:
            return None

        verify_urls = {
            "greenhouse": (
                f"https://boards-api.greenhouse.io/v1"
                f"/boards/{detection.slug}/jobs"
            ),
            "lever": (
                f"https://api.lever.co/v0/postings"
                f"/{detection.slug}?mode=json"
            ),
            "ashby": (
                f"https://api.ashbyhq.com/posting-api"
                f"/job-board/{detection.slug}"
            ),
            "freshteam": (
                f"https://{detection.slug}.freshteam.com"
                f"/api/job_postings"
            ),
        }

        verify_url = verify_urls.get(detection.platform)
        if not verify_url:
            return None

        try:
            resp = await client.get(
                verify_url, timeout=8.0
            )
            if resp.status_code == 200:
                data = resp.json()

                # Count jobs based on platform response format
                job_count = self._count_jobs_from_response(
                    detection.platform, data
                )

                detection.confidence = 1.0
                detection.job_count = job_count
                detection.detection_method = "api_verification"
                return detection

        except Exception:
            pass

        return None

    def _count_jobs_from_response(
        self,
        platform: str,
        data: dict | list
    ) -> int:
        if platform == "greenhouse":
            return len(data.get("jobs", []))
        elif platform == "lever":
            return len(data) if isinstance(data, list) else 0
        elif platform == "ashby":
            return len(data.get("jobPostings", []))
        elif platform == "freshteam":
            return len(data) if isinstance(data, list) else 0
        return 0

    def _check_html_signals(
        self,
        html: str,
        page_url: str
    ) -> Optional[ATSDetectionResult]:
        """
        Searches HTML content for ATS fingerprints.
        """
        html_lower = html.lower()

        for platform, signals in self.HTML_SIGNALS.items():
            matches = sum(
                1 for signal in signals
                if signal.lower() in html_lower
            )
            if matches >= 1:
                # One signal = medium confidence
                # Multiple signals = higher confidence
                confidence = min(0.4 + (matches * 0.2), 0.8)
                return ATSDetectionResult(
                    platform=platform,
                    slug=None,
                    ats_url=page_url,
                    confidence=confidence,
                    job_count=0,
                    detection_method="html_signal",
                    detected_at=time.time(),
                    error=None
                )
        return None

    def _extract_slug_from_html(
        self,
        detection: ATSDetectionResult,
        html: str
    ) -> ATSDetectionResult:
        """
        Attempts to extract company slug from HTML content
        when URL pattern matching didn't provide it.
        """
        slug_patterns = {
            "greenhouse": [
                r'greenhouse\.io/([a-z0-9_-]+)',
                r'grnhse.*?company["\s]+:\s*["\']([^"\']+)',
            ],
            "lever": [
                r'lever\.co/([a-z0-9_-]+)',
                r'lever.*?company["\s]+:\s*["\']([^"\']+)',
            ],
            "ashby": [
                r'ashbyhq\.com/([a-z0-9_-]+)',
            ],
        }

        patterns = slug_patterns.get(detection.platform, [])
        for pattern in patterns:
            match = re.search(pattern, html, re.IGNORECASE)
            if match:
                detection.slug = match.group(1).lower()
                break

        return detection

    def _check_embedded_ats(
        self,
        html: str,
        page_url: str
    ) -> Optional[ATSDetectionResult]:
        """
        Checks for ATS embedded via iframe or script src.
        Many companies embed their Greenhouse/Lever
        job board in an iframe on their careers page.
        """
        soup = BeautifulSoup(html, "html.parser")

        # Check iframes
        for iframe in soup.find_all("iframe"):
            src = iframe.get("src", "")
            result = self._check_url_patterns(src)
            if result:
                result.confidence = 0.75
                result.detection_method = "iframe_src"
                return result

        # Check script sources
        for script in soup.find_all(
            "script", src=True
        ):
            src = script.get("src", "")
            result = self._check_url_patterns(src)
            if result:
                result.confidence = 0.70
                result.detection_method = "script_src"
                return result

        return None

    def _check_json_ld(self, html: str) -> bool:
        """
        Checks if page has JSON-LD JobPosting schema.
        """
        soup = BeautifulSoup(html, "html.parser")
        scripts = soup.find_all(
            "script",
            type="application/ld+json"
        )
        for script in scripts:
            try:
                data = json.loads(script.string or "")
                if isinstance(data, list):
                    schemas = data
                else:
                    schemas = [data]
                for schema in schemas:
                    if schema.get("@type") == "JobPosting":
                        return True
            except:
                continue
        return False

    def _is_same_domain(self, url1: str, url2: str) -> bool:
        return (
            urlparse(url1).netloc ==
            urlparse(url2).netloc
        )
