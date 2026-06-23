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

async def get_count(table: str, query: str = "") -> str:
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Prefer": "count=exact"
    }
    url = f"{SUPABASE_URL}/rest/v1/{table}?select=count{query}"
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(url, headers=headers, timeout=30.0)
            if response.status_code in (200, 206):
                content_range = response.headers.get("Content-Range", "")
                return content_range.split("/")[-1] if "/" in content_range else "0"
            return f"Error {response.status_code}: {response.text}"
        except Exception as e:
            import traceback
            return f"Exception: {e}\n{traceback.format_exc()}"

async def main():
    total_jobs = await get_count("jobs")
    active_jobs = await get_count("jobs", "&active=eq.true")
    companies = await get_count("company_registry")
    active_companies = await get_count("company_registry", "&is_active=eq.true")
    queued = await get_count("company_discovery_queue")
    pending_queued = await get_count("company_discovery_queue", "&status=eq.pending")
    
    print(f"Total jobs: {total_jobs}")
    print(f"Active jobs: {active_jobs}")
    print(f"Total companies in registry: {companies}")
    print(f"Active companies in registry: {active_companies}")
    print(f"Total entries in discovery queue: {queued}")
    print(f"Pending entries in discovery queue: {pending_queued}")

if __name__ == "__main__":
    asyncio.run(main())
