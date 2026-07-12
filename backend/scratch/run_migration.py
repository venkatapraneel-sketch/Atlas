import asyncio
import httpx
import logging
from app.config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("run_migration")

# Helper to query/mutate Convex
async def call_convex(endpoint_type: str, path: str, args: dict) -> dict:
    url = f"{settings.CONVEX_URL}/api/{endpoint_type}"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {settings.CONVEX_DEPLOY_KEY}"
    }
    payload = {"path": path, "args": args, "format": "json"}
    
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(url, json=payload, headers=headers)
        res = response.json()
        if res.get("status") == "error":
            raise ValueError(res.get("errorMessage") or "Convex error")
        return res

async def main():
    cursor = None
    batch_limit = 30
    total_migrated = 0
    
    print("Starting canonical job grouping migration...")
    while True:
        try:
            args = {"limit": batch_limit}
            if cursor:
                args["cursor"] = cursor
                
            res = await call_convex("mutation", "jobs:migrateExistingGroups", args)
            val = res.get("value", {})
            
            migrated = val.get("migratedCount", 0)
            cursor = val.get("continueCursor")
            is_done = val.get("isDone", True)
            
            total_migrated += migrated
            print(f"Batch completed: migrated {migrated} jobs. Total migrated: {total_migrated}.")
            
            if is_done or not cursor:
                print("Migration complete!")
                break
        except Exception as e:
            print(f"Error during migration batch: {e}")
            break

if __name__ == "__main__":
    asyncio.run(main())
