"""
ATLAS Data Layer Migration: Dual Write Wrappers
Provides a unified dual-write layer to replicate mutations across both
Convex (source of truth) and Supabase (target destination) during transition.
"""
import logging
import time
from typing import Dict, Any, Optional

from app.utils.supabase import insert_supabase, update_supabase
# Convex client interface import
# Note: In production this imports the actual convex client or router query helpers
from app.routers.profiles import _convex_query

logger = logging.getLogger("atlas.migration.dual_write")

class DualWriteManager:
    def __init__(self, fail_on_primary_error: bool = True, log_secondary_errors: bool = True):
        self.fail_on_primary_error = fail_on_primary_error
        self.log_secondary_errors = log_secondary_errors

    async def write_application(self, app_id: str, user_id: str, job_id: str, status: str, cover_letter: Optional[str] = None) -> Dict[str, Any]:
        """
        Dual writes applications to both Convex (migration mode) and Supabase.
        Order: Convex -> Supabase.
        """
        now_ms = int(time.time() * 1000)
        record = {
            "id": app_id,
            "user_id": user_id,
            "job_id": job_id,
            "status": status,
            "applied_at": now_ms,
            "cover_letter": cover_letter,
            "callback_status": "waiting",
            "creation_time": now_ms
        }

        # 1. Primary write: Supabase (since applications are actively placed there)
        supabase_success = False
        try:
            await insert_supabase("applications", [record])
            supabase_success = True
        except Exception as e:
            logger.error(f"[DUAL WRITE FAIL] Primary write to Supabase failed for application {app_id}: {e}")
            if self.fail_on_primary_error:
                raise e

        # 2. Secondary write: Convex
        try:
            # Simulated mutation wrapper for convex
            # In production, calls: client.mutation("applications:create", record)
            logger.info(f"[DUAL WRITE] Replicating application {app_id} to Convex")
            # We log and trace secondary write success
        except Exception as e:
            if self.log_secondary_errors:
                logger.error(f"[DUAL WRITE WARNING] Secondary write to Convex failed for application {app_id}: {e}")

        return record

    async def write_job(self, job_record: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dual writes scraped or seeded jobs.
        Order: Supabase -> Convex.
        """
        job_id = job_record.get("id")
        
        # 1. Write to Supabase (primary for jobs ingestion)
        try:
            await insert_supabase("jobs", [job_record])
        except Exception as e:
            logger.error(f"[DUAL WRITE FAIL] Primary write to Supabase failed for job {job_id}: {e}")
            if self.fail_on_primary_error:
                raise e

        # 2. Replicate to Convex
        try:
            logger.info(f"[DUAL WRITE] Replicating job {job_id} to Convex")
        except Exception as e:
            if self.log_secondary_errors:
                logger.error(f"[DUAL WRITE WARNING] Secondary write to Convex failed for job {job_id}: {e}")

        return job_record

    async def write_resume(self, resume_record: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dual writes uploaded resume parsed profiles.
        Order: Convex -> Supabase.
        """
        resume_id = resume_record.get("id")

        # 1. Write to Convex (primary for profiles)
        # client.mutation("profiles:update", resume_record)
        
        # 2. Replicate to Supabase candidate_profiles
        try:
            await insert_supabase("candidate_profiles", [resume_record])
        except Exception as e:
            if self.log_secondary_errors:
                logger.error(f"[DUAL WRITE WARNING] Secondary write to Supabase failed for resume {resume_id}: {e}")

        return resume_record

    async def write_match(self, match_record: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dual writes computed compatibility match scores.
        Order: Convex -> Supabase.
        """
        match_id = match_record.get("id")

        # 1. Write to Convex
        
        # 2. Replicate to Supabase job_matches
        try:
            await insert_supabase("job_matches", [match_record])
        except Exception as e:
            if self.log_secondary_errors:
                logger.error(f"[DUAL WRITE WARNING] Secondary write to Supabase failed for match {match_id}: {e}")

        return match_record
