import asyncio
import sys
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

from app.jobs.router import call_convex

async def main():
    print("Checking complete Convex database counts using pagination...")
    try:
        # Get active jobs list from Convex
        runs = await call_convex("query", "ingestionRuns:listRecent", {"limit": 5})
        print("Recent Ingestion Runs:")
        for r in runs:
            print(f"  - RunID: {r['_id']}, Source: {r.get('source')}, Status: {r.get('status')}, Fetched: {r.get('jobsFetched')}, Upserted: {r.get('jobsUpserted')}, Error: {r.get('error')}")
        
        cursor = None
        total_count = 0
        sources = {}
        descriptions_empty = 0
        descriptions_placeholder = 0
        sample_job = None
        
        while True:
            pagination_opts = {"numItems": 150}
            if cursor:
                pagination_opts["cursor"] = cursor
            
            res = await call_convex("query", "jobs:list", {"paginationOpts": pagination_opts})
            page = res.get("page", [])
            total_count += len(page)
            
            for j in page:
                if not sample_job:
                    sample_job = j
                src = j.get("source", "unknown")
                sources[src] = sources.get(src, 0) + 1
                desc = j.get("description", "")
                if not desc:
                    descriptions_empty += 1
                elif "description available on" in desc.lower() or "placeholder" in desc.lower():
                    descriptions_placeholder += 1
            
            if res.get("isDone", True) or not res.get("continueCursor"):
                break
            cursor = res.get("continueCursor")
            
        print(f"Total active jobs in database: {total_count}")
        
        if total_count > 0:
            print("Active jobs by source:")
            for src, count in sources.items():
                print(f"  - {src}: {count}")
            print(f"Active jobs with empty description: {descriptions_empty}")
            print(f"Active jobs with placeholder description: {descriptions_placeholder}")
            print("Sample active job:", sample_job)
    except Exception as e:
        print(f"Error querying database: {e}")

if __name__ == "__main__":
    asyncio.run(main())

