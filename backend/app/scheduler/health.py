"""
Source health checker — pings all connectors and updates source_health table every 30 min.
Spec: backend/app/scheduler/health.py (COMPANY DATA3, Section 10.2)
"""
import asyncio
import logging
import time

logger = logging.getLogger(__name__)

HEALTH_CHECK_CONCURRENCY = asyncio.Semaphore(10)


async def run_health_checks():
    """
    Checks health of all connectors.
    Updates source_health table.
    Runs every 30 minutes.
    """
    from app.connectors.registry import CONNECTOR_CLASSES
    from app.convex_client.client import ConvexClient
    from app.scheduler.state import scheduler_state

    if scheduler_state.is_paused:
        return

    convex = ConvexClient()

    logger.info("Running source health checks")
    check_start = time.time()

    # Run all health checks concurrently
    tasks = []
    for name, cls in CONNECTOR_CLASSES.items():
        try:
            connector = cls()
            tasks.append(_check_connector_health(name, connector))
        except Exception as e:
            logger.error(f"Failed to instantiate connector {name}: {e}")

    results = await asyncio.gather(*tasks, return_exceptions=True)

    # Update Convex with health results
    health_updates = []
    for result in results:
        if isinstance(result, dict):
            health_updates.append(result)

    if health_updates:
        await convex.mutation(
            "source_health:batchUpdate",
            {"updates": health_updates}
        )

    duration = time.time() - check_start
    healthy = sum(
        1 for r in health_updates
        if isinstance(r, dict) and r.get("status") == "healthy"
    )

    logger.info(
        f"Health checks complete: "
        f"{healthy}/{len(CONNECTOR_CLASSES)} healthy, "
        f"{duration:.1f}s"
    )


async def _check_connector_health(name: str, connector) -> dict:
    """
    Checks one connector's health.
    Returns health record for database update.
    """
    async with HEALTH_CHECK_CONCURRENCY:
        try:
            health = await connector.health()
            return {
                "sourceId": name,
                "sourceType": "connector",
                "sourceName": name,
                "status": health.status,
                "responseTimeMs": health.avg_response_ms,
                "lastCheckedAt": time.time(),
                "lastSuccessAt": health.last_check if health.status == "healthy" else None,
                "consecutiveFailures": (
                    0 if health.status == "healthy" else 1
                ),
                "lastFailureMessage": health.last_error,
            }
        except Exception as e:
            return {
                "sourceId": name,
                "sourceType": "connector",
                "sourceName": name,
                "status": "down",
                "responseTimeMs": None,
                "lastCheckedAt": time.time(),
                "lastSuccessAt": None,
                "consecutiveFailures": 1,
                "lastFailureMessage": str(e),
            }

