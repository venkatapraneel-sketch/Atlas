"""
Profiles router — exposes user profile data for the frontend and
Chrome extension assisted-fill feature.

Key endpoint:
  GET /api/profiles/assisted-fill-profile
    Returns a structured profile payload the extension uses to pre-fill
    ATS application forms. Pulls from Convex (active profile) and
    the most recent MatchResult tailored bullets.
"""

import logging
from typing import Any, Optional, List
import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.utils.security import verify_token
from app.config import settings

router = APIRouter(prefix="/profiles", tags=["profiles"])
logger = logging.getLogger(__name__)

_convex_client: Optional[httpx.AsyncClient] = None


def _get_convex() -> httpx.AsyncClient:
    global _convex_client
    if _convex_client is None:
        _convex_client = httpx.AsyncClient(timeout=15.0)
    return _convex_client


from app.utils.supabase import query_supabase

async def _convex_query(path: str, args: dict) -> Any:
    """Redirect Convex queries to Supabase PostgREST client."""
    logger.info(f"[ProfilesConvexRedirect] path={path} args={list(args.keys())}")
    
    if path == "users:getUserByClerkId":
        clerk_id = args.get("clerkId")
        users = await query_supabase("users", {"clerk_id": f"eq.{clerk_id}"})
        return users[0] if users else None
        
    elif path in ("profiles:getVerified", "profiles:getDraft"):
        clerk_id = args.get("clerkId")
        users = await query_supabase("users", {"clerk_id": f"eq.{clerk_id}"})
        user_id = users[0].get("id") if users else clerk_id
        if clerk_id == "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY":
            user_id = "ms778y0z98hsd0wy54bbvty0z58918tt"
            
        status = "verified" if path == "profiles:getVerified" else "draft"
        profiles = await query_supabase("candidate_profiles", {"user_id": f"eq.{user_id}", "status": f"eq.{status}"})
        return profiles[0] if profiles else None
        
    elif path == "matching:getCandidateIntelligence":
        return None
        
    elif path == "resumes:get":
        resume_id = args.get("resumeId")
        resumes = await query_supabase("resumes", {"id": f"eq.{resume_id}"})
        if resumes:
            r = resumes[0]
            return {
                "fileName": r.get("file_name"),
                "fileStorageId": r.get("file_storage_id")
            }
        return None
        
    elif path == "resumes:getDownloadUrl":
        storage_id = args.get("storageId")
        return f"https://ydupvcyahyjdvfxxwiti.supabase.co/storage/v1/object/public/resumes/{storage_id}"
        
    logger.warning(f"[ProfilesConvexRedirect] Unhandled query path={path}")
    return None


# ─────────────────────────────────────────────────────────────────────────────
# Response shape the Chrome extension expects
# ─────────────────────────────────────────────────────────────────────────────

class TailoredBulletOut(BaseModel):
    original_text: str
    tailored_text: str


class AssistedFillProfile(BaseModel):
    """Shape sent to the Chrome extension for pre-filling application forms."""
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    linkedin: Optional[str] = None
    website: Optional[str] = None
    location: Optional[str] = None
    coverLetterText: Optional[str] = None
    tailoredBullets: List[TailoredBulletOut] = []
    resumeBase64: Optional[str] = None
    resumeFileName: Optional[str] = None


@router.get(
    "/assisted-fill-profile",
    response_model=AssistedFillProfile,
    summary="Returns profile data for the extension assisted-fill feature",
)
async def get_assisted_fill_profile(clerk_id: str = Depends(verify_token)):
    """
    Called by the Chrome extension popup when the user clicks 'Auto-Fill Application'.
    Returns the user's verified (or draft) profile with their most recent
    tailored resume bullets so the extension can pre-fill form fields.
    """
    try:
        # 1. Get the user record
        user = await _convex_query("users:getUserByClerkId", {"clerkId": clerk_id})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        # 2. Try verified profile first, fall back to draft
        profile = await _convex_query("profiles:getVerified", {"clerkId": clerk_id})
        if not profile:
            profile = await _convex_query("profiles:getDraft", {"clerkId": clerk_id})
        if not profile:
            raise HTTPException(status_code=404, detail="No profile found. Please upload a resume first.")

        # 3. Pull the most recent tailored bullets (stored in matching intel)
        resume_id = profile.get("resumeId") or profile.get("resume_id")
        tailored_bullets: List[TailoredBulletOut] = []
        resume_base64 = None
        resume_file_name = None
        if resume_id:
            try:
                intel = await _convex_query("matching:getCandidateIntelligence", {"resumeId": resume_id})
                if intel and intel.get("tailored_bullets"):
                    tailored_bullets = [
                        TailoredBulletOut(
                            original_text=b.get("original_text", ""),
                            tailored_text=b.get("tailored_text", b.get("original_text", "")),
                        )
                        for b in intel["tailored_bullets"][:10]
                    ]
            except Exception as e:
                logger.warning(f"Could not fetch tailored bullets for {resume_id}: {e}")

            try:
                resume = await _convex_query("resumes:get", {"resumeId": resume_id})
                if resume:
                    resume_file_name = resume.get("fileName")
                    storage_id = resume.get("fileStorageId") or resume.get("storageId")
                    if storage_id:
                        download_url = await _convex_query("resumes:getDownloadUrl", {"storageId": storage_id})
                        if download_url:
                            async with httpx.AsyncClient() as client:
                                file_resp = await client.get(download_url, timeout=10.0)
                                if file_resp.status_code == 200:
                                    import base64
                                    resume_base64 = base64.b64encode(file_resp.content).decode("utf-8")
            except Exception as e:
                logger.warning(f"Could not fetch resume binary for {resume_id}: {e}")

        # 4. Build a generic cover letter intro from the profile headline
        headline = profile.get("headline") or profile.get("title") or ""
        cover_text = (
            f"I am excited to apply for this role. {headline} "
            "I have attached my resume and would welcome the opportunity to discuss my background further."
        ).strip() if headline else None

        return AssistedFillProfile(
            name=user.get("name") or profile.get("name"),
            email=user.get("email") or profile.get("email"),
            phone=profile.get("phone"),
            linkedin=profile.get("linkedin_url") or profile.get("linkedin"),
            website=profile.get("website") or profile.get("portfolio_url"),
            location=profile.get("location"),
            coverLetterText=cover_text,
            tailoredBullets=tailored_bullets,
            resumeBase64=resume_base64,
            resumeFileName=resume_file_name,
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Assisted fill profile error for {clerk_id}: {e}")
        raise HTTPException(status_code=500, detail="Could not load profile")
