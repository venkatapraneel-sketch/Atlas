import sqlite3
import os
import json
import logging
from typing import Dict, Any, Optional

logger = logging.getLogger(__name__)

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "company_registry_extended.db")

def init_db():
    """Initializes the local SQLite database for company registry extensions."""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # Create table for extended company attributes
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS company_extensions (
                company_id TEXT PRIMARY KEY,
                quality_score REAL DEFAULT 0.0,
                quality_score_breakdown TEXT, -- JSON representation
                funding_stage TEXT,
                hiring_frequency TEXT DEFAULT 'medium',
                peak_hiring_months TEXT, -- JSON array of ints
                consecutive_zero_job_crawls INTEGER DEFAULT 0,
                manual_override_priority TEXT,
                manual_override_expiry REAL,
                crawl_statistics TEXT, -- JSON representation
                health_status TEXT DEFAULT 'Healthy'
            )
        """)
        
        conn.commit()
        conn.close()
        logger.info(f"Local SQL database initialized at {DB_PATH}")
    except Exception as e:
        logger.error(f"Failed to initialize local SQLite database: {e}")

# Initialize db on module load
init_db()

def get_local_extension(company_id: str) -> Dict[str, Any]:
    """Retrieves all extended properties for a company from local SQLite."""
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM company_extensions WHERE company_id = ?", (company_id,))
        row = cursor.fetchone()
        conn.close()
        
        if not row:
            return {}
            
        data = dict(row)
        
        # Decode JSON columns
        if data.get("quality_score_breakdown"):
            try:
                data["quality_score_breakdown"] = json.loads(data["quality_score_breakdown"])
            except Exception:
                data["quality_score_breakdown"] = {}
                
        if data.get("peak_hiring_months"):
            try:
                data["peak_hiring_months"] = json.loads(data["peak_hiring_months"])
            except Exception:
                data["peak_hiring_months"] = []
                
        if data.get("crawl_statistics"):
            try:
                data["crawl_statistics"] = json.loads(data["crawl_statistics"])
            except Exception:
                data["crawl_statistics"] = {}
                
        return data
    except Exception as e:
        logger.error(f"Error reading local extensions for {company_id}: {e}")
        return {}

def save_local_extension(company_id: str, data: Dict[str, Any]) -> None:
    """Updates/inserts company extended properties in local SQLite."""
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        
        # Fetch current record to merge
        cursor.execute("SELECT * FROM company_extensions WHERE company_id = ?", (company_id,))
        exists = cursor.fetchone() is not None
        
        # Format JSON columns
        qs_breakdown = data.get("quality_score_breakdown")
        if qs_breakdown is not None and not isinstance(qs_breakdown, str):
            qs_breakdown = json.dumps(qs_breakdown)
            
        peak_months = data.get("peak_hiring_months")
        if peak_months is not None and not isinstance(peak_months, str):
            peak_months = json.dumps(peak_months)
            
        crawl_stats = data.get("crawl_statistics")
        if crawl_stats is not None and not isinstance(crawl_stats, str):
            crawl_stats = json.dumps(crawl_stats)
            
        if exists:
            # Dynamically construct update statement to support partial updates
            update_fields = []
            params = []
            
            allowed_cols = [
                "quality_score", "quality_score_breakdown", "funding_stage",
                "hiring_frequency", "peak_hiring_months", "consecutive_zero_job_crawls",
                "manual_override_priority", "manual_override_expiry", "crawl_statistics",
                "health_status"
            ]
            
            for col in allowed_cols:
                if col in data:
                    val = data[col]
                    if col == "quality_score_breakdown":
                        val = qs_breakdown
                    elif col == "peak_hiring_months":
                        val = peak_months
                    elif col == "crawl_statistics":
                        val = crawl_stats
                    update_fields.append(f"{col} = ?")
                    params.append(val)
                    
            if update_fields:
                params.append(company_id)
                query = f"UPDATE company_extensions SET {', '.join(update_fields)} WHERE company_id = ?"
                cursor.execute(query, params)
        else:
            cursor.execute("""
                INSERT INTO company_extensions (
                    company_id, quality_score, quality_score_breakdown, funding_stage,
                    hiring_frequency, peak_hiring_months, consecutive_zero_job_crawls,
                    manual_override_priority, manual_override_expiry, crawl_statistics,
                    health_status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                company_id,
                data.get("quality_score", 0.0),
                qs_breakdown,
                data.get("funding_stage"),
                data.get("hiring_frequency", "medium"),
                peak_months,
                data.get("consecutive_zero_job_crawls", 0),
                data.get("manual_override_priority"),
                data.get("manual_override_expiry"),
                crawl_stats,
                data.get("health_status", "Healthy")
            ))
            
        conn.commit()
        conn.close()
    except Exception as e:
        logger.error(f"Error saving local extensions for {company_id}: {e}")
