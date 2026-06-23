import asyncio
import logging
import time
import httpx
import traceback
from typing import List, Dict, Any, Optional
from app.config import settings
from app.utils.supabase import (
    query_supabase,
    update_supabase,
    insert_supabase,
    get_active_ingestion_run,
    create_ingestion_run,
    complete_ingestion_run,
    fail_ingestion_run,
    get_recent_ingestion_runs
)

logger = logging.getLogger(__name__)

# Global Ingestion Controller States
class SchedulerControlState:
    status: str = "idle"  # "idle" | "running" | "paused" | "stopped"
    paused: bool = False
    dry_run: bool = False
    validate_only: bool = False
    incremental: bool = True
    force_full: bool = False
    recompute_matches_only: bool = False
    cancel_requested: bool = False
    current_run_id: Optional[str] = None
    next_run_time: float = 0.0
    last_success_time: Optional[float] = None
    
    # Progress monitoring metrics for Live Monitor Dashboard
    running_stage: str = "idle"  # "fetch" | "normalize" | "canonicalize" | "deduplicate" | "validate_links" | "update_jobs" | "archive_jobs" | "insert_jobs" | "refresh_matching" | "idle"
    progress_percent: int = 0
    current_source: str = "None"
    elapsed_time: float = 0.0
    jobs_downloaded: int = 0
    jobs_parsed: int = 0
    jobs_updated: int = 0
    jobs_inserted: int = 0
    jobs_archived: int = 0
    jobs_removed: int = 0
    duplicate_count: int = 0
    failed_count: int = 0
    retry_count: int = 0
    requests_per_second: float = 0.0
    validation_status: str = "Not Started"
    cpu_usage_estimate: float = 0.0
    memory_usage_estimate: float = 0.0
    jobs_per_second: float = 0.0
    live_logs: List[str] = []

control_state = SchedulerControlState()

# Log appenders for Live Log Console
def add_live_log(msg: str):
    log_line = f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
    logger.info(log_line)
    control_state.live_logs.append(log_line)
    if len(control_state.live_logs) > 100:
        control_state.live_logs.pop(0)

_convex_client = None

def get_convex_client():
    global _convex_client
    if _convex_client is None:
        _convex_client = httpx.AsyncClient(timeout=60.0)
    return _convex_client


# Helper to query Convex from scheduler (kept for matching refresh only, fails gracefully)
async def call_convex(endpoint_type: str, path: str, args: dict) -> Any:
    url = f"{settings.CONVEX_URL}/api/{endpoint_type}"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {settings.CONVEX_DEPLOY_KEY}"
    }
    payload = {"path": path, "args": args, "format": "json"}
    client = get_convex_client()
    response = await client.post(url, json=payload, headers=headers)
    res = response.json()
    if res.get("status") == "error":
        raise ValueError(res.get("errorMessage") or "Convex error")
    return res.get("value")

def _strip_nulls(obj: Any) -> Any:
    if isinstance(obj, dict):
        return {k: _strip_nulls(v) for k, v in obj.items() if v is not None}
    if isinstance(obj, list):
        return [_strip_nulls(item) for item in obj]
    return obj

# Link validation task keywords
CLOSED_KEYWORDS = [
    "job is no longer available",
    "listing has expired",
    "position has been filled",
    "no longer accepting applications",
    "job expired",
    "page not found",
    "404 not found",
    "this listing is closed",
    "private listing",
    "job is closed"
]

async def validate_link(client: httpx.AsyncClient, job_id: str, url: str) -> bool:
    """Validate a single URL, return False if dead/closed/expired."""
    try:
        # Check cancellation
        if control_state.cancel_requested:
            return True
            
        # Try HEAD first for speed
        response = await client.head(url, follow_redirects=True, timeout=10.0)
        if response.status_code in (404, 410):
            return False
            
        # Perform GET to check page contents for expiry keywords
        response = await client.get(url, follow_redirects=True, timeout=10.0)
        if response.status_code in (404, 410):
            return False
            
        body_lower = response.text.lower()
        for keyword in CLOSED_KEYWORDS:
            if keyword in body_lower:
                return False
                
        return True
    except Exception:
        # If request completely fails, treat it as invalid/expired
        return False

async def run_scheduler_ingestion_pipeline():
    """Main scheduler job execution workflow (runs every 4 hours, or manual trigger)"""
    if control_state.status == "running":
        add_live_log("Ingestion skipped: another run is already in progress.")
        return
        
    start_time = time.time()
    control_state.status = "running"
    control_state.cancel_requested = False
    control_state.jobs_downloaded = 0
    control_state.jobs_parsed = 0
    control_state.jobs_updated = 0
    control_state.jobs_inserted = 0
    control_state.jobs_archived = 0
    control_state.jobs_removed = 0
    control_state.duplicate_count = 0
    control_state.failed_count = 0
    control_state.live_logs = []
    
    add_live_log("Starting Autonomous Ingestion pipeline...")
    
    # 1. Create a Supabase Run entry if not dry run
    run_id = None
    if not control_state.dry_run:
        try:
            active_run = await get_active_ingestion_run()
            if active_run:
                add_live_log(f"Found stuck active run: {active_run['id']}. Resetting it.")
                await fail_ingestion_run(active_run["id"], "Interrupted by new ingestion run trigger")
        except Exception as cleanup_err:
            add_live_log(f"Warning: Could not cleanup active runs: {cleanup_err}")

        try:
            run_id = await create_ingestion_run("Autonomous Scheduler / Link Validation")
            control_state.current_run_id = run_id
            add_live_log(f"Created Ingestion Run ID: {run_id} in Supabase.")
        except Exception as e:
            add_live_log(f"Warning: Could not create Supabase run log: {e}")
            
    try:
        # Check Pause
        while control_state.paused:
            add_live_log("Ingestion paused. Waiting to resume...")
            await asyncio.sleep(5)
            if control_state.cancel_requested or control_state.status == "stopped":
                raise InterruptedError("Ingestion cancelled.")
                
        # ──────────────────────────────────────────────────────────────────────
        # STAGE A: Link Validation Pass (Validate Links & Archive Invalid)
        # ──────────────────────────────────────────────────────────────────────
        control_state.running_stage = "validate_links"
        control_state.progress_percent = 10
        control_state.validation_status = "In Progress"
        add_live_log("Stage 1/4: Fetching active jobs for URL validation pass...")
        
        # Get active jobs from Supabase
        add_live_log("Fetching active jobs from Supabase in paginated batches...")
        active_jobs = []
        offset = 0
        page_size = 500
        while True:
            page = await query_supabase("jobs", {
                "active": "eq.true",
                "is_archived": "eq.false",
                "select": "id,url",
                "limit": str(page_size),
                "offset": str(offset)
            })
            if not page:
                break
            active_jobs.extend(page)
            if len(page) < page_size:
                break
            offset += page_size
        add_live_log(f"Found {len(active_jobs)} active jobs to validate.")
        
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
        
        async with httpx.AsyncClient(headers=headers, timeout=15.0) as client:
            # Keep concurrency low (5) so we don't starve the uvicorn event loop
            # and cause ECONNRESET on concurrent API requests from the frontend
            semaphore = asyncio.Semaphore(5)
            
            async def worker(job):
                async with semaphore:
                    if control_state.cancel_requested:
                        return job["id"], True
                    is_valid = await validate_link(client, job["id"], job["url"])
                    # Yield event loop after each check so API requests can be processed
                    await asyncio.sleep(0)
                    return job["id"], is_valid
                    
            # Process in batches to avoid overwhelming the event loop
            validation_results = []
            batch_size = 50
            for batch_start in range(0, len(active_jobs), batch_size):
                batch = active_jobs[batch_start:batch_start + batch_size]
                tasks = [worker(j) for j in batch]
                batch_results = await asyncio.gather(*tasks)
                validation_results.extend(batch_results)
                # Yield between batches so the event loop can handle API requests
                await asyncio.sleep(0.1)
            
            for job_id, is_valid in validation_results:
                if not is_valid:
                    control_state.jobs_archived += 1
                    if not control_state.dry_run:
                        # Mark inactive in Supabase
                        try:
                            await update_supabase("jobs", {"active": False, "is_archived": True, "archived_at": int(time.time()), "archive_reason": "link_invalid"}, {"id": f"eq.{job_id}"})
                            add_live_log(f"Archived closed/expired job {job_id} (invalid link).")
                        except Exception as arch_err:
                            logger.error(f"Failed to archive job {job_id}: {arch_err}")
                        
        control_state.validation_status = "Completed"
        add_live_log(f"Link validation pass complete. Archived {control_state.jobs_archived} dead listings.")
        
        if control_state.validate_only:
            add_live_log("Validation-only pass requested. Ending ingestion run.")
            control_state.status = "idle"
            control_state.running_stage = "idle"
            control_state.progress_percent = 100
            if run_id:
                await complete_ingestion_run(run_id, {
                    "jobsFetched": 0,
                    "jobsUpserted": 0,
                    "jobsSkipped": control_state.jobs_archived,
                    "jobsArchived": control_state.jobs_archived,
                    "duration": int((time.time() - start_time) * 1000)
                })
            return

        # ──────────────────────────────────────────────────────────────────────
        # STAGE B: Fetch & Normalize (metadata only, descriptions fetched concurrently below)
        # ──────────────────────────────────────────────────────────────────────
        control_state.running_stage = "fetch"
        control_state.progress_percent = 40
        add_live_log("Stage 2/4: Fetching new listings from SimplifyJobs, PittCSC & JobSpy...")
        
        from app.jobs.simplify import fetch_simplify_jobs
        # Now pulling from 3 sources: SimplifyJobs Summer, New Grad, AND PittCSC
        sources = [
            ("Summer2026-Internships", "SimplifyJobs"),
            ("New-Grad-Positions", "SimplifyJobs"),
            ("PittCSC-Internships", "PittCSC"),  # NEW: adds ~1,200 unique listings
        ]
        raw_listings = []
        
        for source_type, provider in sources:
            control_state.current_source = f"{provider}/{source_type}"
            try:
                listings = await fetch_simplify_jobs(source_type)
                add_live_log(f"Fetched {len(listings)} raw jobs from {provider}/{source_type}.")
                raw_listings.extend([(l, source_type) for l in listings])
                control_state.jobs_downloaded += len(listings)
            except Exception as fe:
                add_live_log(f"Failed to fetch {provider}/{source_type}: {fe}")
                control_state.failed_count += 1

        # NEW: Fetch jobs directly from Greenhouse, Lever, and Ashby verified company boards
        try:
            control_state.current_source = "Direct ATS Poller"
            add_live_log("Fetching jobs directly from Greenhouse, Lever, and Ashby verified company boards...")
            from app.jobs.ats_poller import fetch_direct_ats_jobs
            ats_listings = await fetch_direct_ats_jobs(max_concurrent=15)
            add_live_log(f"Fetched {len(ats_listings)} raw jobs directly from company boards.")
            raw_listings.extend([(l, "DirectATS") for l in ats_listings])
            control_state.jobs_downloaded += len(ats_listings)
        except Exception as ae:
            add_live_log(f"Failed to fetch direct ATS jobs: {ae}")
            control_state.failed_count += 1

        # NEW: Crawl Supabase Company Registry using IngestionOrchestrator
        try:
            control_state.current_source = "Supabase Company Registry"
            add_live_log("Starting Supabase Company Registry Crawl using IngestionOrchestrator...")
            from app.jobs.orchestrator import IngestionOrchestrator
            orchestrator = IngestionOrchestrator()
            
            # Execute crawl across all due companies in Supabase and update control states
            metrics = await orchestrator.crawl_all_companies()
            
            add_live_log(f"Registry crawl complete: {metrics}")
            control_state.jobs_downloaded += metrics.get("fetched", 0)
            control_state.jobs_inserted += metrics.get("inserted", 0)
            control_state.jobs_updated += metrics.get("updated", 0)
            control_state.jobs_archived += metrics.get("archived", 0)
            control_state.failed_count += metrics.get("failed", 0)
        except Exception as oe:
            add_live_log(f"Failed to crawl Supabase Company Registry: {oe}")
            control_state.failed_count += 1

        add_live_log(f"Total raw listings fetched: {len(raw_listings)} across all sources.")

        # ──────────────────────────────────────────────────────────────────────
        # STAGE C: Concurrent Description Fetch + Deduplicate & Insert
        # ──────────────────────────────────────────────────────────────────────
        control_state.running_stage = "insert_jobs"
        control_state.progress_percent = 70
        add_live_log(f"Stage 3/4: Concurrently fetching descriptions for {len(raw_listings)} listings...")
        
        from app.jobs.normalize import normalize_job, fetch_ats_description_sync, JobExpiredException
        from app.jobs.company import canonicalize_company_name
        from app.jobs.dedupe import evaluate_duplicate
        from app.matching.intelligence import extract_job_intelligence
        
        # Step 3a: Build metadata for all listings WITHOUT fetching descriptions
        # (description fetching is expensive — we do it concurrently in Step 3b)
        def normalize_without_desc(raw_job, source_type):
            """Run normalize_job but inject a placeholder for description to skip ATS fetch."""
            # Temporarily monkey-patch fetch_ats_description_sync to skip the HTTP call
            original_raw = raw_job.copy()
            original_raw["_skip_desc"] = True
            return original_raw, source_type

        # Pre-filter: only process listings with a URL
        valid_listings = [
            (j, st) for j, st in raw_listings
            if j.get("url", "").strip()
        ]
        add_live_log(f"  Valid listings with URL: {len(valid_listings)}")

        # Step 3b: Fetch all descriptions concurrently with a semaphore of 20
        # This replaces the old sequential approach that took 7+ hours
        desc_semaphore = asyncio.Semaphore(20)
        desc_cache = {}  # url -> description string

        async def fetch_desc_async(url: str) -> str:
            """Fetch one ATS description asynchronously."""
            async with desc_semaphore:
                if control_state.cancel_requested:
                    return "Description available on company application page."
                loop = asyncio.get_event_loop()
                try:
                    # Run the sync fetch in a thread pool to not block the event loop
                    desc = await loop.run_in_executor(None, fetch_ats_description_sync, url)
                    await asyncio.sleep(0)  # yield to event loop
                    return desc
                except JobExpiredException:
                    return "__EXPIRED__"
                except Exception:
                    return "Description available on company application page."

        # Collect unique URLs to deduplicate concurrent requests (exclude jobs that already have descriptions)
        unique_urls = list({
            j.get("url", "").strip() for j, _ in valid_listings 
            if j.get("url", "").strip() and not j.get("description")
        })
        add_live_log(f"  Fetching descriptions for {len(unique_urls)} unique ATS URLs concurrently (20 parallel)...")

        desc_tasks = [fetch_desc_async(url) for url in unique_urls]
        desc_results = await asyncio.gather(*desc_tasks)
        desc_cache = dict(zip(unique_urls, desc_results))
        
        expired_count = sum(1 for v in desc_cache.values() if v == "__EXPIRED__")
        add_live_log(f"  Description fetch complete. Expired/closed detected: {expired_count}. Proceeding with insert...")

        # Step 3c: Normalize and upsert each job using pre-fetched descriptions
        company_name_to_id = {}
        try:
            add_live_log("Pre-loading existing companies from Supabase...")
            existing_companies = await query_supabase("companies", {"select": "id,name"})
            for c in existing_companies:
                company_name_to_id[c["name"]] = c["id"]
            add_live_log(f"  Loaded {len(company_name_to_id)} companies into memory.")
        except Exception as cache_err:
            add_live_log(f"Warning: Could not pre-load companies cache: {cache_err}")

        new_or_modified_job_ids = set()
        active_external_ids = set()

        # Group valid_listings by source_type to batch process them
        listings_by_source = {}
        for raw_job, source_type in valid_listings:
            listings_by_source.setdefault(source_type, []).append(raw_job)

        from app.jobs.router import process_jobs_batch

        for source_type, jobs_in_source in listings_by_source.items():
            if control_state.cancel_requested:
                raise InterruptedError("Cancel requested during processing.")
            
            control_state.current_source = f"{source_type}"
            add_live_log(f"Processing batch of {len(jobs_in_source)} jobs for source {source_type}...")

            try:
                result = await process_jobs_batch(
                    raw_listings=jobs_in_source,
                    source_type=source_type,
                    active_external_ids=active_external_ids,
                    company_cache=company_name_to_id,
                    description_from_payload=False, # We pass pre-fetched descriptions via desc_cache
                    desc_cache=desc_cache,
                    dry_run=control_state.dry_run
                )
                
                control_state.jobs_inserted += result["inserted"]
                control_state.jobs_updated += result["updated"]
                control_state.duplicate_count += result["skipped"]
                new_or_modified_job_ids.update(result["new_or_modified_job_ids"])
                control_state.jobs_parsed += len(jobs_in_source)
            except Exception as batch_err:
                control_state.failed_count += 1
                add_live_log(f"Error processing batch for source {source_type}: {batch_err}")
                logger.error(f"Error processing batch for source {source_type}: {batch_err}")
                
        # ──────────────────────────────────────────────────────────────────────
        # STAGE D: Refresh Matching Cache (Incremental recomputation)
        # ──────────────────────────────────────────────────────────────────────
        control_state.running_stage = "refresh_matching"
        control_state.progress_percent = 90
        add_live_log("Stage 4/4: Incremental refresh of match score caches...")
        
        # Trigger background matches calculation for active candidate profiles
        # (Convex-dependent — wrapped in try/except to fail gracefully)
        if not control_state.dry_run:
            if not new_or_modified_job_ids:
                add_live_log("No new or modified jobs detected in this ingestion run. Skipping match cache updates!")
            else:
                add_live_log(f"New/modified jobs detected: {len(new_or_modified_job_ids)}. Incremental refresh of match score caches...")
                try:
                    users = await query_supabase("users", {"select": "id,clerk_id"})
                    for u in users:
                        try:
                            profiles = await query_supabase("candidate_profiles", {"user_id": f"eq.{u['id']}", "select": "id,resume_id"})
                            profile = profiles[0] if profiles else None
                            if profile and profile.get("resume_id"):
                                job_ids = list(new_or_modified_job_ids)
                                add_live_log(f"Computing matches for user {u['clerk_id']} against {len(job_ids)} new/modified jobs...")
                                try:
                                    from app.matching.router import run_matching, RunMatchRequest
                                    req = RunMatchRequest(resumeId=profile["resume_id"], jobIds=job_ids)
                                    await run_matching(req, payload={"sub": u["clerk_id"]})
                                except Exception as match_err:
                                    add_live_log(f"Failed match cache refresh for user {u['clerk_id']}: {match_err}")
                        except Exception as user_err:
                            add_live_log(f"Failed processing user {u.get('clerk_id', u.get('id', '?'))}: {user_err}")
                except Exception as users_err:
                    add_live_log(f"Warning: Could not fetch users for match refresh: {users_err}")
                        
        # Completed successfully!
        end_time = time.time()
        duration_ms = int((end_time - start_time) * 1000)
        control_state.elapsed_time = round(end_time - start_time, 1)
        control_state.status = "idle"
        control_state.running_stage = "idle"
        control_state.progress_percent = 100
        control_state.last_success_time = end_time
        
        add_live_log(f"Autonomous Ingestion pipeline finished successfully! Duration: {control_state.elapsed_time}s.")
        
        if run_id:
            await complete_ingestion_run(run_id, {
                "jobsFetched": control_state.jobs_downloaded,
                "jobsUpserted": control_state.jobs_inserted + control_state.jobs_updated,
                "jobsSkipped": control_state.duplicate_count,
                "duration": duration_ms,
                "jobsAdded": control_state.jobs_inserted,
                "jobsUpdated": control_state.jobs_updated,
                "jobsArchived": control_state.jobs_archived,
                "jobsRemoved": control_state.jobs_removed,
                "duplicates": control_state.duplicate_count,
                "errors": control_state.failed_count
            })
            
    except Exception as run_err:
        control_state.status = "failed"
        control_state.running_stage = "idle"
        add_live_log(f"Ingestion pipeline failed: {run_err}")
        traceback.print_exc()
        if run_id:
            try:
                await fail_ingestion_run(run_id, str(run_err), {
                    "duration": int((time.time() - start_time) * 1000),
                    "jobsFetched": control_state.jobs_downloaded,
                    "jobsUpserted": control_state.jobs_inserted + control_state.jobs_updated,
                    "jobsSkipped": control_state.duplicate_count,
                    "jobsAdded": control_state.jobs_inserted,
                    "jobsUpdated": control_state.jobs_updated,
                    "jobsArchived": control_state.jobs_archived,
                    "jobsRemoved": control_state.jobs_removed,
                    "duplicates": control_state.duplicate_count,
                    "errors": control_state.failed_count
                })
            except Exception:
                pass

last_discovery_run_time = 0.0

async def run_discovery_and_promotion_cycle():
    """
    Run the company discovery engine to find new startups,
    add them to discovery queue, and validate pending candidates
    to promote them to company registry.
    """
    add_live_log("Starting Company Discovery and Queue Promotion cycle...")
    
    from app.company.discovery import discover_all_sources, validate_and_promote_queue, normalize_url
    try:
        candidates = await discover_all_sources()
        add_live_log(f"Discovered {len(candidates)} company candidates across all sources.")
        
        # 2. Get existing websites to deduplicate
        queued_entries = await query_supabase("company_discovery_queue", {"select": "website"})
        registered_entries = await query_supabase("company_registry", {"select": "website"})
        
        existing_websites = set()
        for q in queued_entries:
            if q.get("website"):
                existing_websites.add(normalize_url(q["website"]))
        for r in registered_entries:
            if r.get("website"):
                existing_websites.add(normalize_url(r["website"]))
                
        # 3. Queue new candidates
        new_records = []
        import uuid
        for candidate in candidates:
            web_norm = normalize_url(candidate.get("website", ""))
            if web_norm and web_norm not in existing_websites:
                new_records.append({
                    "id": f"disc_{uuid.uuid4().hex[:12]}",
                    "company_name": candidate["canonical_name"],
                    "website": candidate["website"],
                    "discovery_source": candidate["discovery_source"],
                    "priority": 5,
                    "status": "pending",
                    "created_at": int(time.time()),
                })
                existing_websites.add(web_norm)
                
        if new_records:
            await insert_supabase("company_discovery_queue", new_records)
            add_live_log(f"Added {len(new_records)} new candidates to discovery queue.")
        else:
            add_live_log("No new unique candidates to queue.")
            
    except Exception as e:
        add_live_log(f"Error running discovery engine: {e}")
        logger.error(f"Error running discovery engine: {e}")
        
    # 4. Run queue validation and promotion
    try:
        results = await validate_and_promote_queue()
        add_live_log(f"Queue validation and promotion cycle complete: {results}")
    except Exception as e:
        add_live_log(f"Error promoting queue: {e}")
        logger.error(f"Error promoting queue: {e}")
        
    global last_discovery_run_time
    last_discovery_run_time = time.time()

async def start_scheduler():
    """Infinite loop executing the ingestion cycle every 4 hours."""
    add_live_log("Autonomous Ingestion Scheduler background loop started.")
    
    # 1. Cleanup any stuck runs on startup
    try:
        active_run = await call_convex("query", "ingestionRuns:getActive", {})
        if active_run:
            add_live_log(f"Found stuck active run on startup: {active_run['_id']}. Resetting it.")
            await call_convex("mutation", "ingestionRuns:fail", {
                "id": active_run["_id"],
                "error": "Server restarted or interrupted"
            })
    except Exception as cleanup_err:
        logger.error(f"Failed to cleanup stuck runs on scheduler startup: {cleanup_err}")

    # 2. Run discovery and promotion cycle on startup
    try:
        await run_discovery_and_promotion_cycle()
    except Exception as e:
        logger.error(f"Initial discovery cycle failed: {e}")

    # 3. Check if we have a recent completed run within the last 4 hours to avoid redundant startup runs
    should_run_now = True
    try:
        recent_runs = await call_convex("query", "ingestionRuns:listRecent", {"limit": 1})
        if recent_runs:
            last_run = recent_runs[0]
            if last_run.get("status") == "completed" and last_run.get("completedAt"):
                time_since_last_run = (time.time() * 1000) - last_run["completedAt"]
                # 4 hours threshold
                if time_since_last_run < 4 * 60 * 60 * 1000:
                    should_run_now = False
                    add_live_log(f"Last successful run was {round(time_since_last_run / (60 * 60 * 1000), 2)} hours ago. Skipping immediate startup run.")
    except Exception as last_run_err:
        logger.error(f"Failed to check last run status on scheduler startup: {last_run_err}")
    
    # 4 Hours interval in seconds
    INTERVAL_SECONDS = 4 * 60 * 60
    is_first_loop = True
    
    while True:
        control_state.next_run_time = time.time() + INTERVAL_SECONDS
        
        # Trigger daily discovery cycle inside loop
        now_ts = time.time()
        if now_ts - last_discovery_run_time >= 24 * 3600:
            try:
                await run_discovery_and_promotion_cycle()
            except Exception as e:
                logger.error(f"Daily discovery cycle failed: {e}")

        # Check paused or stopped control states before triggering
        if is_first_loop and not should_run_now:
            add_live_log("Skipping initial ingestion run on startup (recent successful run exists).")
            is_first_loop = False
        else:
            is_first_loop = False
            if control_state.status != "stopped":
                try:
                    await run_scheduler_ingestion_pipeline()
                except Exception as e:
                    logger.error(f"Scheduler pipeline error: {e}")
                
        # Sleep in smaller increments to react to Pause/Resume/Cancel instantly
        sleep_elapsed = 0
        while sleep_elapsed < INTERVAL_SECONDS:
            await asyncio.sleep(5)
            sleep_elapsed += 5
            # React immediately to Stop/Pause/Run Now controls
            if control_state.status == "stopped":
                await asyncio.sleep(5)  # Remain asleep while stopped
            if control_state.next_run_time <= time.time():
                break
