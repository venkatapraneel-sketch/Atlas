"""
Convex HTTP client redirected to Supabase PostgREST client.
This makes the entire backend run purely on Supabase, completely removing Convex.
"""
import asyncio
import logging
import time
from typing import Any, Optional

logger = logging.getLogger(__name__)


class ConvexClient:
    """
    Shimmed ConvexClient that translates all query and mutation paths to Supabase PostgREST.
    """

    _instance: Optional["ConvexClient"] = None

    @classmethod
    async def initialize(cls):
        """
        Initializes the shimmed client.
        """
        cls._instance = cls()
        logger.info("Shimmed ConvexClient initialized to redirect to Supabase")

    @classmethod
    async def close(cls):
        pass

    async def query(
        self,
        function_name: str,
        args: dict = None,
        max_retries: int = 2,
    ) -> Any:
        """
        Translates a Convex query to Supabase.
        """
        return await self._call("query", function_name, args or {})

    async def mutation(
        self,
        function_name: str,
        args: dict,
        max_retries: int = 3,
    ) -> Any:
        """
        Translates a Convex mutation to Supabase.
        """
        return await self._call("mutation", function_name, args)

    async def _call(self, call_type: str, path: str, args: dict) -> Any:
        from app.utils.supabase import query_supabase, insert_supabase, update_supabase, delete_supabase
        import json as _json
        import uuid as _uuid
        
        logger.info(f"[ShimmedConvexClient] {call_type} path={path} args={list(args.keys())}")
        
        # 1. jobs:getUnenrichedJobs
        if path == "jobs:getUnenrichedJobs":
            limit = args.get("limit", 50)
            min_word_count = args.get("minWordCount", 30)
            jobs = await query_supabase("jobs", {"active": "eq.true", "limit": "1000"})
            
            unenriched = []
            for j in jobs:
                is_enriched = j.get("enriched")
                has_embedding = j.get("embedding") is not None
                if not is_enriched and not has_embedding:
                    desc = j.get("description") or ""
                    words = desc.split()
                    if len(words) >= min_word_count:
                        unenriched.append({
                            "_id": j["id"],
                            "title": j["title"],
                            "companyCanonicalId": j.get("company_id"),
                            "descriptionRaw": desc
                        })
                        if len(unenriched) >= limit:
                            break
            return unenriched

        # 2. company_registry:getByCanonicalId
        elif path == "company_registry:getByCanonicalId":
            cid = args.get("canonicalId")
            rows = await query_supabase("companies", {"id": f"eq.{cid}"})
            if rows:
                c = rows[0]
                return {
                    "id": c["id"],
                    "displayName": c["name"],
                    "website": c.get("website")
                }
            return None

        # 3. jobs:markEnrichmentFailed
        elif path == "jobs:markEnrichmentFailed":
            jid = args.get("jobId")
            await update_supabase("jobs", {
                "enriched": False,
                "enrichment_failed": True,
                "updated_at": int(time.time() * 1000)
            }, {"id": f"eq.{jid}"})
            return True

        # 4. jobs:updateAfterEnrichment
        elif path == "jobs:updateAfterEnrichment":
            jid = args.get("jobId")
            intel = args.get("intelligence") or {}
            emb = args.get("embedding")
            
            job_record = {
                "enriched": True,
                "enrichment_failed": False,
                "required_skills": intel.get("required_skills") or [],
                "preferred_skills": intel.get("preferred_skills") or [],
                "experience_level": intel.get("seniority_level"),
                "experience_years_required": intel.get("experience_years_min"),
                "education_required": intel.get("education_required"),
                "remote_status": intel.get("remote_policy"),
                "sponsors_visa": intel.get("visa_sponsorship"),
                "employment_type": intel.get("employment_type"),
                "embedding": emb,
                "updated_at": int(time.time() * 1000)
            }
            await update_supabase("jobs", job_record, {"id": f"eq.{jid}"})
            
            now_ms = int(time.time() * 1000)
            formatted_intel = {
                "id": f"job_intel_{jid[:12]}",
                "job_id": jid,
                "required_skills": (intel.get("required_skills") or []),
                "preferred_skills": (intel.get("preferred_skills") or []),
                "education_requirements": {
                    "degreeRequired": intel.get("education_required") or "any",
                    "fieldOfStudy": [],
                    "details": ""
                },
                "experience_requirements": {
                    "minYears": intel.get("experience_years_min") or 0,
                    "seniorityRequired": intel.get("seniority_level") or "any",
                    "details": ""
                },
                "legal_requirements": {
                    "workAuthorizationRequired": "any",
                    "sponsorshipAvailable": intel.get("visa_sponsorship") or False
                },
                "remote_policy": intel.get("remote_policy") or "onsite",
                "responsibilities": [],
                "created_at": now_ms,
                "creation_time": now_ms,
                "updated_at": now_ms
            }
            
            existing = await query_supabase("job_intelligence", {"job_id": f"eq.{jid}"})
            if existing:
                await update_supabase("job_intelligence", formatted_intel, {"job_id": f"eq.{jid}"})
            else:
                await insert_supabase("job_intelligence", [formatted_intel])
            return True

        # 5. jobs:getExpiredJobs
        elif path == "jobs:getExpiredJobs":
            return []

        # 6. jobs:getOldActiveJobs
        elif path == "jobs:getOldActiveJobs":
            limit = args.get("limit", 500)
            older_than = args.get("olderThanTimestamp", time.time())
            rows = await query_supabase("jobs", {
                "active": "eq.true",
                "date_posted": f"lt.{older_than}",
                "limit": str(limit)
            })
            return [{"_id": r["id"], "url": r["url"]} for r in rows]

        # 7. jobs:archiveBatch
        elif path == "jobs:archiveBatch":
            job_ids = args.get("jobIds", [])
            reason = args.get("reason", "expired")
            archived = 0
            for jid in job_ids:
                await update_supabase("jobs", {
                    "active": False,
                    "is_archived": True,
                    "archived_at": int(time.time()),
                    "archive_reason": reason,
                    "updated_at": int(time.time() * 1000)
                }, {"id": f"eq.{jid}"})
                archived += 1
            return {"archived": archived}

        # 8. job_matches:deactivateForJobIds
        elif path == "job_matches:deactivateForJobIds":
            job_ids = args.get("jobIds", [])
            for jid in job_ids:
                await update_supabase("job_matches", {
                    "active": False
                }, {"job_id": f"eq.{jid}"})
            return True

        # 9. source_health:batchUpdate
        elif path == "source_health:batchUpdate":
            updates = args.get("updates", [])
            for up in updates:
                sid = up.get("sourceId")
                record = {
                    "source": up.get("sourceName"),
                    "status": up.get("status"),
                    "last_check": up.get("lastCheckedAt"),
                    "consecutive_failures": up.get("consecutiveFailures"),
                    "error_message": up.get("lastFailureMessage"),
                    "updated_at": int(time.time() * 1000)
                }
                existing = await query_supabase("source_health", {"source": f"eq.{sid}"})
                if existing:
                    await update_supabase("source_health", record, {"source": f"eq.{sid}"})
                else:
                    record["id"] = f"health_{_uuid.uuid4().hex[:12]}"
                    record["created_at"] = int(time.time() * 1000)
                    record["creation_time"] = int(time.time() * 1000)
                    await insert_supabase("source_health", [record])
            return True

        # 10. discovery_queue:getPending
        elif path == "discovery_queue:getPending":
            limit = args.get("limit", 20)
            rows = await query_supabase("discovery_queue", {"status": "eq.pending", "limit": str(limit)})
            mapped = []
            for r in rows:
                import urllib.parse
                parsed = urllib.parse.urlparse(r.get("url", ""))
                domain = parsed.netloc or r.get("url", "")
                name = domain.replace("www.", "").split(".")[0].capitalize()
                mapped.append({
                    "_id": r["id"],
                    "candidateName": name,
                    "candidateWebsite": r.get("url"),
                    "attemptCount": r.get("attempt_count", 0),
                    "candidateCountry": r.get("country", "global"),
                    "candidateIndustry": [],
                    "source": "discovered"
                })
            return mapped

        # 11. discovery_queue:updateStatus
        elif path == "discovery_queue:updateStatus":
            entry_id = args.get("entryId")
            status = args.get("status")
            update_data = {
                "status": status,
                "processed_at": int(time.time() * 1000),
                "updated_at": int(time.time() * 1000)
            }
            if "attemptCount" in args:
                update_data["attempt_count"] = args.get("attemptCount")
            if "rejectionReason" in args:
                update_data["notes"] = args.get("rejectionReason")
            await update_supabase("discovery_queue", update_data, {"id": f"eq.{entry_id}"})
            return True

        # 12. company_registry:promoteFromDiscovery
        elif path == "company_registry:promoteFromDiscovery":
            disc_id = args.get("discoveryId")
            val_data = args.get("validatedData") or {}
            ats_conns = val_data.get("atsConnections") or []
            ats_conn = ats_conns[0] if ats_conns else {}
            
            comp_record = {
                "name": val_data.get("canonicalName"),
                "website": val_data.get("website"),
                "ats_platform": ats_conn.get("platform"),
                "ats_slug": ats_conn.get("slug"),
                "ats_url": ats_conn.get("baseUrl"),
                "is_active": True,
                "updated_at": int(time.time() * 1000)
            }
            
            existing = await query_supabase("companies", {"name": f"eq.{comp_record['name']}"})
            if existing:
                comp_id = existing[0]["id"]
                await update_supabase("companies", comp_record, {"id": f"eq.{comp_id}"})
            else:
                comp_id = f"comp_{_uuid.uuid4().hex[:12]}"
                comp_record["id"] = comp_id
                comp_record["created_at"] = int(time.time() * 1000)
                comp_record["creation_time"] = int(time.time() * 1000)
                await insert_supabase("companies", [comp_record])
                
            await update_supabase("discovery_queue", {
                "status": "promoted",
                "processed_at": int(time.time() * 1000),
                "updated_at": int(time.time() * 1000)
            }, {"id": f"eq.{disc_id}"})
            return True

        # 13. jobs:listRecent or jobs:list
        elif path in ["jobs:listRecent", "jobs:list", "jobs:getRecent"]:
            limit = args.get("limit", 20)
            rows = await query_supabase("jobs", {"limit": str(limit), "order": "created_at.desc"})
            return rows or []

        else:
            logger.warning(f"[ShimmedConvexClient] Unhandled path: {path}")
            if "list" in path.lower() or "get" in path.lower() or "all" in path.lower():
                table = path.split(":")[0].split(".")[-1]
                try:
                    rows = await query_supabase(table, {"limit": str(args.get("limit", 50))})
                    return rows or []
                except Exception:
                    return []
            return []
