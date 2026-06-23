import asyncio
import sys
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

from app.jobs.router import call_convex

async def main():
    print("Starting Convex description migration...")
    cursor = None
    total_migrated = 0
    
    while True:
        args = {"limit": 200}
        if cursor:
            args["cursor"] = cursor
            
        print(f"Running migration batch with cursor={cursor}...")
        try:
            res = await call_convex("mutation", "jobs:migrateExistingDescriptions", args)
            migrated = res.get("migratedCount", 0)
            total_migrated += migrated
            print(f"  Migrated {migrated} descriptions this batch. Total: {total_migrated}")
            
            if res.get("isDone", True) or not res.get("continueCursor"):
                print("Migration complete!")
                break
                
            cursor = res.get("continueCursor")
        except Exception as e:
            print(f"Error during migration batch: {e}")
            await asyncio.sleep(2)  # Retry on transient failures

if __name__ == "__main__":
    asyncio.run(main())
