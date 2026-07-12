"""
Discovery queue processor — validates candidates and promotes to registry every 15 min.
Spec: backend/app/scheduler/discovery.py (COMPANY DATA3, Section 7.3)
"""
import asyncio
import logging
import time

logger = logging.getLogger(__name__)

DISCOVERY_BATCH_SIZE = 20
MIN_CONFIDENCE_FOR_AUTO_PROMOTE = 0.5


async def run_discovery_processing():
    """
    Processes discovery queue entries.
    Validates candidates and promotes to registry.
    Runs every 15 minutes via scheduler.
    """
    from app.discovery.ats_detector import ATSDetector
    from app.convex_client.client import ConvexClient
    from app.scheduler.state import scheduler_state

    if scheduler_state.is_paused:
        return

    convex = ConvexClient()
    ats_detector = ATSDetector()

    logger.info("Starting discovery queue processing")
    process_start = time.time()

    pending = await convex.query(
        "discovery_queue:getPending",
        {"limit": DISCOVERY_BATCH_SIZE}
    )

    if not pending:
        return

    logger.info(f"Processing {len(pending)} discovery queue entries")

    promoted = 0
    rejected = 0
    pending_review = 0

    for entry in pending:
        try:
            result = await _process_entry(entry, convex, ats_detector)
            if result == "promoted":
                promoted += 1
            elif result == "rejected":
                rejected += 1
            elif result == "pending_review":
                pending_review += 1
        except Exception as e:
            logger.error(
                f"Discovery processing failed for "
                f"{entry.get('candidateName')}: {e}"
            )

        # Brief delay between validations
        await asyncio.sleep(0.5)

    duration = time.time() - process_start
    logger.info(
        f"Discovery processing complete: "
        f"{promoted} promoted, {rejected} rejected, "
        f"{pending_review} pending review, {duration:.1f}s"
    )


async def _process_entry(entry: dict, convex, ats_detector) -> str:
    """
    Processes one discovery queue entry.
    Returns "promoted", "rejected", or "pending_review".
    """
    entry_id = entry["_id"]
    website = entry.get("candidateWebsite", "")
    name = entry.get("candidateName", "")
    attempt_count = entry.get("attemptCount", 0)

    # Check max attempts
    if attempt_count >= 3:
        await convex.mutation(
            "discovery_queue:updateStatus",
            {
                "entryId": entry_id,
                "status": "rejected",
                "rejectionReason": "validation_failed_3x",
                "processedAt": time.time(),
            }
        )
        return "rejected"

    # Mark as validating
    await convex.mutation(
        "discovery_queue:updateStatus",
        {
            "entryId": entry_id,
            "status": "validating",
            "attemptCount": attempt_count + 1,
        }
    )

    # Run ATS detection
    detection = await ats_detector.detect(website, name)

    validation_result = {
        "websiteAccessible": detection.confidence > 0,
        "careersPageFound": detection.ats_url is not None,
        "careersPageUrl": detection.ats_url,
        "robotsTxtAllows": True,
        "detectedAts": detection.platform,
        "atsSlug": detection.slug,
        "atsConfidence": detection.confidence,
        "jobCount": getattr(detection, "job_count", 0),
        "validatedAt": time.time(),
        "errorMessage": getattr(detection, "error", None),
    }

    # Determine outcome
    if detection.platform == "unknown":
        if attempt_count < 2:
            await convex.mutation(
                "discovery_queue:updateStatus",
                {
                    "entryId": entry_id,
                    "status": "pending",
                    "validationResult": validation_result,
                }
            )
            return "pending_review"
        else:
            await convex.mutation(
                "discovery_queue:updateStatus",
                {
                    "entryId": entry_id,
                    "status": "rejected",
                    "rejectionReason": "no_ats_detected",
                    "validationResult": validation_result,
                    "processedAt": time.time(),
                }
            )
            return "rejected"

    if detection.confidence < MIN_CONFIDENCE_FOR_AUTO_PROMOTE:
        await convex.mutation(
            "discovery_queue:updateStatus",
            {
                "entryId": entry_id,
                "status": "pending_review",
                "validationResult": validation_result,
            }
        )
        return "pending_review"

    # High confidence — auto-promote to registry
    ats_connection = {
        "platform": detection.platform,
        "slug": detection.slug,
        "baseUrl": detection.ats_url,
        "region": entry.get("candidateCountry", "global"),
        "isActive": True,
        "confidence": detection.confidence,
        "lastVerifiedAt": time.time(),
        "lastJobFetchAt": None,
        "lastJobCount": getattr(detection, "job_count", 0),
        "consecutiveFailures": 0,
        "addedAt": time.time(),
        "addedBy": "discovery_engine",
    }

    await convex.mutation(
        "company_registry:promoteFromDiscovery",
        {
            "discoveryId": entry_id,
            "validatedData": {
                "canonicalName": entry.get("candidateName", ""),
                "website": website,
                "atsConnections": [ats_connection],
                "industry": entry.get("candidateIndustry", []),
                "companySize": "unknown",
                "headquartersCountry": entry.get("candidateCountry", "unknown"),
                "discoverySource": entry.get("source", "unknown"),
            }
        }
    )

    logger.info(
        f"Promoted {name} to registry "
        f"({detection.platform}/{detection.slug}, "
        f"confidence={detection.confidence:.2f})"
    )

    return "promoted"
