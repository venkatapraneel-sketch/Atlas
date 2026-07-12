import httpx
import asyncio

async def inspect():
    SUPABASE_URL = "https://ydupvcyahyjdvfxxwiti.supabase.co"
    SUPABASE_KEY = "sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS"
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}"
    }
    async with httpx.AsyncClient() as client:
        # Query matching the exact title
        res = await client.get(
            f"{SUPABASE_URL}/rest/v1/jobs?title=ilike.*Senior Linux System Engineer*&select=*",
            headers=headers
        )
        print("Status:", res.status_code)
        if res.status_code == 200:
            jobs = res.json()
            print(f"Found {len(jobs)} jobs:")
            for j in jobs:
                print("ID:", j.get("id"))
                print("Title:", j.get("title"))
                print("Company:", j.get("company"))
                print("Employment Type:", repr(j.get("employment_type")))
                print("Experience Level:", repr(j.get("experience_level")))
                print("Remote Status:", repr(j.get("remote_status")))
                print("-" * 30)

if __name__ == "__main__":
    asyncio.run(inspect())
