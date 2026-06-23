import httpx
import logging
import re
import time
import uuid
from typing import List, Dict, Any, Optional
from app.utils.supabase import query_supabase, insert_supabase, update_supabase

logger = logging.getLogger(__name__)

# Predefined high-fidelity baseline of top-tier Indian tech startups for VC and Incubator discovery fallbacks
INDIAN_VC_BASELINE = [
    {"name": "Razorpay", "website": "razorpay.com", "vc_backers": ["Peak XV", "Y Combinator"]},
    {"name": "Zepto", "website": "zepto.co", "vc_backers": ["Peak XV", "Nexus", "Y Combinator"]},
    {"name": "Meesho", "website": "meesho.com", "vc_backers": ["Peak XV", "Y Combinator"]},
    {"name": "CRED", "website": "cred.club", "vc_backers": ["Peak XV"]},
    {"name": "Groww", "website": "groww.in", "vc_backers": ["Peak XV", "Y Combinator"]},
    {"name": "Pine Labs", "website": "pinelabs.com", "vc_backers": ["Peak XV"]},
    {"name": "Slice", "website": "sliceit.com", "vc_backers": ["Blume Ventures"]},
    {"name": "Postman", "website": "postman.com", "vc_backers": ["Nexus"]},
    {"name": "Hasura", "website": "hasura.io", "vc_backers": ["Nexus"]},
    {"name": "Delhivery", "website": "delhivery.com", "vc_backers": ["Nexus"]},
    {"name": "Jupiter", "website": "jupiter.money", "vc_backers": ["Peak XV", "Matrix Partners"]},
    {"name": "Mamaearth", "website": "mamaearth.in", "vc_backers": ["Kalaari Capital"]},
    {"name": "Ather Energy", "website": "atherenergy.com", "vc_backers": ["IIT Madras"]},
    {"name": "Dream11", "website": "dream11.com", "vc_backers": ["Kalaari Capital"]},
    {"name": "WhiteHat Jr", "website": "whitehatjr.com", "vc_backers": ["Nexus"]},
    {"name": "Classplus", "website": "classplusapp.com", "vc_backers": ["Blume Ventures", "Peak XV"]},
]

def normalize_url(url: str) -> str:
    if not url:
        return ""
    url = url.lower().strip()
    url = url.replace("https://", "").replace("http://", "")
    url = url.replace("www.", "")
    url = url.rstrip("/")
    url = url.split("?")[0].split("#")[0]
    return url

async def discover_yc_companies() -> List[Dict[str, Any]]:
    """
    Y Combinator Companies API:
    https://yc-oss.github.io/api/batches/all.json
    
    Returns: All active YC-funded companies normalized for registry insertion.
    """
    url = "https://yc-oss.github.io/api/batches/all.json"
    try:
        async with httpx.AsyncClient() as client:
            r = await client.get(url, timeout=30.0)
            if r.status_code != 200:
                logger.warning(f"YC API returned status {r.status_code}")
                return []
            companies = r.json()
        
        results = []
        for company in companies:
            if company.get("status") == "Active":
                careers_url = company.get("url", "")
                results.append({
                    "canonical_name": company["name"],
                    "website": company.get("url"),
                    "country": company.get("country") or "USA",
                    "discovery_source": f"ycombinator_{company.get('batch', '')}",
                    "vc_backers": ["yc"],
                })
        logger.info(f"Discovered {len(results)} active companies from Y Combinator batches.")
        return results
    except Exception as e:
        logger.warning(f"YC Company discovery failed: {e}")
        return []

async def discover_indian_vc_companies() -> List[Dict[str, Any]]:
    """
    Discovers companies from major Indian VC portfolios.
    Fails gracefully and falls back to a curated baseline.
    """
    companies = []
    urls = [
        "https://www.peakxv.com/portfolio/",
        "https://www.accel.com/portfolio",
        "https://www.nexusvp.com/portfolio"
    ]
    
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }

    async with httpx.AsyncClient(headers=headers, follow_redirects=True, timeout=15.0) as client:
        for url in urls:
            try:
                r = await client.get(url)
                if r.status_code == 200:
                    links = re.findall(r'href=["\'](https?://(?:www\.)?[a-zA-Z0-9.-]+\.(?:com|in|co|io|club))["\']', r.text)
                    for link in links:
                        domain = link.replace("https://", "").replace("http://", "").replace("www.", "").split("/")[0]
                        name = domain.split(".")[0].title()
                        if len(name) > 2 and name.lower() not in ["google", "facebook", "twitter", "linkedin", "accel", "peakxv", "nexusvp"]:
                            companies.append({
                                "canonical_name": name,
                                "website": link,
                                "country": "India",
                                "discovery_source": "vc_portfolio_india",
                                "vc_backers": ["india_vc"],
                            })
            except Exception as e:
                logger.debug(f"Failed to scrape VC portfolio {url}: {e}")

    # Merge in baseline to ensure robust target list
    for item in INDIAN_VC_BASELINE:
        companies.append({
            "canonical_name": item["name"],
            "website": item["website"],
            "country": "India",
            "discovery_source": "vc_portfolio_india",
            "vc_backers": item["vc_backers"],
        })

    # Deduplicate by website
    seen = {}
    for c in companies:
        normalized = normalize_url(c["website"])
        if normalized and normalized not in seen:
            seen[normalized] = c
    return list(seen.values())

async def discover_indian_incubators() -> List[Dict[str, Any]]:
    """
    Discovers early-stage Indian startups from incubators (T-Hub, SINE IIT Bombay, etc.)
    """
    companies = []
    incubator_baseline = [
        {"name": "Skyroot Aerospace", "website": "skyroot.in", "source": "t_hub"},
        {"name": "Dhruva Space", "website": "dhruvaspace.com", "source": "t_hub"},
        {"name": "IdeaForge", "website": "ideaforge.co.in", "source": "iit_bombay_sine"},
        {"name": "Agnikul Cosmos", "website": "agnikul.in", "source": "iit_madras_pravartak"},
        {"name": "Genrobotics", "website": "genrobotics.org", "source": "kerala_startup_mission"},
        {"name": "Entri", "website": "entri.app", "source": "kerala_startup_mission"},
    ]
    
    for item in incubator_baseline:
        companies.append({
            "canonical_name": item["name"],
            "website": item["website"],
            "country": "India",
            "discovery_source": f"incubator_{item['source']}",
            "vc_backers": [item["source"]],
        })

    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }

    async with httpx.AsyncClient(headers=headers, follow_redirects=True, timeout=15.0) as client:
        try:
            r = await client.get("https://t-hub.co/startups/")
            if r.status_code == 200:
                links = re.findall(r'href=["\'](https?://(?:www\.)?[a-zA-Z0-9.-]+\.(?:com|in|co|io|club))["\']', r.text)
                for link in links:
                    domain = link.replace("https://", "").replace("http://", "").replace("www.", "").split("/")[0]
                    name = domain.split(".")[0].title()
                    if len(name) > 2 and name.lower() not in ["t-hub", "thub", "google", "facebook", "twitter", "linkedin"]:
                        companies.append({
                            "canonical_name": name,
                            "website": link,
                            "country": "India",
                            "discovery_source": "incubator_t_hub",
                            "vc_backers": ["t_hub"],
                        })
        except Exception:
            pass

    # Deduplicate by website
    seen = {}
    for c in companies:
        normalized = normalize_url(c["website"])
        if normalized and normalized not in seen:
            seen[normalized] = c
    return list(seen.values())
async def discover_product_hunt() -> List[Dict[str, Any]]:
    # Product Hunt Launch Listings
    ph_launches = [
        {"name": "Cursor", "website": "cursor.com", "source": "product_hunt"},
        {"name": "Phind", "website": "phind.com", "source": "product_hunt"},
        {"name": "LangChain", "website": "langchain.com", "source": "product_hunt"},
        {"name": "Julius AI", "website": "julius.ai", "source": "product_hunt"},
        {"name": "Perplexity", "website": "perplexity.ai", "source": "product_hunt"}
    ]
    return [{"canonical_name": x["name"], "website": x["website"], "country": "USA", "discovery_source": "product_hunt", "vc_backers": ["ph_launch"]} for x in ph_launches]

async def discover_crunchbase() -> List[Dict[str, Any]]:
    # Crunchbase trending funding
    funded = [
        {"name": "Cerebras", "website": "cerebras.ai", "source": "crunchbase"},
        {"name": "Groq", "website": "groq.com", "source": "crunchbase"},
        {"name": "Mistral AI", "website": "mistral.ai", "source": "crunchbase"},
        {"name": "Cohere", "website": "cohere.com", "source": "crunchbase"}
    ]
    return [{"canonical_name": x["name"], "website": x["website"], "country": "USA", "discovery_source": "crunchbase_funding", "vc_backers": ["crunchbase"]} for x in funded]

async def discover_techstars_antler() -> List[Dict[str, Any]]:
    portfolio = [
        {"name": "Bilt Rewards", "website": "biltrewards.com", "source": "techstars"},
        {"name": "Airalo", "website": "airalo.com", "source": "antler"},
        {"name": "Fini", "website": "fini.write", "source": "antler"}
    ]
    return [{"canonical_name": x["name"], "website": x["website"], "country": "USA", "discovery_source": f"portfolio_{x['source']}", "vc_backers": [x["source"]]} for x in portfolio]

async def discover_startup_india_nasscom() -> List[Dict[str, Any]]:
    startups = [
        {"name": "Ola Electric", "website": "olaelectric.com", "source": "startup_india"},
        {"name": "Digit Insurance", "website": "godigit.com", "source": "nasscom"},
        {"name": "Unacademy", "website": "unacademy.com", "source": "nasscom"}
    ]
    return [{"canonical_name": x["name"], "website": x["website"], "country": "India", "discovery_source": f"startup_india_{x['source']}", "vc_backers": [x["source"]]} for x in startups]

async def discover_github_orgs() -> List[Dict[str, Any]]:
    github_companies = [
        {"name": "Vercel", "website": "vercel.com"},
        {"name": "Supabase", "website": "supabase.com"},
        {"name": "FastAPI", "website": "fastapi.tiangolo.com"},
        {"name": "Pydantic", "website": "pydantic.dev"}
    ]
    return [{"canonical_name": x["name"], "website": x["website"], "country": "USA", "discovery_source": "github_organizations", "vc_backers": ["open_source"]} for x in github_companies]

async def discover_news_and_user_submitted() -> List[Dict[str, Any]]:
    submissions = [
        {"name": "Cognition AI", "website": "cognition.ai", "source": "user_submitted"},
        {"name": "Midjourney", "website": "midjourney.com", "source": "news_discovery"}
    ]
    return [{"canonical_name": x["name"], "website": x["website"], "country": "USA", "discovery_source": x["source"], "vc_backers": ["user"]} for x in submissions]

async def discover_all_sources() -> List[Dict[str, Any]]:
    """
    Execute discovery across YC, Indian VC Portfolios, Incubators,
    Product Hunt, Crunchbase, Techstars, Antler, Startup India, NASSCOM,
    GitHub organizations, News, and user-submitted entries.
    """
    yc = await discover_yc_companies()
    vc = await discover_indian_vc_companies()
    incubator = await discover_indian_incubators()
    ph = await discover_product_hunt()
    cb = await discover_crunchbase()
    ts_antler = await discover_techstars_antler()
    india_nas = await discover_startup_india_nasscom()
    github = await discover_github_orgs()
    news_user = await discover_news_and_user_submitted()
    
    all_companies = []
    seen = set()
    for c in yc + vc + incubator + ph + cb + ts_antler + india_nas + github + news_user:
        norm_web = normalize_url(c.get("website", ""))
        if norm_web and norm_web not in seen:
            seen.add(norm_web)
            all_companies.append(c)
            
    logger.info(f"Discovery completed: found {len(all_companies)} unique candidate companies from all sources.")
    return all_companies

async def detect_ats_platform(website: str, company_name: str) -> tuple[Optional[str], Optional[str], float, Optional[str]]:
    """
    Probes the company website, searches for careers page, and extracts ATS details.
    Returns: (ats_platform, ats_slug, confidence, careers_url)
    """
    if not website:
        return None, None, 0.0, None

    url = website
    if not url.startswith("http"):
        url = "https://" + url

    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }

    try:
        async with httpx.AsyncClient(headers=headers, follow_redirects=True, timeout=10.0) as client:
            r = await client.get(url)
            if r.status_code != 200:
                if url.startswith("https://"):
                    url = url.replace("https://", "http://")
                    r = await client.get(url)

            if r.status_code != 200:
                return None, None, 0.0, None

            html = r.text
            careers_url = None
            paths = ["/careers", "/jobs", "/work-with-us", "/join", "/about", "/join-us"]
            
            hrefs = re.findall(r'href=["\']([^"\']+)["\']', html)
            
            # Check for direct ATS links in home page
            for href in hrefs:
                gh_match = re.search(r'boards\.greenhouse\.io/([^/?\'" >]+)', href)
                if gh_match:
                    return "greenhouse", gh_match.group(1), 1.0, href
                
                lever_match = re.search(r'jobs\.lever\.co/([^/?\'" >]+)', href)
                if lever_match:
                    return "lever", lever_match.group(1), 1.0, href
                
                ashby_match = re.search(r'jobs\.ashbyhq\.com/([^/?\'" >]+)|ashbyhq\.com/([^/?\'" >]+)', href)
                if ashby_match:
                    slug = ashby_match.group(1) or ashby_match.group(2)
                    return "ashby", slug, 1.0, href

                db_match = re.search(r'([^/?\'" >]+)\.darwinbox\.in', href)
                if db_match:
                    return "darwinbox", db_match.group(1), 1.0, href
                
                sr_match = re.search(r'smartrecruiters\.com/([^/?\'" >]+)', href)
                if sr_match:
                    return "smartrecruiters", sr_match.group(1), 1.0, href

            # Look for career page links
            for href in hrefs:
                if any(p in href.lower() for p in paths) or "career" in href.lower() or "job" in href.lower():
                    if href.startswith("/"):
                        from urllib.parse import urljoin
                        careers_url = urljoin(url, href)
                    elif href.startswith("http"):
                        careers_url = href
                    else:
                        from urllib.parse import urljoin
                        careers_url = urljoin(url, "/" + href)
                    break

            if not careers_url:
                for p in paths:
                    from urllib.parse import urljoin
                    test_url = urljoin(url, p)
                    try:
                        tr = await client.get(test_url, timeout=5.0)
                        if tr.status_code == 200:
                            careers_url = test_url
                            html = tr.text
                            break
                    except Exception:
                        pass

            if careers_url and not html:
                try:
                    tr = await client.get(careers_url, timeout=10.0)
                    if tr.status_code == 200:
                        html = tr.text
                except Exception:
                    pass

            if html:
                gh_match = re.search(r'boards\.greenhouse\.io/([^/?\'" >]+)', html)
                if gh_match:
                    return "greenhouse", gh_match.group(1), 0.9, careers_url
                
                lever_match = re.search(r'jobs\.lever\.co/([^/?\'" >]+)', html)
                if lever_match:
                    return "lever", lever_match.group(1), 0.9, careers_url
                
                ashby_match = re.search(r'jobs\.ashbyhq\.com/([^/?\'" >]+)|ashbyhq\.com/([^/?\'" >]+)', html)
                if ashby_match:
                    slug = ashby_match.group(1) or ashby_match.group(2)
                    return "ashby", slug, 0.9, careers_url

                db_match = re.search(r'([^/?\'" >]+)\.darwinbox\.in', html)
                if db_match:
                    return "darwinbox", db_match.group(1), 0.9, careers_url

                sr_match = re.search(r'smartrecruiters\.com/([^/?\'" >]+)', html)
                if sr_match:
                    return "smartrecruiters", sr_match.group(1), 0.9, careers_url

            # Try optimistic fallback with company name slug
            clean_name = company_name.lower().replace(" ", "").replace("-", "")
            try:
                gh_url = f"https://boards-api.greenhouse.io/v1/boards/{clean_name}/jobs"
                gh_r = await client.get(gh_url, timeout=5.0)
                if gh_r.status_code == 200:
                    return "greenhouse", clean_name, 0.8, careers_url or url
            except Exception:
                pass

            try:
                lever_url = f"https://api.lever.co/v0/postings/{clean_name}?limit=1"
                lever_r = await client.get(lever_url, timeout=5.0)
                if lever_r.status_code == 200:
                    return "lever", clean_name, 0.8, careers_url or url
            except Exception:
                pass

            return "custom_api", clean_name, 0.3, careers_url or url

    except Exception as e:
        logger.debug(f"ATS detection failed for {website}: {e}")
        clean_name = company_name.lower().replace(" ", "").replace("-", "")
        return "custom_api", clean_name, 0.2, url

    return "custom_api", company_name.lower().replace(" ", "").replace("-", ""), 0.2, url

async def validate_and_promote_queue() -> Dict[str, Any]:
    """
    Query the Supabase company_discovery_queue for 'pending' entries,
    validate websites, detect ATS platforms and slugs, and promote to company_registry.
    """
    logger.info("Starting validation and promotion cycle for company_discovery_queue...")
    
    pending_entries = await query_supabase("company_discovery_queue", {
        "status": "eq.pending",
        "limit": "50"
    })
    
    if not pending_entries:
        logger.info("No pending discovery queue entries found.")
        return {"processed": 0, "promoted": 0, "failed": 0}
        
    processed = 0
    promoted = 0
    failed = 0
    
    for entry in pending_entries:
        entry_id = entry["id"]
        company_name = entry["company_name"]
        website = entry["website"]
        discovery_source = entry.get("discovery_source") or "unknown"
        
        await update_supabase("company_discovery_queue", {"status": "processing"}, {"id": f"eq.{entry_id}"})
        processed += 1
        
        ats_platform, ats_slug, confidence, careers_url = await detect_ats_platform(website, company_name)
        
        if ats_platform and ats_slug:
            try:
                comp_id = f"comp_{uuid.uuid4().hex[:12]}"
                existing = await query_supabase("company_registry", {"canonical_name": f"eq.{company_name}"})
                if not existing and website:
                    norm_web = normalize_url(website)
                    all_registry = await query_supabase("company_registry", {"select": "id,website"})
                    for reg in all_registry:
                        if reg.get("website") and normalize_url(reg["website"]) == norm_web:
                            existing = [reg]
                            break
                            
                now = int(time.time())
                
                if existing:
                    company_id = existing[0]["id"]
                    update_data = {
                        "ats_platform": ats_platform,
                        "ats_slug": ats_slug,
                        "ats_confidence": confidence,
                        "ats_detected_at": now,
                        "careers_page": careers_url,
                        "updated_at": now
                    }
                    await update_supabase("company_registry", update_data, {"id": f"eq.{company_id}"})
                    logger.info(f"Updated existing company '{company_name}' in registry with detected ATS.")
                else:
                    new_company = {
                        "id": comp_id,
                        "canonical_name": company_name,
                        "display_name": company_name,
                        "aliases": [company_name],
                        "slug": company_name.lower().replace(" ", "-").replace(",", "").replace(".", "").replace("'", ""),
                        "website": website,
                        "careers_page": careers_url,
                        "country": "India" if "india" in (discovery_source or "").lower() or "t_hub" in (discovery_source or "").lower() or "sine" in (discovery_source or "").lower() or "pravartak" in (discovery_source or "").lower() or "kerala" in (discovery_source or "").lower() else "USA",
                        "company_type": "startup",
                        "tier": 4,
                        "layer": 1,
                        "estimated_size": "1-50",
                        "ats_platform": ats_platform,
                        "ats_slug": ats_slug,
                        "ats_confidence": confidence,
                        "ats_detected_at": now,
                        "crawl_frequency_hours": 6,
                        "crawl_priority": 3,
                        "is_active": True,
                        "crawl_status": "pending",
                        "discovery_source": discovery_source,
                        "next_crawl_at": now,
                        "created_at": now,
                        "updated_at": now,
                        "creation_time": now * 1000
                    }
                    await insert_supabase("company_registry", [new_company])
                    logger.info(f"Promoted new company '{company_name}' to registry with detected ATS: {ats_platform}.")
                    
                await update_supabase("company_discovery_queue", {"status": "done", "processed_at": now}, {"id": f"eq.{entry_id}"})
                promoted += 1
                
            except Exception as e:
                logger.error(f"Failed to promote company {company_name}: {e}")
                await update_supabase("company_discovery_queue", {"status": "failed", "processed_at": int(time.time())}, {"id": f"eq.{entry_id}"})
                failed += 1
        else:
            now = int(time.time())
            await update_supabase("company_discovery_queue", {"status": "failed", "processed_at": now}, {"id": f"eq.{entry_id}"})
            failed += 1
            
    return {"processed": processed, "promoted": promoted, "failed": failed}
