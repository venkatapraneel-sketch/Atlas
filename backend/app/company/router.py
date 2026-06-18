import logging
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, BackgroundTasks
from pydantic import BaseModel, Field

from app.utils.security import verify_token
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
    args = {}
    if queryText: args["queryText"] = queryText
    if industry: args["industry"] = industry
    if technology: args["technology"] = technology
    if location: args["location"] = location
    if companySize: args["companySize"] = companySize
    if publicPrivateStatus: args["publicPrivateStatus"] = publicPrivateStatus
    if remoteHiring is not None: args["remoteHiring"] = remoteHiring
    if internshipHiring is not None: args["internshipHiring"] = internshipHiring
    if newGradHiring is not None: args["newGradHiring"] = newGradHiring
    if engineeringHiring is not None: args["engineeringHiring"] = engineeringHiring

    if args:
        return await call_convex("query", "company_intelligence:search", args)
    else:
        return await call_convex("query", "company_intelligence:listAll", {})

@router.get("/{company_id}", response_model=Dict[str, Any])
async def get_company_details(
    company_id: str,
    payload: dict = Depends(verify_token)
):
    """Retrieve detailed Company Intelligence and its active jobs (with match status)."""
    clerk_id = payload.get("sub")
    details = await call_convex("query", "company_intelligence:getCompanyDetails", {
        "companyId": company_id,
        "clerkId": clerk_id
    })
    if not details:
        raise HTTPException(status_code=404, detail="Company not found")
    return details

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
        logger.error(f"Enrichment error for company {company_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))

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
