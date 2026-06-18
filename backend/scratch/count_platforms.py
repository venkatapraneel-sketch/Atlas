import asyncio
import sys
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

from app.jobs.router import call_convex

async def main():
    print("Fetching active jobs...")
    jobs = await call_convex("query", "jobs:listActive", {})
    print(f"Total active jobs: {len(jobs)}")
    
    platforms = {}
    examples = {}
    for j in jobs:
        plat = j.get("atsPlatform", "unknown")
        platforms[plat] = platforms.get(plat, 0) + 1
        if plat not in examples:
            examples[plat] = []
        if len(examples[plat]) < 5:
            examples[plat].append((j.get("company"), j.get("title"), j.get("url")))
            
    print("\nPlatform counts:")
    for plat, count in platforms.items():
        print(f"  {plat}: {count}")
        
    print("\nExamples of each:")
    for plat, list_ex in examples.items():
        print(f"\nPlatform: {plat.upper()}")
        for comp, title, url in list_ex:
            print(f"  - Company: {comp} | Title: {title}")
            print(f"    URL: {url}")

if __name__ == "__main__":
    asyncio.run(main())
