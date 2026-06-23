import httpx
import json
import asyncio

SUMMER_2026_URL = "https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json"
NEW_GRAD_URL = "https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json"
PITTCSC_SUMMER_URL = "https://raw.githubusercontent.com/pittcsc/Summer2026-Internships/dev/.github/scripts/listings.json"

async def check_jobs():
    urls = {
        "Summer2026-Internships": SUMMER_2026_URL,
        "New-Grad-Positions": NEW_GRAD_URL,
        "PittCSC-Internships": PITTCSC_SUMMER_URL
    }
    
    categories = {
        "Computer Science / Software / Data / Tech": ["software", "developer", "computer", "data", "machine learning", "ai", "cloud", "security", "product manager", "ux", "ui", "frontend", "backend", "fullstack", "devops", "systems", "network", "web"],
        "Mechanical Engineering": ["mechanical", "robotics", "mechatronics", "cad", "solidworks"],
        "Civil Engineering": ["civil", "structural", "construction", "geotechnical", "environmental engineering"],
        "Aerospace / Aeronautical": ["aerospace", "aeronautical", "aviation", "propulsion", "aerodynamic", "guidance"],
        "Electrical Engineering": ["electrical", "hardware", "analog", "digital design", "asic", "fpga", "embedded", "firmware", "pcb", "vlsi"],
        "Chemical Engineering": ["chemical", "process engineer", "materials", "biomedical"]
    }
    
    counts = {cat: 0 for cat in categories}
    total_active = 0
    total_historical = 0
    sample_jobs = {cat: [] for cat in categories}
    
    async with httpx.AsyncClient() as client:
        for name, url in urls.items():
            print(f"Fetching {name}...")
            try:
                response = await client.get(url, timeout=30.0)
                response.raise_for_status()
                listings = response.json()
                total_historical += len(listings)
                
                active_listings = [
                    j for j in listings
                    if j.get("active") == True
                    and j.get("is_visible", True) != False
                    and j.get("url", "").strip()
                ]
                total_active += len(active_listings)
                
                for job in active_listings:
                    title = job.get("title", "").lower()
                    matched_any = False
                    for cat, keywords in categories.items():
                        if any(kw in title for kw in keywords):
                            counts[cat] += 1
                            matched_any = True
                            if len(sample_jobs[cat]) < 5:
                                sample_jobs[cat].append(f"{job.get('company', 'Unknown')} - {job.get('title')}")
                
            except Exception as e:
                print(f"Error fetching {name}: {e}")
                
    print("\n================ JOB DISTRIBUTION ANALYSIS ================")
    print(f"Total Historical Listings processed: {total_historical}")
    print(f"Total Live/Active Listings analyzed: {total_active}")
    print("==========================================================")
    for cat, count in counts.items():
        percentage = (count / total_active * 100) if total_active > 0 else 0
        print(f"\n* {cat}: {count} jobs ({percentage:.2f}%)")
        if sample_jobs[cat]:
            print("  Samples:")
            for sample in sample_jobs[cat]:
                print(f"    - {sample}")
        else:
            print("  Samples: None found")
            
if __name__ == "__main__":
    asyncio.run(check_jobs())
