import httpx
import json
import asyncio

async def main():
    url = "https://ydupvcyahyjdvfxxwiti.supabase.co/rest/v1/"
    headers = {
        "apikey": "sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS",
        "Authorization": "Bearer sb_secret_12fdqooy0MKcr1W56guGbA_ehjRxMNS"
    }
    async with httpx.AsyncClient() as client:
        # Check users
        r_users = await client.get(url + "users", headers=headers)
        if r_users.status_code == 200:
            print(f"Total users: {len(r_users.json())}")
        else:
            print(f"Failed users: {r_users.status_code}")

        # Check candidate profiles
        r_profiles = await client.get(url + "candidate_profiles", headers=headers)
        if r_profiles.status_code == 200:
            print(f"Total profiles: {len(r_profiles.json())}")
        else:
            print(f"Failed profiles: {r_profiles.status_code}")

        # Check jobs count
        r_jobs = await client.get(url + "jobs?select=count", headers={"apikey": headers["apikey"], "Authorization": headers["Authorization"], "Prefer": "count=exact"})
        if r_jobs.status_code == 200:
            content_range = r_jobs.headers.get("Content-Range", "")
            total_jobs = content_range.split("/").pop() if "/" in content_range else "0"
            print(f"Total jobs: {total_jobs}")
        else:
            print(f"Failed jobs: {r_jobs.status_code}")

        # Check companies count
        r_companies = await client.get(url + "companies?select=count", headers={"apikey": headers["apikey"], "Authorization": headers["Authorization"], "Prefer": "count=exact"})
        if r_companies.status_code == 200:
            content_range = r_companies.headers.get("Content-Range", "")
            total_companies = content_range.split("/").pop() if "/" in content_range else "0"
            print(f"Total companies: {total_companies}")
        else:
            print(f"Failed companies: {r_companies.status_code}")

if __name__ == "__main__":
    asyncio.run(main())
