import asyncio
import sys
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

from app.jobs.router import call_convex

async def main():
    print("Checking active run detail...")
    try:
        run = await call_convex("query", "ingestionRuns:getActive", {})
        if run:
            print(f"Active Run found:")
            print(f"  ID: {run['_id']}")
            print(f"  Source: {run.get('source')}")
            print(f"  Status: {run.get('status')}")
            print(f"  Jobs Fetched: {run.get('jobsFetched')}")
            print(f"  Jobs Upserted: {run.get('jobsUpserted')}")
            print(f"  Jobs Skipped: {run.get('jobsSkipped')}")
            print(f"  Started At: {run.get('startedAt')}")
            print(f"  Duration: {run.get('duration')}")
            print(f"  Error: {run.get('error')}")
            # print other fields if any
            for k, v in run.items():
                if k not in ['_id', 'source', 'status', 'jobsFetched', 'jobsUpserted', 'jobsSkipped', 'startedAt', 'duration', 'error']:
                    print(f"  {k}: {v}")
        else:
            print("No active run found.")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(main())
