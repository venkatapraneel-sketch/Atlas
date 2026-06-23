import os
import sys
import httpx
import asyncio
from dotenv import load_dotenv

# Setup paths
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

SUPABASE_URL = os.getenv("SUPABASE_URL", "https://ydupvcyahyjdvfxxwiti.supabase.co").rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

async def verify():
    if not SUPABASE_KEY:
        print("ERROR: SUPABASE_KEY is missing!")
        return

    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json"
    }

    # We want to check row counts for some core tables and inspect if company_registry exists
    tables_to_check = [
        "users", "companies", "canonical_groups", "jobs", "resumes", 
        "candidate_profiles", "job_matches", "saved_jobs", "applications",
        "job_ingestion_runs", "candidate_intelligence", "job_intelligence", 
        "job_descriptions", "job_match_details"
    ]

    print("Checking migrated data tables:")
    async with httpx.AsyncClient() as client:
        for table in tables_to_check:
            url = f"{SUPABASE_URL}/rest/v1/{table}?select=count"
            # Add Prefer header for exact count
            headers_count = headers.copy()
            headers_count["Prefer"] = "count=exact"
            try:
                response = await client.get(url, headers=headers_count)
                if response.status_code == 200:
                    content_range = response.headers.get("Content-Range", "")
                    count = content_range.split("/")[-1] if "/" in content_range else "unknown"
                    print(f"  - Table '{table}': {count} records (Status: {response.status_code})")
                else:
                    print(f"  - Table '{table}': ERROR {response.status_code} - {response.text}")
            except Exception as e:
                print(f"  - Table '{table}': Exception: {e}")

        # Now check if new Phase A tables/columns exist
        print("\nChecking Phase A schema additions:")
        
        # Test table: company_registry
        try:
            url = f"{SUPABASE_URL}/rest/v1/company_registry?select=count"
            response = await client.get(url, headers=headers)
            if response.status_code == 200:
                print("  - Table 'company_registry': EXISTS")
            else:
                print(f"  - Table 'company_registry': DOES NOT EXIST or error (Status: {response.status_code}, details: {response.text})")
        except Exception as e:
            print(f"  - Table 'company_registry': Exception: {e}")

        # Test table: connector_health
        try:
            url = f"{SUPABASE_URL}/rest/v1/connector_health?select=count"
            response = await client.get(url, headers=headers)
            if response.status_code == 200:
                print("  - Table 'connector_health': EXISTS")
            else:
                print(f"  - Table 'connector_health': DOES NOT EXIST or error (Status: {response.status_code})")
        except Exception as e:
            print(f"  - Table 'connector_health': Exception: {e}")

        # Test table: company_discovery_queue
        try:
            url = f"{SUPABASE_URL}/rest/v1/company_discovery_queue?select=count"
            response = await client.get(url, headers=headers)
            if response.status_code == 200:
                print("  - Table 'company_discovery_queue': EXISTS")
            else:
                print(f"  - Table 'company_discovery_queue': DOES NOT EXIST or error (Status: {response.status_code})")
        except Exception as e:
            print(f"  - Table 'company_discovery_queue': Exception: {e}")

        # Test if new column in jobs works by querying it
        try:
            url = f"{SUPABASE_URL}/rest/v1/jobs?select=content_hash&limit=1"
            response = await client.get(url, headers=headers)
            if response.status_code == 200:
                print("  - Column 'jobs.content_hash': EXISTS")
            else:
                print(f"  - Column 'jobs.content_hash': DOES NOT EXIST or error (Status: {response.status_code}, details: {response.text})")
        except Exception as e:
            print(f"  - Column 'jobs.content_hash': Exception: {e}")

if __name__ == "__main__":
    asyncio.run(verify())
