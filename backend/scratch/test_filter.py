import httpx
import asyncio

async def test_filters():
    # We query the Next.js API endpoint directly on port 3000
    base_url = "http://localhost:3000/api/jobs/list"
    
    # Test 1: No filters
    params = {"limit": "5"}
    async with httpx.AsyncClient() as client:
        try:
            res = await client.get(base_url, params=params, timeout=10.0)
            print("--- Test 1: No filters ---")
            print("Status:", res.status_code)
            if res.status_code == 200:
                data = res.json()
                print(f"Returned {len(data.get('page', []))} jobs, total active jobs: {data.get('totalActiveJobs')}")
                if len(data.get('page', [])) > 0:
                    print("Sample job:", data['page'][0]['title'], "@", data['page'][0]['company'])
            else:
                print("Error text:", res.text[:200])
        except Exception as e:
            print("Failed to query:", e)

    # Test 2: CS Discipline filter
    params = {"limit": "5", "disciplines": "Computer Science / Software"}
    async with httpx.AsyncClient() as client:
        try:
            res = await client.get(base_url, params=params, timeout=10.0)
            print("\n--- Test 2: CS Discipline filter ---")
            print("Status:", res.status_code)
            if res.status_code == 200:
                data = res.json()
                print(f"Returned {len(data.get('page', []))} jobs, total active CS jobs: {data.get('totalActiveJobs')}")
                for job in data.get('page', [])[:3]:
                    print("CS job:", job['title'], "@", job['company'])
            else:
                print("Error text:", res.text[:200])
        except Exception as e:
            print("Failed to query:", e)

    # Test 3: Electrical Eng filter
    params = {"limit": "5", "disciplines": "Electrical Engineering"}
    async with httpx.AsyncClient() as client:
        try:
            res = await client.get(base_url, params=params, timeout=10.0)
            print("\n--- Test 3: EE Discipline filter ---")
            print("Status:", res.status_code)
            if res.status_code == 200:
                data = res.json()
                print(f"Returned {len(data.get('page', []))} jobs, total active EE jobs: {data.get('totalActiveJobs')}")
                for job in data.get('page', [])[:3]:
                    print("EE job:", job['title'], "@", job['company'])
            else:
                print("Error text:", res.text[:200])
        except Exception as e:
            print("Failed to query:", e)

if __name__ == "__main__":
    asyncio.run(test_filters())
