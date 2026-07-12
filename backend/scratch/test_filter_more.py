import httpx
import asyncio

async def test_filters():
    base_url = "http://localhost:3000/api/jobs/list"
    
    params = {"limit": "5", "remoteStatus": "remote", "employmentType": "Internship", "disciplines": "Computer Science / Software"}

    async with httpx.AsyncClient() as client:
        try:
            res = await client.get(base_url, params=params, timeout=10.0)
            print("Status:", res.status_code)
            if res.status_code == 200:
                data = res.json()
                for job in data.get('page', []):
                    print("Title:", job['title'])
                    print("Company:", job['company'])
                    print("Employment Type:", job.get('employmentType'))
                    print("Experience Level:", job.get('experienceLevel'))
                    # Let's inspect allOpenings raw values if present
                    if job.get('allOpenings'):
                        print("Raw values in opening:", {
                            "employment_type": job['allOpenings'][0].get('employmentType'),
                            "experience_level": job['allOpenings'][0].get('experienceLevel')
                        })
                    print("-" * 40)
            else:
                print("Error text:", res.text[:300])
        except Exception as e:
            print("Failed to query:", e)

if __name__ == "__main__":
    asyncio.run(test_filters())
