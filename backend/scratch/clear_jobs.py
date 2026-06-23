import os
import sys
import asyncio
import httpx
from dotenv import load_dotenv

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from app.utils.supabase import SUPABASE_URL, SUPABASE_KEY

async def main():
    headers = {
        "apikey": SUPABASE_KEY or "",
        "Authorization": f"Bearer {SUPABASE_KEY}" if SUPABASE_KEY else "",
        "Content-Type": "application/json"
    }

    print("Clearing jobs table in batches...")
    
    # We will fetch IDs and delete them in batches of 500
    deleted_total = 0
    while True:
        # Fetch 500 IDs
        url = f"{SUPABASE_URL}/rest/v1/jobs?select=id&limit=500"
        async with httpx.AsyncClient(timeout=30.0) as client:
            r = await client.get(url, headers=headers)
            if r.status_code != 200:
                print(f"Error fetching: {r.status_code}")
                break
                
            jobs = r.json()
            if not jobs:
                print("Jobs table is completely empty.")
                break
                
            ids = [j["id"] for j in jobs]
            id_filter = ",".join(ids)
            
            # Delete these IDs
            del_url = f"{SUPABASE_URL}/rest/v1/jobs?id=in.({id_filter})"
            dr = await client.delete(del_url, headers=headers)
            if dr.status_code not in (200, 204):
                print(f"Error deleting: {dr.status_code} - {dr.text}")
                break
                
            deleted_total += len(ids)
            print(f"Deleted batch of {len(ids)} jobs (Total cleared: {deleted_total}).")
            await asyncio.sleep(0.1)

if __name__ == "__main__":
    asyncio.run(main())
