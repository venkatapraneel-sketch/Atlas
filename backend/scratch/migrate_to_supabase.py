import os
import sys
import json
import re
import httpx
import asyncio
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv

# Setup paths
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

CONVEX_URL = os.getenv("CONVEX_URL")
CONVEX_DEPLOY_KEY = os.getenv("CONVEX_DEPLOY_KEY")

# Read Supabase settings
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://ydupvcyahyjdvfxxwiti.supabase.co").rstrip("/")
# Key must be the Service Role Key to bypass RLS
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

def to_snake_case(name: str) -> str:
    if name == "_id":
        return "id"
    if name == "_creationTime":
        return "creation_time"
    s1 = re.sub('(.)([A-Z][a-z]+)', r'\1_\2', name)
    return re.sub('([a-z0-9])([A-Z])', r'\1_\2', s1).lower()

def map_record(record: Dict[str, Any]) -> Dict[str, Any]:
    mapped = {}
    for k, v in record.items():
        mapped_key = to_snake_case(k)
        # Convert values if needed (numbers are fine, arrays/objects map directly to JSONB/Array)
        if k == "_creationTime":
            mapped["creation_time"] = int(v)
        else:
            mapped[mapped_key] = v
    return mapped

async def call_convex_query(table_name: str) -> List[Dict[str, Any]]:
    """Fetch all records for a table from Convex using the migration:getTableData query."""
    url = f"{CONVEX_URL}/api/query"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {CONVEX_DEPLOY_KEY}"
    }
    payload = {
        "path": "migration:getTableData",
        "args": {"tableName": table_name},
        "format": "json"
    }
    
    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(url, json=payload, headers=headers)
        if response.status_code != 200:
            raise RuntimeError(f"Convex query failed: {response.text}")
        res = response.json()
        if res.get("status") == "error":
            raise ValueError(f"Convex returned error: {res.get('errorMessage')}")
        return res.get("value", [])

async def insert_to_supabase(client: httpx.AsyncClient, table_name: str, records: List[Dict[str, Any]], headers: dict):
    """Insert or upsert records into a Supabase table."""
    if not records:
        return
        
    # Translate table name to snake_case if necessary
    # Convex schema names vs PostgreSQL table names
    table_mappings = {
        "users": "users",
        "resumes": "resumes",
        "candidate_profiles": "candidate_profiles",
        "jobs": "jobs",
        "job_matches": "job_matches",
        "saved_jobs": "saved_jobs",
        "applications": "applications",
        "processing_jobs": "processing_jobs",
        "companies": "companies",
        "job_ingestion_runs": "job_ingestion_runs",
        "candidate_intelligence": "candidate_intelligence",
        "job_intelligence": "job_intelligence",
        "match_history": "match_history",
        "match_weights": "match_weights",
        "career_profiles": "career_profiles",
        "resume_versions": "resume_versions",
        "cover_letters": "cover_letters",
        "interview_sessions": "interview_sessions",
        "career_recommendations": "career_recommendations",
        "career_analytics": "career_analytics",
        "opportunity_radar": "opportunity_radar",
        "company_intelligence": "company_intelligence",
        "job_descriptions": "job_descriptions",
        "job_match_details": "job_match_details",
        "canonical_groups": "canonical_groups"
    }
    
    pg_table = table_mappings.get(table_name, table_name)
    url = f"{SUPABASE_URL}/rest/v1/{pg_table}"
    
    # Supabase REST API upsert headers
    upsert_headers = headers.copy()
    upsert_headers["Prefer"] = "resolution=merge-duplicates"
    
    # Batch upsert 200 records at a time
    batch_size = 200
    for i in range(0, len(records), batch_size):
        batch = records[i:i+batch_size]
        mapped_batch = [map_record(r) for r in batch]
        
        response = await client.post(url, json=mapped_batch, headers=upsert_headers)
        if response.status_code not in (200, 201):
            # Print payload snippet for debugging
            snippet = json.dumps(mapped_batch[0], indent=2)[:500]
            print(f"Error upserting to {pg_table}: {response.status_code} - {response.text}")
            print(f"Sample payload:\n{snippet}")
            raise RuntimeError(f"Supabase upsert failed for table {pg_table}")

async def run_migration():
    if not SUPABASE_KEY:
        print("ERROR: SUPABASE_KEY (Service Role Key) environment variable must be set!")
        print("Please provide it via environment variable or in backend/.env")
        return
        
    print(f"Connecting to Convex: {CONVEX_URL}")
    print(f"Connecting to Supabase: {SUPABASE_URL}")
    
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json"
    }
    
    # 1. Fetch all data from Convex in parallel/sequence
    convex_tables = [
        "users",
        "companies",
        "canonical_groups",
        "jobs",
        "resumes",
        "candidate_profiles",
        "job_matches",
        "saved_jobs",
        "applications",
        "processing_jobs",
        "job_ingestion_runs",
        "candidate_intelligence",
        "job_intelligence",
        "match_history",
        "match_weights",
        "career_profiles",
        "resume_versions",
        "cover_letters",
        "interview_sessions",
        "career_recommendations",
        "career_analytics",
        "opportunity_radar",
        "company_intelligence",
        "job_descriptions",
        "job_match_details"
    ]
    
    db_snapshot = {}
    print("\n--- Phase 1: Fetching all tables from Convex ---")
    for table in convex_tables:
        try:
            print(f"Fetching table '{table}'...")
            data = await call_convex_query(table)
            db_snapshot[table] = data
            print(f"  Successfully fetched {len(data)} records from '{table}'")
        except Exception as e:
            print(f"  Error fetching table '{table}': {e}")
            return
            
    print("\n--- Phase 2: Migrating to Supabase ---")
    async with httpx.AsyncClient(timeout=60.0) as client:
        # Step A: Independent tables
        print("Migrating independent tables (users, companies)...")
        await insert_to_supabase(client, "users", db_snapshot.get("users", []), headers)
        await insert_to_supabase(client, "companies", db_snapshot.get("companies", []), headers)
        
        # Step B: Canonical groups (insert representative_job_id as NULL to avoid circular dependency)
        print("Migrating canonical_groups (Pass 1 - representative_job_id set to null)...")
        groups = db_snapshot.get("canonical_groups", [])
        if groups:
            groups_temp = []
            for g in groups:
                g_copy = g.copy()
                g_copy["representativeJobId"] = None # set to null for insert
                groups_temp.append(g_copy)
            await insert_to_supabase(client, "canonical_groups", groups_temp, headers)
            
        # Step C: Jobs (can now reference users, companies, and canonical groups)
        print("Migrating jobs...")
        await insert_to_supabase(client, "jobs", db_snapshot.get("jobs", []), headers)
        
        # Step D: Resumes (can now reference users and jobs)
        print("Migrating resumes...")
        await insert_to_supabase(client, "resumes", db_snapshot.get("resumes", []), headers)
        
        # Step E: All remaining dependent tables
        dependent_tables = [
            "candidate_profiles",
            "job_matches",
            "saved_jobs",
            "applications",
            "processing_jobs",
            "job_ingestion_runs",
            "candidate_intelligence",
            "job_intelligence",
            "match_history",
            "match_weights",
            "career_profiles",
            "resume_versions",
            "cover_letters",
            "interview_sessions",
            "career_recommendations",
            "career_analytics",
            "opportunity_radar",
            "company_intelligence",
            "job_descriptions",
            "job_match_details"
        ]
        
        for table in dependent_tables:
            print(f"Migrating dependent table '{table}'...")
            await insert_to_supabase(client, table, db_snapshot.get(table, []), headers)
            
        # Step F: Canonical groups representative jobs update (Pass 2)
        print("Finalizing canonical_groups (Pass 2 - updating representative_job_id)...")
        if groups:
            await insert_to_supabase(client, "canonical_groups", groups, headers)
            
    print("\n==============================================")
    print("MIGRATION COMPLETED SUCCESSFULLY!")
    print("==============================================")

if __name__ == "__main__":
    asyncio.run(run_migration())
