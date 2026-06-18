import asyncio
import sys
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

from app.jobs.router import call_convex

async def main():
    print("Checking for active ingestion runs to reset...")
    try:
        active_run = await call_convex("query", "ingestionRuns:getActive", {})
        if active_run:
            print(f"Found active run: {active_run['_id']}. Status: {active_run.get('status')}")
            # Reset it to failed
            await call_convex("mutation", "ingestionRuns:fail", {
                "id": active_run["_id"],
                "error": "Manually reset to allow new run",
                "jobsFetched": active_run.get("jobsFetched", 0),
                "jobsUpserted": active_run.get("jobsUpserted", 0),
                "jobsSkipped": active_run.get("jobsSkipped", 0),
            })
            print(f"Successfully reset run {active_run['_id']} to failed.")
        else:
            print("No active runs found.")
    except Exception as e:
        print(f"Error resetting run: {e}")

if __name__ == "__main__":
    asyncio.run(main())
