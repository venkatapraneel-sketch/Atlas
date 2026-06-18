import asyncio
import logging
import time
import httpx
import traceback
from typing import List, Dict, Any, Optional
from app.config import settings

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

# Helper to query Convex from scheduler
async def call_convex(endpoint_type: str, path: str, args: dict) -> Any:
    url = f"{settings.CONVEX_URL}/api/{endpoint_type}"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {settings.CONVEX_DEPLOY_KEY}"
    }
    payload = {"path": path, "args": args, "format": "json"}
    async with httpx.AsyncClient() as client:
        response = await client.post(url, json=payload, headers=headers, timeout=60.0)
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
    
    # 1. Create a Convex Run entry if not dry run
    run_id = None
    if not control_state.dry_run:
        try:
            run_id = await call_convex("mutation", "ingestionRuns:create", {
                "source": "Autonomous Scheduler / Link Validation"
            })
            control_state.current_run_id = run_id
            add_live_log(f"Created Ingestion Run ID: {run_id} in Convex.")
        except Exception as e:
            add_live_log(f"Warning: Could not create Convex run log: {e}")
            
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
        
        # Get active jobs
        active_jobs = await call_convex("query", "jobs:listAllActive", {})
        add_live_log(f"Found {len(active_jobs)} active jobs to validate.")
        
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
        
        async with httpx.AsyncClient(headers=headers, timeout=15.0) as client:
            semaphore = asyncio.Semaphore(15)  # Max 15 concurrent checks to prevent rate limiting
            
            async def worker(job):
                async with semaphore:
                    if control_state.cancel_requested:
                        return job["_id"], True
                    is_valid = await validate_link(client, job["_id"], job["url"])
                    return job["_id"], is_valid
                    
            tasks = [worker(j) for j in active_jobs]
            validation_results = await asyncio.gather(*tasks)
            
            for job_id, is_valid in validation_results:
                if not is_valid:
                    control_state.jobs_archived += 1
                    if not control_state.dry_run:
                        # Mark inactive and delete matches
                        await call_convex("mutation", "jobs:update", {"id": job_id, "active": False})
                        add_live_log(f"Archived closed/expired job {job_id} (invalid link).")
                        
        control_state.validation_status = "Completed"
        add_live_log(f"Link validation pass complete. Archived {control_state.jobs_archived} dead listings.")
        
        if control_state.validate_only:
            add_live_log("Validation-only pass requested. Ending ingestion run.")
            control_state.status = "idle"
            control_state.running_stage = "idle"
            control_state.progress_percent = 100
            if run_id:
                await call_convex("mutation", "ingestionRuns:complete", {
                    "id": run_id,
                    "jobsFetched": 0,
                    "jobsUpserted": 0,
                    "jobsSkipped": control_state.jobs_archived,
                    "jobsArchived": control_state.jobs_archived,
                    "duration": int((time.time() - start_time) * 1000)
                })
            return

        # ──────────────────────────────────────────────────────────────────────
        # STAGE B: Fetch & Normalize
        # ──────────────────────────────────────────────────────────────────────
        control_state.running_stage = "fetch"
        control_state.progress_percent = 40
        add_live_log("Stage 2/4: Fetching new listings from SimplifyJobs & JobSpy...")
        
        from app.jobs.simplify import fetch_simplify_jobs
        sources = ["Summer2026-Internships", "New-Grad-Positions"]
        raw_listings = []
        
        for source in sources:
            control_state.current_source = f"SimplifyJobs/{source}"
            try:
                listings = await fetch_simplify_jobs(source)
                add_live_log(f"Fetched {len(listings)} raw jobs from SimplifyJobs/{source}.")
                raw_listings.extend([(l, source) for l in listings])
                control_state.jobs_downloaded += len(listings)
            except Exception as fe:
                add_live_log(f"Failed to fetch {source}: {fe}")
                control_state.failed_count += 1
                
        # ──────────────────────────────────────────────────────────────────────
        # STAGE C: Deduplicate, Normalise & Insert
        # ──────────────────────────────────────────────────────────────────────
        control_state.running_stage = "insert_jobs"
        control_state.progress_percent = 70
        add_live_log(f"Stage 3/4: Processing and deduplicating {len(raw_listings)} listings...")
        
        from app.jobs.normalize import normalize_job
        from app.jobs.company import canonicalize_company_name
        from app.jobs.dedupe import evaluate_duplicate
        from app.matching.intelligence import extract_job_intelligence
        
        active_external_ids = set()
        
        for raw_job, source_type in raw_listings:
            if control_state.cancel_requested:
                raise InterruptedError("Cancel requested during processing.")
                
            try:
                control_state.jobs_parsed += 1
                # Normalize
                normalized = normalize_job(raw_job, source_type)
                
                # Check duplication
                dedupe_result = await call_convex("query", "jobs:dedupeCheck", {
                    "externalId": normalized["externalId"],
                    "company": normalized["company"],
                    "title": normalized["title"],
                    "location": normalized["location"],
                })
                
                existing_jobs = [dedupe_result["job"]] if dedupe_result else []
                status, match = evaluate_duplicate(normalized, existing_jobs)
                
                if status == "skip":
                    control_state.duplicate_count += 1
                    continue
                    
                if control_state.dry_run:
                    add_live_log(f"[Dry Run] Would insert/update job: {normalized['title']} @ {normalized['company']}")
                    continue
                    
                # Upsert Company
                company_id = await call_convex("mutation", "companies:upsert", _strip_nulls({
                    "name": normalized["company"],
                    "website": raw_job.get("company_url"),
                    "atsPlatform": normalized.get("atsPlatform"),
                    "atsSlug": normalized.get("atsSlug"),
                }))
                normalized["companyId"] = company_id
                
                # Save Job
                job_id = None
                if status == "update":
                    job_id = match["_id"]
                    await call_convex("mutation", "jobs:update", _strip_nulls({
                        "id": job_id,
                        "datePosted": normalized["datePosted"],
                        "active": True
                    }))
                    control_state.jobs_updated += 1
                else:  # "new" or "repost"
                    if status == "repost":
                        await call_convex("mutation", "jobs:update", {"id": match["_id"], "active": False})
                    job_id = await call_convex("mutation", "jobs:create", _strip_nulls(normalized))
                    control_state.jobs_inserted += 1
                    
                # Extract and Upsert Job Intelligence (Deterministic match engine input caching)
                if job_id:
                    job_intel = await extract_job_intelligence(
                        job_id=job_id,
                        title=normalized["title"],
                        company=normalized["company"],
                        location=normalized["location"],
                        description=normalized["description"]
                    )
                    from app.matching.router import _format_job_intel
                    await call_convex("mutation", "matching:upsertJobIntelligence", _strip_nulls(_format_job_intel(job_intel)))
                    
            except Exception as job_err:
                control_state.failed_count += 1
                logger.warning(f"Error processing item: {job_err}")
                
        # ──────────────────────────────────────────────────────────────────────
        # STAGE D: Refresh Matching Cache (Incremental recomputation)
        # ──────────────────────────────────────────────────────────────────────
        control_state.running_stage = "refresh_matching"
        control_state.progress_percent = 90
        add_live_log("Stage 4/4: Incremental refresh of match score caches...")
        
        # Trigger background matches calculation for active candidate profiles
        if not control_state.dry_run:
            # Recompute matches for candidates with missing caches
            # We call Convex to get active users, then call the matching engine run endpoint in chunks
            users = await call_convex("query", "users:list", {})
            for u in users:
                profile = await call_convex("query", "profiles:getVerified", {"clerkId": u["clerkId"]})
                if not profile:
                    profile = await call_convex("query", "profiles:getDraft", {"clerkId": u["clerkId"]})
                if profile and profile.get("resumeId"):
                    # Trigger the match compute pipeline via FastAPI router or helper
                    from app.matching.router import run_matching
                    from app.schemas.matching import RunMatchRequest
                    
                    # Call Convex listActive to get all active job IDs
                    active_jobs = await call_convex("query", "jobs:listActive", {})
                    job_ids = [j["_id"] for j in active_jobs]
                    
                    add_live_log(f"Computing matches for user {u['clerkId']} against {len(job_ids)} jobs...")
                    # We pass mock headers/payload or directly run the router method logic safely
                    try:
                        from app.matching.router import run_matching, RunMatchRequest
                        req = RunMatchRequest(resumeId=profile["resumeId"], jobIds=job_ids)
                        # Execute matching logic
                        await run_matching(req, payload={"sub": u["clerkId"]})
                    except Exception as match_err:
                        add_live_log(f"Failed match cache refresh for user {u['clerkId']}: {match_err}")
                        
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
            await call_convex("mutation", "ingestionRuns:complete", {
                "id": run_id,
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
                await call_convex("mutation", "ingestionRuns:fail", {
                    "id": run_id,
                    "error": str(run_err),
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

    # 2. Check if we have a recent completed run within the last 4 hours to avoid redundant startup runs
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
