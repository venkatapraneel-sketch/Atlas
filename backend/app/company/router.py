import logging
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks, Header
from pydantic import BaseModel, Field

from app.utils.security import verify_token
from app.utils.supabase import query_supabase
from app.company.service import company_intel_service, call_convex, _strip_nulls

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/companies", tags=["companies"])

class CompanyIngestRequest(BaseModel):
    name: str
    website: Optional[str] = None
    logoUrl: Optional[str] = None
    industry: Optional[str] = None
    description: Optional[str] = None
    atsPlatform: Optional[str] = None
    atsSlug: Optional[str] = None

@router.get("", response_model=List[Dict[str, Any]])
async def list_companies(
    queryText: Optional[str] = None,
    industry: Optional[str] = None,
    technology: Optional[str] = None,
    location: Optional[str] = None,
    companySize: Optional[str] = None,
    publicPrivateStatus: Optional[str] = None,
    remoteHiring: Optional[bool] = None,
    internshipHiring: Optional[bool] = None,
    newGradHiring: Optional[bool] = None,
    engineeringHiring: Optional[bool] = None,
    payload: dict = Depends(verify_token)
):
    """List or search companies with multi-dimensional facets."""
    params = {}
    if queryText:
        params["canonical_name"] = f"ilike.*{queryText}*"
    if industry:
        params["industry"] = f"eq.{industry}"
    if location:
        params["city"] = f"ilike.*{location}*"
    if companySize:
        params["estimated_size"] = f"eq.{companySize}"
        
    params["limit"] = "50"
    
    results = await query_supabase("company_registry", params)
    return results

@router.get("/{company_id}", response_model=Dict[str, Any])
async def get_company_details(
    company_id: str,
    payload: dict = Depends(verify_token)
):
    """Retrieve detailed Company Intelligence and its active jobs (with match status)."""
    results = await query_supabase("company_registry", {"id": f"eq.{company_id}", "limit": "1"})
    if not results:
        raise HTTPException(status_code=404, detail="Company not found")
    
    company = results[0]
    
    # Fetch active jobs for this company
    jobs = await query_supabase("jobs", {"company_id": f"eq.{company_id}", "active": "eq.true"})
    company["activeJobs"] = jobs
    
    return company

@router.post("/{company_id}/enrich", response_model=Dict[str, Any])
async def trigger_enrichment(
    company_id: str,
    payload: dict = Depends(verify_token)
):
    """Trigger manual AI enrichment for a specific company."""
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Authentication required")
    try:
        enriched_data = await company_intel_service.enrich_company(company_id)
        return {"status": "success", "data": enriched_data}
    except Exception as e:
        logger.error(f"Enrichment error for company {company_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to enrich company data.")

@router.post("/ingest", response_model=Dict[str, Any])
async def ingest_company(
    req: CompanyIngestRequest,
    background_tasks: BackgroundTasks,
    payload: dict = Depends(verify_token)
):
    """Ingest a new company profile or update an existing one, triggering background enrichment."""
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Authentication required")
        
    # Upsert company entity
    company_id = await call_convex("mutation", "companies:upsert", _strip_nulls({
        "name": req.name,
        "website": req.website,
        "logoUrl": req.logoUrl,
        "industry": req.industry,
        "description": req.description,
        "atsPlatform": req.atsPlatform,
        "atsSlug": req.atsSlug
    }))
    
    # Enqueue enrichment task in the background
    background_tasks.add_task(company_intel_service.enrich_company, company_id)
    
    return {"status": "success", "companyId": company_id}

@router.get("/extensions", response_model=Dict[str, Any])
async def get_all_company_extensions(
    apikey: Optional[str] = Header(None)
):
    """Retrieve all local SQLite extensions, authenticated by apikey."""
    import os
    sup_key = os.getenv("SUPABASE_KEY")
    if apikey != sup_key:
        raise HTTPException(status_code=401, detail="Unauthorized")
        
    import sqlite3
    from app.registry.local_db import DB_PATH
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM company_extensions")
        rows = cursor.fetchall()
        conn.close()
        
        import json
        res = {}
        for row in rows:
            data = dict(row)
            cid = data.get("company_id")
            if not cid:
                continue
            # Decode json
            for k in ["quality_score_breakdown", "peak_hiring_months", "crawl_statistics"]:
                if data.get(k):
                    try:
                        data[k] = json.loads(data[k])
                    except Exception:
                        data[k] = {} if k != "peak_hiring_months" else []
            res[cid] = data
        return res
    except Exception as e:
        logger.error(f"Error in get_company_profiles_bulk: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to retrieve company profiles.")

@router.get("/{company_id}/extensions", response_model=Dict[str, Any])
async def get_company_extensions(
    company_id: str,
    apikey: Optional[str] = Header(None)
):
    """Retrieve local SQLite extensions for a company, authenticated by apikey."""
    import os
    sup_key = os.getenv("SUPABASE_KEY")
    if apikey != sup_key:
        raise HTTPException(status_code=401, detail="Unauthorized")
        
    from app.registry.local_db import get_local_extension
    return get_local_extension(company_id)
