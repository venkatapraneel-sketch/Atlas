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
        res = await client.get(
            f"{SUPABASE_URL}/rest/v1/jobs?company=ilike.*Anexia*&select=*",
            headers=headers
        )
        print("Status:", res.status_code)
        if res.status_code == 200:
            jobs = res.json()
            print(f"Found {len(jobs)} jobs for Anexia:")
            for j in jobs[:2]:
                print("Title:", j.get("title"))
                print("Employment Type:", repr(j.get("employment_type")))
                print("Experience Level:", repr(j.get("experience_level")))
                print("Source:", j.get("source"))
                print("-" * 30)

if __name__ == "__main__":
    asyncio.run(inspect())
