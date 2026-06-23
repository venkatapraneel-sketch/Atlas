import os
import sys
import asyncio
from dotenv import load_dotenv

# Setup paths
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from app.utils.supabase import query_supabase

async def main():
    companies = await query_supabase("company_registry", {"select": "id,canonical_name,ats_platform,ats_slug"})
    print("Total companies in registry:", len(companies))
    
    platforms = {}
    for c in companies:
        plat = c.get("ats_platform")
        platforms[plat] = platforms.get(plat, 0) + 1
        
    print("\nPlatforms breakdown:")
    for p, cnt in platforms.items():
        print(f"  {p}: {cnt}")

if __name__ == "__main__":
    asyncio.run(main())
