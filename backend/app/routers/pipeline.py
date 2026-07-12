"""
Pipeline status and control router for dashboard.
Spec: backend/app/routers/pipeline.py (COMPANY DATA3, Section 1.6)
"""
import asyncio
from fastapi import APIRouter, Depends

from app.scheduler.state import scheduler_state
from app.scheduler.main import (
    pause_scheduler, resume_scheduler
)
from app.scheduler.crawl_loop import run_crawl_cycle
from app.convex_client.client import ConvexClient
from app.auth.admin import verify_admin_key

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


@router.get("/status")
async def get_pipeline_status(
    _: str = Depends(verify_admin_key),
):

    """
    Returns current scheduler state.
    Used by /system dashboard.
    """
    convex = ConvexClient()

    # Get recent run stats from Convex
    try:
        recent_runs = await convex.query(
            "ingestion_runs:getRecent",
            {"limit": 10}
        )
    except Exception:
        recent_runs = []

    # Get source health summary
    try:
        health_summary = await convex.query(
            "source_health:getSummary"
        )
    except Exception:
        health_summary = {
            "total": 0,
            "healthy": 0,
            "degraded": 0,
            "down": 0,
            "sources": []
        }

    return {
        "scheduler": {
            "isRunning": scheduler_state.is_running,
            "isPaused": scheduler_state.is_paused,
            "activeCrawls": list(
                scheduler_state.active_crawls
            ),
            "currentCycleId": (
                scheduler_state.current_cycle_id
            ),
        },
        "currentCycle": {
            "id": scheduler_state.current_cycle_id,
            "startedAt": (
                scheduler_state.current_cycle_started_at
            ),
            "companiesQueued": (
                scheduler_state.current_cycle_companies_queued
            ),
            "companiesProcessed": (
                scheduler_state.current_cycle_companies_processed
            ),
            "jobsInserted": (
                scheduler_state.current_cycle_jobs_inserted
            ),
            "errors": scheduler_state.current_cycle_errors,
        },
        "lifetime": {
            "totalCrawlsCompleted": (
                scheduler_state.total_crawls_completed
            ),
            "totalJobsInserted": (
                scheduler_state.total_jobs_inserted
            ),
            "totalErrors": scheduler_state.total_errors,
        },
        "recentRuns": recent_runs,
        "sourceHealth": health_summary,
    }


@router.post("/pause")
async def pause_pipeline(
    _: str = Depends(verify_admin_key)
):
    await pause_scheduler()
    return {"status": "paused"}


@router.post("/resume")
async def resume_pipeline(
    _: str = Depends(verify_admin_key)
):
    await resume_scheduler()
    return {"status": "running"}


@router.post("/trigger")
async def trigger_cycle(
    _: str = Depends(verify_admin_key)
):
    """
    Manually triggers one crawl cycle.
    Used by /system dashboard trigger button.
    """
    asyncio.create_task(run_crawl_cycle())
    return {"status": "triggered"}

