import asyncio
import logging
import json
from app.company.service import company_intel_service, call_convex

logging.basicConfig(level=logging.INFO)

async def test():
    company_id = "jx7a33snehstzx8kr9twwastd989173h"  # ID for company 'elastic'
    print(f"Triggering enrichment for company: {company_id}...")
    try:
        enriched_payload = await company_intel_service.enrich_company(company_id)
        print("Enrichment run finished successfully!")
        print("Generated keys in payload:")
        for k, v in enriched_payload.items():
            print(f" - {k}: {type(v)}")
        
        # Verify from Convex directly
        print("\nRetrieving intelligence from Convex...")
        intel = await call_convex("query", "company_intelligence:getByCompanyId", {"companyId": company_id})
        if intel:
            print("Successfully retrieved from Convex!")
            print(json.dumps(intel, indent=2))
        else:
            print("Failed: No intelligence record found in Convex for this company.")
            
    except Exception as e:
        print(f"Error during enrichment test: {e}")

if __name__ == "__main__":
    asyncio.run(test())
