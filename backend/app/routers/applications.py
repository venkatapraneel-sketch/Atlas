"""
Applications Router: Tracks applications, generates cover letters,
and provides the data layer for the frontend Kanban tracker.

Endpoints:
  POST /api/applications/prepare   - Generate tailored cover letter + pre-fill data
  POST /api/applications/track     - Record that user applied to a job
  GET  /api/applications/list      - List user's tracked applications (feeds Kanban)
  PATCH /api/applications/{id}/status - Update application status (e.g., interview, offered)
"""

import time
import uuid
import logging
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.utils.security import verify_token
from app.utils.supabase import query_supabase, insert_supabase, update_supabase

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/applications", tags=["applications"])


# ============================================================
# Schemas
# ============================================================

class PrepareRequest(BaseModel):
    jobId: str
    jobTitle: str
    jobDescription: str
    companyName: str
    companySlug: Optional[str] = None
    atsPlatform: Optional[str] = None


class PrepareResponse(BaseModel):
    coverLetter: str
    questions: list
    profileSummary: dict


class TrackRequest(BaseModel):
    jobId: str
    status: str = "applied"       # applied | interview | offered | rejected
    coverLetter: Optional[str] = None


class TrackResponse(BaseModel):
    id: str
    status: str
    tracked: bool


class StatusUpdateRequest(BaseModel):
    status: str  # applied | viewed | interview | offered | rejected


class JobMinOut(BaseModel):
    id: str
    title: str
    company: str
    location: str
    url: str


class ApplicationOut(BaseModel):
    id: str
    jobId: str
    status: str
    appliedAt: int
    coverLetter: Optional[str] = None
    job: Optional[JobMinOut] = None


# ============================================================
# POST /applications/prepare
# ============================================================

@router.post("/prepare", response_model=PrepareResponse)
async def prepare_application(req: PrepareRequest, payload: dict = Depends(verify_token)):
    """
    Generates a tailored cover letter using the user's profile and the job description.
    Also returns the user's profile summary for the extension to pre-fill form fields.
    """
    user_id = payload.get("sub", "anonymous")

    # 1. Fetch user profile
    profile = {}
    try:
        rows = await query_supabase("candidate_profiles", {
            "user_id": f"eq.{user_id}",
            "status": "eq.draft",
            "order": "created_at.desc",
            "limit": "1"
        })
        if rows:
            profile = rows[0]
    except Exception as e:
        logger.warning(f"Could not fetch profile for {user_id}: {e}")

    # Try Convex profile if Supabase didn't have one
    if not profile:
        try:
            from app.routers.profiles import _convex_query
            convex_profile = await _convex_query("profiles:getVerified", {"clerkId": user_id})
            if not convex_profile:
                convex_profile = await _convex_query("profiles:getDraft", {"clerkId": user_id})
            if convex_profile:
                profile = convex_profile
        except Exception as e:
            logger.debug(f"Convex profile lookup failed: {e}")

    # 2. Generate cover letter
    summary = profile.get("summary") or profile.get("headline") or ""
    skills_raw = profile.get("skills") or "[]"
    if isinstance(skills_raw, str):
        import ast
        try:
            skills_list = ast.literal_eval(skills_raw)
        except Exception:
            skills_list = []
    elif isinstance(skills_raw, dict):
        skills_list = []
        for v in skills_raw.values():
            if isinstance(v, list):
                skills_list.extend(v)
    else:
        skills_list = skills_raw if isinstance(skills_raw, list) else []

    skills_str = ", ".join(skills_list[:10]) if skills_list else "various technical skills"

    # Try LLM-based cover letter generation
    cover_letter = None
    try:
        from app.matching.intelligence import _call_llm
        prompt = f"""Write a professional, concise cover letter for a candidate applying to the role of "{req.jobTitle}" at "{req.companyName}".

Candidate Summary: {summary}
Key Skills: {skills_str}
Job Description (first 800 chars): {req.jobDescription[:800]}

Requirements:
- 3 paragraphs maximum
- Professional but not generic
- Reference specific skills that match the job
- Do NOT use em-dashes
- End with a confident closing
- Do NOT include "Dear Hiring Manager" or addresses, just the body text"""

        cover_letter = await _call_llm(prompt, max_tokens=600)
    except Exception as e:
        logger.warning(f"LLM cover letter generation failed, using template: {e}")

    if not cover_letter:
        # Template fallback
        cover_letter = (
            f"I am excited to apply for the {req.jobTitle} role at {req.companyName}. "
            f"{summary} "
            f"My expertise in {skills_str} aligns well with the requirements outlined in this position. "
            f"I am confident that my background and skills make me a strong candidate, "
            f"and I would welcome the opportunity to discuss how I can contribute to your team."
        )

    # 3. Build profile summary for pre-fill
    profile_summary = {
        "name": profile.get("name") or "",
        "email": profile.get("email") or "",
        "phone": profile.get("phone") or "",
        "linkedin": profile.get("linkedin_url") or profile.get("linkedinUrl") or "",
        "website": profile.get("portfolio_url") or profile.get("portfolioUrl") or "",
        "location": profile.get("location") or "",
        "skills": skills_list[:15],
        "summary": summary,
    }

    return PrepareResponse(
        coverLetter=cover_letter,
        questions=[],  # Real ATS question scraping would go here
        profileSummary=profile_summary
    )


# ============================================================
# POST /applications/track
# ============================================================

@router.post("/track", response_model=TrackResponse)
async def track_application(req: TrackRequest, payload: dict = Depends(verify_token)):
    """
    Records that a user has applied to a job.
    Called by the extension after the user submits on the ATS page,
    or by the dashboard when user clicks "Apply with ATLAS".
    """
    user_id = payload.get("sub", "anonymous")

    valid_statuses = {"opened", "form_detected", "submitted", "unknown", "applied", "viewed", "interview", "offered", "rejected"}
    if req.status not in valid_statuses:
        raise HTTPException(status_code=422, detail=f"Invalid status: {req.status}. Must be one of: {', '.join(valid_statuses)}")

    # Check for existing application to same job
    existing = None
    try:
        existing = await query_supabase("applications", {
            "user_id": f"eq.{user_id}",
            "job_id": f"eq.{req.jobId}",
            "limit": "1"
        })
    except Exception as e:
        logger.warning(f"Could not query existing applications for idempotency check: {e}")
        raise HTTPException(status_code=500, detail="Database query failed during idempotency check")

    if existing:
        try:
            # Update status if already tracked
            await update_supabase("applications", {
                "status": req.status,
                "applied_at": int(time.time() * 1000)
            }, {"id": f"eq.{existing[0]['id']}"})
            return TrackResponse(id=existing[0]["id"], status=req.status, tracked=True)
        except Exception as e:
            logger.error(f"Could not update existing application: {e}")
            raise HTTPException(status_code=500, detail="Database update failed during idempotency check")

    app_id = f"app_{uuid.uuid4().hex[:16]}"
    now_ms = int(time.time() * 1000)

    # STRICT MATCH TO THE REAL 'applications' TABLE SCHEMA
    record = {
        "id": app_id,
        "user_id": user_id,
        "job_id": req.jobId,
        "status": req.status,
        "applied_at": now_ms,
        "cover_letter": req.coverLetter,
        "callback_status": "waiting",
        "creation_time": now_ms,
    }

    try:
        await insert_supabase("applications", [record])
    except Exception as e:
        logger.error(f"Could not persist application tracking: {e}")
        raise HTTPException(status_code=500, detail=f"Database insert failed: {str(e)}")

    return TrackResponse(id=app_id, status=req.status, tracked=True)


# ============================================================
# GET /applications/list
# ============================================================

@router.get("/list", response_model=List[ApplicationOut])
async def list_applications(payload: dict = Depends(verify_token)):
    """
    Returns all tracked applications for the authenticated user.
    Used by the frontend Kanban tracker page.
    """
    user_id = payload.get("sub", "anonymous")

    try:
        rows = await query_supabase("applications", {
            "select": "*,job:jobs(*)",
            "user_id": f"eq.{user_id}",
            "order": "applied_at.desc",
            "limit": "200"
        })
    except Exception as e:
        logger.warning(f"Could not fetch applications for {user_id}: {e}")
        rows = []

    res = []
    for r in rows:
        job_data = r.get("job")
        mapped_job = None
        if job_data:
            mapped_job = JobMinOut(
                id=job_data.get("id", ""),
                title=job_data.get("title", ""),
                company=job_data.get("company", ""),
                location=job_data.get("location", ""),
                url=job_data.get("url", "")
            )
        
        res.append(
            ApplicationOut(
                id=r.get("id", ""),
                jobId=r.get("job_id", ""),
                status=r.get("status", "applied"),
                appliedAt=r.get("applied_at", 0),
                coverLetter=r.get("cover_letter"),
                job=mapped_job
            )
        )
    return res


# ============================================================
# PATCH /applications/{app_id}/status
# ============================================================

@router.patch("/{app_id}/status")
async def update_application_status(
    app_id: str,
    req: StatusUpdateRequest,
    payload: dict = Depends(verify_token)
):
    """Update an application's status (e.g., when user drags a card on the Kanban board)."""
    user_id = payload.get("sub", "anonymous")

    valid_statuses = {"applied", "viewed", "interview", "offered", "rejected"}
    if req.status not in valid_statuses:
        raise HTTPException(status_code=422, detail=f"Invalid status. Must be one of: {', '.join(valid_statuses)}")

    try:
        # Verify ownership
        rows = await query_supabase("applications", {
            "id": f"eq.{app_id}",
            "user_id": f"eq.{user_id}",
            "limit": "1"
        })
        if not rows:
            raise HTTPException(status_code=404, detail="Application not found")

        await update_supabase("applications", {
            "status": req.status
        }, {"id": f"eq.{app_id}"})

        return {"id": app_id, "status": req.status, "updated": True}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Status update failed for {app_id}: {e}")
        raise HTTPException(status_code=500, detail="Could not update application status")
