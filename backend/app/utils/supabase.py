import os
import httpx
import logging
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv

logger = logging.getLogger(__name__)

# Load environment
load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://ydupvcyahyjdvfxxwiti.supabase.co").rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

# Headers for PostgREST
HEADERS = {
    "apikey": SUPABASE_KEY or "",
    "Authorization": f"Bearer {SUPABASE_KEY}" if SUPABASE_KEY else "",
    "Content-Type": "application/json"
}

LOCAL_KEYS = {
    "quality_score", "quality_score_breakdown", "funding_stage",
    "hiring_frequency", "peak_hiring_months", "consecutive_zero_job_crawls",
    "manual_override_priority", "manual_override_expiry", "crawl_statistics",
    "health_status"
}

async def query_supabase(table: str, params: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
    """Query a table in Supabase via PostgREST."""
    if not SUPABASE_KEY:
        logger.error("SUPABASE_KEY is missing!")
        return []
    
    url = f"{SUPABASE_URL}/rest/v1/{table}"
    async with httpx.AsyncClient() as client:
        try:
            r = await client.get(url, headers=HEADERS, params=params, timeout=20.0)
            if r.status_code == 404:
                logger.debug(f"Table {table} not found (404)")
                return []
            if r.status_code != 200:
                logger.error(f"Supabase GET {table} failed: status={r.status_code}, body={r.text}")
                return []
            results = r.json()
            
            # Merge local SQLite extensions if querying company_registry
            if table == "company_registry" and results:
                from app.registry.local_db import get_local_extension
                for row in results:
                    cid = row.get("id")
                    if cid:
                        local_data = get_local_extension(cid)
                        for k, v in local_data.items():
                            if k != "company_id" and v is not None:
                                row[k] = v
            return results
        except Exception as e:
            logger.error(f"Supabase GET {table} exception: {e}")
            return []

async def insert_supabase(table: str, records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Insert or upsert multiple records into a Supabase table."""
    if not records:
        return []
    if not SUPABASE_KEY:
        logger.error("SUPABASE_KEY is missing!")
        return []

    # Intercept local SQLite extensions for company_registry
    local_saves = []
    cleaned_records = []
    
    if table == "company_registry":
        from app.registry.local_db import save_local_extension
        for record in records:
            cid = record.get("id")
            if cid:
                local_data = {k: v for k, v in record.items() if k in LOCAL_KEYS}
                if local_data:
                    local_saves.append((cid, local_data))
                cleaned_record = {k: v for k, v in record.items() if k not in LOCAL_KEYS}
                cleaned_records.append(cleaned_record)
            else:
                cleaned_records.append(record)
    else:
        cleaned_records = records

    url = f"{SUPABASE_URL}/rest/v1/{table}"
    # Prefer return=representation to get back the inserted records
    headers = HEADERS.copy()
    headers["Prefer"] = "return=representation,resolution=merge-duplicates"
    
    async with httpx.AsyncClient() as client:
        try:
            r = await client.post(url, json=cleaned_records, headers=headers, timeout=30.0)
            if r.status_code not in (200, 201):
                logger.error(f"Supabase POST {table} failed: status={r.status_code}, body={r.text}")
                return []
            
            # Save to SQLite if POST succeeded
            if table == "company_registry" and local_saves:
                for cid, local_data in local_saves:
                    save_local_extension(cid, local_data)
                    
            inserted = r.json()
            
            # Merge back local fields for returned rows
            if table == "company_registry" and inserted:
                from app.registry.local_db import get_local_extension
                for row in inserted:
                    cid = row.get("id")
                    if cid:
                        local_data = get_local_extension(cid)
                        for k, v in local_data.items():
                            if k != "company_id" and v is not None:
                                row[k] = v
            return inserted
        except Exception as e:
            logger.error(f"Supabase POST {table} exception: {e}")
            return []

async def update_supabase(table: str, record: Dict[str, Any], filters: Dict[str, str]) -> List[Dict[str, Any]]:
    """Update records matching filters in a Supabase table."""
    if not SUPABASE_KEY:
        logger.error("SUPABASE_KEY is missing!")
        return []

    # Intercept local SQLite extensions for company_registry
    local_data_to_save = {}
    cleaned_record = record
    
    if table == "company_registry":
        # Extract company_id from filters (e.g. eq.comp_xxx)
        cid = None
        id_filter = filters.get("id") or ""
        if id_filter.startswith("eq."):
            cid = id_filter.replace("eq.", "")
        
        if cid:
            local_data_to_save = {k: v for k, v in record.items() if k in LOCAL_KEYS}
            cleaned_record = {k: v for k, v in record.items() if k not in LOCAL_KEYS}

    url = f"{SUPABASE_URL}/rest/v1/{table}"
    headers = HEADERS.copy()
    headers["Prefer"] = "return=representation"
    
    async with httpx.AsyncClient() as client:
        try:
            r = await client.patch(url, json=cleaned_record, headers=headers, params=filters, timeout=20.0)
            if r.status_code not in (200, 204):
                logger.error(f"Supabase PATCH {table} failed: status={r.status_code}, body={r.text}")
                return []
            
            # Save local extensions if database update succeeded
            if table == "company_registry" and local_data_to_save and cid:
                from app.registry.local_db import save_local_extension
                save_local_extension(cid, local_data_to_save)
                
            updated = r.json() if r.status_code == 200 else []
            
            # Merge back local fields for returned rows
            if table == "company_registry" and updated:
                from app.registry.local_db import get_local_extension
                for row in updated:
                    cid = row.get("id")
                    if cid:
                        local_data = get_local_extension(cid)
                        for k, v in local_data.items():
                            if k != "company_id" and v is not None:
                                row[k] = v
            return updated
        except Exception as e:
            logger.error(f"Supabase PATCH {table} exception: {e}")
            return []

async def delete_supabase(table: str, filters: Dict[str, str]) -> bool:
    """Delete records matching filters in a Supabase table."""
    if not SUPABASE_KEY:
        logger.error("SUPABASE_KEY is missing!")
        return False

    # Also clean up local SQLite if delete succeeds
    cid = None
    if table == "company_registry":
        id_filter = filters.get("id") or ""
        if id_filter.startswith("eq."):
            cid = id_filter.replace("eq.", "")

    url = f"{SUPABASE_URL}/rest/v1/{table}"
    async with httpx.AsyncClient() as client:
        try:
            r = await client.delete(url, headers=HEADERS, params=filters, timeout=20.0)
            if r.status_code not in (200, 204):
                logger.error(f"Supabase DELETE {table} failed: status={r.status_code}, body={r.text}")
                return False
            
            if table == "company_registry" and cid:
                try:
                    import sqlite3
                    from app.registry.local_db import DB_PATH
                    conn = sqlite3.connect(DB_PATH)
                    cursor = conn.cursor()
                    cursor.execute("DELETE FROM company_extensions WHERE company_id = ?", (cid,))
                    conn.commit()
                    conn.close()
                except Exception as ex:
                    logger.error(f"Error cleaning up local SQLite on delete: {ex}")
            return True
        except Exception as e:
            logger.error(f"Supabase DELETE {table} exception: {e}")
            return False

# Ingestion runs helpers for migrating Convex ingestionRuns tasks
import uuid
import time

async def get_active_ingestion_run() -> Optional[Dict[str, Any]]:
    runs = await query_supabase("job_ingestion_runs", {"status": "eq.running"})
    return runs[0] if runs else None

async def create_ingestion_run(source: str) -> str:
    run_id = f"run_{uuid.uuid4().hex[:12]}"
    now = int(time.time() * 1000)
    record = {
        "id": run_id,
        "source": source,
        "status": "running",
        "jobs_fetched": 0,
        "jobs_upserted": 0,
        "jobs_skipped": 0,
        "started_at": now,
        "creation_time": now,
        "jobs_added": 0,
        "jobs_updated": 0,
        "jobs_archived": 0,
        "jobs_removed": 0,
        "duplicates": 0,
        "errors": 0,
        "companies_crawled": 0,
        "companies_failed": 0,
        "incremental": True
    }
    await insert_supabase("job_ingestion_runs", [record])
    return run_id

async def update_ingestion_run_progress(run_id: str, fetched: int, upserted: int, skipped: int):
    await update_supabase(
        "job_ingestion_runs",
        {
            "jobs_fetched": fetched,
            "jobs_upserted": upserted,
            "jobs_skipped": skipped,
            "duplicates": skipped
        },
        {"id": f"eq.{run_id}"}
    )

async def complete_ingestion_run(run_id: str, metrics: Dict[str, Any]):
    now = int(time.time() * 1000)
    record = {
        "status": "completed",
        "completed_at": now,
        "jobs_fetched": metrics.get("jobsFetched", metrics.get("jobs_fetched", 0)),
        "jobs_upserted": metrics.get("jobsUpserted", metrics.get("jobs_upserted", 0)),
        "jobs_skipped": metrics.get("jobsSkipped", metrics.get("jobs_skipped", 0)),
        "duration": metrics.get("duration", 0),
        "jobs_added": metrics.get("jobsAdded", metrics.get("jobs_added", 0)),
        "jobs_updated": metrics.get("jobsUpdated", metrics.get("jobs_updated", 0)),
        "jobs_archived": metrics.get("jobsArchived", metrics.get("jobs_archived", 0)),
        "jobs_removed": metrics.get("jobsRemoved", metrics.get("jobs_removed", 0)),
        "duplicates": metrics.get("duplicates", metrics.get("jobsSkipped", 0)),
        "errors": metrics.get("errors", 0),
        "companies_crawled": metrics.get("companiesCrawled", 0),
        "companies_failed": metrics.get("companiesFailed", 0)
    }
    await update_supabase("job_ingestion_runs", record, {"id": f"eq.{run_id}"})

async def fail_ingestion_run(run_id: str, error_msg: str, metrics: Optional[Dict[str, Any]] = None):
    now = int(time.time() * 1000)
    record = {
        "status": "failed",
        "completed_at": now,
        "error": error_msg
    }
    if metrics:
        record.update({
            "jobs_fetched": metrics.get("jobsFetched", metrics.get("jobs_fetched", 0)),
            "jobs_upserted": metrics.get("jobsUpserted", metrics.get("jobs_upserted", 0)),
            "jobs_skipped": metrics.get("jobsSkipped", metrics.get("jobs_skipped", 0)),
            "duration": metrics.get("duration", 0),
            "jobs_added": metrics.get("jobsAdded", metrics.get("jobs_added", 0)),
            "jobs_updated": metrics.get("jobsUpdated", metrics.get("jobs_updated", 0)),
            "jobs_archived": metrics.get("jobsArchived", metrics.get("jobs_archived", 0)),
            "jobs_removed": metrics.get("jobsRemoved", metrics.get("jobs_removed", 0)),
            "duplicates": metrics.get("duplicates", metrics.get("jobsSkipped", 0)),
            "errors": metrics.get("errors", 0),
        })
    await update_supabase("job_ingestion_runs", record, {"id": f"eq.{run_id}"})

async def get_recent_ingestion_runs(limit: int = 1) -> List[Dict[str, Any]]:
    params = {
        "order": "started_at.desc",
        "limit": str(limit)
    }
    return await query_supabase("job_ingestion_runs", params)
