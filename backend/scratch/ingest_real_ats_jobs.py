import os
import sys
import asyncio
import time
import uuid
import re
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv

# Setup paths
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from app.utils.supabase import query_supabase, insert_supabase, update_supabase, delete_supabase
from app.connectors.registry import get_connector
from app.jobs.change_detector import compute_job_hash, detect_change, ChangeAction

# Country classification helper
US_STATES = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME",
    "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA",
    "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC", "PR", "VI"
}
CA_PROVINCES = {
    "ON", "BC", "QC", "AB", "MB", "SK", "NS", "NB", "NL", "PE", "NT", "YT", "NU"
}
CITY_COUNTRY_OVERRIDES = {
    "london": "United Kingdom",
    "bengaluru": "India",
    "bangalore": "India",
    "hyderabad": "India",
    "chennai": "India",
    "mumbai": "India",
    "pune": "India",
    "new delhi": "India",
    "delhi": "India",
    "noida": "India",
    "gurgaon": "India",
    "gurugram": "India",
    "dubai": "United Arab Emirates",
    "abu dhabi": "United Arab Emirates",
    "berlin": "Germany",
    "munich": "Germany",
    "frankfurt": "Germany",
    "hamburg": "Germany",
    "paris": "France",
    "dublin": "Ireland",
    "toronto": "Canada",
    "vancouver": "Canada",
    "montreal": "Canada",
    "sydney": "Australia",
    "melbourne": "Australia",
    "singapore": "Singapore",
    "tokyo": "Japan",
    "amsterdam": "Netherlands",
    "stockholm": "Sweden",
    "zurich": "Switzerland",
    "zürich": "Switzerland",
    "geneva": "Switzerland",
    "basel": "Switzerland",
    "bern": "Switzerland",
}
COUNTRIES_KEYWORDS = {
    "united states": "United States", "usa": "United States", "u.s.a.": "United States", "america": "United States",
    "canada": "Canada", "united kingdom": "United Kingdom", "uk": "United Kingdom", "england": "United Kingdom",
    "scotland": "United Kingdom", "ireland": "Ireland", "germany": "Germany", "india": "India",
    "singapore": "Singapore", "france": "France", "netherlands": "Netherlands", "sweden": "Sweden",
    "switzerland": "Switzerland", "suisse": "Switzerland", "schweiz": "Switzerland", "japan": "Japan",
    "australia": "Australia", "spain": "Spain", "italy": "Italy", "brazil": "Brazil", "mexico": "Mexico",
    "israel": "Israel", "denmark": "Denmark", "norway": "Norway", "finland": "Finland", "belgium": "Belgium",
    "austria": "Austria", "new zealand": "New Zealand", "china": "China", "south korea": "South Korea",
    "taiwan": "Taiwan", "hong kong": "Hong Kong", "uae": "United Arab Emirates", "united arab emirates": "United Arab Emirates",
    "portugal": "Portugal",
}

def classify_location(loc: str) -> str:
    if not loc:
        return "Unknown"
    loc_clean = loc.strip().lower()
    if loc_clean in ["remote", "global", "anywhere", "remote / global", "remote status"]:
        return "Remote / Global"
    for kw, country in COUNTRIES_KEYWORDS.items():
        if re.search(rf"\b{re.escape(kw)}\b", loc_clean):
            if kw == "mexico" and "new mexico" in loc_clean:
                return "United States"
            return country
    for city, country in CITY_COUNTRY_OVERRIDES.items():
        if re.search(rf"\b{re.escape(city)}\b", loc_clean):
            return country
    parts = [p.strip().upper() for p in loc.split(",")]
    if len(parts) >= 2:
        last_part = parts[-1]
        if last_part in US_STATES:
            return "United States"
        if last_part in CA_PROVINCES:
            return "Canada"
    if parts[-1] in ["USA", "US", "U.S.", "U.S.A."]:
        return "United States"
    if parts[-1] in ["CAN", "CANADA"]:
        return "Canada"
    if parts[-1] in ["UK", "U.K.", "GB", "G.B."]:
        return "United Kingdom"
    if "remote" in loc_clean:
        return "Remote / Global"
    return loc.strip().title()

# Global in-memory indexes and batch lists
existing_by_company = {}
all_upserts = []
all_archives = []

async def crawl_company_in_memory(comp: Dict[str, Any], semaphore: asyncio.Semaphore, current_time: int) -> Dict[str, int]:
    async with semaphore:
        company_id = comp["id"]
        ats_platform = comp.get("ats_platform")
        ats_slug = comp.get("ats_slug")
        name = comp.get("canonical_name", comp.get("display_name", ""))
        
        stats = {"fetched": 0, "inserted": 0, "updated": 0, "skipped": 0, "archived": 0, "failed": 0}
        
        if not ats_platform or not ats_slug:
            return stats
            
        connector = get_connector(ats_platform)
        if not connector:
            return stats
            
        try:
            # 1. Fetch raw jobs from API
            raw_jobs = await connector.discover_jobs(ats_slug)
            stats["fetched"] = len(raw_jobs)
            if not raw_jobs:
                return stats
                
            # 2. Get existing jobs from preloaded in-memory cache
            company_existing = existing_by_company.get(company_id, {})
            
            crawled_ext_ids = set()
            
            for raw_job in raw_jobs:
                normalized = connector.normalize(raw_job)
                ext_id = normalized.get("externalId") or f"{ats_platform}-{raw_job.external_id}"
                crawled_ext_ids.add(ext_id)
                
                # Check location and country
                loc = normalized.get("location") or "Remote"
                country = normalized.get("country")
                if not country or country == "Unknown":
                    country = classify_location(loc)
                if country and len(country) > 100:
                    country = country[:97] + "..."
                normalized["country"] = country
                
                # Compute content hash
                content_hash = compute_job_hash(normalized)
                normalized["content_hash"] = content_hash
                
                existing = company_existing.get(ext_id)
                action = detect_change(normalized, existing)
                
                supabase_record = {
                    "id": existing["id"] if existing else f"job_{uuid.uuid4().hex[:12]}",
                    "external_id": ext_id,
                    "source": normalized.get("source", f"DirectATS/{ats_platform}"),
                    "title": normalized.get("title"),
                    "company": normalized.get("company"),
                    "location": loc,
                    "url": normalized.get("url"),
                    "active": True,
                    "description": normalized.get("description"),
                    "terms": normalized.get("terms", []),
                    "ats_platform": ats_platform,
                    "ats_slug": ats_slug,
                    "ats_confidence": normalized.get("atsConfidence", 1.0),
                    "date_posted": normalized.get("datePosted", current_time),
                    "remote_status": normalized.get("remoteStatus"),
                    "experience_level": normalized.get("experienceLevel"),
                    "employment_type": normalized.get("employmentType"),
                    "company_id": company_id,
                    "registry_company_id": company_id,
                    "content_hash": content_hash,
                    "last_hash_change": current_time,
                    "is_archived": False,
                    "country": country,
                    "sponsors_visa": normalized.get("sponsors_visa"),
                    "creation_time": existing["creation_time"] if existing else int(current_time * 1000)
                }
                
                if action == ChangeAction.INSERT:
                    all_upserts.append(supabase_record)
                    stats["inserted"] += 1
                elif action == ChangeAction.SKIP:
                    stats["skipped"] += 1
                elif action in (ChangeAction.UPDATE_DESCRIPTION, ChangeAction.UPDATE_URL, ChangeAction.RESTORE):
                    all_upserts.append(supabase_record)
                    stats["updated"] += 1
                    
            # 3. Identify closed jobs to archive
            for existing_ext_id, existing in company_existing.items():
                if existing_ext_id not in crawled_ext_ids and existing.get("active", True):
                    archive_record = {
                        "id": existing["id"],
                        "active": False,
                        "is_archived": True,
                        "archived_at": current_time,
                        "archive_reason": "closed_on_ats_board"
                    }
                    all_archives.append(archive_record)
                    stats["archived"] += 1
            
            # Print simple ASCII logs to avoid CP1252 encode errors on Windows
            print(f"  [OK] {name}: fetched {len(raw_jobs)}, inserted {stats['inserted']}, updated {stats['updated']}, archived {stats['archived']}")
            
        except Exception as e:
            print(f"  [FAIL] {name} failed: {e}")
            stats["failed"] += 1
            
        return stats

async def run_ingestion():
    print("Starting optimized direct Supabase ATS crawler...")
    current_time = int(time.time())
    
    # 1. Preload existing jobs to run in-memory diffing
    print("Preloading all existing jobs from Supabase...")
    all_existing_jobs = []
    limit = 1000
    offset = 0
    while True:
        params = {
            "select": "id,external_id,company_id,content_hash,active,creation_time",
            "limit": str(limit),
            "offset": str(offset)
        }
        batch = await query_supabase("jobs", params)
        if not batch:
            break
        all_existing_jobs.extend(batch)
        if len(batch) < limit:
            break
        offset += limit
        
    print(f"Loaded {len(all_existing_jobs)} existing jobs. Indexing...")
    global existing_by_company
    for j in all_existing_jobs:
        cid = j.get("company_id")
        ext_id = j.get("external_id")
        if not cid or not ext_id:
            continue
        if cid not in existing_by_company:
            existing_by_company[cid] = {}
        existing_by_company[cid][ext_id] = j

    # 2. Fetch active companies from registry
    print("Fetching active companies from registry...")
    companies = []
    offset = 0
    limit = 1000
    while True:
        res = await query_supabase("company_registry", {
            "is_active": "eq.true",
            "select": "id,canonical_name,display_name,ats_platform,ats_slug,consecutive_failures",
            "limit": str(limit),
            "offset": str(offset)
        })
        if not res:
            break
        companies.extend(res)
        if len(res) < limit:
            break
        offset += limit
        
    target_platforms = {"greenhouse", "lever", "ashby", "darwinbox"}
    crawl_queue = [c for c in companies if c.get("ats_platform") in target_platforms]
    print(f"Queueing crawl for {len(crawl_queue)} companies...")
    
    # 3. Crawl in parallel
    semaphore = asyncio.Semaphore(20)
    tasks = [crawl_company_in_memory(c, semaphore, current_time) for c in crawl_queue]
    
    start_time = time.time()
    results = await asyncio.gather(*tasks)
    duration = time.time() - start_time
    
    # 4. Perform bulk upsert of new/updated jobs
    if all_upserts:
        print(f"\nBulk upserting {len(all_upserts)} new/updated jobs to Supabase...")
        batch_size = 500
        for i in range(0, len(all_upserts), batch_size):
            batch = all_upserts[i:i+batch_size]
            await insert_supabase("jobs", batch)
            print(f"  Upserted {min(i+batch_size, len(all_upserts))}/{len(all_upserts)} jobs")
            await asyncio.sleep(0.05)
            
    # 5. Perform bulk archiving/deactivation of closed jobs
    if all_archives:
        print(f"\nBulk archiving {len(all_archives)} closed jobs in Supabase...")
        batch_size = 500
        for i in range(0, len(all_archives), batch_size):
            batch = all_archives[i:i+batch_size]
            # Since update_supabase does filters, we can just upsert them back to jobs as update_supabase does PATCH.
            # PostgREST allows upserting a list of records with only changed columns and ids.
            # It will merge/upsert and preserve unchanged columns because resolution=merge-duplicates is set.
            # Let's use insert_supabase since it behaves as an upsert (merge-duplicates)!
            await insert_supabase("jobs", batch)
            print(f"  Archived {min(i+batch_size, len(all_archives))}/{len(all_archives)} jobs")
            await asyncio.sleep(0.05)
            
    # 6. Compile overall stats
    overall = {"fetched": 0, "inserted": 0, "updated": 0, "skipped": 0, "archived": 0, "failed": 0}
    for r in results:
        for k in overall:
            overall[k] += r[k]
            
    print("\n==================================================")
    print("INGESTION RUN SUMMARY:")
    print(f"  Duration: {duration:.1f} seconds")
    print(f"  Companies crawled: {len(crawl_queue) - overall['failed']}/{len(crawl_queue)}")
    print(f"  Total raw jobs fetched: {overall['fetched']}")
    print(f"  New jobs inserted: {overall['inserted']}")
    print(f"  Existing jobs updated: {overall['updated']}")
    print(f"  Existing jobs skipped (no change): {overall['skipped']}")
    print(f"  Closed jobs archived/deactivated: {overall['archived']}")
    print("==================================================")
    
    # Log the ingestion run
    run_record = {
        "id": f"run_{uuid.uuid4().hex[:12]}",
        "source": "manual_supabase_crawler",
        "status": "completed" if overall["failed"] == 0 else "failed",
        "jobs_fetched": overall["fetched"],
        "jobs_upserted": overall["inserted"] + overall["updated"],
        "jobs_skipped": overall["skipped"],
        "error": f"{overall['failed']} company crawls failed" if overall["failed"] > 0 else None,
        "started_at": current_time * 1000,
        "completed_at": int(time.time() * 1000),
        "duration": int(time.time() - current_time),
        "jobs_added": overall["inserted"],
        "jobs_updated": overall["updated"],
        "jobs_archived": overall["archived"],
        "duplicates": overall["skipped"],
        "errors": overall["failed"],
        "connector_name": "SupabaseManualCrawler",
        "companies_crawled": len(crawl_queue) - overall["failed"],
        "companies_failed": overall["failed"],
        "incremental": True,
        "creation_time": int(time.time() * 1000)
    }
    await insert_supabase("job_ingestion_runs", [run_record])

if __name__ == "__main__":
    asyncio.run(run_ingestion())
