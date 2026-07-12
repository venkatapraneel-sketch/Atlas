import asyncio
from app.utils.supabase import query_supabase

async def main():
    unknown_jobs = await query_supabase("jobs", {"company": "eq.Unknown", "limit": "10"})
    print(f"Jobs with company='Unknown': {len(unknown_jobs)}")
    for j in unknown_jobs:
        print(f"ID: {j.get('id')}, Title: {j.get('title')}, URL: {j.get('url')}, Company: {j.get('company')}")
        
    stone_tile_jobs = await query_supabase("jobs", {"title": "ilike.*Stone & Tile*", "limit": "10"})
    print(f"\nJobs with title ilike 'Stone & Tile': {len(stone_tile_jobs)}")
    for j in stone_tile_jobs:
        print(f"ID: {j.get('id')}, Title: {j.get('title')}, URL: {j.get('url')}, Company: {j.get('company')}")

if __name__ == "__main__":
    asyncio.run(main())
