import asyncio
import sys
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

from app.jobs.router import call_convex

async def main():
    print("Starting Convex matches migration...")
    cursor = None
    total_migrated = 0
    
    while True:
        args = {"limit": 200}
        if cursor:
            args["cursor"] = cursor
            
        print(f"Running matches migration batch with cursor={cursor}...")
        try:
            res = await call_convex("mutation", "matching:migrateExistingMatches", args)
            migrated = res.get("migratedCount", 0)
            total_migrated += migrated
            print(f"  Migrated {migrated} matches this batch. Total: {total_migrated}")
            
            if res.get("isDone", True) or not res.get("continueCursor"):
                print("Matches migration complete!")
                break
                
            cursor = res.get("continueCursor")
        except Exception as e:
            print(f"Error during matches migration batch: {e}")
            await asyncio.sleep(2)  # Retry on transient failures

if __name__ == "__main__":
    asyncio.run(main())
