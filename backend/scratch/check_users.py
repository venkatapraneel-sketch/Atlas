import httpx
import asyncio

SUPABASE_URL = "https://ydupvcyahyjdvfxxwiti.supabase.co"
SUPABASE_KEY = "sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS"

headers = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json"
}

async def main():
    async with httpx.AsyncClient() as client:
        res = await client.get(f"{SUPABASE_URL}/rest/v1/users?select=*", headers=headers)
        print("Status:", res.status_code)
        print("Data:", res.json())

if __name__ == "__main__":
    asyncio.run(main())
