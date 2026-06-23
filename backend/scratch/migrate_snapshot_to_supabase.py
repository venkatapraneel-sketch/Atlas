import os
import sys
import json
import re
import httpx
import asyncio
from typing import List, Dict, Any
from dotenv import load_dotenv

# Setup paths
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

# Read Supabase settings
SUPABASE_URL = os.getenv("SUPABASE_URL", "https://ydupvcyahyjdvfxxwiti.supabase.co").rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

SNAPSHOT_DIR = os.path.abspath(os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "ATLAS-Jobs-main",
    "snapshot"
))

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
        if k == "_creationTime":
            mapped["creation_time"] = int(float(v))
        elif isinstance(v, float) and v.is_integer():
            mapped[mapped_key] = int(v)
        elif isinstance(v, (int, float)) and mapped_key.endswith(('_at', '_time', '_posted', 'tier')):
            mapped[mapped_key] = int(v)
        else:
            mapped[mapped_key] = v
    return mapped

def load_jsonl_table(table_name: str) -> List[Dict[str, Any]]:
    file_path = os.path.join(SNAPSHOT_DIR, table_name, "documents.jsonl")
    if not os.path.exists(file_path):
        return []
    records = []
    with open(file_path, "r", encoding="utf-8") as f:
        for line in f:
            if line.strip():
                records.append(json.loads(line))
    return records

async def insert_to_supabase(client: httpx.AsyncClient, table_name: str, records: List[Dict[str, Any]], headers: dict):
    if not records:
        return
        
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
    
    upsert_headers = headers.copy()
    upsert_headers["Prefer"] = "resolution=merge-duplicates"
    
    batch_size = 200
    for i in range(0, len(records), batch_size):
        batch = records[i:i+batch_size]
        mapped_batch = [map_record(r) for r in batch]
        
        # Ensure all object keys match in this batch to prevent PGRST102 errors
        all_keys = set()
        for r in mapped_batch:
            all_keys.update(r.keys())
        for r in mapped_batch:
            for key in all_keys:
                if key not in r:
                    r[key] = None
        
        response = await client.post(url, json=mapped_batch, headers=upsert_headers)
        if response.status_code not in (200, 201):
            snippet = json.dumps(mapped_batch[0], indent=2)[:500]
            print(f"Error upserting to {pg_table}: {response.status_code} - {response.text}")
            print(f"Sample payload:\n{snippet}")
            raise RuntimeError(f"Supabase upsert failed for table {pg_table}")

async def run_migration():
    if not SUPABASE_KEY:
        print("ERROR: SUPABASE_KEY (Service Role Key) environment variable must be set!")
        return
        
    print(f"Reading snapshot directory: {SNAPSHOT_DIR}")
    print(f"Connecting to Supabase: {SUPABASE_URL}")
    
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json"
    }
    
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
    print("\n--- Phase 1: Loading all tables from JSONL files ---")
    for table in convex_tables:
        try:
            data = load_jsonl_table(table)
            db_snapshot[table] = data
            print(f"Loaded {len(data)} records for table '{table}'")
        except Exception as e:
            print(f"Error loading table '{table}': {e}")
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
                g_copy["representativeJobId"] = None
                groups_temp.append(g_copy)
            await insert_to_supabase(client, "canonical_groups", groups_temp, headers)
            
        # Step C: Jobs
        print("Migrating jobs...")
        await insert_to_supabase(client, "jobs", db_snapshot.get("jobs", []), headers)
        
        # Step D: Resumes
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
    print("MIGRATION COMPLETED SUCCESSFULLY FROM SNAPSHOT!")
    print("==============================================")

if __name__ == "__main__":
    asyncio.run(run_migration())
