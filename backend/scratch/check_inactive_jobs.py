import asyncio
import sys
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

from app.jobs.router import call_convex

async def main():
    print("Checking total jobs in Convex (both active and inactive)...")
    try:
        all_jobs = await call_convex("query", "jobs:listAll", {})
        total = len(all_jobs)
        active = sum(1 for j in all_jobs if j.get("active"))
        inactive = total - active
        print(f"Total jobs in Convex: {total}")
        print(f"Active jobs:          {active}")
        print(f"Inactive jobs:        {inactive}")
        
        # Breakdown of inactive jobs by source
        if inactive > 0:
            sources = {}
            for j in all_jobs:
                if not j.get("active"):
                    src = j.get("source", "unknown")
                    sources[src] = sources.get(src, 0) + 1
            print("Inactive jobs by source:")
            for src, count in sources.items():
                print(f"  - {src}: {count}")
                
    except Exception as e:
        print(f"Error querying listAll: {e}")

if __name__ == "__main__":
    asyncio.run(main())
