import time
from typing import Dict, Any, List, Optional, Tuple
from app.jobs.company import make_company_slug
from app.jobs.normalize import make_title_slug, make_location_slug

def generate_signature(company: str, title: str, location: str) -> str:
    """
    Generate a composite signature slug of the form:
    normalized_company_slug + normalized_title_slug + normalized_location_slug
    """
    c_slug = make_company_slug(company)
    t_slug = make_title_slug(title)
    l_slug = make_location_slug(location)
    return f"{c_slug}:{t_slug}:{l_slug}"

def evaluate_duplicate(
    incoming_job: Dict[str, Any], 
    existing_jobs: List[Dict[str, Any]]
) -> Tuple[str, Optional[Dict[str, Any]]]:
    """
    Evaluate if an incoming job is a duplicate.
    Returns:
        (status, match_record)
        where status can be:
            - "new": No duplicate found. Must insert.
            - "update": Duplicate found within 7 days. Update existing (bump date).
            - "repost": Duplicate found >= 7 days. Mark existing inactive, insert incoming as new.
            - "skip": External ID match or exact duplication where no update is needed.
    """
    incoming_sig = generate_signature(
        incoming_job["company"], 
        incoming_job["title"], 
        incoming_job["location"]
    )
    
    incoming_ext_id = incoming_job["externalId"]
    incoming_date = incoming_job["datePosted"]
    
    # 1. First check for externalId match
    for existing in existing_jobs:
        if existing.get("externalId") == incoming_ext_id:
            # Exact source reference matches. Let's see if we need to update it
            if incoming_date > existing.get("datePosted", 0):
                return "update", existing
            return "skip", None
            
    # 2. Check composite signature match
    for existing in existing_jobs:
        existing_sig = generate_signature(
            existing["company"], 
            existing["title"], 
            existing["location"]
        )
        
        if incoming_sig == existing_sig:
            existing_date = existing.get("datePosted", 0)
            diff_days = abs(incoming_date - existing_date) / (24 * 3600)
            
            if diff_days < 7:
                # Refresh bump (less than 7 days apart)
                # We update the datePosted of the existing job to the newer one
                return "update", existing
            else:
                # Repost (7 or more days apart)
                # If the existing job is still active, we need to mark it inactive
                if existing.get("active", True):
                    return "repost", existing
                # Otherwise, it's just a new post of an inactive role
                return "new", None
                
    return "new", None
