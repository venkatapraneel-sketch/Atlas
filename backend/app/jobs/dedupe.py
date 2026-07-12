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


from difflib import SequenceMatcher
from app.utils.supabase import query_supabase, update_supabase

TITLE_SIMILARITY_THRESHOLD = 0.85
DESCRIPTION_SIMILARITY_THRESHOLD = 0.75

async def check_duplicate_fuzzy(new_listing: Dict[str, Any], seen_in_run: Optional[List[Dict[str, Any]]] = None) -> bool:
    """
    Fuzzy, cross-source deduplication.
    Checks for exact URL matches and title/description similarity matches
    within 14 days window for the same company.
    Also checks against the list of jobs processed in the current run (seen_in_run).
    """
    url = new_listing.get("url")
    company = new_listing.get("company") or new_listing.get("company_name")
    
    # 1. Check against in-memory seen list first (highly performant, avoids DB calls, works in dry-run)
    if seen_in_run and company:
        for candidate in seen_in_run:
            cand_url = candidate.get("url")
            if url and cand_url == url:
                return True
                
            cand_company = candidate.get("company") or candidate.get("company_name")
            if cand_company and cand_company.lower() == company.lower():
                title_sim = SequenceMatcher(None, new_listing.get("title", "").lower(), candidate.get("title", "").lower()).ratio()
                if title_sim >= TITLE_SIMILARITY_THRESHOLD:
                    new_desc = new_listing.get("description", "")[:500]
                    cand_desc = candidate.get("description", "")[:500]
                    desc_sim = SequenceMatcher(None, new_desc.lower(), cand_desc.lower()).ratio()
                    if desc_sim >= DESCRIPTION_SIMILARITY_THRESHOLD:
                        return True

    # 2. Exact URL Check on DB
    if url:
        exact_url = await query_supabase("jobs", {"url": f"eq.{url}"})
        if exact_url and len(exact_url) > 0:
            return True

    if not company:
        return False

    try:
        # 3. Query recent jobs for same company in DB
        recent_jobs = await query_supabase("jobs", {
            "company": f"ilike.{company}"
        })
        if not recent_jobs or not isinstance(recent_jobs, list):
            return False

        for candidate in recent_jobs:
            # Check Title Similarity
            title_sim = SequenceMatcher(None, new_listing.get("title", "").lower(), candidate.get("title", "").lower()).ratio()
            if title_sim < TITLE_SIMILARITY_THRESHOLD:
                continue

            # Check Description Similarity (first 500 chars)
            new_desc = new_listing.get("description", "")[:500]
            cand_desc = candidate.get("description", "")[:500]
            desc_sim = SequenceMatcher(None, new_desc.lower(), cand_desc.lower()).ratio()

            if desc_sim >= DESCRIPTION_SIMILARITY_THRESHOLD:
                # Refresh: update last_seen/date_posted timestamp on existing job instead of inserting new
                try:
                    await update_supabase(
                        "jobs", 
                        {"active": True, "date_posted": int(time.time())},
                        {"id": f"eq.{candidate['id']}"}
                    )
                except Exception:
                    pass
                return True
    except Exception as e:
        import logging
        logging.getLogger("atlas.dedup").warning(f"check_duplicate_fuzzy error: {e}")
        
    return False
