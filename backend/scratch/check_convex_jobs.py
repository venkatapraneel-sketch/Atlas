import asyncio
import httpx
import logging
from app.config import settings

logging.basicConfig(level=logging.INFO)

async def call_convex(endpoint_type: str, path: str, args: dict) -> dict:
    url = f"{settings.CONVEX_URL}/api/{endpoint_type}"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {settings.CONVEX_DEPLOY_KEY}"
    }
    payload = {"path": path, "args": args, "format": "json"}
    
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(url, json=payload, headers=headers)
        return response.json()

async def main():
    # Use getTableData query from migration.ts
    res = await call_convex("query", "migration:getTableData", {"tableName": "jobs"})
    if res.get("status") == "success":
        jobs = res.get("value", [])
        print(f"Total jobs in Convex: {len(jobs)}")
        if jobs:
            print("First few jobs in Convex:")
            for j in jobs[:3]:
                print(f"ID: {j.get('_id')}, Title: {j.get('title')}, Company: {j.get('company')}, GroupId: {j.get('canonicalGroupId')}")
    else:
        print("Failed to query Convex:", res.get("errorMessage"))

if __name__ == "__main__":
    asyncio.run(main())
