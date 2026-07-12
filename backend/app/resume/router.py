import logging
import httpx
import time
from fastapi import APIRouter, Depends, HTTPException, Security
from pydantic import BaseModel
from typing import Optional, Any
from app.utils.security import verify_token
from app.utils.rate_limiter import RateLimiter
from app.config import settings
from app.resume.parser import parse_document
from app.resume.extractor import extract_candidate_profile

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/resume", tags=["resume"])

resume_rate_limiter = RateLimiter(limit=5, window=60, endpoint_name="resume_processing")

class ProcessRequest(BaseModel):
    resumeId: str
    fileStorageId: str

class BypassRequest(BaseModel):
    resumeId: str

async def call_convex(endpoint_type: str, path: str, args: dict) -> Any:
    """Helper to query/mutate Convex via HTTP API."""
    url = f"{settings.CONVEX_URL}/api/{endpoint_type}"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {settings.CONVEX_DEPLOY_KEY}"
    }
    payload = {
        "path": path,
        "args": args,
        "format": "json"
    }
    async with httpx.AsyncClient() as client:
        response = await client.post(url, json=payload, headers=headers, timeout=60.0)
        if response.status_code != 200:
            raise HTTPException(
                status_code=500,
                detail=f"Convex {endpoint_type} failed: {response.text}"
            )
        res = response.json()
        # Convex returns HTTP 200 even on errors, with {"status": "error", "errorMessage": "..."}
        # The old check `if "error" in res` never fired because the key is "status", not "error"
        if res.get("status") == "error":
            error_msg = res.get("errorMessage") or res.get("error") or "Unknown Convex error"
            logger.error(f"Convex {endpoint_type} {path} failed: {error_msg}")
            raise HTTPException(
                status_code=500,
                detail=f"Convex error: {error_msg}"
            )
        return res.get("value")


def _strip_nulls(obj: Any) -> Any:
    """
    Recursively remove all keys with None/null values from dicts and lists.

    Convex v.optional(v.string()) accepts a MISSING key but REJECTS null/None.
    The LLM always returns null for empty optional fields (credentialId, date, gpa,
    url, githubUrl, etc.) which causes Convex schema validation to fail.
    This function converts every None → absent key before the payload is sent.
    """
    if isinstance(obj, dict):
        return {k: _strip_nulls(v) for k, v in obj.items() if v is not None}
    if isinstance(obj, list):
        return [_strip_nulls(item) for item in obj]
    return obj


def _build_profile_payload(profile_data: dict) -> dict:
    """
    Strip Python-only extractor fields, deep-strip nulls, and normalize types
    before sending to Convex createDraft.

    Key transforms:
    - Remove: personalInfo, grounding_warnings, is_grounded (not in Convex schema)
    - Deep-strip: all None/null values → absent keys (Convex rejects null for optional fields)
    - Normalize otherLinks to [{label, url}] objects (never null, never plain strings)
    - Ensure metadata.extractedAt is present
    """
    # Step 1: Remove Python-only top-level keys not present in Convex schema
    STRIP_KEYS = {"personalInfo", "grounding_warnings", "is_grounded"}
    payload = {k: v for k, v in profile_data.items() if k not in STRIP_KEYS}

    # Step 2: Normalize otherLinks BEFORE null-stripping so we control the shape
    other_links = payload.get("otherLinks")
    if not other_links:
        payload["otherLinks"] = []
    else:
        normalized = []
        for item in (other_links or []):
            if isinstance(item, dict) and "url" in item:
                normalized.append({
                    "label": item.get("label") or item.get("url", ""),
                    "url": item["url"],
                })
            elif isinstance(item, str):
                normalized.append({"label": item, "url": item})
        payload["otherLinks"] = normalized

    # Step 3: Ensure metadata is complete before null-stripping removes extractedAt
    metadata = payload.get("metadata") or {}
    if not metadata.get("extractedAt"):
        metadata["extractedAt"] = time.time()
    payload["metadata"] = metadata

    # Step 4: Deep-strip ALL None/null values from the entire payload.
    # This permanently fixes: certifications[].credentialId, certifications[].date,
    # education[].gpa, projects[].url, githubUrl, linkedinUrl, portfolioUrl, leetcodeUrl.
    # Convex v.optional(T) = field may be absent; it does NOT accept null.
    payload = _strip_nulls(payload)

    return payload

@router.post("/process", dependencies=[Depends(resume_rate_limiter)])
async def process_resume(req: ProcessRequest, payload: dict = Depends(verify_token)):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token payload: missing sub")

    # 1. Look up the resume in Convex to check existence
    resume = await call_convex("query", "resumes:get", {"resumeId": req.resumeId})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    # Find the active processing job for this user and resume
    job = await call_convex("query", "processingJobs:getLatestActiveJob", {
        "clerkId": clerk_id,
        "jobType": "resume_parse"
    })
    job_id = job.get("_id") if job else None

    if job_id:
        await call_convex("mutation", "processingJobs:updateStatus", {
            "jobId": job_id,
            "status": "processing"
        })
    try:
        # 1. Fetch pre-signed cloud storage download URL from Convex
        download_url = await call_convex("query", "resumes:getDownloadUrl", {
            "storageId": req.fileStorageId
        })
        if not download_url:
            raise HTTPException(
                status_code=400,
                detail="Failed to generate download URL from Convex storage"
            )

        # 2. Download the file bytes from Convex Storage using the signed URL
        async with httpx.AsyncClient() as client:
            file_response = await client.get(download_url, timeout=30.0)
            if file_response.status_code != 200:
                raise HTTPException(
                    status_code=400,
                    detail=f"Failed to retrieve file from Convex storage: {file_response.text}"
                )
            file_bytes = file_response.content

        # Validate file size
        if len(file_bytes) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="File too large - max 10MB")

        # 3. Parse layout to markdown
        markdown_text = await parse_document(file_bytes, resume["fileName"])

        # 4. Check for scanned document
        text_len = len(markdown_text.strip())
        alpha_chars = sum(1 for c in markdown_text if c.isalnum())
        alpha_ratio = alpha_chars / text_len if text_len > 0 else 0.0

        if text_len < 150 or alpha_ratio < 0.15:
            if job_id:
                await call_convex("mutation", "processingJobs:updateStatus", {
                    "jobId": job_id,
                    "status": "failed",
                    "error": "SCANNED_PDF"
                })
            # Write failed state to resume draft table
            await call_convex("mutation", "profiles:createDraft", {
                "resumeId": req.resumeId,
                "profile": {},
                "rawText": markdown_text,
                "status": "failed"
            })
            raise HTTPException(status_code=422, detail="SCANNED_PDF")

        # 5. Extract structured candidate JSON
        if job_id:
            await call_convex("mutation", "processingJobs:updateStatus", {
                "jobId": job_id,
                "status": "extracting"
            })
        profile_data = await extract_candidate_profile(markdown_text)

        # 6. Save unverified profile draft directly to database (Save-Before-Review)
        # Strip Python-only keys (personalInfo, grounding_warnings, is_grounded) and
        # normalize otherLinks to [{label, url}] before sending to Convex.
        convex_profile = _build_profile_payload(profile_data)
        logger.info(f"Saving profile draft for resumeId={req.resumeId}, keys={list(convex_profile.keys())}")
        profile_id = await call_convex("mutation", "profiles:createDraft", {
            "resumeId": req.resumeId,
            "profile": convex_profile,
            "rawText": markdown_text
        })
        if not profile_id:
            raise ValueError("profiles:createDraft returned None — profile was not saved")

        # 7. Complete the tracking job
        if job_id:
            await call_convex("mutation", "processingJobs:updateStatus", {
                "jobId": job_id,
                "status": "completed",
                "targetId": req.resumeId
            })

        return {
            "status": "success",
            "resumeId": req.resumeId,
            "profileId": profile_id,
            "profile": profile_data
        }

    except ValueError as ve:
        logger.warning(f"Validation error processing resume: {str(ve)}")
        if job_id:
            await call_convex("mutation", "processingJobs:updateStatus", {
                "jobId": job_id,
                "status": "failed",
                "error": str(ve)
            })
        raise HTTPException(status_code=400, detail=str(ve))
    except HTTPException as he:
        raise he
    except Exception as e:
        logger.exception("Resume processing failed")
        if job_id:
            await call_convex("mutation", "processingJobs:updateStatus", {
                "jobId": job_id,
                "status": "failed",
                "error": str(e)
            })
        raise HTTPException(status_code=500, detail=f"Internal processing error: {str(e)}")

@router.post("/manual-bypass")
async def manual_bypass(req: BypassRequest, payload: dict = Depends(verify_token)):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token payload: missing sub")

    # Find the active job to complete it
    job = await call_convex("query", "processingJobs:getLatestActiveJob", {
        "clerkId": clerk_id,
        "jobType": "resume_parse"
    })
    job_id = job.get("_id") if job else None

    # Create empty profile structure
    empty_profile = {
        "summary": "",
        "experienceYears": 0.0,
        "skills": [],
        "education": [],
        "projects": [],
        "leadership": [],
        "certifications": [],
        "githubUrl": None,
        "linkedinUrl": None,
        "portfolioUrl": None,
        "leetcodeUrl": None,
        "otherLinks": [],
        "metadata": {
            "parserVersion": "v1.2-hybrid",
            "extractedAt": time.time(),
            "confidenceScore": 1.0
        }
    }

    # Create empty draft Candidate Profile
    profile_id = await call_convex("mutation", "profiles:createDraft", {
        "resumeId": req.resumeId,
        "profile": empty_profile,
        "rawText": ""
    })

    if job_id:
        await call_convex("mutation", "processingJobs:updateStatus", {
            "jobId": job_id,
            "status": "completed",
            "targetId": req.resumeId
        })

    return {
        "status": "success",
        "resumeId": req.resumeId,
        "profileId": profile_id,
        "profile": empty_profile
    }
