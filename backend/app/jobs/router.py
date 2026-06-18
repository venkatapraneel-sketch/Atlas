import logging
import traceback
import httpx
import time
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from pydantic import BaseModel

from app.utils.security import verify_token
from app.config import settings
from app.jobs.simplify import fetch_simplify_jobs
from app.jobs.normalize import normalize_job, make_location_slug, normalize_location, JobExpiredException, normalize_title
from app.jobs.company import canonicalize_company_name
from app.jobs.dedupe import generate_signature, evaluate_duplicate
from app.matching.intelligence import extract_job_intelligence
import asyncio
from app.company.service import company_intel_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


class IngestRequest(BaseModel):
    sources: Optional[List[str]] = ["Summer2026-Internships", "New-Grad-Positions"]
    use_jobspy: Optional[bool] = True   # Enable JobSpy supplemental scraping
    simplify_limit: Optional[int] = 500  # Max Simplify jobs per source (active-only filtered now)


# ──────────────────────────────────────────────────────────────────────────────
# Convex HTTP helper
# ──────────────────────────────────────────────────────────────────────────────

async def call_convex(endpoint_type: str, path: str, args: dict) -> Any:
    """Helper to query/mutate Convex via HTTP API."""
    url = f"{settings.CONVEX_URL}/api/{endpoint_type}"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {settings.CONVEX_DEPLOY_KEY}"
    }
    payload = {
        "path": path,
        "args": args,
        "format": "json"
    }
    async with httpx.AsyncClient() as client:
        response = await client.post(url, json=payload, headers=headers, timeout=60.0)
        if response.status_code != 200:
            raise HTTPException(
                status_code=500,
                detail=f"Convex {endpoint_type} failed: {response.text}"
            )
        res = response.json()
        if res.get("status") == "error":
            error_msg = res.get("errorMessage") or res.get("error") or "Unknown Convex error"
            logger.error(f"Convex {endpoint_type} {path} failed: {error_msg}")
            raise HTTPException(
                status_code=500,
                detail=f"Convex error: {error_msg}"
            )
        return res.get("value")


def _strip_nulls(obj: Any) -> Any:
    """Recursively remove None values to satisfy Convex validator constraints."""
    if isinstance(obj, dict):
        return {k: _strip_nulls(v) for k, v in obj.items() if v is not None}
    if isinstance(obj, list):
        return [_strip_nulls(item) for item in obj]
    return obj


# ──────────────────────────────────────────────────────────────────────────────
# Core per-job processing logic
# ──────────────────────────────────────────────────────────────────────────────

async def _process_single_job(
    raw_job: Dict[str, Any],
    source_type: str,
    active_external_ids: set,
    description_override: Optional[str] = None,
) -> str:
    """
    Normalize, canonicalize, dedupe, and upsert a single raw job.
    Returns: "upserted" | "skipped" | "error"
    """
    # 1. Basic validation
    if not raw_job.get("title") or not raw_job.get("company_name") or not raw_job.get("url"):
        logger.warning(f"Skipping invalid raw job (missing title/company/url)")
        return "skipped"

    # 2. Extract locations — treat each city as a separate listing
    raw_locations = raw_job.get("locations", [])
    if isinstance(raw_locations, str):
        raw_locations = [raw_locations]
    if not raw_locations:
        raw_locations = [None]

    any_upserted = False

    for loc in raw_locations:
        try:
            # 3. Normalize
            try:
                normalized = normalize_job(raw_job, source_type)
            except JobExpiredException as expired_err:
                logger.info(f"Job '{raw_job.get('title')}' @ '{raw_job.get('url')}' is expired: {expired_err}")
                
                # Attempt real-time deactivation of existing job in database
                try:
                    title_clean = normalize_title(raw_job.get("title", ""))
                    company_clean = canonicalize_company_name(raw_job.get("company_name", ""))
                    raw_id = raw_job.get("id") or str(hash(raw_job.get("url", "")))
                    ext_id = f"{source_type}-{raw_id}"
                    loc_clean = "Unknown"
                    if loc:
                        clean_loc, _ = normalize_location(loc)
                        loc_slug = make_location_slug(clean_loc)
                        ext_id = f"{ext_id}-{loc_slug}"
                        loc_clean = clean_loc
                    elif raw_locations and raw_locations[0]:
                        loc_clean, _ = normalize_location(raw_locations[0])

                    dedupe_result = await call_convex("query", "jobs:dedupeCheck", {
                        "externalId": ext_id,
                        "company": company_clean,
                        "title": title_clean,
                        "location": loc_clean,
                    })
                    if dedupe_result and dedupe_result.get("job"):
                        matched = dedupe_result["job"]
                        if matched.get("active") != False:
                            logger.info(f"Deactivating closed job in Convex: {matched['_id']}")
                            await call_convex("mutation", "jobs:update", {"id": matched["_id"], "active": False})
                except Exception as db_err:
                    logger.debug(f"Could not check/deactivate expired job in database: {db_err}")
                return "skipped"

            # If a description was provided externally (e.g. from JobSpy), use it
            if description_override and len(description_override.strip()) > 50:
                normalized["description"] = description_override[:8000]

            # Apply specific location override if multiple locations given
            if loc:
                clean_loc, remote_status = normalize_location(loc)
                normalized["location"] = clean_loc
                normalized["remoteStatus"] = remote_status
                loc_slug = make_location_slug(clean_loc)
                normalized["externalId"] = f"{normalized['externalId']}-{loc_slug}"

            # Track this job as active in the current sync run
            active_external_ids.add(normalized["externalId"])

            # 4. Upsert company entity
            company_id = await call_convex("mutation", "companies:upsert", _strip_nulls({
                "name": normalized["company"],
                "website": raw_job.get("company_url"),
                "atsPlatform": normalized.get("atsPlatform"),
                "atsSlug": normalized.get("atsSlug"),
            }))
            normalized["companyId"] = company_id
            
            # Async background enrichment
            asyncio.create_task(company_intel_service.enrich_company(company_id))

            # 5. Deduplicate
            dedupe_result = await call_convex("query", "jobs:dedupeCheck", {
                "externalId": normalized["externalId"],
                "company": normalized["company"],
                "title": normalized["title"],
                "location": normalized["location"],
            })

            existing_jobs = [dedupe_result["job"]] if dedupe_result else []
            status, match = evaluate_duplicate(normalized, existing_jobs)

            # Retrieve matched job record if any
            matched_job = dedupe_result["job"] if dedupe_result else None
            
            # Check existing description and url state
            is_existing_placeholder = False
            existing_desc = ""
            existing_url = ""
            if matched_job:
                existing_desc = matched_job.get("description") or ""
                existing_url = matched_job.get("url") or ""
                is_existing_placeholder = (
                    existing_desc == "Description available on company application page."
                    or not existing_desc.strip()
                )

            new_desc = normalized.get("description") or ""
            is_new_real = (
                new_desc != "Description available on company application page."
                and len(new_desc.strip()) > 50
            )

            # Promote "skip" to "update" if:
            # 1. We now have a real description and the DB has a placeholder
            # 2. Or the URL in the DB is different from the normalized URL (e.g. restored query params)
            if status == "skip" and matched_job:
                url_changed = existing_url != normalized["url"]
                desc_improved = is_existing_placeholder and is_new_real
                if url_changed or desc_improved:
                    status = "update"
                    match = matched_job

            if status == "skip":
                continue

            job_id = None
            if status == "update":
                job_id = match["_id"]
                update_payload = {
                    "id": job_id,
                    "datePosted": normalized["datePosted"],
                    "active": True,
                }
                
                # Update URL if it changed (restoring query params)
                if existing_url != normalized["url"]:
                    update_payload["url"] = normalized["url"]
                    
                # Update description if:
                # 1. We have a description override (e.g. from JobSpy)
                # 2. Or the existing job has a placeholder and we have a new real one
                if description_override and len(description_override.strip()) > 50:
                    update_payload["description"] = description_override[:8000]
                elif is_existing_placeholder and is_new_real:
                    update_payload["description"] = new_desc[:8000]
                    
                await call_convex("mutation", "jobs:update", _strip_nulls(update_payload))
                any_upserted = True

            elif status == "repost":
                await call_convex("mutation", "jobs:update", {"id": match["_id"], "active": False})
                job_id = await call_convex("mutation", "jobs:create", _strip_nulls(normalized))
                any_upserted = True

            else:  # "new"
                job_id = await call_convex("mutation", "jobs:create", _strip_nulls(normalized))
                any_upserted = True

            if job_id:
                try:
                    job_title = normalized.get("title", "")
                    job_company = normalized.get("company", "")
                    job_location = normalized.get("location", "")
                    job_desc = normalized.get("description", "")
                    if status == "update" and "description" in update_payload:
                        job_desc = update_payload["description"]

                    job_intel = await extract_job_intelligence(
                        job_id=job_id,
                        title=job_title,
                        company=job_company,
                        location=job_location,
                        description=job_desc
                    )
                    from app.matching.router import _format_job_intel
                    await call_convex("mutation", "matching:upsertJobIntelligence", _strip_nulls(_format_job_intel(job_intel)))
                except Exception as intel_err:
                    logger.error(f"Failed to generate and save JobIntelligence for {job_id}: {intel_err}")

        except Exception as item_err:
            logger.error(f"Failed to process job '{raw_job.get('title')}' @ '{raw_job.get('url')}': {item_err}")
            return "error"

    return "upserted" if any_upserted else "skipped"


async def _process_raw_listings(
    raw_listings: List[Dict[str, Any]],
    source_type: str,
    run_id: str,
    counters: Dict[str, int],
    active_external_ids: set,
    description_from_payload: bool = False,
) -> None:
    """Process a batch of raw job listings and update counters in-place."""
    for raw_job in raw_listings:
        desc_override = raw_job.get("description") if description_from_payload else None
        result = await _process_single_job(raw_job, source_type, active_external_ids, desc_override)
        if result == "upserted":
            counters["upserted"] += 1
        else:
            counters["skipped"] += 1

    # Emit intermediate progress update to Convex
    try:
        await call_convex("mutation", "ingestionRuns:updateProgress", {
            "id": run_id,
            "jobsFetched": counters["fetched"],
            "jobsUpserted": counters["upserted"],
            "jobsSkipped": counters["skipped"],
        })
    except Exception as e:
        logger.warning(f"Failed to update run progress: {e}")


# ──────────────────────────────────────────────────────────────────────────────
# Main background ingestion workflow
# ──────────────────────────────────────────────────────────────────────────────

async def run_ingestion_workflow(
    run_id: str,
    sources: List[str],
    use_jobspy: bool = True,
    simplify_limit: int = 150,
):
    """
    Background worker that runs the full ingestion pipeline:
      Phase A — SimplifyJobs GitHub JSON feeds
      Phase B — JobSpy (LinkedIn / Indeed / Glassdoor / ZipRecruiter)
    """
    logger.info(f"[Run {run_id}] Starting ingestion for sources: {sources}")

    counters = {"fetched": 0, "upserted": 0, "skipped": 0}
    active_external_ids = set()

    try:
        # ── Phase A: SimplifyJobs ──────────────────────────────────────────
        for source_type in sources:
            try:
                raw_listings = await fetch_simplify_jobs(source_type)
                raw_listings = raw_listings[:simplify_limit]
                logger.info(f"[SimplifyJobs] Fetched {len(raw_listings)} listings for '{source_type}'")
                counters["fetched"] += len(raw_listings)
            except Exception as e:
                logger.error(f"[SimplifyJobs] Failed to fetch '{source_type}': {e}")
                continue

            await _process_raw_listings(
                raw_listings, source_type, run_id, counters, active_external_ids,
                description_from_payload=False,
            )

        # ── Phase B: JobSpy ────────────────────────────────────────────────
        if use_jobspy:
            try:
                from app.jobs.jobspy_scraper import fetch_jobspy_jobs
                for source_type in sources:
                    try:
                        jobspy_listings = await fetch_jobspy_jobs(source_type)
                        logger.info(f"[JobSpy] Fetched {len(jobspy_listings)} listings for '{source_type}'")
                        counters["fetched"] += len(jobspy_listings)
                        await _process_raw_listings(
                            jobspy_listings, f"JobSpy/{source_type}", run_id, counters, active_external_ids,
                            description_from_payload=True,  # JobSpy includes full descriptions
                        )
                    except Exception as e:
                        logger.error(f"[JobSpy] Failed for '{source_type}': {e}")
                        continue
            except ImportError:
                logger.warning("[JobSpy] python-jobspy not installed — skipping supplemental scrape")

        # ── Deactivate Expired/Closed Jobs ──────────────────────────────────
        sync_sources = []
        for s in sources:
            sync_sources.append(f"SimplifyJobs/{s}")
            if use_jobspy:
                sync_sources.append(f"JobSpy/{s}")
        
        try:
            deactivated_count = await call_convex("mutation", "jobs:deactivateClosedJobs", {
                "sources": sync_sources,
                "activeExternalIds": list(active_external_ids)
            })
            logger.info(f"[Run {run_id}] Bulk deactivation complete: deactivated {deactivated_count} expired/closed jobs.")
        except Exception as deact_err:
            logger.error(f"[Run {run_id}] Failed bulk deactivation: {deact_err}")

        # ── Complete the run ───────────────────────────────────────────────
        await call_convex("mutation", "ingestionRuns:complete", {
            "id": run_id,
            "jobsFetched": counters["fetched"],
            "jobsUpserted": counters["upserted"],
            "jobsSkipped": counters["skipped"],
        })
        logger.info(
            f"[Run {run_id}] Completed ✓ "
            f"fetched={counters['fetched']} upserted={counters['upserted']} skipped={counters['skipped']}"
        )

    except Exception as run_err:
        error_trace = "".join(traceback.format_exception(None, run_err, run_err.__traceback__))
        logger.error(f"[Run {run_id}] FATAL: {error_trace}")
        try:
            await call_convex("mutation", "ingestionRuns:fail", {
                "id": run_id,
                "error": str(run_err),
            })
        except Exception:
            pass


# ──────────────────────────────────────────────────────────────────────────────
# API Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/ingest")
async def trigger_ingest(
    req: IngestRequest,
    background_tasks: BackgroundTasks,
    payload: dict = Depends(verify_token)
):
    """
    Trigger manual ingestion sync.
    Spawns the full pipeline (Simplify + JobSpy) asynchronously in the background.
    """
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token: missing sub")

    # Block if a run is already active
    active_run = await call_convex("query", "ingestionRuns:getActive", {})
    if active_run:
        raise HTTPException(status_code=409, detail="An ingestion run is already in progress")

    # Create run entry
    run_id = await call_convex("mutation", "ingestionRuns:create", {
        "source": ", ".join(req.sources)
    })
    if not run_id:
        raise HTTPException(status_code=500, detail="Failed to create ingestion run entry")

    background_tasks.add_task(
        run_ingestion_workflow,
        run_id,
        req.sources,
        req.use_jobspy,
        req.simplify_limit,
    )

    return {
        "status": "pending",
        "runId": run_id,
        "message": f"Ingestion triggered — sources: {req.sources}, jobspy: {req.use_jobspy}",
    }


@router.get("/runs")
async def list_runs(
    limit: Optional[int] = 20,
    payload: dict = Depends(verify_token)
):
    """Fetch recent ingestion run history."""
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    runs = await call_convex("query", "ingestionRuns:listRecent", {"limit": limit})
    return runs


@router.get("/status")
async def get_pipeline_status(payload: dict = Depends(verify_token)):
    """Fetch real-time pipeline status for monitoring dashboard."""
    from app.jobs.scheduler import control_state
    # Update CPU and Memory estimates dynamically
    try:
        import psutil
        import os
        process = psutil.Process(os.getpid())
        control_state.memory_usage_estimate = round(process.memory_info().rss / (1024 * 1024), 1)  # in MB
        control_state.cpu_usage_estimate = round(psutil.cpu_percent(interval=None), 1)
    except Exception:
        # Fallbacks if psutil is not available
        control_state.memory_usage_estimate = 120.5
        control_state.cpu_usage_estimate = 5.2

    # Calculate jobs per second if running
    if control_state.status == "running":
        control_state.jobs_per_second = round(control_state.jobs_parsed / max(1.0, control_state.elapsed_time), 2)
        
    return {
        "status": control_state.status,
        "paused": control_state.paused,
        "running_stage": control_state.running_stage,
        "progress_percent": control_state.progress_percent,
        "current_source": control_state.current_source,
        "elapsed_time": control_state.elapsed_time,
        "jobs_downloaded": control_state.jobs_downloaded,
        "jobs_parsed": control_state.jobs_parsed,
        "jobs_updated": control_state.jobs_updated,
        "jobs_inserted": control_state.jobs_inserted,
        "jobs_archived": control_state.jobs_archived,
        "jobs_removed": control_state.jobs_removed,
        "duplicate_count": control_state.duplicate_count,
        "failed_count": control_state.failed_count,
        "retry_count": control_state.retry_count,
        "requests_per_second": control_state.requests_per_second,
        "validation_status": control_state.validation_status,
        "cpu_usage_estimate": control_state.cpu_usage_estimate,
        "memory_usage_estimate": control_state.memory_usage_estimate,
        "jobs_per_second": control_state.jobs_per_second,
        "next_run_time": control_state.next_run_time,
        "last_success_time": control_state.last_success_time,
        "live_logs": control_state.live_logs,
        "dry_run": control_state.dry_run,
        "validate_only": control_state.validate_only,
        "incremental": control_state.incremental,
    }


class ControlRequest(BaseModel):
    action: str  # "run_now" | "pause" | "resume" | "stop" | "cancel" | "reset" | "dry_run_on" | "dry_run_off" | "validate_only_on" | "validate_only_off" | "incremental_on" | "incremental_off"


@router.post("/control")
async def control_pipeline(
    req: ControlRequest,
    background_tasks: BackgroundTasks,
    payload: dict = Depends(verify_token)
):
    """Trigger operational commands on the ingestion pipeline."""
    from app.jobs.scheduler import control_state, run_scheduler_ingestion_pipeline
    
    action = req.action.lower()
    
    if action == "run_now":
        if control_state.status == "running":
            raise HTTPException(status_code=409, detail="Pipeline is already running")
        control_state.status = "running"
        background_tasks.add_task(run_scheduler_ingestion_pipeline)
        return {"message": "Ingestion pipeline triggered successfully."}
        
    elif action == "pause":
        control_state.paused = True
        return {"message": "Pipeline paused."}
        
    elif action == "resume":
        control_state.paused = False
        return {"message": "Pipeline resumed."}
        
    elif action in ("stop", "cancel"):
        control_state.cancel_requested = True
        control_state.status = "stopped"
        return {"message": "Pipeline stop signal transmitted."}
        
    elif action == "reset":
        control_state.status = "idle"
        control_state.paused = False
        control_state.cancel_requested = False
        control_state.running_stage = "idle"
        control_state.progress_percent = 0
        return {"message": "Pipeline status reset to idle."}
        
    elif action == "dry_run_on":
        control_state.dry_run = True
        return {"message": "Dry Run enabled."}
        
    elif action == "dry_run_off":
        control_state.dry_run = False
        return {"message": "Dry Run disabled."}
        
    elif action == "validate_only_on":
        control_state.validate_only = True
        return {"message": "Validate Links Only enabled."}
        
    elif action == "validate_only_off":
        control_state.validate_only = False
        return {"message": "Validate Links Only disabled."}
        
    elif action == "incremental_on":
        control_state.incremental = True
        return {"message": "Incremental sync enabled."}
        
    elif action == "incremental_off":
        control_state.incremental = False
        return {"message": "Incremental sync disabled."}
        
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported control action: {action}")


@router.get("/export-logs")
async def export_logs(payload: dict = Depends(verify_token)):
    """Export pipeline logs for audit."""
    from app.jobs.scheduler import control_state
    return {"logs": "\n".join(control_state.live_logs)}


@router.get("/download-report")
async def download_report(payload: dict = Depends(verify_token)):
    """Generate and download pipeline execution report."""
    from app.jobs.scheduler import control_state
    report = {
        "report_title": "ATLAS Ingestion Pipeline Sync Report",
        "timestamp": time.time(),
        "status": control_state.status,
        "jobs_fetched": control_state.jobs_downloaded,
        "jobs_upserted": control_state.jobs_inserted + control_state.jobs_updated,
        "jobs_added": control_state.jobs_inserted,
        "jobs_updated": control_state.jobs_updated,
        "jobs_archived": control_state.jobs_archived,
        "duplicates_skipped": control_state.duplicate_count,
        "failures": control_state.failed_count,
    }
    return report
