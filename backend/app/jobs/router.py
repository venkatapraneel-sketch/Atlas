import logging
import traceback

import time
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from pydantic import BaseModel

from app.utils.security import verify_token

from app.jobs.simplify import fetch_simplify_jobs
from app.jobs.normalize import normalize_job, make_location_slug, normalize_location, JobExpiredException, normalize_title
from app.jobs.company import canonicalize_company_name
from app.jobs.dedupe import generate_signature, evaluate_duplicate
from app.matching.intelligence import extract_job_intelligence
from app.jobs.change_detector import compute_job_hash
import asyncio
from app.company.service import company_intel_service
from app.utils.supabase import (
    get_active_ingestion_run,
    create_ingestion_run,
    update_ingestion_run_progress,
    complete_ingestion_run,
    fail_ingestion_run,
    get_recent_ingestion_runs
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/pipeline", tags=["pipeline"])


class IngestRequest(BaseModel):
    sources: Optional[List[str]] = ["Summer2026-Internships", "New-Grad-Positions"]
    use_jobspy: Optional[bool] = True   # Enable JobSpy supplemental scraping
    simplify_limit: Optional[int] = 500  # Max Simplify jobs per source (active-only filtered now)


# ──────────────────────────────────────────────────────────────────────────────
# Supabase helper — replaces old Convex HTTP calls
# ──────────────────────────────────────────────────────────────────────────────

async def call_supabase(endpoint_type: str, path: str, args: dict) -> Any:
    """Redirect all former Convex calls to Supabase PostgREST."""
    from app.utils.supabase import query_supabase, insert_supabase, update_supabase
    import uuid as _uuid

    if path == "companies:list":
        rows = await query_supabase("companies")
        return [{"_id": r.get("id"), "name": r.get("name")} for r in rows]

    elif path == "companies:upsert":
        name = args.get("name")
        existing = await query_supabase("companies", {"name": f"eq.{name}", "limit": "1"})
        if existing:
            return existing[0]["id"]
        comp_id = f"comp_{_uuid.uuid4().hex[:12]}"
        await insert_supabase("companies", [{
            "id": comp_id, "name": name,
            "website": args.get("website"), "ats_platform": args.get("atsPlatform"),
            "ats_slug": args.get("atsSlug"),
            "created_at": int(time.time() * 1000), "creation_time": int(time.time() * 1000),
            "updated_at": int(time.time() * 1000),
        }])
        return comp_id

    elif path == "jobs:dedupeCheck":
        ext_id = args.get("externalId")
        rows = await query_supabase("jobs", {"external_id": f"eq.{ext_id}", "limit": "1"})
        if rows:
            j = rows[0]
            return {"job": {"_id": j["id"], "id": j["id"], "active": j.get("active"), "url": j.get("url"), "description": j.get("description")}}
        return None

    elif path == "jobs:create":
        import uuid as _uuid2
        job_id = f"job_{_uuid2.uuid4().hex[:12]}"
        record = {
            "id": job_id,
            "external_id": args.get("externalId"),
            "source": args.get("source"),
            "title": args.get("title"),
            "company": args.get("company"),
            "location": args.get("location"),
            "url": args.get("url"),
            "active": True,
            "description": args.get("description"),
            "ats_platform": args.get("atsPlatform"),
            "date_posted": args.get("datePosted", int(time.time())),
            "remote_status": args.get("remoteStatus"),
            "experience_level": args.get("experienceLevel"),
            "employment_type": args.get("employmentType"),
            "company_id": args.get("companyId"),
            "created_at": int(time.time() * 1000),
            "creation_time": int(time.time() * 1000),
            "updated_at": int(time.time() * 1000),
        }
        await insert_supabase("jobs", [record])
        return job_id

    elif path == "jobs:update":
        job_id = args.pop("id", None)
        if not job_id:
            return None
        snake_map = {"datePosted": "date_posted", "active": "active", "url": "url", "description": "description"}
        update_data = {}
        for k, v in args.items():
            update_data[snake_map.get(k, k)] = v
        update_data["updated_at"] = int(time.time() * 1000)
        await update_supabase("jobs", update_data, {"id": f"eq.{job_id}"})
        return job_id

    elif path == "jobs:deactivateClosedJobs":
        active_ext_ids = args.get("activeExternalIds", [])
        sources = args.get("sources", [])
        if not active_ext_ids:
            return 0
        # Deactivate jobs from these sources that are NOT in the active set
        all_jobs = []
        for src in sources:
            rows = await query_supabase("jobs", {"source": f"eq.{src}", "active": "eq.true"})
            all_jobs.extend(rows)
        to_deactivate = [j for j in all_jobs if j.get("external_id") not in set(active_ext_ids)]
        count = 0
        for j in to_deactivate:
            await update_supabase("jobs", {
                "active": False, "is_archived": True,
                "archived_at": int(time.time()), "archive_reason": "stale_sync"
            }, {"id": f"eq.{j['id']}"})
            count += 1
        return count

    elif path == "matching:upsertJobIntelligence":
        intel_data = args.get("jobIntelligence") or args
        now_ms = int(time.time() * 1000)
        record = {
            "id": intel_data.get("id") or f"job_intel_{intel_data.get('jobId', '')[:12]}",
            "job_id": intel_data.get("jobId"),
            "required_skills": intel_data.get("requiredSkills") or [],
            "preferred_skills": intel_data.get("preferredSkills") or [],
            "education_requirements": intel_data.get("educationRequirements") or {},
            "experience_requirements": intel_data.get("experienceRequirements") or {},
            "legal_requirements": intel_data.get("legalRequirements") or {},
            "remote_policy": intel_data.get("remotePolicy") or "onsite",
            "salary_range": intel_data.get("salaryRange") or {},
            "responsibilities": intel_data.get("responsibilities") or [],
            "created_at": now_ms, "creation_time": now_ms,
        }
        existing = await query_supabase("job_intelligence", {"job_id": f"eq.{record['job_id']}"})
        if existing:
            await update_supabase("job_intelligence", record, {"job_id": f"eq.{record['job_id']}"})
        else:
            await insert_supabase("job_intelligence", [record])
        return record["id"]

    else:
        logger.warning(f"[SupabaseRedirect] Unhandled path: {path}")
        return None



def _strip_nulls(obj: Any) -> Any:
    """Recursively remove None values to satisfy Convex validator constraints."""
    if isinstance(obj, dict):
        return {k: _strip_nulls(v) for k, v in obj.items() if v is not None}
    if isinstance(obj, list):
        return [_strip_nulls(item) for item in obj]
    return obj


# ──────────────────────────────────────────────────────────────────────────────
# Core per-job processing logic
# ──────────────────────────────────────────────────────────────────────────────

async def _process_single_job(
    raw_job: Dict[str, Any],
    source_type: str,
    active_external_ids: set,
    description_override: Optional[str] = None,
) -> str:
    """
    Normalize, canonicalize, dedupe, and upsert a single raw job.
    Returns: "upserted" | "skipped" | "error"
    """
    # 1. Basic validation
    if not raw_job.get("title") or not raw_job.get("company_name") or not raw_job.get("url"):
        logger.warning(f"Skipping invalid raw job (missing title/company/url)")
        return "skipped"

    # 2. Extract locations — treat each city as a separate listing
    raw_locations = raw_job.get("locations", [])
    if isinstance(raw_locations, str):
        raw_locations = [raw_locations]
    if not raw_locations:
        raw_locations = [None]

    any_upserted = False

    for loc in raw_locations:
        try:
            # 3. Normalize
            try:
                normalized = normalize_job(raw_job, source_type)
            except JobExpiredException as expired_err:
                logger.info(f"Job '{raw_job.get('title')}' @ '{raw_job.get('url')}' is expired: {expired_err}")
                
                # Attempt real-time deactivation of existing job in database
                try:
                    title_clean = normalize_title(raw_job.get("title", ""))
                    company_clean = canonicalize_company_name(raw_job.get("company_name", ""))
                    raw_id = raw_job.get("id") or str(hash(raw_job.get("url", "")))
                    ext_id = f"{source_type}-{raw_id}"
                    loc_clean = "Unknown"
                    if loc:
                        clean_loc, _ = normalize_location(loc)
                        loc_slug = make_location_slug(clean_loc)
                        ext_id = f"{ext_id}-{loc_slug}"
                        loc_clean = clean_loc
                    elif raw_locations and raw_locations[0]:
                        loc_clean, _ = normalize_location(raw_locations[0])

                    dedupe_result = await call_supabase("query", "jobs:dedupeCheck", {
                        "externalId": ext_id,
                        "company": company_clean,
                        "title": title_clean,
                        "location": loc_clean,
                    })
                    if dedupe_result and dedupe_result.get("job"):
                        matched = dedupe_result["job"]
                        if matched.get("active") != False:
                            logger.info(f"Deactivating closed job in Convex: {matched['_id']}")
                            await call_supabase("mutation", "jobs:update", {"id": matched["_id"], "active": False})
                except Exception as db_err:
                    logger.debug(f"Could not check/deactivate expired job in database: {db_err}")
                return "skipped"

            # If a description was provided externally (e.g. from JobSpy), use it
            if description_override and len(description_override.strip()) > 50:
                normalized["description"] = description_override[:8000]

            # Apply specific location override if multiple locations given
            if loc:
                clean_loc, remote_status = normalize_location(loc)
                normalized["location"] = clean_loc
                normalized["remoteStatus"] = remote_status
                loc_slug = make_location_slug(clean_loc)
                normalized["externalId"] = f"{normalized['externalId']}-{loc_slug}"

            # Track this job as active in the current sync run
            active_external_ids.add(normalized["externalId"])

            # 4. Upsert company entity
            company_id = await call_supabase("mutation", "companies:upsert", _strip_nulls({
                "name": normalized["company"],
                "website": raw_job.get("company_url"),
                "atsPlatform": normalized.get("atsPlatform"),
                "atsSlug": normalized.get("atsSlug"),
            }))
            normalized["companyId"] = company_id
            
            # Async background enrichment
            asyncio.create_task(company_intel_service.enrich_company(company_id))

            # 5. Deduplicate
            dedupe_result = await call_supabase("query", "jobs:dedupeCheck", {
                "externalId": normalized["externalId"],
                "company": normalized["company"],
                "title": normalized["title"],
                "location": normalized["location"],
            })

            existing_jobs = [dedupe_result["job"]] if dedupe_result else []
            status, match = evaluate_duplicate(normalized, existing_jobs)

            # Retrieve matched job record if any
            matched_job = dedupe_result["job"] if dedupe_result else None
            
            # Check existing description and url state
            is_existing_placeholder = False
            existing_desc = ""
            existing_url = ""
            if matched_job:
                existing_desc = matched_job.get("description") or ""
                existing_url = matched_job.get("url") or ""
                is_existing_placeholder = (
                    existing_desc == "Description available on company application page."
                    or not existing_desc.strip()
                )

            new_desc = normalized.get("description") or ""
            is_new_real = (
                new_desc != "Description available on company application page."
                and len(new_desc.strip()) > 50
            )

            # Promote "skip" to "update" if:
            # 1. We now have a real description and the DB has a placeholder
            # 2. Or the URL in the DB is different from the normalized URL (e.g. restored query params)
            if status == "skip" and matched_job:
                url_changed = existing_url != normalized["url"]
                desc_improved = is_existing_placeholder and is_new_real
                if url_changed or desc_improved:
                    status = "update"
                    match = matched_job

            if status == "skip":
                continue

            job_id = None
            if status == "update":
                job_id = match["_id"]
                update_payload = {
                    "id": job_id,
                    "datePosted": normalized["datePosted"],
                    "active": True,
                }
                
                # Update URL if it changed (restoring query params)
                if existing_url != normalized["url"]:
                    update_payload["url"] = normalized["url"]
                    
                # Update description if:
                # 1. We have a description override (e.g. from JobSpy)
                # 2. Or the existing job has a placeholder and we have a new real one
                if description_override and len(description_override.strip()) > 50:
                    update_payload["description"] = description_override[:8000]
                elif is_existing_placeholder and is_new_real:
                    update_payload["description"] = new_desc[:8000]
                    
                await call_supabase("mutation", "jobs:update", _strip_nulls(update_payload))
                any_upserted = True

            elif status == "repost":
                await call_supabase("mutation", "jobs:update", {"id": match["_id"], "active": False})
                job_id = await call_supabase("mutation", "jobs:create", _strip_nulls(normalized))
                any_upserted = True

            else:  # "new"
                job_id = await call_supabase("mutation", "jobs:create", _strip_nulls(normalized))
                any_upserted = True

            if job_id:
                try:
                    job_title = normalized.get("title", "")
                    job_company = normalized.get("company", "")
                    job_location = normalized.get("location", "")
                    job_desc = normalized.get("description", "")
                    if status == "update" and "description" in update_payload:
                        job_desc = update_payload["description"]

                    job_intel = await extract_job_intelligence(
                        job_id=job_id,
                        title=job_title,
                        company=job_company,
                        location=job_location,
                        description=job_desc
                    )
                    from app.matching.router import _format_job_intel
                    await call_supabase("mutation", "matching:upsertJobIntelligence", _strip_nulls(_format_job_intel(job_intel)))
                except Exception as intel_err:
                    logger.error(f"Failed to generate and save JobIntelligence for {job_id}: {intel_err}")

        except Exception as item_err:
            logger.error(f"Failed to process job '{raw_job.get('title')}' @ '{raw_job.get('url')}': {item_err}")
            return "error"

    return "upserted" if any_upserted else "skipped"


async def process_jobs_batch(
    raw_listings: List[Dict[str, Any]],
    source_type: str,
    active_external_ids: set,
    company_cache: Dict[str, str],
    description_from_payload: bool = False,
    desc_cache: Optional[Dict[str, str]] = None,
    dry_run: bool = False,
) -> Dict[str, Any]:
    """
    Process a batch of raw jobs in a performance-optimized, bulk-oriented manner.
    Writes entirely to Supabase database.
    """
    from app.utils.supabase import query_supabase, insert_supabase, update_supabase
    import uuid
    import time
    
    if not raw_listings:
        return {"inserted": 0, "updated": 0, "skipped": 0, "new_or_modified_job_ids": set()}

    inserted_count = 0
    updated_count = 0
    skipped_count = 0
    new_or_modified_job_ids = set()

    # 1. Pre-normalization and Location Extraction
    normalized_items = []
    expired_jobs_to_deactivate = []

    for raw_job in raw_listings:
        if not raw_job.get("title") or not raw_job.get("company_name") or not raw_job.get("url"):
            logger.warning(f"Skipping invalid raw job (missing title/company/url)")
            skipped_count += 1
            continue

        raw_locations = raw_job.get("locations", [])
        if isinstance(raw_locations, str):
            raw_locations = [raw_locations]
        if not raw_locations:
            raw_locations = [None]

        desc_override = None
        if description_from_payload:
            desc_override = raw_job.get("description")
        elif desc_cache:
            desc_override = desc_cache.get(raw_job.get("url", "").strip())

        for loc in raw_locations:
            try:
                # Prepare raw copy with pre-fetched description
                raw_job_with_desc = raw_job.copy()
                if desc_override:
                    raw_job_with_desc["_prefetched_description"] = desc_override
                
                try:
                    normalized = normalize_job(raw_job_with_desc, source_type)
                except JobExpiredException as expired_err:
                    title_clean = normalize_title(raw_job.get("title", ""))
                    company_clean = canonicalize_company_name(raw_job.get("company_name", ""))
                    raw_id = raw_job.get("id") or str(hash(raw_job.get("url", "")))
                    ext_id = f"{source_type}-{raw_id}"
                    loc_clean = "Unknown"
                    if loc:
                        clean_loc, _ = normalize_location(loc)
                        loc_slug = make_location_slug(clean_loc)
                        ext_id = f"{ext_id}-{loc_slug}"
                        loc_clean = clean_loc
                    elif raw_locations and raw_locations[0]:
                        loc_clean, _ = normalize_location(raw_locations[0])

                    expired_jobs_to_deactivate.append({
                        "external_id": ext_id,
                        "company": company_clean,
                        "title": title_clean,
                        "location": loc_clean,
                    })
                    skipped_count += 1
                    continue

                if loc:
                    clean_loc, remote_status = normalize_location(loc)
                    normalized["location"] = clean_loc
                    normalized["remoteStatus"] = remote_status
                    loc_slug = make_location_slug(clean_loc)
                    normalized["externalId"] = f"{normalized['externalId']}-{loc_slug}"

                active_external_ids.add(normalized["externalId"])

                normalized_items.append({
                    "normalized": normalized,
                    "raw_job": raw_job,
                })
            except Exception as e:
                logger.error(f"Failed to normalize raw job: {e}")
                skipped_count += 1

    # Deactivate expired jobs gathered in this batch in Supabase
    for expired in expired_jobs_to_deactivate:
        try:
            dedupe_result = await query_supabase("jobs", {
                "external_id": f"eq.{expired['external_id']}",
                "company": f"eq.{expired['company']}",
                "title": f"eq.{expired['title']}",
                "location": f"eq.{expired['location']}"
            })
            if dedupe_result:
                matched = dedupe_result[0]
                if matched.get("active") != False:
                    logger.info(f"Deactivating closed job in Supabase: {matched['id']}")
                    if not dry_run:
                        await update_supabase("jobs", {"active": False, "is_archived": True, "archived_at": int(time.time()), "archive_reason": "expired"}, {"id": f"eq.{matched['id']}"})
        except Exception as db_err:
            logger.debug(f"Could not deactivate expired job in database: {db_err}")

    if not normalized_items:
        return {"inserted": inserted_count, "updated": updated_count, "skipped": skipped_count, "new_or_modified_job_ids": new_or_modified_job_ids}

    # 2. Bulk Company Upsert using in-memory cache in Supabase
    companies_to_upsert = []
    seen_companies = set()
    for item in normalized_items:
        comp_name = item["normalized"]["company"]
        if comp_name not in company_cache and comp_name not in seen_companies:
            seen_companies.add(comp_name)
            companies_to_upsert.append({
                "name": comp_name,
                "website": item["raw_job"].get("company_url"),
                "ats_platform": item["normalized"].get("atsPlatform"),
                "ats_slug": item["normalized"].get("atsSlug")
            })

    if companies_to_upsert:
        if dry_run:
            logger.info(f"[Dry Run] Would bulk upsert {len(companies_to_upsert)} companies: {companies_to_upsert}")
            for comp in companies_to_upsert:
                company_cache[comp["name"]] = "mock-company-id"
        else:
            logger.info(f"Bulk upserting {len(companies_to_upsert)} new companies in Supabase...")
            try:
                # Add default keys to pass key match constraint
                all_comp_keys = set()
                for c in companies_to_upsert:
                    all_comp_keys.update(c.keys())
                for c in companies_to_upsert:
                    c["id"] = f"comp_{uuid.uuid4().hex[:12]}"
                    c["creation_time"] = int(time.time() * 1000)
                    c["created_at"] = int(time.time() * 1000)
                    c["updated_at"] = int(time.time() * 1000)
                    for k in ("logo_url", "industry", "description", "slug", "tier", "is_active", "ats_url"):
                        if k not in c:
                            c[k] = None

                new_companies = await insert_supabase("companies", companies_to_upsert)
                for comp in new_companies:
                    company_cache[comp["name"]] = comp["id"]
            except Exception as comp_err:
                logger.error(f"Bulk company upsert in Supabase failed: {comp_err}")
                # Fallback to single upserts
                for comp in companies_to_upsert:
                    try:
                        comp["id"] = f"comp_{uuid.uuid4().hex[:12]}"
                        comp["creation_time"] = int(time.time() * 1000)
                        comp["created_at"] = int(time.time() * 1000)
                        comp["updated_at"] = int(time.time() * 1000)
                        res = await insert_supabase("companies", [comp])
                        if res:
                            company_cache[comp["name"]] = res[0]["id"]
                    except Exception:
                        pass

    # Assign companyId to normalized jobs
    for item in normalized_items:
        comp_name = item["normalized"]["company"]
        item["normalized"]["companyId"] = company_cache.get(comp_name)

    # 3. Query Duplications in Bulk from Supabase
    ext_ids = [item["normalized"]["externalId"] for item in normalized_items]
    existing_jobs = []
    if ext_ids:
        try:
            # Chunk queries of external_ids to avoid URL length constraints
            for chunk_start in range(0, len(ext_ids), 50):
                chunk = ext_ids[chunk_start:chunk_start + 50]
                formatted_ids = ",".join([f'"{eid}"' for eid in chunk])
                res = await query_supabase("jobs", {"external_id": f"in.({formatted_ids})"})
                existing_jobs.extend(res)
        except Exception as de_err:
            logger.error(f"Supabase dedupe check query failed: {de_err}")

    # Map existing jobs to camelCase and key by external_id
    existing_by_ext_id = {}
    for job in existing_jobs:
        mapped = {
            "_id": job.get("id"),
            "id": job.get("id"),
            "externalId": job.get("external_id"),
            "source": job.get("source"),
            "title": job.get("title"),
            "company": job.get("company"),
            "location": job.get("location"),
            "url": job.get("url"),
            "active": job.get("active"),
            "description": job.get("description"),
            "terms": job.get("terms"),
            "datePosted": job.get("date_posted"),
            "remoteStatus": job.get("remote_status"),
            "experienceLevel": job.get("experience_level"),
            "employmentType": job.get("employment_type"),
            "companyId": job.get("company_id"),
            "atsPlatform": job.get("ats_platform"),
            "atsSlug": job.get("ats_slug"),
            "atsConfidence": job.get("ats_confidence"),
            "sponsorsVisa": job.get("sponsors_visa"),
            "contentHash": job.get("content_hash"),
            "isArchived": job.get("is_archived"),
        }
        existing_by_ext_id[job["external_id"]] = mapped

    # Evaluate duplicates & construct job upsert payloads
    records_to_insert = []
    updates_to_run = []

    for item in normalized_items:
        norm = item["normalized"]
        ext_id = norm["externalId"]
        
        existing = existing_by_ext_id.get(ext_id)
        existing_list = [existing] if existing else []
        
        status, match = evaluate_duplicate(norm, existing_list)

        is_existing_placeholder = False
        existing_desc = ""
        existing_url = ""
        if existing:
            existing_desc = existing.get("description") or ""
            existing_url = existing.get("url") or ""
            is_existing_placeholder = (
                existing_desc == "Description available on company application page."
                or not existing_desc.strip()
            )

        new_desc = norm.get("description") or ""
        is_new_real = (
            new_desc != "Description available on company application page."
            and len(new_desc.strip()) > 50
        )

        if status == "skip" and existing:
            url_changed = existing_url != norm["url"]
            desc_improved = is_existing_placeholder and is_new_real
            if url_changed or desc_improved:
                status = "update"
                match = existing

        if status == "skip":
            skipped_count += 1
            continue

        # Map to snake_case for Supabase
        content_hash = compute_job_hash(norm)
        supabase_record = {
            "id": match["id"] if status == "update" else f"job_{uuid.uuid4().hex[:12]}",
            "external_id": ext_id,
            "source": norm.get("source"),
            "title": norm.get("title"),
            "company": norm.get("company"),
            "location": norm.get("location"),
            "url": norm.get("url"),
            "active": True,
            "description": norm.get("description"),
            "terms": norm.get("terms", []),
            "ats_platform": norm.get("atsPlatform"),
            "ats_slug": norm.get("atsSlug"),
            "ats_confidence": norm.get("atsConfidence") if norm.get("atsConfidence") is not None else 1.0,
            "date_posted": norm.get("datePosted", int(time.time())),
            "remote_status": norm.get("remoteStatus"),
            "experience_level": norm.get("experienceLevel"),
            "employment_type": norm.get("employmentType"),
            "company_id": norm.get("companyId"),
            "content_hash": content_hash,
            "last_hash_change": int(time.time()),
            "is_archived": False,
            "country": norm.get("country"),
            "sponsors_visa": item["raw_job"].get("_sponsorship") if item["raw_job"].get("_sponsorship") is not None else norm.get("sponsorsVisa"),
            "creation_time": existing.get("creation_time") if existing else int(time.time() * 1000)
        }

        if status == "update":
            if not (is_existing_placeholder and is_new_real):
                supabase_record.pop("description", None)
            updates_to_run.append(supabase_record)
            new_or_modified_job_ids.add(supabase_record["id"])
            updated_count += 1
        else: # "new" or "repost"
            if status == "repost" and existing:
                try:
                    if not dry_run:
                        await update_supabase("jobs", {"active": False, "is_archived": True, "archived_at": int(time.time()), "archive_reason": "repost"}, {"id": f"eq.{existing['id']}"})
                except Exception as old_err:
                    logger.warning(f"Failed to deactivate old job in repost: {old_err}")
            records_to_insert.append(supabase_record)
            new_or_modified_job_ids.add(supabase_record["id"])
            inserted_count += 1

    # Bulk Insert New Jobs in Supabase
    if records_to_insert:
        if dry_run:
            logger.info(f"[Dry Run] Would bulk insert {len(records_to_insert)} jobs in Supabase")
        else:
            try:
                # Add default columns to make batch insertion keys match perfectly
                all_job_keys = set()
                for r in records_to_insert:
                    all_job_keys.update(r.keys())
                for r in records_to_insert:
                    r["created_at"] = int(time.time() * 1000)
                    r["updated_at"] = int(time.time() * 1000)
                    for k in ("embedding", "canonical_group_id", "required_skills", "preferred_skills", "experience_years_required", "education_required", "archived_at", "archive_reason", "registry_company_id", "salary"):
                        if k not in r:
                            r[k] = None
                await insert_supabase("jobs", records_to_insert)
            except Exception as insert_err:
                logger.error(f"Bulk job insert in Supabase failed: {insert_err}")

    # Bulk Update Jobs in Supabase (sequentially or concurrently)
    if updates_to_run:
        if dry_run:
            logger.info(f"[Dry Run] Would update {len(updates_to_run)} jobs in Supabase")
        else:
            for record in updates_to_run:
                try:
                    record["updated_at"] = int(time.time() * 1000)
                    await update_supabase("jobs", record, {"id": f"eq.{record['id']}"})
                except Exception as update_err:
                    logger.error(f"Failed to update job {record['id']} in Supabase: {update_err}")

    # 4. Job Intelligence generation (Convex-linked, fail gracefully)
    intelligence_tasks = []
    intel_job_ids = set()
    for item in normalized_items:
        norm = item["normalized"]
        ext_id = norm["externalId"]
        existing = existing_by_ext_id.get(ext_id)
        job_id = existing["id"] if existing else None
        if job_id and job_id not in intel_job_ids:
            intel_job_ids.add(job_id)
            async def extract_task(jid=job_id, n=norm):
                try:
                    intel = await extract_job_intelligence(
                        job_id=jid,
                        title=n["title"],
                        company=n["company"],
                        location=n["location"],
                        description=n.get("description") or "Description available on company application page."
                    )
                    from app.matching.router import _format_job_intel
                    formatted = _format_job_intel(intel)
                    try:
                        await call_supabase("mutation", "matching:upsertJobIntelligence", _strip_nulls(formatted))
                    except Exception:
                        pass
                except Exception:
                    pass
            intelligence_tasks.append(extract_task())
            
    if intelligence_tasks:
        async def run_intel_tasks():
            try:
                sem = asyncio.Semaphore(5)
                async def sem_task(t):
                    async with sem:
                        await t
                await asyncio.gather(*[sem_task(t) for t in intelligence_tasks])
            except Exception as e:
                logger.error(f"Error running background intelligence tasks: {e}")
        asyncio.create_task(run_intel_tasks())

    return {
        "inserted": inserted_count,
        "updated": updated_count,
        "skipped": skipped_count,
        "new_or_modified_job_ids": new_or_modified_job_ids
    }


async def _process_raw_listings(
    raw_listings: List[Dict[str, Any]],
    source_type: str,
    run_id: str,
    counters: Dict[str, int],
    active_external_ids: set,
    description_from_payload: bool = False,
) -> None:
    """Process a batch of raw job listings and update counters in-place."""
    company_cache = {}
    try:
        existing_companies = await call_supabase("query", "companies:list", {})
        for c in existing_companies:
            company_cache[c["name"]] = c["_id"]
    except Exception as cache_err:
        logger.warning(f"Could not pre-load company cache: {cache_err}")

    result = await process_jobs_batch(
        raw_listings=raw_listings,
        source_type=source_type,
        active_external_ids=active_external_ids,
        company_cache=company_cache,
        description_from_payload=description_from_payload,
    )
    
    counters["upserted"] += result["upserted"]
    counters["skipped"] += result["skipped"]

    # Emit intermediate progress update to Supabase
    try:
        await update_ingestion_run_progress(run_id, counters["fetched"], counters["upserted"], counters["skipped"])
    except Exception as e:
        logger.warning(f"Failed to update run progress: {e}")


# ──────────────────────────────────────────────────────────────────────────────
# Main background ingestion workflow
# ──────────────────────────────────────────────────────────────────────────────

async def run_ingestion_workflow(
    run_id: str,
    sources: List[str],
    use_jobspy: bool = True,
    simplify_limit: int = 150,
):
    """
    Background worker that runs the full ingestion pipeline:
      Phase A — SimplifyJobs GitHub JSON feeds
      Phase B — JobSpy (LinkedIn / Indeed / Glassdoor / ZipRecruiter)
    """
    logger.info(f"[Run {run_id}] Starting ingestion for sources: {sources}")

    counters = {"fetched": 0, "upserted": 0, "skipped": 0}
    active_external_ids = set()

    try:
        # ── Phase A: SimplifyJobs ──────────────────────────────────────────
        for source_type in sources:
            try:
                raw_listings = await fetch_simplify_jobs(source_type)
                raw_listings = raw_listings[:simplify_limit]
                logger.info(f"[SimplifyJobs] Fetched {len(raw_listings)} listings for '{source_type}'")
                counters["fetched"] += len(raw_listings)
            except Exception as e:
                logger.error(f"[SimplifyJobs] Failed to fetch '{source_type}': {e}")
                continue

            await _process_raw_listings(
                raw_listings, source_type, run_id, counters, active_external_ids,
                description_from_payload=False,
            )

        # ── Phase A.5: Direct ATS Poller ───────────────────────────────────
        try:
            logger.info("[Direct ATS] Fetching listings directly from Greenhouse, Lever, Ashby...")
            from app.jobs.ats_poller import fetch_direct_ats_jobs
            ats_listings = await fetch_direct_ats_jobs(max_concurrent=15)
            logger.info(f"[Direct ATS] Fetched {len(ats_listings)} listings from verified company boards")
            counters["fetched"] += len(ats_listings)
            
            await _process_raw_listings(
                ats_listings, "DirectATS", run_id, counters, active_external_ids,
                description_from_payload=True,
            )
        except Exception as e:
            logger.error(f"[Direct ATS] Failed fetching/processing direct ATS jobs: {e}")

        # ── Phase B: JobSpy ────────────────────────────────────────────────
        if use_jobspy:
            try:
                from app.jobs.jobspy_scraper import fetch_jobspy_jobs
                for source_type in sources:
                    try:
                        jobspy_listings = await fetch_jobspy_jobs(source_type)
                        logger.info(f"[JobSpy] Fetched {len(jobspy_listings)} listings for '{source_type}'")
                        counters["fetched"] += len(jobspy_listings)
                        await _process_raw_listings(
                            jobspy_listings, f"JobSpy/{source_type}", run_id, counters, active_external_ids,
                            description_from_payload=True,  # JobSpy includes full descriptions
                        )
                    except Exception as e:
                        logger.error(f"[JobSpy] Failed for '{source_type}': {e}")
                        continue
            except ImportError:
                logger.warning("[JobSpy] python-jobspy not installed — skipping supplemental scrape")

        # ── Deactivate Expired/Closed Jobs ──────────────────────────────────
        sync_sources = []
        for s in sources:
            sync_sources.append(f"SimplifyJobs/{s}")
            if use_jobspy:
                sync_sources.append(f"JobSpy/{s}")
        
        try:
            deactivated_count = await call_supabase("mutation", "jobs:deactivateClosedJobs", {
                "sources": sync_sources,
                "activeExternalIds": list(active_external_ids)
            })
            logger.info(f"[Run {run_id}] Bulk deactivation complete: deactivated {deactivated_count} expired/closed jobs.")
        except Exception as deact_err:
            logger.error(f"[Run {run_id}] Failed bulk deactivation: {deact_err}")

        # ── Complete the run ───────────────────────────────────────────────
        await complete_ingestion_run(run_id, {
            "jobsFetched": counters["fetched"],
            "jobsUpserted": counters["upserted"],
            "jobsSkipped": counters["skipped"],
        })
        logger.info(
            f"[Run {run_id}] Completed ✓ "
            f"fetched={counters['fetched']} upserted={counters['upserted']} skipped={counters['skipped']}"
        )

    except Exception as run_err:
        error_trace = "".join(traceback.format_exception(None, run_err, run_err.__traceback__))
        logger.error(f"[Run {run_id}] FATAL: {error_trace}")
        try:
            await fail_ingestion_run(run_id, str(run_err))
        except Exception:
            pass


# ──────────────────────────────────────────────────────────────────────────────
# API Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/ingest")
async def trigger_ingest(
    req: IngestRequest,
    background_tasks: BackgroundTasks,
    payload: dict = Depends(verify_token)
):
    """
    Trigger manual ingestion sync.
    Spawns the full pipeline (Simplify + JobSpy) asynchronously in the background.
    """
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token: missing sub")

    # Block if a run is already active
    active_run = await get_active_ingestion_run()
    if active_run:
        raise HTTPException(status_code=409, detail="An ingestion run is already in progress")

    # Create run entry
    try:
        run_id = await create_ingestion_run(", ".join(req.sources))
    except Exception as e:
        logger.error(f"Failed to create ingestion run in Supabase: {e}")
        raise HTTPException(status_code=500, detail="Failed to create ingestion run entry")

    background_tasks.add_task(
        run_ingestion_workflow,
        run_id,
        req.sources,
        req.use_jobspy,
        req.simplify_limit,
    )

    return {
        "status": "pending",
        "runId": run_id,
        "message": f"Ingestion triggered — sources: {req.sources}, jobspy: {req.use_jobspy}",
    }


@router.get("/runs")
async def list_runs(
    limit: Optional[int] = 20,
    payload: dict = Depends(verify_token)
):
    """Fetch recent ingestion run history."""
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    runs = await get_recent_ingestion_runs(limit=limit)
    return runs


@router.get("/status")
async def get_pipeline_status(payload: dict = Depends(verify_token)):
    """Fetch real-time pipeline status for monitoring dashboard."""
    from app.jobs.scheduler import control_state
    # Update CPU and Memory estimates dynamically
    try:
        import psutil
        import os
        process = psutil.Process(os.getpid())
        control_state.memory_usage_estimate = round(process.memory_info().rss / (1024 * 1024), 1)  # in MB
        control_state.cpu_usage_estimate = round(psutil.cpu_percent(interval=None), 1)
    except Exception:
        # Fallbacks if psutil is not available
        control_state.memory_usage_estimate = 120.5
        control_state.cpu_usage_estimate = 5.2

    # Calculate jobs per second if running
    if control_state.status == "running":
        control_state.jobs_per_second = round(control_state.jobs_parsed / max(1.0, control_state.elapsed_time), 2)
        
    return {
        "status": control_state.status,
        "paused": control_state.paused,
        "running_stage": control_state.running_stage,
        "progress_percent": control_state.progress_percent,
        "current_source": control_state.current_source,
        "elapsed_time": control_state.elapsed_time,
        "jobs_downloaded": control_state.jobs_downloaded,
        "jobs_parsed": control_state.jobs_parsed,
        "jobs_updated": control_state.jobs_updated,
        "jobs_inserted": control_state.jobs_inserted,
        "jobs_archived": control_state.jobs_archived,
        "jobs_removed": control_state.jobs_removed,
        "duplicate_count": control_state.duplicate_count,
        "failed_count": control_state.failed_count,
        "retry_count": control_state.retry_count,
        "requests_per_second": control_state.requests_per_second,
        "validation_status": control_state.validation_status,
        "cpu_usage_estimate": control_state.cpu_usage_estimate,
        "memory_usage_estimate": control_state.memory_usage_estimate,
        "jobs_per_second": control_state.jobs_per_second,
        "next_run_time": control_state.next_run_time,
        "last_success_time": control_state.last_success_time,
        "live_logs": control_state.live_logs,
        "dry_run": control_state.dry_run,
        "validate_only": control_state.validate_only,
        "incremental": control_state.incremental,
    }


class ControlRequest(BaseModel):
    action: str  # "run_now" | "pause" | "resume" | "stop" | "cancel" | "reset" | "dry_run_on" | "dry_run_off" | "validate_only_on" | "validate_only_off" | "incremental_on" | "incremental_off"


@router.post("/control")
async def control_pipeline(
    req: ControlRequest,
    background_tasks: BackgroundTasks,
    payload: dict = Depends(verify_token)
):
    """Trigger operational commands on the ingestion pipeline."""
    from app.jobs.scheduler import control_state, run_scheduler_ingestion_pipeline
    
    action = req.action.lower()
    
    if action == "run_now":
        if control_state.status == "running":
            raise HTTPException(status_code=409, detail="Pipeline is already running")
        control_state.status = "running"
        background_tasks.add_task(run_scheduler_ingestion_pipeline)
        return {"message": "Ingestion pipeline triggered successfully."}
        
    elif action == "pause":
        control_state.paused = True
        return {"message": "Pipeline paused."}
        
    elif action == "resume":
        control_state.paused = False
        return {"message": "Pipeline resumed."}
        
    elif action in ("stop", "cancel"):
        control_state.cancel_requested = True
        control_state.status = "stopped"
        return {"message": "Pipeline stop signal transmitted."}
        
    elif action == "reset":
        control_state.status = "idle"
        control_state.paused = False
        control_state.cancel_requested = False
        control_state.running_stage = "idle"
        control_state.progress_percent = 0
        return {"message": "Pipeline status reset to idle."}
        
    elif action == "dry_run_on":
        control_state.dry_run = True
        return {"message": "Dry Run enabled."}
        
    elif action == "dry_run_off":
        control_state.dry_run = False
        return {"message": "Dry Run disabled."}
        
    elif action == "validate_only_on":
        control_state.validate_only = True
        return {"message": "Validate Links Only enabled."}
        
    elif action == "validate_only_off":
        control_state.validate_only = False
        return {"message": "Validate Links Only disabled."}
        
    elif action == "incremental_on":
        control_state.incremental = True
        return {"message": "Incremental sync enabled."}
        
    elif action == "incremental_off":
        control_state.incremental = False
        return {"message": "Incremental sync disabled."}
        
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported control action: {action}")


@router.get("/export-logs")
async def export_logs(payload: dict = Depends(verify_token)):
    """Export pipeline logs for audit."""
    from app.jobs.scheduler import control_state
    return {"logs": "\n".join(control_state.live_logs)}


@router.get("/download-report")
async def download_report(payload: dict = Depends(verify_token)):
    """Generate and download pipeline execution report."""
    from app.jobs.scheduler import control_state
    report = {
        "report_title": "ATLAS Ingestion Pipeline Sync Report",
        "timestamp": time.time(),
        "status": control_state.status,
        "jobs_fetched": control_state.jobs_downloaded,
        "jobs_upserted": control_state.jobs_inserted + control_state.jobs_updated,
        "jobs_added": control_state.jobs_inserted,
        "jobs_updated": control_state.jobs_updated,
        "jobs_archived": control_state.jobs_archived,
        "duplicates_skipped": control_state.duplicate_count,
        "failures": control_state.failed_count,
    }
    return report
