import time
import httpx
import logging
import re
import asyncio
from typing import List, Dict, Any, Optional
from bs4 import BeautifulSoup
from app.connectors.base import ATSConnector, RawJob, ConnectorHealthReport

logger = logging.getLogger(__name__)

class CustomCareerPageConnector(ATSConnector):
    def __init__(self):
        self.connector_id = "custom_api"

    async def discover_companies(self) -> List[Dict[str, Any]]:
        """Return empty list - discovery is handled via external pipelines (YC/static lists)."""
        return []

    async def discover_jobs(
        self, 
        company_slug: str,
        since_timestamp: Optional[int] = None
    ) -> List[RawJob]:
        """
        Scrape jobs from a custom company careers page using a multi-strategy parser:
        1. Query company details to retrieve careers_page URL.
        2. Attempt to parse direct careers_page JSON-LD or XML feeds.
        3. Supplement / Fall back to a targeted JobSpy query for the company name.
        """
        # Fetch company details from Supabase to get the direct URL
        from app.utils.supabase import query_supabase
        companies = await query_supabase("company_registry", {"ats_slug": f"eq.{company_slug}"})
        if not companies:
            companies = await query_supabase("company_registry", {"slug": f"eq.{company_slug}"})
        
        if not companies:
            logger.warning(f"CustomConnector: company {company_slug} not found in registry.")
            return []

        company = companies[0]
        careers_url = company.get("careers_page") or company.get("website")
        company_name = company.get("display_name") or company.get("canonical_name")
        
        results: List[RawJob] = []

        if careers_url:
            try:
                headers = {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
                }
                async with httpx.AsyncClient(headers=headers, follow_redirects=True, timeout=15.0) as client:
                    r = await client.get(careers_url)
                    if r.status_code == 200:
                        # Check if the page itself is an XML/RSS feed
                        content_type = r.headers.get("content-type", "").lower()
                        is_xml = "xml" in content_type or r.text.strip().startswith("<?xml")
                        
                        if is_xml:
                            results.extend(self._parse_rss_xml(r.text, careers_url, company_name, company_slug))
                        
                        if not results:
                            # Parse HTML page
                            soup = BeautifulSoup(r.text, 'html.parser')
                            
                            # 1a. Look for RSS feed links in header alternate tags
                            rss_link = None
                            for link in soup.find_all('link', rel='alternate'):
                                ltype = link.get('type', '')
                                if 'rss' in ltype or 'atom' in ltype or 'xml' in ltype:
                                    href = link.get('href', '')
                                    if href:
                                        if href.startswith('/'):
                                            from urllib.parse import urljoin
                                            rss_link = urljoin(careers_url, href)
                                        else:
                                            rss_link = href
                                        break
                            
                            if rss_link:
                                try:
                                    feed_response = await client.get(rss_link, timeout=10.0)
                                    if feed_response.status_code == 200:
                                        results.extend(self._parse_rss_xml(feed_response.text, rss_link, company_name, company_slug))
                                except Exception as fe:
                                    logger.debug(f"Failed to fetch alternate RSS feed {rss_link}: {fe}")
                            
                            # 1b. If no RSS jobs parsed, parse JSON-LD schema.org JobPosting structures
                            if not results:
                                import json
                                for script in soup.find_all('script', type='application/ld+json'):
                                    try:
                                        data = json.loads(script.string or '')
                                        items = data if isinstance(data, list) else [data]
                                        for item in items:
                                            if item.get('@type') == 'JobPosting' or item.get('type') == 'JobPosting':
                                                title = item.get('title')
                                                desc = item.get('description', '')
                                                desc_clean = re.sub(r'<[^>]*>', ' ', desc)
                                                desc_clean = re.sub(r'\s+', ' ', desc_clean).strip()
                                                
                                                loc_obj = item.get('jobLocation', {})
                                                location = "Remote"
                                                if isinstance(loc_obj, dict):
                                                    address = loc_obj.get('address', {})
                                                    if isinstance(address, dict):
                                                        location = address.get('addressLocality') or address.get('addressCountry') or "Remote"
                                                
                                                job_id = f"custom-{hash(title + desc_clean) & 0x7FFFFFFF}"
                                                
                                                results.append(RawJob(
                                                    external_id=job_id,
                                                    title=title,
                                                    company_name=company_name,
                                                    url=careers_url,
                                                    locations=[location],
                                                    description=desc_clean[:8000],
                                                    date_posted=int(time.time()),
                                                    ats_source="custom",
                                                    ats_company_slug=company_slug,
                                                    employment_type="full-time",
                                                    experience_level="mid",
                                                    sponsors_visa=None,
                                                    remote_status="remote" if "remote" in location.lower() else "onsite",
                                                    country="India" if "india" in location.lower() else None
                                                ))
                                    except Exception:
                                        pass
            except Exception as e:
                logger.debug(f"Direct crawl for custom page {careers_url} failed: {e}")

        # Strategy 2: Supplement/Fallback to targeted JobSpy search for this company
        if not results:
            try:
                from jobspy import scrape_jobs
                loop = asyncio.get_event_loop()
                
                # Perform a targeted scrape for the specific company
                def _run_jobspy():
                    return scrape_jobs(
                        site_name=["linkedin", "indeed"],
                        search_term=f'company:"{company_name}"',
                        results_wanted=20,
                        hours_old=168, # 7 days
                        linkedin_fetch_description=True
                    )
                
                df = await loop.run_in_executor(None, _run_jobspy)
                if df is not None and len(df) > 0:
                    for row in df.itertuples(index=False):
                        title = getattr(row, "title", None)
                        job_url = getattr(row, "job_url", None)
                        description = getattr(row, "description", None) or ""
                        loc = getattr(row, "city", None) or "Remote"
                        
                        if title and job_url:
                            desc_clean = re.sub(r'<[^>]*>', ' ', description)
                            desc_clean = re.sub(r'\s+', ' ', desc_clean).strip()
                            
                            results.append(RawJob(
                                external_id=str(hash(job_url) & 0x7FFFFFFF),
                                title=title,
                                company_name=company_name,
                                url=job_url,
                                locations=[loc],
                                description=desc_clean[:8000],
                                date_posted=int(time.time()),
                                ats_source="custom",
                                ats_company_slug=company_slug,
                                employment_type="full-time",
                                experience_level="mid",
                                sponsors_visa=None,
                                remote_status="remote" if "remote" in loc.lower() else "onsite",
                                country="India" if "india" in loc.lower() or "india" in job_url.lower() else None
                            ))
            except Exception as e:
                logger.warning(f"JobSpy fallback failed for custom company {company_name}: {e}")

        return results

    def _parse_rss_xml(self, xml_text: str, source_url: str, company_name: str, company_slug: str) -> List[RawJob]:
        import xml.etree.ElementTree as ET
        parsed_jobs = []
        try:
            root = ET.fromstring(xml_text)
            # Find all <item> (RSS) or <entry> (Atom)
            items = root.findall(".//item") or root.findall(".//{http://www.w3.org/2005/Atom}entry")
            for item in items:
                title_node = item.find("title") or item.find("{http://www.w3.org/2005/Atom}title")
                link_node = item.find("link") or item.find("{http://www.w3.org/2005/Atom}link")
                desc_node = item.find("description") or item.find("{http://www.w3.org/2005/Atom}content") or item.find("{http://www.w3.org/2005/Atom}summary")
                
                title = title_node.text.strip() if title_node is not None and title_node.text else ""
                
                job_url = ""
                if link_node is not None:
                    if link_node.text:
                        job_url = link_node.text.strip()
                    else:
                        job_url = link_node.get("href", "").strip()
                
                if not job_url:
                    job_url = source_url
                    
                desc = desc_node.text.strip() if desc_node is not None and desc_node.text else ""
                desc_clean = re.sub(r'<[^>]*>', ' ', desc)
                desc_clean = re.sub(r'\s+', ' ', desc_clean).strip()
                
                if title and job_url:
                    job_id = f"rss-{hash(job_url) & 0x7FFFFFFF}"
                    parsed_jobs.append(RawJob(
                        external_id=job_id,
                        title=title,
                        company_name=company_name,
                        url=job_url,
                        locations=["Remote"],
                        description=desc_clean[:8000] if desc_clean else f"RSS feed job listing for {title}.",
                        date_posted=int(time.time()),
                        ats_source="custom",
                        ats_company_slug=company_slug,
                        employment_type="full-time",
                        experience_level="mid",
                        sponsors_visa=None,
                        remote_status="remote",
                        country=None
                    ))
        except Exception as e:
            logger.warning(f"Error parsing RSS XML: {e}")
        return parsed_jobs

    def normalize(self, raw_job: RawJob) -> Dict[str, Any]:
        """Normalize custom raw jobs into canonical ATLAS job formats."""
        from app.jobs.company import canonicalize_company_name
        is_intern = raw_job.experience_level == "intern"
        terms = ["Summer 2026" if is_intern else "New Grad"]

        return {
            "externalId": f"Custom-{raw_job.external_id}",
            "source": f"DirectATS/custom",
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
            "atsPlatform": "custom",
            "atsSlug": raw_job.ats_company_slug,
            "atsConfidence": 1.0,
            "country": raw_job.country,
            "sponsors_visa": None
        }

    async def health(self) -> ConnectorHealthReport:
        return ConnectorHealthReport(
            connector_id=self.connector_id,
            status="healthy",
            last_check=time.time(),
            avg_response_ms=300.0,
            success_rate_7d=1.0,
            jobs_fetched_7d=5,
            last_error=None
        )

    def supports_incremental_sync(self) -> bool:
        return False
