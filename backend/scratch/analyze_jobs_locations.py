import os
import sys
import asyncio
import httpx
from dotenv import load_dotenv

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from app.utils.supabase import SUPABASE_URL, SUPABASE_KEY, update_supabase

async def analyze():
    headers = {
        "apikey": SUPABASE_KEY or "",
        "Authorization": f"Bearer {SUPABASE_KEY}" if SUPABASE_KEY else "",
        "Content-Type": "application/json"
    }

    print("Fetching jobs from Supabase...")
    # Fetch all jobs in batches to find Indian locations
    # We will query PostgREST directly using pagination
    all_indian_jobs = []
    limit = 1000
    offset = 0
    
    # We will search for common Indian city keywords in locations
    indian_keywords = [
        "india", "bengaluru", "bangalore", "hyderabad", "mumbai", 
        "pune", "chennai", "noida", "gurugram", "gurgaon", 
        "delhi", "kolkata", "ahmedabad", "jaipur"
    ]
    
    while True:
        url = f"{SUPABASE_URL}/rest/v1/jobs?select=id,location,country,company&limit={limit}&offset={offset}"
        async with httpx.AsyncClient() as client:
            r = await client.get(url, headers=headers)
            if r.status_code != 200:
                print(f"Error fetching jobs: status={r.status_code}, body={r.text}")
                break
                
            jobs = r.json()
            if not jobs:
                break
                
            for j in jobs:
                loc = (j.get("location") or "").lower()
                country = (j.get("country") or "").lower()
                
                is_india = False
                for kw in indian_keywords:
                    if kw in loc:
                        is_india = True
                        break
                        
                if is_india:
                    all_indian_jobs.append(j)
            
            offset += limit
            print(f"  Processed {offset} jobs, found {len(all_indian_jobs)} India-related so far...")
            
    print(f"\nDone searching! Total India-related jobs found in database: {len(all_indian_jobs)}")
    
    # Let's count how many have country field set to India
    already_tagged = sum(1 for j in all_indian_jobs if j.get("country") == "India")
    untagged = len(all_indian_jobs) - already_tagged
    print(f"  Already tagged with country='India': {already_tagged}")
    print(f"  Untagged: {untagged}")
    
    if untagged > 0:
        print("\nUpdating untagged jobs in Supabase to country='India'...")
        # Update country to "India" in batches
        # We can update them individually or in batch. Since postgrest allows updates by filter,
        # but since we want to target specific job IDs, we can update them.
        # Let's do it using update_supabase
        updated = 0
        for j in all_indian_jobs:
            if j.get("country") != "India":
                # update
                await update_supabase("jobs", {"country": "India"}, {"id": f"eq.{j['id']}"})
                updated += 1
                if updated % 100 == 0:
                    print(f"  Updated {updated}/{untagged} jobs...")
        print(f"Successfully updated {updated} jobs in Supabase to country='India'.")

if __name__ == "__main__":
    asyncio.run(analyze())
