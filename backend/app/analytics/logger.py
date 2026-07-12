"""
Analytics event logger — fire-and-forget pipeline event recording.
Spec: backend/app/analytics/logger.py (COMPANY DATA3, Section 11.2)
"""
import asyncio
import logging
import time
from typing import Optional

logger = logging.getLogger(__name__)


class AnalyticsLogger:
    """
    Logs pipeline events to Convex analytics tables.
    All methods are fire-and-forget — never block the main pipeline.
    """

    def __init__(self):
        # Import lazily to avoid circular imports
        self._convex = None

    def _get_convex(self):
        if self._convex is None:
            from app.convex_client.client import ConvexClient
            self._convex = ConvexClient()
        return self._convex

    def _fire_and_forget(self, coro):
        """
        Schedules a coroutine without awaiting it.
        Errors are caught and logged but never propagated.
        """
        async def safe_run():
            try:
                await coro
            except Exception as e:
                logger.debug(f"Analytics log failed: {e}")

        asyncio.create_task(safe_run())

    def log_crawl_event(
        self,
        cycle_id: str,
        canonical_id: str,
        company_name: str,
        jobs_inserted: int,
        duration_ms: int,
    ):
        """Logs one company crawl result"""
        self._fire_and_forget(
            self._get_convex().mutation(
                "analytics:logCrawlEvent",
                {
                    "cycleId": cycle_id,
                    "canonicalId": canonical_id,
                    "companyName": company_name,
                    "jobsInserted": jobs_inserted,
                    "durationMs": duration_ms,
                    "occurredAt": time.time(),
                }
            )
        )

    def log_enrichment_event(
        self,
        job_id: str,
        success: bool,
        method: str,
        duration_ms: int,
    ):
        """Logs one job enrichment result"""
        self._fire_and_forget(
            self._get_convex().mutation(
                "analytics:logEnrichmentEvent",
                {
                    "jobId": job_id,
                    "success": success,
                    "method": method,  # "llm" or "deterministic"
                    "durationMs": duration_ms,
                    "occurredAt": time.time(),
                }
            )
        )

    def log_discovery_event(
        self,
        company_name: str,
        discovery_source: str,
        outcome: str,
        detected_ats: Optional[str] = None,
    ):
        """Logs one discovery queue outcome"""
        self._fire_and_forget(
            self._get_convex().mutation(
                "analytics:logDiscoveryEvent",
                {
                    "companyName": company_name,
                    "discoverySource": discovery_source,
                    "outcome": outcome,  # "promoted" | "rejected" | "pending_review"
                    "detectedAts": detected_ats,
                    "occurredAt": time.time(),
                }
            )
        )

    def log_pruning_event(
        self,
        jobs_archived: int,
        reason: str,
        duration_ms: int,
    ):
        """Logs one pruning run"""
        self._fire_and_forget(
            self._get_convex().mutation(
                "analytics:logPruningEvent",
                {
                    "jobsArchived": jobs_archived,
                    "reason": reason,
                    "durationMs": duration_ms,
                    "occurredAt": time.time(),
                }
            )
        )
