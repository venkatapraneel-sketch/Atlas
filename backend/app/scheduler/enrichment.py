"""
Enrichment backfill job — runs LLM extraction on unenriched jobs every 2 hours.
Spec: backend/app/scheduler/enrichment.py (COMPANY DATA3, Section 4.6)
"""
import asyncio
import logging
import time

logger = logging.getLogger(__name__)

ENRICHMENT_BATCH_SIZE = 50
GROQ_RATE_LIMIT_DELAY = 0.5


def _build_embedding_text(
    title: str,
    intelligence,
    description: str,
) -> str:
    """
    Builds text for embedding generation.
    Title + required skills are weighted heavily by appearing first.
    """
    parts = [
        # Title repeated 3x for emphasis
        f"{title}. {title}. {title}.",
        "Required: " + ", ".join(intelligence.required_skills[:20])
        if intelligence.required_skills else "",
        "Technologies: " + ", ".join(intelligence.tech_stack[:20])
        if intelligence.tech_stack else "",
        " ".join(filter(None, [
            intelligence.domain,
            intelligence.seniority_level,
        ])),
        # First 500 words of description
        " ".join(description.split()[:500]),
    ]
    return " ".join(filter(None, parts))


async def run_enrichment_backfill():
    """
    Runs LLM extraction on unenriched jobs.
    Processes ENRICHMENT_BATCH_SIZE jobs per run.
    Called every 2 hours by scheduler.
    """
    from app.extraction.extractor import LLMExtractionService
    from app.embeddings.model import EmbeddingModel
    from app.convex_client.client import ConvexClient
    from app.scheduler.state import scheduler_state
    from app.config import settings

    if scheduler_state.is_paused:
        return

    convex = ConvexClient()
    extractor = LLMExtractionService(groq_api_key=settings.GROQ_API_KEY)

    logger.info("Starting enrichment backfill")
    backfill_start = time.time()

    unenriched_jobs = await convex.query(
        "jobs:getUnenrichedJobs",
        {
            "limit": ENRICHMENT_BATCH_SIZE,
            "minWordCount": 30,
        }
    )

    if not unenriched_jobs:
        logger.info("No unenriched jobs found")
        return

    logger.info(f"Enriching {len(unenriched_jobs)} jobs")

    enriched_count = 0
    failed_count = 0
    embedding_model = await EmbeddingModel.get_instance()

    for job in unenriched_jobs:
        if scheduler_state.is_paused:
            break

        try:
            # Get company name for context
            company = await convex.query(
                "company_registry:getByCanonicalId",
                {"canonicalId": job.get("companyCanonicalId", "")}
            )
            company_name = (
                company.get("displayName", "Unknown")
                if company else "Unknown"
            )

            # Run LLM extraction
            intelligence = await extractor.extract_job(
                job_id=str(job["_id"]),
                title=job["title"],
                company=company_name,
                description=job["descriptionRaw"],
            )

            if not intelligence:
                # Both LLM and deterministic failed
                await convex.mutation(
                    "jobs:markEnrichmentFailed",
                    {"jobId": job["_id"]}
                )
                failed_count += 1
                continue

            # Generate embedding
            embedding_text = _build_embedding_text(
                job["title"],
                intelligence,
                job["descriptionRaw"],
            )

            embedding = await embedding_model.encode(embedding_text)

            # Write to database
            await convex.mutation(
                "jobs:updateAfterEnrichment",
                {
                    "jobId": job["_id"],
                    "intelligence": intelligence.model_dump(),
                    "embedding": embedding if isinstance(embedding, list) else list(embedding),
                    "enrichedAt": time.time(),
                }
            )

            enriched_count += 1

        except Exception as e:
            logger.error(f"Enrichment failed for {job['_id']}: {e}")
            failed_count += 1

        finally:
            # Rate limit between Groq calls
            await asyncio.sleep(GROQ_RATE_LIMIT_DELAY)

    duration = time.time() - backfill_start
    logger.info(
        f"Enrichment backfill complete: "
        f"{enriched_count} enriched, "
        f"{failed_count} failed, "
        f"{duration:.1f}s"
    )
