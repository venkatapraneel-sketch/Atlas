import time
import logging
import uuid
from typing import List, Dict, Any, Optional

from app.connectors.registry import get_connector
from app.jobs.change_detector import compute_job_hash, detect_change, ChangeAction
from app.utils.supabase import query_supabase, insert_supabase, update_supabase, delete_supabase

logger = logging.getLogger(__name__)

class IngestionOrchestrator:
    def __init__(self):
        pass

import time
import logging
import uuid
import json
import httpx
from typing import List, Dict, Any, Optional

from app.connectors.registry import get_connector
from app.jobs.change_detector import compute_job_hash, detect_change, ChangeAction
from app.utils.supabase import query_supabase, insert_supabase, update_supabase, delete_supabase, SUPABASE_URL, SUPABASE_KEY

logger = logging.getLogger(__name__)

# Cache table columns in orchestrator to avoid querying it constantly
_TABLE_COLUMNS_CACHE = {}

async def get_table_columns(table: str) -> set:
    if table in _TABLE_COLUMNS_CACHE:
        return _TABLE_COLUMNS_CACHE[table]
    try:
        headers = {
            "apikey": SUPABASE_KEY or "",
            "Authorization": f"Bearer {SUPABASE_KEY}" if SUPABASE_KEY else ""
        }
        async with httpx.AsyncClient() as client:
            r = await client.get(f"{SUPABASE_URL}/rest/v1/", headers=headers, timeout=10.0)
            if r.status_code == 200:
                spec = r.json()
                properties = spec.get("definitions", {}).get(table, {}).get("properties", {})
                if properties:
                    cols = set(properties.keys())
                    _TABLE_COLUMNS_CACHE[table] = cols
                    return cols
    except Exception as e:
        logger.error(f"Failed to fetch columns for {table}: {e}")
    return set()

def filter_record_keys(record: dict, allowed_columns: set) -> dict:
    if not allowed_columns:
        return record
    return {k: v for k, v in record.items() if k in allowed_columns}

class IngestionOrchestrator:
    def __init__(self):
        pass

    async def crawl_company(self, company: Dict[str, Any], since_timestamp: Optional[int] = None) -> Dict[str, int]:
        """
        Crawl a single company, process changes against Supabase, and update stats.
        """
        company_id = company["id"]
        ats_platform = company.get("ats_platform")
        ats_slug = company.get("ats_slug")
        canonical_name = company.get("display_name", company.get("canonical_name", ""))

        metrics = {
            "fetched": 0,
            "inserted": 0,
            "updated": 0,
            "skipped": 0,
            "archived": 0,
            "failed": 0
        }

        if not ats_platform or not ats_slug:
            logger.warning(f"Company {canonical_name} is missing ats_platform or ats_slug. Skipping.")
            return metrics

        connector = get_connector(ats_platform)
        if not connector:
            logger.warning(f"No connector registered for platform '{ats_platform}'. Skipping.")
            return metrics

        logger.info(f"Starting crawl for '{canonical_name}' using {ats_platform} connector...")
        start_time = time.time()

        try:
            # 1. Fetch raw jobs from company board
            raw_jobs = await connector.discover_jobs(ats_slug, since_timestamp=since_timestamp)
            
            # ATS Migration Check:
            # If 0 jobs are returned and we have registered 3+ consecutive failures/zero runs, 
            # run discovery to see if they moved from e.g. Greenhouse to Lever/Darwinbox/etc.
            consecutive_zero_job_crawls = company.get("consecutive_zero_job_crawls", 0)
            if len(raw_jobs) == 0:
                consecutive_zero_job_crawls += 1
            else:
                consecutive_zero_job_crawls = 0

            if consecutive_zero_job_crawls >= 3 and company.get("website"):
                from app.company.discovery import detect_ats_platform
                logger.info(f"Probing careers page for '{canonical_name}' to check for ATS migrations...")
                new_ats, new_slug, new_conf, new_careers_url = await detect_ats_platform(company["website"], company["canonical_name"])
                if new_ats and new_ats != ats_platform and new_conf >= 0.7:
                    logger.info(f"ATS Migration detected for {canonical_name}: {ats_platform} -> {new_ats}. Updating configuration.")
                    ats_platform = new_ats
                    ats_slug = new_slug
                    connector = get_connector(new_ats)
                    if connector:
                        raw_jobs = await connector.discover_jobs(ats_slug, since_timestamp=since_timestamp)
                        consecutive_zero_job_crawls = 0

            metrics["fetched"] = len(raw_jobs)
            latency_ms = (time.time() - start_time) * 1000
            
            # 2. Get existing jobs in Supabase for this company to compare hashes
            existing_jobs = await query_supabase("jobs", {
                "company_id": f"eq.{company_id}"
            })
            existing_by_ext_id = {j["external_id"]: j for j in existing_jobs if "external_id" in j}

            # 3. Track which jobs were found in this crawl to identify closed listings
            crawled_ext_ids = set()
            records_to_insert = []
            
            # Fetch allowed columns for filtering
            jobs_columns = await get_table_columns("jobs")
            registry_columns = await get_table_columns("company_registry")
            
            # Initialize language processor
            from app.normalization.language import LanguageProcessor
            lang_processor = LanguageProcessor()

            total_description_words = 0
            salary_available_count = 0
            location_complete_count = 0
            
            # Support Multi-Region Registry
            hiring_countries = set(company.get("hiring_countries") or [])
            if company.get("country"):
                hiring_countries.add(company.get("country"))

            for raw_job in raw_jobs:
                normalized = connector.normalize(raw_job)
                # Ensure we link back to the company registry ID
                normalized["company_id"] = company_id
                normalized["registry_company_id"] = company_id
                
                # Check change detection
                ext_id = raw_job.external_id
                crawled_ext_ids.add(ext_id)
                
                existing = existing_by_ext_id.get(ext_id)
                action = detect_change(normalized, existing)

                # Fetch and translate description if required (Section 7)
                desc = normalized.get("description") or ""
                title = normalized.get("title") or ""
                processed_desc, detected_lang, was_translated = lang_processor.process_job_description_sync(desc, title)
                normalized["description"] = processed_desc
                normalized["description_language"] = detected_lang
                normalized["was_translated"] = was_translated

                # Compute metrics for Quality Score (Section 10)
                desc_words = len(processed_desc.split())
                total_description_words += desc_words
                if normalized.get("salary") or getattr(raw_job, "salary_min", None) is not None or getattr(raw_job, "salary_max", None) is not None:
                    salary_available_count += 1
                loc = normalized.get("location") or ""
                if loc and loc.lower() != "unknown":
                    location_complete_count += 1
                
                # Collect job countries (Multi-Region)
                job_country = normalized.get("country")
                if job_country:
                    hiring_countries.add(job_country)

                # Compute content hash
                content_hash = compute_job_hash(normalized)
                normalized["content_hash"] = content_hash
                normalized["last_hash_change"] = int(time.time())

                # Translate camelCase to snake_case for Supabase
                supabase_record = {
                    "id": existing["id"] if existing else f"job_{uuid.uuid4().hex[:12]}",
                    "external_id": normalized.get("externalId") or f"{ats_platform}-{ext_id}",
                    "source": normalized.get("source", f"DirectATS/{ats_platform}"),
                    "title": normalized.get("title"),
                    "company": normalized.get("company"),
                    "location": normalized.get("location"),
                    "url": normalized.get("url"),
                    "active": True,
                    "description": normalized.get("description"),
                    "terms": normalized.get("terms", []),
                    "ats_platform": normalized.get("atsPlatform"),
                    "ats_slug": normalized.get("atsSlug"),
                    "ats_confidence": normalized.get("atsConfidence") if normalized.get("atsConfidence") is not None else 1.0,
                    "date_posted": normalized.get("datePosted", int(time.time())),
                    "remote_status": normalized.get("remoteStatus"),
                    "experience_level": normalized.get("experienceLevel"),
                    "employment_type": normalized.get("employmentType"),
                    "company_id": company_id,
                    "registry_company_id": company_id,
                    "content_hash": content_hash,
                    "last_hash_change": int(time.time()),
                    "is_archived": False,
                    "country": normalized.get("country"),
                    "sponsors_visa": normalized.get("sponsors_visa"),
                    "description_language": detected_lang,
                    "was_translated": was_translated,
                    "creation_time": existing["creation_time"] if existing else int(time.time() * 1000)
                }

                # Filter columns to match database schema dynamically
                filtered_record = filter_record_keys(supabase_record, jobs_columns)

                if action == ChangeAction.INSERT:
                    records_to_insert.append(filtered_record)
                    metrics["inserted"] += 1
                elif action == ChangeAction.SKIP:
                    metrics["skipped"] += 1
                elif action in (ChangeAction.UPDATE_DESCRIPTION, ChangeAction.UPDATE_REQUIREMENTS, ChangeAction.UPDATE_SALARY, ChangeAction.UPDATE_URL, ChangeAction.RESTORE):
                    # Perform update
                    await update_supabase("jobs", filtered_record, {"id": f"eq.{existing['id']}"})
                    metrics["updated"] += 1

            # Insert new jobs in batch
            if records_to_insert:
                await insert_supabase("jobs", records_to_insert)

            # 4. Identify closed jobs (existed in DB but not returned by ATS scan)
            for ext_id, existing in existing_by_ext_id.items():
                if ext_id not in crawled_ext_ids and existing.get("active", True):
                    archive_update = {
                        "active": False,
                        "is_archived": True,
                        "archived_at": int(time.time()),
                        "archive_reason": "closed_on_ats_board"
                    }
                    await update_supabase("jobs", archive_update, {"id": f"eq.{existing['id']}"})
                    metrics["archived"] += 1

            # 5. Dynamic Recalculation of Ingestion States & Dynamic Crawl Priority
            total_jobs = len(raw_jobs)
            if total_jobs > 50:
                hiring_frequency = "very_high"
            elif total_jobs > 15:
                hiring_frequency = "high"
            elif total_jobs > 5:
                hiring_frequency = "medium"
            elif total_jobs > 0:
                hiring_frequency = "low"
            else:
                hiring_frequency = "rare"

            last_job_delta = total_jobs - company.get("active_jobs_count", 0)

            # Extract peak hiring months
            peak_months = company.get("peak_hiring_months")
            if isinstance(peak_months, str):
                try:
                    peak_months = json.loads(peak_months)
                except Exception:
                    peak_months = None

            from app.crawler.priority_engine import compute_crawl_priority
            priority_res = compute_crawl_priority(
                company_size=company.get("estimated_size"),
                hiring_frequency=hiring_frequency,
                current_active_jobs=total_jobs,
                funding_stage=company.get("funding_stage"),
                peak_hiring_months=peak_months,
                consecutive_zero_job_crawls=consecutive_zero_job_crawls,
                last_job_delta=last_job_delta,
                manual_override=company.get("manual_override_priority"),
                manual_override_expiry=company.get("manual_override_expiry"),
                company_name=company.get("canonical_name")
            )

            # Crawl Statistics tracking (Crawl Statistics)
            current_stats = company.get("crawl_statistics") or {}
            if isinstance(current_stats, str):
                try:
                    current_stats = json.loads(current_stats)
                except Exception:
                    current_stats = {}
            current_stats["jobs_found"] = total_jobs
            current_stats["crawl_duration"] = round(latency_ms / 1000.0, 2)
            current_stats["failures"] = company.get("consecutive_failures", 0)
            prev_avg = current_stats.get("average_latency", latency_ms / 1000.0)
            current_stats["average_latency"] = round((prev_avg * 4 + (latency_ms / 1000.0)) / 5, 2)
            current_stats["last_success"] = int(time.time())

            # Company Health status logic
            fail_count = company.get("consecutive_failures", 0)
            if fail_count >= 5:
                health_status = "Failing"
            elif fail_count > 0:
                health_status = "Degraded"
            elif consecutive_zero_job_crawls >= 22:
                health_status = "Inactive"
            else:
                health_status = "Healthy"

            # Compute quality score (Quality Score)
            avg_word_count = (total_description_words / total_jobs) if total_jobs > 0 else 0
            salary_rate = (salary_available_count / total_jobs) if total_jobs > 0 else 0.0
            location_rate = (location_complete_count / total_jobs) if total_jobs > 0 else 0.0

            company_metrics = {
                "has_careers_page": bool(company.get("careers_page")),
                "ats_confidence": company.get("ats_confidence") or 1.0,
                "active_jobs_count": total_jobs,
                "broken_link_rate": (fail_count / 5.0) if fail_count else 0.0,
                "response_time_ms": latency_ms,
                "avg_description_word_count": avg_word_count,
                "avg_job_age_days": 5.0,
                "duplicate_rate": (metrics["skipped"] / total_jobs) if total_jobs > 0 else 0.0,
                "salary_available_rate": salary_rate,
                "location_complete_rate": location_rate
            }

            from app.registry.quality import compute_quality_score
            q_score, q_breakdown = compute_quality_score(company_metrics)

            # Map priority level to integer for Supabase column compat
            priority_map = {
                "realtime": 1,
                "high": 2,
                "standard": 3,
                "low": 4,
                "dormant": 5,
                "inactive": 10
            }
            crawl_priority_int = priority_map.get(priority_res.level, 3)

            # Update company crawl health stats and quality scores in registry
            crawl_update = {
                "last_crawled_at": int(time.time()),
                "next_crawl_at": int(time.time()) + (priority_res.next_crawl_seconds or (24 * 3600)),
                "crawl_status": "ok",
                "consecutive_failures": 0,
                "active_jobs_count": total_jobs,
                "historical_jobs_count": company.get("historical_jobs_count", 0) + metrics["inserted"],
                "last_success_at": int(time.time()),
                "updated_at": int(time.time()),
                "crawl_priority": crawl_priority_int,
                "crawl_frequency_hours": int((priority_res.next_crawl_seconds or (24 * 3600)) / 3600),
                "consecutive_zero_job_crawls": consecutive_zero_job_crawls,
                "hiring_frequency": hiring_frequency,
                "hiring_countries": list(hiring_countries),
                "quality_score": q_score,
                "quality_score_breakdown": q_breakdown,
                "crawl_statistics": current_stats,
                "health_status": health_status,
                "is_active": False if priority_res.level == "inactive" else company.get("is_active", True),
                "ats_platform": ats_platform,
                "ats_slug": ats_slug
            }

            # Filter schema columns dynamically
            filtered_crawl_update = filter_record_keys(crawl_update, registry_columns)
            # Re-attach local-only keys so update_supabase can handle them
            from app.utils.supabase import LOCAL_KEYS
            for k in LOCAL_KEYS:
                if k in crawl_update:
                    filtered_crawl_update[k] = crawl_update[k]

            await update_supabase("company_registry", filtered_crawl_update, {"id": f"eq.{company_id}"})
            
            # Post connector health report
            health_report = {
                "id": f"health_{company_id}",
                "connector_name": ats_platform,
                "company_registry_id": company_id,
                "last_check": int(time.time()),
                "status": "healthy",
                "avg_response_ms": latency_ms,
                "success_rate_7d": 1.0,
                "jobs_fetched_7d": len(raw_jobs),
                "creation_time": int(time.time() * 1000)
            }
            await insert_supabase("connector_health", [health_report])

            logger.info(f"Crawl finished for '{canonical_name}': {metrics}")
            
        except Exception as e:
            logger.error(f"Crawl failed for '{canonical_name}': {e}", exc_info=True)
            metrics["failed"] += 1
            
            # Update failures in registry with dynamic backoff
            fail_count = company.get("consecutive_failures", 0) + 1
            status = "dead" if fail_count >= 5 else "failing"
            fail_interval = 12 * 3600 if fail_count < 5 else 24 * 3600
            
            fail_update = {
                "crawl_status": status,
                "consecutive_failures": fail_count,
                "last_error": str(e),
                "next_crawl_at": int(time.time()) + fail_interval,
                "updated_at": int(time.time()),
                "health_status": "Failing" if fail_count >= 5 else "Degraded"
            }
            registry_columns = await get_table_columns("company_registry")
            filtered_fail_update = filter_record_keys(fail_update, registry_columns)
            
            from app.utils.supabase import LOCAL_KEYS
            for k in LOCAL_KEYS:
                if k in fail_update:
                    filtered_fail_update[k] = fail_update[k]

            await update_supabase("company_registry", filtered_fail_update, {"id": f"eq.{company_id}"})
            
            # Update connector health
            health_report = {
                "id": f"health_{company_id}",
                "connector_name": ats_platform,
                "company_registry_id": company_id,
                "last_check": int(time.time()),
                "status": "dead" if fail_count >= 5 else "degraded",
                "avg_response_ms": 0.0,
                "success_rate_7d": 0.0,
                "jobs_fetched_7d": 0,
                "last_error": str(e),
                "creation_time": int(time.time() * 1000)
            }
            await insert_supabase("connector_health", [health_report])

        return metrics


        return metrics

    async def crawl_all_companies(self) -> Dict[str, int]:
        """
        Scan company_registry, identify active/due companies, and crawl them.
        """
        now = int(time.time())
        # Query companies where is_active = True and next_crawl_at <= now
        due_companies = await query_supabase("company_registry", {
            "is_active": "eq.true",
            "next_crawl_at": f"lte.{now}",
            "select": "*"
        })

        if not due_companies:
            logger.info("No companies are due for crawling at this time.")
            return {}

        logger.info(f"Found {len(due_companies)} companies due for crawl.")
        
        overall_metrics = {
            "fetched": 0,
            "inserted": 0,
            "updated": 0,
            "skipped": 0,
            "archived": 0,
            "failed": 0
        }

        # Run crawls sequentially to respect rate limits
        for company in due_companies:
            metrics = await self.crawl_company(company)
            for k in overall_metrics:
                overall_metrics[k] += metrics[k]

        # Log this ingestion run
        run_record = {
            "id": f"run_{uuid.uuid4().hex[:12]}",
            "source": "autonomous_orchestrator",
            "status": "completed" if overall_metrics["failed"] == 0 else "failed",
            "jobs_fetched": overall_metrics["fetched"],
            "jobs_upserted": overall_metrics["inserted"] + overall_metrics["updated"],
            "jobs_skipped": overall_metrics["skipped"],
            "error": "Some crawls failed" if overall_metrics["failed"] > 0 else None,
            "started_at": now,
            "completed_at": int(time.time()),
            "duration": int(time.time() - now),
            "jobs_added": overall_metrics["inserted"],
            "jobs_updated": overall_metrics["updated"],
            "jobs_archived": overall_metrics["archived"],
            "duplicates": overall_metrics["skipped"],
            "errors": overall_metrics["failed"],
            "connector_name": "IngestionOrchestrator",
            "companies_crawled": len(due_companies) - overall_metrics["failed"],
            "companies_failed": overall_metrics["failed"],
            "incremental": True,
            "creation_time": int(time.time() * 1000)
        }
        await insert_supabase("job_ingestion_runs", [run_record])

        return overall_metrics
