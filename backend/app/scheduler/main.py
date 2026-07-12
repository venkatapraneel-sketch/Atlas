"""
Scheduler initialization and setup. Registers all cron/interval tasks.
Spec: backend/app/scheduler/main.py (COMPANY DATA3, Section 1.4)
"""
import asyncio
import logging
import time
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger

from app.scheduler.state import scheduler_state
from app.scheduler.crawl_loop import run_crawl_cycle
from app.scheduler.enrichment import run_enrichment_backfill
from app.scheduler.pruning import run_dead_job_pruning
from app.scheduler.health import run_health_checks
from app.scheduler.discovery import run_discovery_processing

logger = logging.getLogger(__name__)

_scheduler = AsyncIOScheduler(timezone="UTC")


def setup_scheduler():
    """
    Registers all scheduled jobs.
    Called once during FastAPI startup.
    """
    # Primary crawl cycle — every 5 minutes
    # Picks up any companies with nextCrawlAt <= now
    # Processes in batches of 50
    _scheduler.add_job(
        run_crawl_cycle,
        trigger=IntervalTrigger(minutes=5),
        id="primary_crawl_cycle",
        max_instances=1,  # CRITICAL: Never run two crawl cycles simultaneously
        coalesce=True,    # If missed due to delay, run once not multiple times
        replace_existing=True,
        name="Primary Crawl Cycle",
    )

    # Enrichment backfill — every 2 hours
    # Runs LLM extraction on FAST_INGEST jobs
    _scheduler.add_job(
        run_enrichment_backfill,
        trigger=IntervalTrigger(hours=2),
        id="enrichment_backfill",
        max_instances=1,
        coalesce=True,
        replace_existing=True,
        name="LLM Enrichment Backfill",
    )

    # Dead job pruning — every 6 hours
    # Validates job URLs and archives closed listings
    _scheduler.add_job(
        run_dead_job_pruning,
        trigger=IntervalTrigger(hours=6),
        id="dead_job_pruning",
        max_instances=1,
        coalesce=True,
        replace_existing=True,
        name="Dead Job Pruning",
    )

    # Source health checks — every 30 minutes
    # Pings all connectors and updates health table
    _scheduler.add_job(
        run_health_checks,
        trigger=IntervalTrigger(minutes=30),
        id="source_health_checks",
        max_instances=1,
        coalesce=True,
        replace_existing=True,
        name="Source Health Checks",
    )

    # Discovery queue processing — every 15 minutes
    # Validates and promotes discovery candidates
    _scheduler.add_job(
        run_discovery_processing,
        trigger=IntervalTrigger(minutes=15),
        id="discovery_processing",
        max_instances=1,
        coalesce=True,
        replace_existing=True,
        name="Discovery Queue Processing",
    )


async def start_scheduler():
    """
    Starts the APScheduler.
    Called from FastAPI lifespan startup.
    """
    setup_scheduler()
    _scheduler.start()
    scheduler_state.is_running = True
    logger.info("ATLAS scheduler started")


async def stop_scheduler():
    """
    Gracefully stops the scheduler.
    Waits for active crawls to complete.
    Called from FastAPI lifespan shutdown.
    """
    scheduler_state.is_paused = True
    _scheduler.pause()

    # Wait for active crawls to finish (max 60 seconds)
    wait_start = time.time()
    while (len(scheduler_state.active_crawls) > 0 and
           time.time() - wait_start < 60):
        logger.info(
            f"Waiting for {len(scheduler_state.active_crawls)} "
            f"active crawls to complete..."
        )
        await asyncio.sleep(2)

    _scheduler.shutdown(wait=False)
    scheduler_state.is_running = False
    logger.info("ATLAS scheduler stopped")


async def pause_scheduler():
    """Pauses crawling without stopping the scheduler"""
    scheduler_state.is_paused = True
    _scheduler.pause()
    logger.info("ATLAS scheduler paused")


async def resume_scheduler():
    """Resumes crawling after pause"""
    scheduler_state.is_paused = False
    _scheduler.resume()
    logger.info("ATLAS scheduler resumed")
