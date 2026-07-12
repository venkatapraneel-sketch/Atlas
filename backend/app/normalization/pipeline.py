"""
Normalization pipeline — processes NormalizedJob objects through 6 stages before Convex insert.
Spec: backend/app/normalization/pipeline.py (COMPANY DATA3, Section 3.4)
"""
import asyncio
import logging
import re
import time
from dataclasses import dataclass
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

# Translation concurrency — prevents overwhelming translation API
TRANSLATION_SEMAPHORE = asyncio.Semaphore(5)

# Convex batch insert size
CONVEX_BATCH_SIZE = 100


@dataclass
class PipelineResult:
    inserted: int = 0
    updated: int = 0
    skipped: int = 0
    failed: int = 0
    translated: int = 0
    duration_ms: int = 0


class NormalizationPipeline:

    def __init__(self):
        from app.normalization.language import LanguageProcessor
        self.language_processor = LanguageProcessor(cache={})

    async def process_batch(
        self,
        jobs: list,
        source_company: dict,
    ) -> int:
        """
        Processes a batch of NormalizedJob objects through all pipeline stages.
        Returns count of jobs inserted to database.
        """
        if not jobs:
            return 0

        from app.convex_client.client import ConvexClient
        convex = ConvexClient()

        pipeline_start = time.time()
        result = PipelineResult()

        # ── Stage 1: Language Detection ──────────────────
        jobs = await self._detect_languages_batch(jobs)

        # ── Stage 2: Translation ─────────────────────────
        jobs, translated_count = await self._translate_batch(jobs)
        result.translated = translated_count

        # ── Stage 3: Text Normalization ──────────────────
        jobs = [self._normalize_text(job) for job in jobs]
        jobs = [j for j in jobs if j is not None]  # Remove malformed

        # ── Stage 4: Batch Deduplication ─────────────────
        new_jobs, existing_jobs = await self._deduplicate_batch(jobs, convex)

        # ── Stage 5: URL Sampling Validation ─────────────
        new_jobs = await self._validate_url_sample(new_jobs)

        # ── Stage 6: Batch Upsert ────────────────────────
        insert_result = await self._batch_upsert(new_jobs, existing_jobs, convex)

        result.inserted = insert_result["inserted"]
        result.updated = insert_result["updated"]
        result.skipped = len(existing_jobs)
        result.failed = insert_result["failed"]
        result.duration_ms = int((time.time() - pipeline_start) * 1000)

        logger.info(
            f"Pipeline batch complete: "
            f"{result.inserted} inserted, {result.updated} updated, "
            f"{result.skipped} skipped, {result.failed} failed, "
            f"{result.translated} translated, {result.duration_ms}ms"
        )

        return result.inserted

    async def _detect_languages_batch(self, jobs: list) -> list:
        """
        Detects language for all jobs where description_language is None.
        Runs concurrently for entire batch.
        """
        needs_detection = [
            j for j in jobs
            if j.description_language is None and j.description_raw
        ]

        if not needs_detection:
            return jobs

        loop = asyncio.get_event_loop()

        async def detect_one(job):
            lang = await loop.run_in_executor(
                None,
                self.language_processor.detect_language,
                f"{job.title} {job.description_raw[:500]}",
            )
            job.description_language = lang
            job.requires_translation = (
                self.language_processor.needs_translation(lang)
            )
            return job

        detected = await asyncio.gather(
            *[detect_one(job) for job in needs_detection],
            return_exceptions=True
        )

        detection_map = {}
        for result in detected:
            if not isinstance(result, Exception):
                detection_map[result.external_id] = result

        return [detection_map.get(j.external_id, j) for j in jobs]

    async def _translate_batch(self, jobs: list) -> tuple:
        """
        Translates jobs that require translation.
        Runs with concurrency limit to respect quota.
        """
        needs_translation = [
            j for j in jobs
            if (j.requires_translation and
                j.description_language and
                j.description_language != "en" and
                j.description_raw)
        ]

        if not needs_translation:
            return jobs, 0

        translated_count = 0

        async def translate_one(job):
            async with TRANSLATION_SEMAPHORE:
                translated, success = await self.language_processor.translate(
                    job.description_raw,
                    job.description_language,
                )
                if success:
                    job.description_raw = translated
                    job.requires_translation = False
                    return job, True
                return job, False

        results = await asyncio.gather(
            *[translate_one(j) for j in needs_translation],
            return_exceptions=True
        )

        translation_map = {}
        for result in results:
            if isinstance(result, tuple):
                job, success = result
                translation_map[job.external_id] = job
                if success:
                    translated_count += 1

        final_jobs = [translation_map.get(j.external_id, j) for j in jobs]
        return final_jobs, translated_count

    def _normalize_text(self, job) -> Optional[object]:
        """
        Cleans text fields.
        Returns None if job is malformed beyond repair.
        """
        try:
            # Clean title
            job.title = self._clean_text(job.title)
            if not job.title or len(job.title) < 3:
                logger.debug(f"Skipping job with invalid title: {job.external_id}")
                return None

            # Clean description
            if job.description_raw:
                job.description_raw = self._clean_text(job.description_raw)
                job.description_word_count = len(job.description_raw.split())
                job.has_full_description = job.description_word_count >= 30

            # Clean location — cap at 500 chars
            if job.location_raw:
                job.location_raw = self._clean_text(job.location_raw)[:500]

            # Validate URL
            if not job.url or not job.url.startswith("http"):
                logger.debug(f"Job {job.external_id} has invalid URL")
                return None

            return job

        except Exception as e:
            logger.error(f"Text normalization failed for {job.external_id}: {e}")
            return None

    def _clean_text(self, text: str) -> str:
        if not text:
            return ""

        # Remove null bytes
        text = text.replace("\x00", "")

        # Remove control characters except newline, tab, carriage return
        text = re.sub(r'[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]', '', text)

        # Normalize whitespace
        text = re.sub(r'[ \t]+', ' ', text)
        text = re.sub(r'\n{3,}', '\n\n', text)
        text = text.strip()

        # Truncate at 10,000 words
        words = text.split()
        if len(words) > 10000:
            text = ' '.join(words[:10000])
            logger.debug("Truncated description at 10k words")

        return text

    async def _deduplicate_batch(self, jobs: list, convex) -> tuple:
        """
        Checks which jobs already exist in database.
        ONE query for entire batch — never one per job.
        Returns (new_jobs, existing_jobs).
        """
        if not jobs:
            return [], []

        external_ids = [j.external_id for j in jobs]

        existing_ids_result = await convex.query(
            "jobs:checkExternalIdsBatch",
            {"externalIds": external_ids}
        )

        existing_ids = set(
            existing_ids_result.get("existingIds", [])
            if existing_ids_result else []
        )

        new_jobs = [j for j in jobs if j.external_id not in existing_ids]
        existing_jobs = [j for j in jobs if j.external_id in existing_ids]

        return new_jobs, existing_jobs

    async def _validate_url_sample(self, jobs: list) -> list:
        """
        Validates a 10% sample of URLs.
        Full validation happens in dead job pruning.
        """
        if not jobs:
            return jobs

        sample_count = min(max(1, len(jobs) // 10), 5)
        sample_indices = set(
            range(0, len(jobs), max(1, len(jobs) // sample_count))
        )

        async def check_url(idx: int, job):
            try:
                async with httpx.AsyncClient(timeout=5.0) as client:
                    resp = await client.head(job.url, follow_redirects=True)
                    if resp.status_code == 404:
                        job.url_status = "dead"
            except Exception:
                pass  # On timeout or error, assume URL is fine
            return job

        tasks = [check_url(i, jobs[i]) for i in sample_indices if i < len(jobs)]
        await asyncio.gather(*tasks, return_exceptions=True)

        return jobs

    async def _batch_upsert(
        self,
        new_jobs: list,
        existing_jobs: list,
        convex,
    ) -> dict:
        """
        Inserts new jobs and updates changed existing jobs.
        Processes in batches of 100 to prevent timeout.
        """
        inserted = 0
        updated = 0
        failed = 0

        # Insert new jobs in batches of 100
        for i in range(0, len(new_jobs), CONVEX_BATCH_SIZE):
            batch = new_jobs[i:i + CONVEX_BATCH_SIZE]
            batch_records = [self._job_to_convex_record(job) for job in batch]

            try:
                result = await convex.mutation(
                    "jobs:batchInsert",
                    {"jobs": batch_records}
                )
                inserted += result.get("inserted", 0) if result else 0
                failed += result.get("failed", 0) if result else 0
            except Exception as e:
                logger.error(f"Batch insert failed: {e}")
                failed += len(batch)

        # Update active status on existing jobs
        jobs_to_update = existing_jobs  # Always refresh active status

        for i in range(0, len(jobs_to_update), CONVEX_BATCH_SIZE):
            batch = jobs_to_update[i:i + CONVEX_BATCH_SIZE]
            batch_records = [self._job_to_update_record(job) for job in batch]

            try:
                result = await convex.mutation(
                    "jobs:batchUpdate",
                    {"jobs": batch_records}
                )
                updated += result.get("updated", 0) if result else 0
            except Exception as e:
                logger.error(f"Batch update failed: {e}")

        return {"inserted": inserted, "updated": updated, "failed": failed}

    def _job_to_convex_record(self, job) -> dict:
        """Converts NormalizedJob to Convex insert record."""
        salary_obj = None
        if job.salary_min is not None or job.salary_max is not None:
            salary_obj = {
                "min": job.salary_min,
                "max": job.salary_max,
                "currency": job.salary_currency or "USD",
                "interval": "year"
            }

        return {
            "externalId": job.external_id,
            "source": job.source,
            "title": job.title,
            "company": job.company_canonical_id,
            "location": job.location_raw or "Remote",
            "url": job.url,
            "active": True,
            "descriptionRaw": job.description_raw or "",
            "atsPlatform": job.source.split("/")[-1] if "/" in job.source else "other",
            "atsSlug": "",
            "atsConfidence": 1.0,
            "datePosted": job.date_posted or time.time(),
            "remoteStatus": "remote" if job.is_remote else "onsite",
            "employmentType": job.employment_type or "full_time",
            "requiredSkills": [],
            "preferredSkills": [],
            "experienceYearsRequired": 0,
            "educationRequired": "any",
            "sponsorsVisa": False,
            "salary": salary_obj,
        }

    def _job_to_update_record(self, job) -> dict:
        """Minimal update record for existing jobs."""
        return {
            "externalId": job.external_id,
            "active": True,
            "dateCloses": job.date_closes,
            "updatedAt": time.time(),
        }

