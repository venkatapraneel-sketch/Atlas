import re
import time
import logging
import requests
from typing import Dict, Any, List, Tuple, Optional
from app.jobs.company import canonicalize_company_name

logger = logging.getLogger(__name__)

class JobExpiredException(Exception):
    """Raised when a job is detected as expired/closed."""
    pass


def normalize_title(title: str) -> str:
    """
    Clean the job title of brackets, remote status tags, and redundant spacing.
    """
    if not title:
        return "Software Engineer"
    # Remove parentheses/brackets content like (Remote) or [Hybrid]
    t = re.sub(r'[\(\[\{].*?[\)\]\}]', '', title)
    # Remove common remote/hybrid words
    t = re.sub(r'\b(remote|hybrid|onsite|wfh)\b', '', t, flags=re.IGNORECASE)
    # Clean up spaces
    t = re.sub(r'\s+', ' ', t).strip()
    return t

def make_title_slug(title: str) -> str:
    """
    Generate a standardized slug for title deduplication.
    Resolves order variations and synonym differences.
    """
    if not title:
        return ""
    t = title.lower()
    # Normalize synonyms
    t = re.sub(r'\b(developer|dev|engineer|engineering)\b', 'engineer', t)
    t = re.sub(r'\bswe\b', 'software engineer', t)
    
    # Strip brackets/parenthesis
    t = re.sub(r'[\(\[\{].*?[\)\]\}]', '', t)
    
    # Extract core disciplines
    discipline = ""
    if "backend" in t or "back end" in t:
        discipline = "backend"
    elif "frontend" in t or "front end" in t or "ui" in t:
        discipline = "frontend"
    elif "fullstack" in t or "full stack" in t:
        discipline = "fullstack"
    elif "data" in t:
        discipline = "data"
    elif "machine learning" in t or " ml " in t or "ai" in t or "artificial intelligence" in t:
        discipline = "ml"
    
    is_swe = "software" in t or "engineer" in t
    
    if is_swe:
        base = "softwareengineer"
    else:
        # Keep clean words
        words = re.findall(r'[a-z0-9]+', t)
        stop_words = {
            'junior', 'senior', 'lead', 'associate', 'intern', 'coop', 'co-op', 
            'l3', 'l4', 'l5', 'l6', 'entry', 'mid', 'principal', 'remote', 'hybrid', 'onsite'
        }
        base = "".join([w for w in words if w not in stop_words])
        
    if discipline and discipline not in base:
        return f"{base}{discipline}"
    return base

def normalize_location(loc: str) -> Tuple[str, str]:
    """
    Parses a raw location string into a standardized (clean_location, remote_status).
    """
    if not loc:
        return "Unknown", "onsite"
        
    loc_lower = loc.lower()
    
    if any(k in loc_lower for k in ["remote", "work from home", "wfh", "anywhere"]):
        status = "remote"
    elif any(k in loc_lower for k in ["hybrid", "flexible"]):
        status = "hybrid"
    else:
        status = "onsite"
        
    # Clean brackets and terms
    clean_loc = re.sub(r'[\(\[\{].*?[\)\]\}]', '', loc).strip()
    clean_loc = re.sub(r'\b(remote|hybrid|onsite|wfh)\b', '', clean_loc, flags=re.IGNORECASE).strip()
    clean_loc = re.sub(r'^[,\s]+|[,\s]+$', '', clean_loc).strip()
    clean_loc = re.sub(r'\s+', ' ', clean_loc)
    
    aliases = {
        "sf": "San Francisco, CA",
        "san francisco": "San Francisco, CA",
        "san francisco bay area": "San Francisco, CA",
        "san francisco, california": "San Francisco, CA",
        "nyc": "New York, NY",
        "new york": "New York, NY",
        "new york city": "New York, NY",
        "seattle": "Seattle, WA",
        "seattle area": "Seattle, WA",
        "austin": "Austin, TX",
        "austin area": "Austin, TX",
        "boston": "Boston, MA",
        "chicago": "Chicago, IL",
        "los angeles": "Los Angeles, CA",
        "la": "Los Angeles, CA",
    }
    
    canonical_key = clean_loc.lower().strip()
    if canonical_key in aliases:
        clean_loc = aliases[canonical_key]
    elif canonical_key in ["", "us", "usa", "united states", "remote"]:
        if status == "remote":
            clean_loc = "Remote"
        else:
            clean_loc = "Unknown"
    else:
        # Standardize state codes, e.g. "San Francisco, California" -> "San Francisco, CA"
        states = {
            "alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR", "california": "CA",
            "colorado": "CO", "connecticut": "CT", "delaware": "DE", "florida": "FL", "georgia": "GA",
            "hawaii": "HI", "idaho": "ID", "illinois": "IL", "indiana": "IN", "iowa": "IA",
            "kansas": "KS", "kentucky": "KY", "louisiana": "LA", "maine": "ME", "maryland": "MD",
            "massachusetts": "MA", "michigan": "MI", "minnesota": "MN", "mississippi": "MS",
            "missouri": "MO", "montana": "MT", "nebraska": "NE", "nevada": "NV", "new hampshire": "NH",
            "new jersey": "NJ", "new mexico": "NM", "new york": "NY", "north carolina": "NC",
            "north dakota": "ND", "ohio": "OH", "oklahoma": "OK", "oregon": "OR", "pennsylvania": "PA",
            "rhode island": "RI", "south carolina": "SC", "south dakota": "SD", "tennessee": "TN",
            "texas": "TX", "utah": "UT", "vermont": "VT", "virginia": "VA", "washington": "WA",
            "west virginia": "WV", "wisconsin": "WI", "wyoming": "WY",
            # Indian States & UTs
            "andhra pradesh": "AP", "arunachal pradesh": "AR", "assam": "AS", "bihar": "BR",
            "chhattisgarh": "CG", "goa": "GA", "gujarat": "GJ", "haryana": "HR", "himachal pradesh": "HP",
            "jharkhand": "JH", "karnataka": "KA", "kerala": "KL", "madhya pradesh": "MP",
            "maharashtra": "MH", "manipur": "MN", "meghalaya": "ML", "mizoram": "MZ", "nagaland": "NL",
            "odisha": "OD", "punjab": "PB", "rajasthan": "RJ", "sikkim": "SK", "tamil nadu": "TN",
            "telangana": "TS", "tripura": "TR", "uttar pradesh": "UP", "uttarakhand": "UK",
            "west bengal": "WB", "delhi": "DL"
        }
        for state_name, state_code in states.items():
            if clean_loc.lower().endswith(f", {state_name}"):
                clean_loc = clean_loc[:-len(state_name)] + state_code
                break
            elif clean_loc.lower().endswith(f" {state_name}"):
                clean_loc = clean_loc[:-len(state_name)] + f", {state_code}"
                break
                
    if not clean_loc:
        if status == "remote":
            clean_loc = "Remote"
        else:
            clean_loc = "Unknown"
            
    return clean_loc, status

def make_location_slug(loc: str) -> str:
    clean_loc, _ = normalize_location(loc)
    return re.sub(r'[^a-z0-9]', '', clean_loc.lower())

# Tracking params to strip (ad/referral trackers) – everything else is kept
_STRIP_PARAMS = {
    'ref', 'source', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content',
    'utm_term', 'fbclid', 'gclid', 'msclkid', 'mc_cid', 'mc_eid',
    'hsa_acc', 'hsa_cam', 'hsa_grp', 'hsa_ad', 'hsa_src', 'hsa_tgt',
    'hsa_kw', 'hsa_mt', 'hsa_net', 'hsa_ver', 'icid', 'sc_cid'
}

def clean_url(url: str) -> str:
    """
    Strip ONLY ad-tracking query params from job application URLs.
    Preserve all ATS-required params (e.g. gh_jid, token, jid, jobId).
    """
    if not url:
        return ""
    from urllib.parse import urlparse, urlencode, parse_qs
    
    # Split off fragment
    url = url.split('#')[0].strip()
    
    try:
        parsed = urlparse(url)
        params = parse_qs(parsed.query, keep_blank_values=True)
        # Remove only known tracker params
        filtered = {k: v for k, v in params.items() if k.lower() not in _STRIP_PARAMS}
        new_query = urlencode(filtered, doseq=True)
        # Rebuild
        from urllib.parse import urlunparse
        clean = urlunparse((
            parsed.scheme, parsed.netloc, parsed.path,
            parsed.params, new_query, ''
        ))
        # Remove trailing slash on path if no query
        if not new_query and clean.endswith('/'):
            clean = clean[:-1]
        return clean
    except Exception:
        # Fallback: just strip obvious trackers via string
        clean = url.split('?')[0]
        if clean.endswith('/'):
            clean = clean[:-1]
        return clean

def detect_ats_platform(url: str) -> Tuple[str, Optional[str], float]:
    """
    Identify target ATS platform (greenhouse, lever, ashby, workday, other),
    extract the company slug, and evaluate parser confidence.
    """
    if not url:
        return "other", None, 0.0
        
    url_lower = url.lower()
    
    # 1. Greenhouse
    if "greenhouse.io" in url_lower:
        from urllib.parse import urlparse, parse_qs
        parsed = urlparse(url)
        path_parts = [p for p in parsed.path.split('/') if p]
        
        slug = None
        if path_parts:
            if path_parts[0] == "embed" and len(path_parts) > 1:
                queries = parse_qs(parsed.query)
                if "id" in queries:
                    slug = queries["id"][0]
            elif path_parts[0] != "embed":
                slug = path_parts[0]
                
        if slug:
            return "greenhouse", slug, 1.0
        return "greenhouse", None, 0.5
        
    # 2. Lever
    if "lever.co" in url_lower:
        from urllib.parse import urlparse
        parsed = urlparse(url)
        path_parts = [p for p in parsed.path.split('/') if p]
        slug = None
        if path_parts:
            if path_parts[0] == "embed" and len(path_parts) > 1:
                slug = path_parts[1]
            else:
                slug = path_parts[0]
        if slug:
            return "lever", slug, 1.0
        return "lever", None, 0.5
        
    # 3. Ashby
    if "ashbyhq.com" in url_lower:
        from urllib.parse import urlparse
        parsed = urlparse(url)
        path_parts = [p for p in parsed.path.split('/') if p]
        slug = None
        if path_parts:
            if path_parts[0] == "embed" and len(path_parts) > 1:
                slug = path_parts[1]
            else:
                slug = path_parts[0]
        if slug:
            return "ashby", slug, 1.0
        return "ashby", None, 0.5
        
    # 4. Workday
    if "myworkdayjobs.com" in url_lower:
        from urllib.parse import urlparse
        parsed = urlparse(url)
        host = parsed.netloc
        if "." in host:
            slug = host.split('.')[0]
            return "workday", slug, 0.9
        return "workday", None, 0.5
        
    return "other", None, 0.0

def normalize_salary(title: str) -> Optional[Dict[str, Any]]:
    """
    Attempt to extract salary bounds from title or description if present.
    Returns None if no salary information is identified.
    """
    if not title:
        return None
        
    s = title.lower().replace(",", "")
    interval = None
    if "hr" in s or "hour" in s:
        interval = "hourly"
    elif "mo" in s or "month" in s:
        interval = "monthly"
    elif "yr" in s or "year" in s:
        interval = "yearly"
        
    numbers = []
    matches = re.finditer(r'\b\d+(?:\.\d+)?\s*[km]?\b', s)
    for m in matches:
        val_str = m.group(0).strip()
        multiplier = 1
        if val_str.endswith('k'):
            multiplier = 1000
            val_str = val_str[:-1].strip()
        elif val_str.endswith('m'):
            multiplier = 1000000
            val_str = val_str[:-1].strip()
            
        try:
            val = float(val_str) * multiplier
            numbers.append(val)
        except ValueError:
            continue
            
    if not numbers:
        return None
        
    if len(numbers) == 1:
        min_val = numbers[0]
        max_val = numbers[0]
    else:
        min_val = min(numbers)
        max_val = max(numbers)
        
    if not interval:
        if min_val < 500:
            interval = "hourly"
        elif min_val < 20000:
            interval = "monthly"
        else:
            interval = "yearly"
            
    return {
        "min": min_val,
        "max": max_val,
        "currency": "USD",
        "interval": interval
    }

def get_epoch_seconds(ts: Any) -> int:
    """
    Converts timestamp to epoch seconds.
    """
    if ts is None:
        return int(time.time())
    try:
        val = int(ts)
        # If it is in milliseconds (13 digits), convert to seconds
        if val > 9999999999:
            val = val // 1000
        return val
    except Exception:
        return int(time.time())

def _clean_html(html: str) -> str:
    """Strip HTML tags and collapse whitespace. Handles both raw and entity-encoded HTML."""
    from html import unescape
    # First unescape HTML entities (&lt; &gt; &amp; etc.)
    text = unescape(html)
    # Then strip any remaining HTML tags
    text = re.sub(r'<[^>]*>', ' ', text)
    # Clean up extra whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    return text


EXPIRED_INDICATORS = [
    "this position is closed",
    "this position is no longer accepting",
    "this opportunity is no longer accepting",
    "this job is no longer available",
    "no longer accepting applications",
    "job posting is closed",
    "this job is closed",
    "requisition is unavailable",
    "job no longer exists",
    "invalid job ID",
    "page you are looking for doesn't exist",
    "job not found"
]


def fetch_ats_description_sync(url: str) -> str:
    """
    Fetch and extract job description from ATS public APIs or web pages.
    Detects job expiration/closure and raises JobExpiredException.
    """
    if not url:
        return "Description available on company application page."
        
    url_lower = url.lower()
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5'
    }
    
    try:
        # 1. Greenhouse
        if "greenhouse.io" in url_lower:
            from urllib.parse import urlparse, parse_qs
            parsed = urlparse(url)
            path_parts = [p for p in parsed.path.split('/') if p]
            qs = parse_qs(parsed.query)
            
            board = None
            job_id = None
            
            m = re.search(r'greenhouse\.io/([^/?#]+)/jobs/(\d+)', url, re.IGNORECASE)
            if m:
                board = m.group(1)
                job_id = m.group(2)
            
            if not board:
                m2 = re.search(r'greenhouse\.io/embed', url, re.IGNORECASE)
                if m2:
                    board = qs.get('for', [None])[0]
                    job_id = qs.get('token', [None])[0]
            
            if not job_id:
                gh_jid = qs.get('gh_jid', [None])[0]
                if gh_jid:
                    board_from_for = qs.get('for', [None])[0]
                    if board_from_for:
                        board = board_from_for
                        job_id = gh_jid

            if board and job_id:
                api_url = f"https://boards-api.greenhouse.io/v1/boards/{board}/jobs/{job_id}"
                r = requests.get(api_url, timeout=8.0, headers={'User-Agent': 'ATLAS-Jobs/1.0'})
                if r.status_code == 404:
                    raise JobExpiredException(f"Greenhouse job {job_id} not found (404)")
                if r.status_code == 200:
                    data = r.json()
                    content_html = data.get("content") or ""
                    clean_desc = _clean_html(content_html)
                    if len(clean_desc) > 50:
                        return clean_desc[:8000]

        # 2. Lever
        elif "lever.co" in url_lower:
            m = re.search(r'lever\.co/([^/?#]+)/([a-f0-9\-]{20,})', url, re.IGNORECASE)
            if m:
                company = m.group(1)
                posting_id = m.group(2)
                api_url = f"https://api.lever.co/v0/postings/{company}/{posting_id}"
                r = requests.get(api_url, timeout=8.0, headers={'User-Agent': 'ATLAS-Jobs/1.0'})
                if r.status_code == 404:
                    raise JobExpiredException(f"Lever job {posting_id} not found (404)")
                if r.status_code == 200:
                    data = r.json()
                    desc_plain = data.get("descriptionPlain") or ""
                    lists_text = []
                    for lst in (data.get("lists") or []):
                        title = lst.get("text") or ""
                        items_html = lst.get("content") or ""
                        if title:
                            lists_text.append(f"\n{title}:")
                        if isinstance(items_html, str):
                            items = re.findall(r'<li[^>]*>(.*?)</li>', items_html, re.IGNORECASE | re.DOTALL)
                            for item in items:
                                lists_text.append(f"- {_clean_html(item)}")
                        elif isinstance(items_html, list):
                            for item in items_html:
                                lists_text.append(f"- {item}")
                    full_desc = desc_plain
                    if lists_text:
                        full_desc += "\n" + "\n".join(lists_text)
                    full_desc = full_desc.strip()
                    if len(full_desc) > 50:
                        return full_desc[:8000]

        # 3. Ashby
        elif "ashbyhq.com" in url_lower:
            from urllib.parse import unquote
            m = re.search(r'ashbyhq\.com/([^/?#]+)/([a-f0-9\-]{20,})', url, re.IGNORECASE)
            if m:
                company = unquote(m.group(1))
                job_id = m.group(2).rstrip("/")
                board_url = f"https://api.ashbyhq.com/posting-api/job-board/{company}"
                r = requests.get(board_url, timeout=10.0, headers={"User-Agent": "ATLAS-Jobs/1.0"})
                if r.status_code == 404:
                    raise JobExpiredException(f"Ashby board {company} not found (404)")
                if r.status_code == 200:
                    board_data = r.json()
                    postings = board_data.get("jobs") or []
                    match = next((p for p in postings if p.get("id") == job_id), None)
                    if not match:
                        raise JobExpiredException(f"Ashby job {job_id} not found on company board")
                    desc = match.get("descriptionPlain") or ""
                    if not desc:
                        desc_html = match.get("descriptionHtml") or ""
                        if desc_html:
                            desc = _clean_html(desc_html)
                    if len(desc.strip()) > 50:
                        return desc[:8000]

        # 4. Fallback parser (Workday, Microsoft, Meta, Bosch, etc.)
        else:
            r = requests.get(url, headers=headers, timeout=10.0, allow_redirects=True)
            if r.status_code in [404, 410]:
                raise JobExpiredException(f"Job URL returned HTTP {r.status_code}")
                
            # Workday Bot Bypass Check
            if r.status_code == 500 and ("cloudflare" in r.headers.get("Server", "").lower() or "maintenance-page" in r.text):
                logger.warning(f"Workday Cloudflare protection blocked checking: {url}")
                return "Description available on company application page."
                
            # Check redirection safety
            final_url = r.url
            if final_url != url:
                if "/job/" not in final_url.lower() and "/careers/" not in final_url.lower() and ("search" in final_url.lower() or "lever.co" in final_url.lower() or "workdayjobs.com" in final_url.lower()):
                    raise JobExpiredException(f"Redirected to generic page: {final_url}")
                    
            content = r.text.lower()
            for indicator in EXPIRED_INDICATORS:
                if indicator in content:
                    raise JobExpiredException(f"Page text contains expiration indicator: '{indicator}'")
                    
            # Parse JSON-LD
            from bs4 import BeautifulSoup
            soup = BeautifulSoup(r.text, 'html.parser')
            for script in soup.find_all('script', type='application/ld+json'):
                try:
                    data = json.loads(script.string or '')
                    if isinstance(data, list):
                        items = data
                    elif isinstance(data, dict):
                        items = [data]
                    else:
                        items = []
                        
                    for item in items:
                        if item.get('@type') == 'JobPosting' or item.get('type') == 'JobPosting':
                            title = item.get('title')
                            date_posted = item.get('datePosted')
                            desc_html = item.get('description', '')
                            desc = _clean_html(desc_html)
                            
                            # Workday and generic board expired posting checks
                            if not title or not title.strip() or not date_posted or not str(date_posted).strip():
                                raise JobExpiredException("JSON-LD structure contains empty title or date (expired/closed posting)")
                            
                            if "join our talent community" in desc.lower() and len(desc) < 2000:
                                if not title or "talent community" in title.lower():
                                    raise JobExpiredException("JSON-LD description is generic talent community placeholder")
                            
                            if len(desc) > 50:
                                return desc[:8000]
                except JobExpiredException:
                    raise
                except Exception:
                    pass

            # If no JSON-LD JobPosting was found, fall back to cleaning raw HTML body text
            for s in soup(["script", "style", "header", "footer", "nav"]):
                s.decompose()
            body_text = soup.get_text(separator=' ')
            body_text = re.sub(r'\s+', ' ', body_text).strip()
            
            # Require at least one job-related keyword to ensure it is a job description
            # page and not a generic homepage (e.g. google.com)
            job_keywords = ["requirements", "qualifications", "responsibilities", "skills", "experience", "role", "duties", "what you'll do", "what you will do", "preferred"]
            if len(body_text) > 150 and any(kw in body_text.lower() for kw in job_keywords):
                return body_text[:8000]
 
    except JobExpiredException:
        raise
    except Exception as e:
        logger.debug(f"Description fetch failed for {url}: {e}")
        
    return "Description available on company application page."


def detect_country(location: str) -> str:
    if not location:
        return "United States"
    loc_lower = location.lower()
    if "india" in loc_lower or any(city in loc_lower for city in ["bengaluru", "bangalore", "hyderabad", "pune", "mumbai", "noida", "gurugram", "chennai", "delhi"]):
        return "India"
    if "singapore" in loc_lower:
        return "Singapore"
    if "switzerland" in loc_lower or any(city in loc_lower for city in ["zurich", "zürich", "geneva", "lausanne", "basel", "bern"]):
        return "Switzerland"
    if "germany" in loc_lower or any(city in loc_lower for city in ["berlin", "munich", "münchen", "frankfurt"]):
        return "Germany"
    if any(k in loc_lower for k in ["united kingdom", " uk", "london", "manchester", "edinburgh"]):
        return "United Kingdom"
    if "canada" in loc_lower or any(city in loc_lower for city in ["toronto", "vancouver", "montreal"]):
        return "Canada"
    if "australia" in loc_lower or any(city in loc_lower for city in ["sydney", "melbourne", "brisbane"]):
        return "Australia"
    if "japan" in loc_lower or any(city in loc_lower for city in ["tokyo", "osaka", "kyoto"]):
        return "Japan"
    if any(k in loc_lower for k in ["united arab emirates", "uae", "dubai", "abu dhabi"]):
        return "United Arab Emirates"
    if "netherlands" in loc_lower or any(city in loc_lower for city in ["amsterdam", "rotterdam", "utrecht"]):
        return "Netherlands"
    return "United States"


def normalize_job(raw_job: Dict[str, Any], source_type: str) -> Dict[str, Any]:
    """
    Normalize raw job listing from Simplify into canonical ATLAS job schema.
    """
    raw_id = raw_job.get("id") or str(hash(raw_job.get("url", "")))
    
    # Standardize basic strings
    title_raw = raw_job.get("title", "")
    title_clean = normalize_title(title_raw)
    
    # Rest of the normalize_job function
    company_raw = raw_job.get("company_name", "")
    company_clean = canonicalize_company_name(company_raw)
    
    # Locations
    raw_locations = raw_job.get("locations", [])
    if isinstance(raw_locations, str):
        raw_locations = [raw_locations]
    
    # Default location
    location_str = "Remote"
    remote_status = "remote"
    
    if raw_locations:
        # Resolve using first location as primary, but keep all for separate insertion if needed
        location_str, remote_status = normalize_location(raw_locations[0])
    else:
        # Fallback to checking title for remote designations
        _, remote_status = normalize_location(title_raw)
        if remote_status == "remote":
            location_str = "Remote"
            
    # URLs
    raw_url = raw_job.get("url", "")
    cleaned_url = clean_url(raw_url)
    
    # Platform detection (use ATS source hint if available)
    ats_platform, ats_slug, ats_confidence = detect_ats_platform(cleaned_url)
    # Override platform with the direct ATS source if populated
    if raw_job.get("_ats_source"):
        ats_platform = raw_job["_ats_source"]
        ats_confidence = 1.0
    if raw_job.get("_ats_company"):
        ats_slug = raw_job["_ats_company"]

    # Use pre-classified types from ATS poller if available (more accurate)
    if raw_job.get("_employment_type"):
        employment_type = raw_job["_employment_type"]
        experience_level = raw_job.get("_experience_level", "mid")
    else:
        # Fallback: classify from source type + title using proper word boundaries
        title_lower = title_raw.lower()
        is_intern = (
            source_type in ("Summer2026-Internships", "PittCSC-Internships")
            or bool(re.search(r'\b(intern|internship|co-op|coop)\b', title_lower))
        )
        experience_level = "intern" if is_intern else "entry"
        employment_type = "internship" if is_intern else "full-time"
    
    # Terms
    terms = raw_job.get("terms", [])
    if not terms:
        is_intern = employment_type == "internship"
        terms = ["Summer 2026" if is_intern else "New Grad"]
        
    date_posted = get_epoch_seconds(raw_job.get("date_posted"))
    
    # Use pre-fetched description if the scheduler injected one,
    # or if the raw job already has a non-empty description.
    # Otherwise, fall back to synchronous ATS fetch.
    if "_prefetched_description" in raw_job:
        description = raw_job["_prefetched_description"]
    elif "description" in raw_job and raw_job["description"]:
        description = raw_job["description"]
    else:
        description = fetch_ats_description_sync(cleaned_url)
    
    normalized = {
        "externalId": f"{source_type}-{raw_id}",
        "source": (
            f"DirectATS/{raw_job.get('_ats_source', 'unknown')}"
            if source_type == "DirectATS"
            else (f"PittCSC/{source_type}" if "Pitt" in source_type else f"SimplifyJobs/{source_type}")
        ),
        "title": title_clean,
        "company": company_clean,
        "location": location_str,
        "url": cleaned_url,
        "active": raw_job.get("active", True),
        "description": description,
        "terms": terms,
        "datePosted": date_posted,
        "remoteStatus": remote_status,
        "experienceLevel": experience_level,
        "employmentType": employment_type,
        "atsPlatform": ats_platform,
        "atsSlug": ats_slug,
        "atsConfidence": ats_confidence,
        "country": detect_country(location_str)
    }
    
    # Optional Salary
    salary = normalize_salary(title_raw)
    if salary:
        normalized["salary"] = salary
        
    return normalized
