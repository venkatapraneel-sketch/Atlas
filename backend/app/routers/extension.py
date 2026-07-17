"""
Browser Extension Contribution Endpoint — Section 12 of COMPANY DATA2 spec.
Accepts job contributions from the ATLAS browser extension and processes them
asynchronously. Implements rate limiting, quality checks, deduplication,
compliance flagging, and credit scoring.
"""

import time
import uuid
import logging
import asyncio
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from pydantic import BaseModel, field_validator

from app.utils.security import verify_token
from app.utils.rate_limiter import RateLimiter
from app.utils.supabase import query_supabase, insert_supabase, update_supabase

contrib_rate_limiter = RateLimiter(limit=20, window=3600, endpoint_name="extension_contribute")

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/extension", tags=["extension"])

# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------

class JobContribution(BaseModel):
    title: str
    url: str
    company_name: Optional[str] = None
    description: Optional[str] = None
    location_raw: Optional[str] = None
    employment_type: Optional[str] = None
    is_remote: Optional[bool] = None
    date_posted: Optional[str] = None
    salary_raw: Optional[str] = None
    source_platform: str   # linkedin|workday|indeed|glassdoor|company_page|unknown
    page_url: str
    captured_at: float     # unix timestamp

    @field_validator("title")
    @classmethod
    def title_not_empty(cls, v: str) -> str:
        if len(v.strip()) < 3:
            raise ValueError("Title too short")
        return v.strip()

    @field_validator("url")
    @classmethod
    def url_valid(cls, v: str) -> str:
        if not v.startswith("http"):
            raise ValueError("Invalid URL")
        return v

    @field_validator("description")
    @classmethod
    def description_min_length(cls, v: Optional[str]) -> Optional[str]:
        if v and len(v) < 50:
            raise ValueError("Description too short to be useful")
        return v


class ContributionResponse(BaseModel):
    status: str
    contribution_id: str
    credits_awarded: int
    duplicate: bool


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

async def _get_user_contribution_count(user_id: str, hours: int = 1) -> int:
    """Count recent contributions from this user (last N hours)."""
    cutoff = int((time.time() - hours * 3600) * 1000)
    try:
        rows = await query_supabase("extension_contributions", {
            "user_id": f"eq.{user_id}",
            "queued_at": f"gt.{cutoff}",
            "select": "id",
        })
        return len(rows)
    except Exception:
        return 0


async def _check_url_exists(url: str) -> bool:
    """Check if a job with this URL already exists in Supabase jobs table."""
    try:
        rows = await query_supabase("jobs", {"url": f"eq.{url}", "select": "id", "limit": "1"})
        return len(rows) > 0
    except Exception:
        return False


def _check_quality(c: JobContribution) -> list[str]:
    issues = []
    if len(c.title) < 5:
        issues.append("Title too short")
    if not c.url.startswith("http"):
        issues.append("Invalid URL")
    if c.description and len(c.description) < 50:
        issues.append("Description too brief")
    spam = ["click here", "make money fast", "work from home unlimited"]
    if any(p in c.title.lower() for p in spam):
        issues.append("Title contains spam pattern")
    if time.time() - c.captured_at > 86400:
        issues.append("Contribution timestamp too old")
    return issues


def _compute_credits(c: JobContribution, is_dup: bool) -> int:
    if is_dup:
        return 0
    credits = 1
    if c.description and len(c.description) > 200:
        credits += 2
    if c.salary_raw:
        credits += 1
    if c.source_platform == "workday":
        credits += 3
    if c.source_platform == "linkedin":
        credits += 2
    return credits


async def _process_contribution(contribution_doc: dict):
    """
    Async background processor:
    1. Run ATS detection on URL
    2. Save job to jobs table (deduplication via url unique constraint)
    3. Queue for LLM enrichment
    """
    job = contribution_doc["jobData"]
    contrib_id = contribution_doc["id"]

    try:
        # 1. ATS detection
        ats_platform = "unknown"
        ats_slug = None
        source_platform = job.get("sourcePlatform", "unknown")
        if source_platform not in ("linkedin", "indeed", "glassdoor"):
            try:
                from app.discovery.ats_detector import ATSDetector
                detector = ATSDetector()
                result = await detector.detect(job["url"], job.get("companyName", ""))
                if result.confidence >= 0.6:
                    ats_platform = result.platform
                    ats_slug = result.slug
            except Exception as e:
                logger.debug(f"Extension ATS detect failed: {e}")

        # 2. Upsert job record into Supabase
        from app.jobs.company import canonicalize_company_name
        company_raw = job.get("companyName") or "Unknown"
        company = canonicalize_company_name(company_raw)

        record = {
            "external_id": f"extension_{contrib_id}",
            "source": f"extension_{source_platform}",
            "title": job["title"],
            "company": company,
            "url": job["url"],
            "location": job.get("locationRaw") or "Unknown",
            "active": True,
            "description": job.get("description") or "",
            "date_posted": int(job.get("capturedAt", time.time())),
            "remote_status": "remote" if job.get("isRemote") else "onsite",
            "employment_type": job.get("employmentType") or "full-time",
            "ats_platform": ats_platform,
            "ats_slug": ats_slug or "",
            "ats_confidence": 0.5,
            "compliance_flag": job.get("complianceFlag"),
        }
        await insert_supabase("jobs", [record])

        # 3. Mark contribution as processed
        await update_supabase(
            "extension_contributions",
            {"status": "processed"},
            {"id": f"eq.{contrib_id}"}
        )

        logger.info(f"Extension contribution processed: {contrib_id}")

    except Exception as e:
        logger.error(f"Extension contribution processing failed [{contrib_id}]: {e}")
        await update_supabase(
            "extension_contributions",
            {"status": "failed", "error": str(e)},
            {"id": f"eq.{contrib_id}"}
        )


# ---------------------------------------------------------------------------
# Endpoint
# ---------------------------------------------------------------------------

@router.post("/contribute", response_model=ContributionResponse, dependencies=[Depends(contrib_rate_limiter)])
async def contribute_job(
    contribution: JobContribution,
    background_tasks: BackgroundTasks,
    payload: dict = Depends(verify_token),
):
    """
    Accepts a job contribution from the browser extension.
    Returns immediately; processing is async via BackgroundTasks.
    """
    user_id = payload.get("sub", "anonymous")

    # Rate limiting — 100 per hour
    recent = await _get_user_contribution_count(user_id, hours=1)
    if recent >= 100:
        raise HTTPException(
            status_code=429,
            detail="Contribution rate limit reached. Maximum 100 contributions per hour."
        )

    # Quality check
    issues = _check_quality(contribution)
    if issues:
        raise HTTPException(
            status_code=422,
            detail={"message": "Contribution quality check failed", "issues": issues}
        )

    # Compliance flag for LinkedIn (user-contributed = legally distinct from scraping)
    compliance_flag = None
    if contribution.source_platform == "linkedin":
        compliance_flag = "linkedin_user_contributed"

    # Deduplication
    is_duplicate = await _check_url_exists(contribution.url)

    contrib_id = f"ext_{uuid.uuid4().hex[:16]}"
    credits = _compute_credits(contribution, is_duplicate)
    now_ms = int(time.time() * 1000)

    # Persist contribution record
    contribution_doc = {
        "id": contrib_id,
        "user_id": user_id,
        "status": "queued",
        "is_duplicate": is_duplicate,
        "queued_at": now_ms,
        "credits_awarded": credits,
        "jobData": {
            "title": contribution.title,
            "url": contribution.url,
            "companyName": contribution.company_name,
            "description": contribution.description,
            "locationRaw": contribution.location_raw,
            "employmentType": contribution.employment_type,
            "isRemote": contribution.is_remote,
            "sourcePlatform": contribution.source_platform,
            "capturedAt": contribution.captured_at,
            "complianceFlag": compliance_flag,
        }
    }

    try:
        await insert_supabase("extension_contributions", [{
            "id": contrib_id,
            "user_id": user_id,
            "status": "queued",
            "is_duplicate": is_duplicate,
            "queued_at": now_ms,
            "credits_awarded": credits,
            "source_platform": contribution.source_platform,
            "job_url": contribution.url,
            "job_title": contribution.title,
            "company_name": contribution.company_name,
            "compliance_flag": compliance_flag,
        }])
    except Exception as e:
        logger.warning(f"Could not persist extension_contributions record: {e}")

    # Award credits (fire-and-forget)
    if credits > 0:
        background_tasks.add_task(_award_credits, user_id, credits, contrib_id)

    # Process job asynchronously
    if not is_duplicate:
        background_tasks.add_task(_process_contribution, contribution_doc)

    return ContributionResponse(
        status="queued",
        contribution_id=contrib_id,
        credits_awarded=credits,
        duplicate=is_duplicate,
    )


async def _award_credits(user_id: str, credits: int, contrib_id: str):
    """Update user contribution credits in profile table."""
    try:
        rows = await query_supabase("user_profiles", {"user_id": f"eq.{user_id}", "select": "contribution_credits"})
        current = rows[0].get("contribution_credits", 0) if rows else 0
        await update_supabase(
            "user_profiles",
            {"contribution_credits": current + credits},
            {"user_id": f"eq.{user_id}"}
        )
    except Exception as e:
        logger.debug(f"Credit award failed for {user_id}: {e}")


@router.get("/contributions/stats")
async def get_my_contribution_stats(payload: dict = Depends(verify_token)):
    """Return the calling user's contribution stats."""
    user_id = payload.get("sub", "anonymous")
    rows = await query_supabase("extension_contributions", {
        "user_id": f"eq.{user_id}",
        "order": "queued_at.desc",
        "limit": "100"
    })
    total = len(rows)
    processed = sum(1 for r in rows if r.get("status") == "processed")
    total_credits = sum(r.get("credits_awarded", 0) for r in rows)
    return {
        "total_contributions": total,
        "processed": processed,
        "pending": total - processed,
        "total_credits_earned": total_credits,
        "recent": rows[:10]
    }


@router.get("/check-url")
async def check_url_exists(url: str, payload: dict = Depends(verify_token)):
    """Check if a job URL already exists in the ATLAS pool. Used by the HUD for duplicate pre-check."""
    exists = await _check_url_exists(url)
    return {"exists": exists, "url": url}
