import asyncio
import sys
from collections import Counter
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

from app.jobs.router import call_convex

async def main():
    print("Fetching active jobs to analyze schemas...")
    cursor = None
    jobs = []
    while True:
        res = await call_convex("query", "jobs:list", {
            "paginationOpts": {
                "numItems": 1000,
                "cursor": cursor
            }
        })
        jobs.extend(res.get("page", []))
        cursor = res.get("continueCursor")
        if res.get("isDone") or not cursor:
            break
            
    print(f"Total active jobs fetched: {len(jobs)}")
    
    exp_levels = Counter()
    emp_types = Counter()
    sources = Counter()
    platforms = Counter()
    
    no_exp = 0
    no_emp = 0
    
    for j in jobs:
        exp = j.get("experienceLevel")
        emp = j.get("employmentType")
        source = j.get("source")
        plat = j.get("atsPlatform")
        
        if exp:
            exp_levels[exp] += 1
        else:
            no_exp += 1
            
        if emp:
            emp_types[emp] += 1
        else:
            no_emp += 1
            
        if source:
            sources[source] += 1
            
        if plat:
            platforms[plat] += 1
            
    print("\n--- Experience Levels ---")
    for k, v in exp_levels.items():
        print(f"  {k}: {v}")
    print(f"  Missing/None: {no_exp}")
    
    print("\n--- Employment Types ---")
    for k, v in emp_types.items():
        print(f"  {k}: {v}")
    print(f"  Missing/None: {no_emp}")
    
    print("\n--- Sources ---")
    for k, v in sources.items():
        print(f"  {k}: {v}")
        
    print("\n--- ATS Platforms ---")
    for k, v in platforms.items():
        print(f"  {k}: {v}")

if __name__ == "__main__":
    asyncio.run(main())
