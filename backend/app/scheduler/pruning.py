"""
Dead job pruning — archives 404/closed job listings every 6 hours.
Spec: backend/app/scheduler/pruning.py (COMPANY DATA3, Section 6.3)
"""
import asyncio
import logging
import time

import httpx

logger = logging.getLogger(__name__)

PRUNING_BATCH_SIZE = 500
URL_CHECK_CONCURRENCY = asyncio.Semaphore(20)
URL_CHECK_TIMEOUT = 8.0

CLOSED_INDICATORS = [
    "this job is no longer available",
    "this position has been filled",
    "job listing has expired",
    "no longer accepting applications",
    "this posting has closed",
    "position is closed",
    "job has been filled",
    "this opening is no longer active",
    "applications are closed",
    "this role has been filled",
]


async def run_dead_job_pruning():
    """
    Validates active job URLs and archives dead listings.
    Runs every 6 hours via scheduler.
    """
    from app.convex_client.client import ConvexClient
    from app.scheduler.state import scheduler_state

    if scheduler_state.is_paused:
        return

    convex = ConvexClient()
    now = time.time()
    seven_days_ago = now - (7 * 24 * 60 * 60)

    logger.info("Starting dead job pruning")
    prune_start = time.time()

    # Step 1: Archive jobs past their close date
    expired_count = await _archive_expired_jobs(convex)

    # Step 2: Check URLs for older jobs
    jobs_to_check = await convex.query(
        "jobs:getOldActiveJobs",
        {
            "olderThanTimestamp": seven_days_ago,
            "limit": PRUNING_BATCH_SIZE,
        }
    )

    if not jobs_to_check:
        logger.info(
            f"Dead job pruning: {expired_count} expired jobs archived, "
            f"no URL checks needed"
        )
        return

    # Step 3: Check all URLs concurrently
    check_tasks = [_check_job_url(job) for job in jobs_to_check]
    results = await asyncio.gather(*check_tasks, return_exceptions=True)

    # Step 4: Collect dead job IDs
    dead_job_ids = []
    for result in results:
        if isinstance(result, dict) and result.get("dead"):
            dead_job_ids.append(result["jobId"])

    # Step 5: Archive dead jobs in batch
    url_archived_count = 0
    if dead_job_ids:
        archive_result = await convex.mutation(
            "jobs:archiveBatch",
            {
                "jobIds": dead_job_ids,
                "reason": "url_validation_failed",
            }
        )
        url_archived_count = archive_result.get("archived", 0)

        # Also deactivate related matches
        await convex.mutation(
            "job_matches:deactivateForJobIds",
            {"jobIds": dead_job_ids}
        )

    duration = time.time() - prune_start
    total_archived = expired_count + url_archived_count

    logger.info(
        f"Dead job pruning complete: {total_archived} archived "
        f"({expired_count} expired, {url_archived_count} dead URLs), "
        f"{duration:.1f}s"
    )


async def _archive_expired_jobs(convex) -> int:
    """
    Archives jobs where dateCloses is in the past.
    No HTTP check needed — date is definitive.
    """
    now = time.time()

    expired_jobs = await convex.query(
        "jobs:getExpiredJobs",
        {"beforeTimestamp": now, "limit": 200}
    )

    if not expired_jobs:
        return 0

    expired_ids = [j["_id"] for j in expired_jobs]

    result = await convex.mutation(
        "jobs:archiveBatch",
        {"jobIds": expired_ids, "reason": "date_closed_passed"}
    )

    return result.get("archived", 0)


async def _check_job_url(job: dict) -> dict:
    """
    Checks if a job URL is still valid.
    Returns {jobId, dead: bool}.
    Temporary errors (timeout, 5xx) do NOT mark a job dead.
    """
    job_id = str(job["_id"])
    url = job.get("url", "")

    if not url or not url.startswith("http"):
        return {"jobId": job_id, "dead": True}

    async with URL_CHECK_CONCURRENCY:
        try:
            async with httpx.AsyncClient(
                timeout=URL_CHECK_TIMEOUT,
                follow_redirects=True,
            ) as client:

                # HEAD request first — cheaper
                resp = await client.head(url)

                if resp.status_code == 404:
                    return {"jobId": job_id, "dead": True}

                if resp.status_code == 410:
                    # 410 Gone — definitely dead
                    return {"jobId": job_id, "dead": True}

                if resp.status_code >= 500:
                    # Server error — temporary, don't archive
                    return {"jobId": job_id, "dead": False}

                if resp.status_code == 200:
                    content_type = resp.headers.get("content-type", "")
                    if "text/html" in content_type:
                        get_resp = await client.get(url, timeout=URL_CHECK_TIMEOUT)
                        content_lower = get_resp.text[:5000].lower()
                        if any(
                            indicator in content_lower
                            for indicator in CLOSED_INDICATORS
                        ):
                            return {"jobId": job_id, "dead": True}

                return {"jobId": job_id, "dead": False}

        except httpx.TimeoutException:
            # Timeout = possibly down, not dead — don't archive
            return {"jobId": job_id, "dead": False}
        except Exception as e:
            logger.debug(f"URL check error for {url}: {e}")
            return {"jobId": job_id, "dead": False}
