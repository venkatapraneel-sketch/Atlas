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
        "Content-Type": "application/json",
        "Prefer": "count=exact"
    }

    # We will search for common Indian city keywords in locations
    indian_keywords = [
        "india", "bengaluru", "bangalore", "hyderabad", "mumbai", 
        "pune", "chennai", "noida", "gurugram", "gurgaon", 
        "delhi", "kolkata", "ahmedabad", "jaipur"
    ]
    
    # We will build the PostgREST or filter
    or_filter = ",".join(f"location.ilike.*{kw}*" for kw in indian_keywords)
    url = f"{SUPABASE_URL}/rest/v1/jobs?or=({or_filter})&country=is.null"
    
    print(f"Executing batch update on Supabase...")
    async with httpx.AsyncClient() as client:
        # Patch the jobs matching the filter to set country = "India"
        r = await client.patch(url, json={"country": "India"}, headers=headers)
        if r.status_code in (200, 201, 204, 206):
            print(f"Batch update completed successfully! Updated jobs to country='India'.")
        else:
            print(f"Error executing batch update: status={r.status_code}, body={r.text}")

        # Now query total count of country='India'
        r = await client.get(f"{SUPABASE_URL}/rest/v1/jobs?country=eq.India&select=count", headers=headers)
        india_count = r.headers.get("Content-Range", "").split("/")[-1] if r.status_code in (200, 206) else "unknown"
        print(f"Total jobs with country='India' in Supabase now: {india_count}")

if __name__ == "__main__":
    asyncio.run(main())
