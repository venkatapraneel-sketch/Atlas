import asyncio
import logging
from app.utils.supabase import query_supabase

logging.basicConfig(level=logging.INFO)

async def main():
    jobs = await query_supabase("jobs", {"select": "id,title,company,ats_platform", "limit": "20"})
    print("SAMPLE JOBS:")
    for j in jobs:
        print(f"ID: {j.get('id')}, Title: {j.get('title')}, Company: {j.get('company')}, ATS: {j.get('ats_platform')}")
        
if __name__ == "__main__":
    asyncio.run(main())
