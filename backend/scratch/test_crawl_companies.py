import os
import sys
import asyncio
from dotenv import load_dotenv

# Setup paths
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from app.utils.supabase import query_supabase
from app.jobs.orchestrator import IngestionOrchestrator

async def main():
    # Pick a few sample companies from greenhouse, lever, ashby, and darwinbox
    test_slugs = ["stripe", "spacex", "datadog", "figma", "openai", "cursor", "linear", "razorpay"]
    
    print("Fetching target companies from database registry...")
    companies = []
    for slug in test_slugs:
        res = await query_supabase("company_registry", {"ats_slug": f"eq.{slug}"})
        if res:
            companies.extend(res)
            
    print(f"Found {len(companies)} matching companies in registry.")
    
    orchestrator = IngestionOrchestrator()
    
    for comp in companies:
        print(f"\n--- Crawling {comp['canonical_name']} ({comp['ats_platform']}) ---")
        metrics = await orchestrator.crawl_company(comp)
        print(f"Metrics: {metrics}")

if __name__ == "__main__":
    asyncio.run(main())
