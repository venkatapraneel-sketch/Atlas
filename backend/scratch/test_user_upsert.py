import httpx
import asyncio

SUPABASE_URL = "https://ydupvcyahyjdvfxxwiti.supabase.co"
SUPABASE_KEY = "sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS"

headers = {
    "apikey": SUPABASE_KEY,
    "Authorization": f"Bearer {SUPABASE_KEY}",
    "Content-Type": "application/json",
    "Prefer": "resolution=merge-duplicates"
}

async def main():
    user_record = {
        "id": "user_3FIDDPu1Pisb15dBFVY0lBpMiGC",
        "clerk_id": "user_3FIDDPu1Pisb15dBFVY0lBpMiGC",
        "email": "kjashwanthreddy2001@gmail.com",
        "name": "Jashwanth",
        "created_at": 1782460274885,
        "creation_time": 1782460274885
    }
    
    async with httpx.AsyncClient() as client:
        res = await client.post(
            f"{SUPABASE_URL}/rest/v1/users?on_conflict=clerk_id",
            headers=headers,
            json=[user_record]
        )
        print("Status:", res.status_code)
        print("Body:", res.text)

if __name__ == "__main__":
    asyncio.run(main())
