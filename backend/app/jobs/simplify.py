import httpx
import logging
from typing import List, Dict, Any

logger = logging.getLogger(__name__)

SUMMER_2026_URL = "https://raw.githubusercontent.com/SimplifyJobs/Summer2026-Internships/dev/.github/scripts/listings.json"
NEW_GRAD_URL = "https://raw.githubusercontent.com/SimplifyJobs/New-Grad-Positions/dev/.github/scripts/listings.json"
# PittCSC maintains a separate feed with the same JSON schema as SimplifyJobs
# It has ~1,400 active listings with ~15% overlap with SimplifyJobs (handled by deduplication)
PITTCSC_SUMMER_URL = "https://raw.githubusercontent.com/pittcsc/Summer2026-Internships/dev/.github/scripts/listings.json"

async def fetch_simplify_jobs(source_type: str, active_only: bool = True) -> List[Dict[str, Any]]:
    """
    Fetch raw JSON listings from the specified SimplifyJobs source.
    source_type can be: "Summer2026-Internships", "New-Grad-Positions", or "PittCSC-Internships".
    
    CRITICAL: The Simplify feeds contain 16,000+ listings, but the vast majority
    are CLOSED/EXPIRED (active=False). We MUST filter to active=True only,
    otherwise we ingest closed jobs whose ATS links return 404.
    """
    if source_type == "Summer2026-Internships":
        url = SUMMER_2026_URL
    elif source_type == "New-Grad-Positions":
        url = NEW_GRAD_URL
    elif source_type == "PittCSC-Internships":
        url = PITTCSC_SUMMER_URL
    else:
        raise ValueError(f"Invalid Simplify source type: {source_type}")

    logger.info(f"Fetching SimplifyJobs feed from: {url}")
    
    async with httpx.AsyncClient() as client:
        response = await client.get(url, timeout=30.0)
        response.raise_for_status()
        all_listings = response.json()
        logger.info(f"Successfully fetched {len(all_listings)} raw listings from {source_type}")
        
        if active_only:
            # Filter: active=True AND is_visible=True AND has a valid URL
            active_listings = [
                j for j in all_listings
                if j.get("active") == True
                and j.get("is_visible", True) != False
                and j.get("url", "").strip()
            ]
            logger.info(
                f"Filtered to {len(active_listings)} active/visible listings "
                f"(removed {len(all_listings) - len(active_listings)} closed/inactive)"
            )
            return active_listings
        
        return all_listings
