import httpx
import asyncio

async def main():
    user_record = {
        "id": "user_3FIDDPu1Pisb15dBFVY0lBpMiGC",
        "clerk_id": "user_3FIDDPu1Pisb15dBFVY0lBpMiGC",
        "email": "kjashwanthreddy2001@gmail.com",
        "name": "Jashwanth",
        "created_at": 1782460274885,
        "creation_time": 1782460274885
    }
    
    headers = {
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates"
    }
    
    async with httpx.AsyncClient() as client:
        # call the local next.js proxy
        res = await client.post(
            "http://localhost:3000/api/supabase/rest/v1/users?on_conflict=clerk_id",
            headers=headers,
            json=[user_record]
        )
        print("Status:", res.status_code)
        print("Headers:", res.headers)
        print("Body:", res.text)

if __name__ == "__main__":
    asyncio.run(main())
