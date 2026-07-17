"""
ATLAS Data Layer Migration: Reconciliation & Audit Script
Validates parity between Convex and Supabase tables, identifying
records that are missing or have mismatched states (drift).
Entity migration sequence path: Applications -> Jobs -> Resumes -> Matches.
"""
import logging
from typing import Dict, List, Any

from app.utils.supabase import query_supabase

logger = logging.getLogger("atlas.migration.reconciliation")

class ReconciliationEngine:
    def __init__(self):
        pass

    async def reconcile_applications(self, convex_apps: List[Dict[str, Any]]) -> Dict[str, Any]:
        """
        Validates applications parity.
        Checks:
        1. Missing applications in Supabase.
        2. Status drift (e.g., 'applied' in Supabase but 'interview' in Convex).
        """
        report = {
            "entity": "applications",
            "total_convex": len(convex_apps),
            "missing_in_supabase": [],
            "mismatched_status": [],
            "in_sync": 0
        }

        # Query all supabase applications
        try:
            sb_apps = await query_supabase("applications")
            sb_map = {item["id"]: item for item in sb_apps}
        except Exception as e:
            logger.error(f"Failed to query Supabase applications: {e}")
            return {"error": str(e)}

        for c_app in convex_apps:
            app_id = c_app.get("id")
            if not app_id:
                continue
            
            if app_id not in sb_map:
                report["missing_in_supabase"].append({
                    "id": app_id,
                    "user_id": c_app.get("user_id"),
                    "job_id": c_app.get("job_id"),
                    "reason": "Missing record"
                })
            else:
                sb_app = sb_map[app_id]
                c_status = c_app.get("status")
                sb_status = sb_app.get("status")
                if c_status != sb_status:
                    report["mismatched_status"].append({
                        "id": app_id,
                        "convex_status": c_status,
                        "supabase_status": sb_status
                    })
                else:
                    report["in_sync"] += 1

        return report

    async def reconcile_jobs(self, convex_jobs: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Validates jobs parity between Convex and Supabase."""
        report = {
            "entity": "jobs",
            "total_convex": len(convex_jobs),
            "missing_in_supabase": [],
            "in_sync": 0
        }

        try:
            sb_jobs = await query_supabase("jobs")
            sb_ids = {j["id"] for j in sb_jobs}
        except Exception as e:
            logger.error(f"Failed to query Supabase jobs: {e}")
            return {"error": str(e)}

        for c_job in convex_jobs:
            job_id = c_job.get("id")
            if job_id not in sb_ids:
                report["missing_in_supabase"].append(job_id)
            else:
                report["in_sync"] += 1

        return report

    async def reconcile_resumes(self, convex_resumes: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Validates candidate_profiles parity between Convex and Supabase."""
        report = {
            "entity": "resumes/candidate_profiles",
            "total_convex": len(convex_resumes),
            "missing_in_supabase": [],
            "in_sync": 0
        }

        try:
            sb_profiles = await query_supabase("candidate_profiles")
            sb_ids = {p.get("id") or p.get("user_id") for p in sb_profiles}
        except Exception as e:
            logger.error(f"Failed to query Supabase profiles: {e}")
            return {"error": str(e)}

        for c_res in convex_resumes:
            c_id = c_res.get("id") or c_res.get("user_id")
            if c_id not in sb_ids:
                report["missing_in_supabase"].append(c_id)
            else:
                report["in_sync"] += 1

        return report

    async def reconcile_matches(self, convex_matches: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Validates job compatibility matches parity between Convex and Supabase."""
        report = {
            "entity": "matches",
            "total_convex": len(convex_matches),
            "missing_in_supabase": [],
            "in_sync": 0
        }

        try:
            sb_matches = await query_supabase("job_matches")
            sb_ids = {m["id"] for m in sb_matches}
        except Exception as e:
            logger.error(f"Failed to query Supabase matches: {e}")
            return {"error": str(e)}

        for c_m in convex_matches:
            m_id = c_m.get("id")
            if m_id not in sb_ids:
                report["missing_in_supabase"].append(m_id)
            else:
                report["in_sync"] += 1

        return report
