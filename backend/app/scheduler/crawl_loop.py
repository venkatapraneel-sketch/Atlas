"""
Crawl loop — core execution function that processes companies due for crawling.
Spec: backend/app/scheduler/crawl_loop.py (COMPANY DATA3, Section 2.3)
"""
import asyncio
import logging
import time
import uuid

logger = logging.getLogger(__name__)

# Maximum concurrent company crawls per batch
BATCH_CONCURRENCY_LIMIT = 20
BATCH_SIZE = 50


async def run_crawl_cycle():
    """
    Main crawl cycle function.
    Runs every 5 minutes via APScheduler.
    Processes all companies due for crawling in batches of 50.
    """
    from app.scheduler.state import scheduler_state
    from app.convex_client.client import ConvexClient
    from app.normalization.pipeline import NormalizationPipeline
    from app.analytics.logger import AnalyticsLogger

    if scheduler_state.is_paused:
        logger.info("Crawl cycle skipped — scheduler paused")
        return

    convex = ConvexClient()
    normalization = NormalizationPipeline()
    analytics = AnalyticsLogger()
    batch_semaphore = asyncio.Semaphore(BATCH_CONCURRENCY_LIMIT)

    cycle_id = f"cycle_{uuid.uuid4().hex[:12]}"
    cycle_start = time.time()

    scheduler_state.current_cycle_id = cycle_id
    scheduler_state.current_cycle_started_at = cycle_start
    scheduler_state.current_cycle_companies_queued = 0
    scheduler_state.current_cycle_companies_processed = 0
    scheduler_state.current_cycle_jobs_inserted = 0
    scheduler_state.current_cycle_errors = 0

    # Create ingestion run record
    run_id = await convex.mutation(
        "ingestion_runs:createRun",
        {
            "cycleId": cycle_id,
            "startedAt": cycle_start,
            "status": "running",
        }
    )

    logger.info(f"Crawl cycle {cycle_id} started")

    total_companies_processed = 0
    total_jobs_inserted = 0
    total_errors = 0
    cursor = None

    try:
        while True:
            # Check pause flag each batch
            if scheduler_state.is_paused:
                logger.info(
                    f"Cycle {cycle_id} paused mid-execution "
                    f"after {total_companies_processed} companies"
                )
                break

            # Load next batch of due companies
            batch_result = await convex.query(
                "company_registry:getDueCrawlsBatch",
                {
                    "limit": BATCH_SIZE,
                    "cursor": cursor,
                    "now": time.time(),
                }
            )

            companies = batch_result.get("companies", []) if batch_result else []
            next_cursor = batch_result.get("nextCursor") if batch_result else None

            if not companies:
                break

            scheduler_state.current_cycle_companies_queued += len(companies)

            # Process batch concurrently — skip already-active crawls
            eligible = [
                company for company in companies
                if not scheduler_state.is_company_being_crawled(
                    company["canonicalId"]
                )
            ]

            batch_results = await asyncio.gather(
                *[
                    _crawl_company_safe(
                        company, cycle_id,
                        convex, normalization, analytics,
                        batch_semaphore, scheduler_state
                    )
                    for company in eligible
                ],
                return_exceptions=True
            )

            for result in batch_results:
                if isinstance(result, Exception):
                    total_errors += 1
                    scheduler_state.current_cycle_errors += 1
                elif isinstance(result, dict):
                    total_companies_processed += 1
                    total_jobs_inserted += result.get("jobsInserted", 0)
                    scheduler_state.current_cycle_companies_processed += 1
                    scheduler_state.current_cycle_jobs_inserted += result.get("jobsInserted", 0)
                    if result.get("error"):
                        total_errors += 1

            cursor = next_cursor
            if not cursor:
                break

    except Exception as e:
        logger.error(f"Crawl cycle {cycle_id} fatal error: {e}")
        total_errors += 1

    finally:
        cycle_duration = time.time() - cycle_start

        await convex.mutation(
            "ingestion_runs:completeRun",
            {
                "runId": run_id,
                "status": "completed",
                "companiesProcessed": total_companies_processed,
                "jobsInserted": total_jobs_inserted,
                "errors": total_errors,
                "durationMs": int(cycle_duration * 1000),
                "completedAt": time.time(),
            }
        )

        scheduler_state.total_crawls_completed += 1
        scheduler_state.total_jobs_inserted += total_jobs_inserted
        scheduler_state.total_errors += total_errors

        logger.info(
            f"Crawl cycle {cycle_id} completed: "
            f"{total_companies_processed} companies, "
            f"{total_jobs_inserted} jobs, "
            f"{total_errors} errors, "
            f"{cycle_duration:.1f}s"
        )


async def _crawl_company_safe(
    company: dict,
    cycle_id: str,
    convex,
    normalization,
    analytics,
    semaphore: asyncio.Semaphore,
    scheduler_state,
) -> dict:
    """
    Crawls one company safely.
    Returns result dict on success or failure.
    Never raises — all exceptions caught internally.
    """
    canonical_id = company["canonicalId"]
    company_name = company.get("canonicalName", canonical_id)
    crawl_start = time.time()

    await scheduler_state.mark_crawl_started(canonical_id)

    try:
        result = await _crawl_company(
            company, cycle_id,
            convex, normalization, analytics, semaphore
        )
        return result
    except Exception as e:
        logger.error(
            f"Unexpected error crawling {company_name}: {e}",
            exc_info=True,
        )

        await convex.mutation(
            "company_registry:recordCrawlResult",
            {
                "canonicalId": canonical_id,
                "success": False,
                "jobsFound": 0,
                "durationMs": int((time.time() - crawl_start) * 1000),
                "errorMessage": str(e),
            }
        )

        return {
            "canonicalId": canonical_id,
            "jobsInserted": 0,
            "error": str(e),
        }
    finally:
        await scheduler_state.mark_crawl_finished(canonical_id)


async def _crawl_company(
    company: dict,
    cycle_id: str,
    convex,
    normalization,
    analytics,
    semaphore: asyncio.Semaphore,
) -> dict:
    """
    Core crawl logic for one company.
    Dispatches to correct connector(s), feeds results to normalization pipeline.
    """

    canonical_id = company["canonicalId"]
    company_name = company.get("canonicalName", canonical_id)
    crawl_start = time.time()

    async with semaphore:
        # 100ms buffer between companies — reduces burst load on external APIs
        await asyncio.sleep(0.1)

        ats_connections = company.get("atsConnections", [])
        active_connections = [
            conn for conn in ats_connections
            if conn.get("isActive", True)
        ]

        if not active_connections:
            logger.warning(f"No active ATS connections for {company_name}")
            return {
                "canonicalId": canonical_id,
                "jobsInserted": 0,
                "error": "no_active_connections",
            }

        all_normalized_jobs = []

        for ats_connection in active_connections:
            platform = ats_connection.get("platform")
            from app.connectors.registry import get_connector
            connector = get_connector(platform)

            if not connector:
                logger.warning(f"No connector for platform: {platform}")
                continue

            try:
                # Call the correct method on the connector
                slug = ats_connection.get("slug") or company.get("atsSlug") or ""
                raw_jobs = await connector.discover_jobs(slug)
                
                from app.connectors.base import NormalizedJob
                for raw_job in raw_jobs:
                    norm_dict = connector.normalize(raw_job)
                    normalized_job = NormalizedJob.from_dict(norm_dict, company_canonical_id=canonical_id)
                    all_normalized_jobs.append(normalized_job)
            except Exception as e:
                logger.error(
                    f"Connector {platform} failed for {company_name}: {e}"
                )
                # Continue to next ATS connection — don't fail entire company


        # Feed to normalization pipeline
        jobs_inserted = 0
        if all_normalized_jobs:
            jobs_inserted = await normalization.process_batch(
                all_normalized_jobs,
                source_company=company,
            )

        crawl_duration_ms = int((time.time() - crawl_start) * 1000)

        # Update registry with crawl result
        await convex.mutation(
            "company_registry:recordCrawlResult",
            {
                "canonicalId": canonical_id,
                "success": True,
                "jobsFound": jobs_inserted,
                "durationMs": crawl_duration_ms,
                "errorMessage": None,
            }
        )

        # Log analytics event
        analytics.log_crawl_event(
            cycle_id=cycle_id,
            canonical_id=canonical_id,
            company_name=company_name,
            jobs_inserted=jobs_inserted,
            duration_ms=crawl_duration_ms,
        )

        return {
            "canonicalId": canonical_id,
            "jobsInserted": jobs_inserted,
            "durationMs": crawl_duration_ms,
        }
