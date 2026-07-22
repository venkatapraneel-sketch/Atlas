import logging
import httpx
import time
import os
import json
from fastapi import APIRouter, Depends, HTTPException, Security
from pydantic import BaseModel
from typing import Optional, Any
from app.utils.security import verify_token
from app.utils.rate_limiter import RateLimiter
from app.config import settings
from app.resume.parser import parse_document
from app.resume.extractor import extract_candidate_profile
from app.utils.supabase import query_supabase, insert_supabase, update_supabase

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/resume", tags=["resume"])

resume_rate_limiter = RateLimiter(limit=5, window=60, endpoint_name="resume_processing")

class ProcessRequest(BaseModel):
    resumeId: str
    fileStorageId: str

class BypassRequest(BaseModel):
    resumeId: str

import json
from app.utils.supabase import query_supabase, insert_supabase, update_supabase, delete_supabase

async def call_convex(endpoint_type: str, path: str, args: dict) -> Any:
    """Redirect Convex queries & mutations to Supabase PostgREST client."""
    logger.info(f"[ConvexRedirect] {endpoint_type} path={path} args={list(args.keys())}")
    
    if path == "resumes:get":
        resume_id = args.get("resumeId")
        resumes = await query_supabase("resumes", {"id": f"eq.{resume_id}"})
        if resumes:
            r = resumes[0]
            return {
                "_id": r.get("id"),
                "userId": r.get("user_id"),
                "fileName": r.get("file_name"),
                "fileStorageId": r.get("file_storage_id"),
                "fileFormat": r.get("file_format"),
                "isTailored": r.get("is_tailored"),
                "rawText": r.get("raw_text"),
                "status": r.get("status")
            }
        return None

    elif path == "processingJobs:getLatestActiveJob":
        clerk_id = args.get("clerkId")
        users = await query_supabase("users", {"clerk_id": f"eq.{clerk_id}"})
        user_id = users[0].get("id") if users else clerk_id
        if clerk_id == "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY":
            user_id = "ms778y0z98hsd0wy54bbvty0z58918tt"

        jobs = await query_supabase("processing_jobs", {
            "user_id": f"eq.{user_id}",
            "job_type": "eq.resume_parse",
            "status": "eq.pending"
        })
        if not jobs:
            jobs = await query_supabase("processing_jobs", {
                "user_id": f"eq.{user_id}",
                "job_type": "eq.resume_parse",
                "status": "eq.processing"
            })
        if jobs:
            jobs.sort(key=lambda j: j.get("created_at") or 0, reverse=True)
            return {
                "_id": jobs[0].get("id"),
                "userId": jobs[0].get("user_id"),
                "jobType": jobs[0].get("job_type"),
                "status": jobs[0].get("status")
            }
        return None

    elif path == "processingJobs:updateStatus":
        job_id = args.get("jobId")
        status = args.get("status")
        error = args.get("error")
        payload = {"status": status, "updated_at": int(time.time() * 1000)}
        if error:
            payload["error"] = error
        await update_supabase("processing_jobs", payload, {"id": f"eq.{job_id}"})
        return True

    elif path == "resumes:getDownloadUrl":
        storage_id = args.get("storageId")
        return f"https://ydupvcyahyjdvfxxwiti.supabase.co/storage/v1/object/public/resumes/{storage_id}"

    elif path == "profiles:createDraft":
        profile_data = args.get("profile") or {}
        resume_id = args.get("resumeId")
        raw_text = args.get("rawText")
        status = args.get("status") or "draft"
        
        resumes = await query_supabase("resumes", {"id": f"eq.{resume_id}"})
        user_id = resumes[0].get("user_id") if resumes else "ms778y0z98hsd0wy54bbvty0z58918tt"
        
        profile_id = f"prof_draft_{resume_id[:12]}_{int(time.time())}"
        
        if raw_text:
            await update_supabase("resumes", {"raw_text": raw_text}, {"id": f"eq.{resume_id}"})
            
        supabase_record = {
            "id": profile_id,
            "user_id": user_id,
            "resume_id": resume_id,
            "summary": profile_data.get("summary") or "",
            "experience_years": profile_data.get("experienceYears") or 0.0,
            "skills": json.dumps(profile_data.get("skills") or []),
            "education": json.dumps(profile_data.get("education") or []),
            "projects": json.dumps(profile_data.get("projects") or []),
            "leadership": json.dumps(profile_data.get("leadership") or []),
            "certifications": json.dumps(profile_data.get("certifications") or []),
            "github_url": profile_data.get("githubUrl"),
            "linkedin_url": profile_data.get("linkedinUrl"),
            "portfolio_url": profile_data.get("portfolioUrl"),
            "leetcode_url": profile_data.get("leetcodeUrl"),
            "other_links": json.dumps(profile_data.get("otherLinks") or []),
            "status": status,
            "metadata": json.dumps(profile_data.get("metadata") or {}),
            "created_at": int(time.time() * 1000),
            "creation_time": int(time.time() * 1000)
        }
        
        existing = await query_supabase("candidate_profiles", {"resume_id": f"eq.{resume_id}", "status": f"eq.{status}"})
        if existing:
            await update_supabase("candidate_profiles", supabase_record, {"resume_id": f"eq.{resume_id}", "status": f"eq.{status}"})
            return existing[0].get("id")
        else:
            await insert_supabase("candidate_profiles", [supabase_record])
            return profile_id

    logger.warning(f"[ConvexRedirect] Unhandled call_convex query path={path}")
    return None


def _strip_nulls(obj: Any) -> Any:
    """Recursively remove all keys with None/null values from dicts and lists."""
    if isinstance(obj, dict):
        return {k: _strip_nulls(v) for k, v in obj.items() if v is not None}
    if isinstance(obj, list):
        return [_strip_nulls(item) for item in obj]
    return obj


def _build_profile_payload(profile_data: dict) -> dict:
    """Strip Python-only extractor fields, deep-strip nulls, and normalize types."""
    STRIP_KEYS = {"personalInfo", "grounding_warnings", "is_grounded"}
    payload = {k: v for k, v in profile_data.items() if k not in STRIP_KEYS}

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

    metadata = payload.get("metadata") or {}
    if not metadata.get("extractedAt"):
        metadata["extractedAt"] = time.time()
    payload["metadata"] = metadata

    payload = _strip_nulls(payload)
    return payload

@router.post("/process", dependencies=[Depends(resume_rate_limiter)])
async def process_resume(req: ProcessRequest, payload: dict = Depends(verify_token)):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token payload: missing sub")

    # 1. Look up the resume (try Convex first, then Supabase)
    resume = await call_convex("query", "resumes:get", {"resumeId": req.resumeId})
    if not resume:
        supabase_resumes = await query_supabase("resumes", {"id": f"eq.{req.resumeId}"})
        if supabase_resumes:
            s_res = supabase_resumes[0]
            resume = {
                "_id": s_res.get("id"),
                "fileName": s_res.get("file_name"),
                "fileStorageId": s_res.get("file_storage_id")
            }
        else:
            raise HTTPException(status_code=404, detail="Resume not found")

    # 2. Find the active job (try Convex first, then Supabase)
    job_id = None
    job = await call_convex("query", "processingJobs:getLatestActiveJob", {
        "clerkId": clerk_id,
        "jobType": "resume_parse"
    })
    if job:
        job_id = job.get("_id")
        await call_convex("mutation", "processingJobs:updateStatus", {
            "jobId": job_id,
            "status": "processing"
        })
    else:
        supabase_jobs = await query_supabase("processing_jobs", {
            "clerk_id": f"eq.{clerk_id}",
            "job_type": "eq.resume_parse",
            "status": "eq.pending"
        })
        if supabase_jobs:
            job_id = supabase_jobs[0].get("id")
            await update_supabase("processing_jobs", {"status": "processing"}, {"id": f"eq.{job_id}"})

    try:
        # 3. Read resume file bytes (check local scratch storage first)
        local_file_path = os.path.join("..", "scratch", "uploads", req.fileStorageId)
        if os.path.exists(local_file_path):
            logger.info(f"Reading uploaded resume from local scratch path: {local_file_path}")
            with open(local_file_path, "rb") as f:
                file_bytes = f.read()
        else:
            # Fallback to Convex Storage
            download_url = await call_convex("query", "resumes:getDownloadUrl", {
                "storageId": req.fileStorageId
            })
            if not download_url:
                raise HTTPException(
                    status_code=400,
                    detail="Failed to generate download URL from Convex storage"
                )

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

        # 4. Parse layout to markdown
        markdown_text = await parse_document(file_bytes, resume["fileName"])

        # 5. Check for scanned document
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
                await update_supabase("processing_jobs", {"status": "failed", "error": "SCANNED_PDF"}, {"id": f"eq.{job_id}"})
            
            # Save failed profile
            await call_convex("mutation", "profiles:createDraft", {
                "resumeId": req.resumeId,
                "profile": {},
                "rawText": markdown_text,
                "status": "failed"
            })
            # Save failed profile in Supabase
            supabase_user = await query_supabase("users", {"clerk_id": f"eq.{clerk_id}"})
            if supabase_user:
                now_ms = int(time.time() * 1000)
                await insert_supabase("candidate_profiles", [{
                    "id": f"prof_fail_{req.resumeId[:12]}",
                    "user_id": supabase_user[0].get("id"),
                    "resume_id": req.resumeId,
                    "skills": [],
                    "education": [],
                    "projects": [],
                    "leadership": [],
                    "certifications": [],
                    "other_links": [],
                    "status": "failed",
                    "created_at": now_ms,
                    "creation_time": now_ms
                }])
            raise HTTPException(status_code=422, detail="SCANNED_PDF")

        # 6. Extract structured candidate JSON
        if job_id:
            await call_convex("mutation", "processingJobs:updateStatus", {
                "jobId": job_id,
                "status": "extracting"
            })
            await update_supabase("processing_jobs", {"status": "extracting"}, {"id": f"eq.{job_id}"})
            
        profile_data = await extract_candidate_profile(markdown_text)

        # 7. Save draft
        convex_profile = _build_profile_payload(profile_data)
        logger.info(f"Saving profile draft for resumeId={req.resumeId}")
        profile_id = await call_convex("mutation", "profiles:createDraft", {
            "resumeId": req.resumeId,
            "profile": convex_profile,
            "rawText": markdown_text
        })
        
        # Always sync draft candidate profile to Supabase as fallback/primary
        supabase_user = await query_supabase("users", {"clerk_id": f"eq.{clerk_id}"})
        s_profile_id = profile_id or f"prof_draft_{req.resumeId[:12]}_{int(time.time())}"
        if supabase_user:
            now_ms = int(time.time() * 1000)
            supabase_record = {
                "id": s_profile_id,
                "user_id": supabase_user[0].get("id"),
                "resume_id": req.resumeId,
                "summary": convex_profile.get("summary") or "",
                "experience_years": convex_profile.get("experienceYears") or 0.0,
                "skills": json.dumps(convex_profile.get("skills") or []),
                "education": json.dumps(convex_profile.get("education") or []),
                "projects": json.dumps(convex_profile.get("projects") or []),
                "leadership": json.dumps(convex_profile.get("leadership") or []),
                "certifications": json.dumps(convex_profile.get("certifications") or []),
                "github_url": convex_profile.get("githubUrl"),
                "linkedin_url": convex_profile.get("linkedinUrl"),
                "portfolio_url": convex_profile.get("portfolioUrl"),
                "leetcode_url": convex_profile.get("leetcodeUrl"),
                "other_links": json.dumps(convex_profile.get("otherLinks") or []),
                "status": "draft",
                "metadata": json.dumps(convex_profile.get("metadata") or {}),
                "raw_text": markdown_text,
                "created_at": now_ms,
                "creation_time": now_ms
            }
            await insert_supabase("candidate_profiles", [supabase_record])

        # 8. Complete tracking job
        if job_id:
            await call_convex("mutation", "processingJobs:updateStatus", {
                "jobId": job_id,
                "status": "completed",
                "targetId": req.resumeId
            })
            await update_supabase("processing_jobs", {
                "status": "completed",
                "target_id": req.resumeId
            }, {"id": f"eq.{job_id}"})

        return {
            "status": "success",
            "resumeId": req.resumeId,
            "profileId": s_profile_id,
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
            await update_supabase("processing_jobs", {
                "status": "failed",
                "error": str(ve)
            }, {"id": f"eq.{job_id}"})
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
            await update_supabase("processing_jobs", {
                "status": "failed",
                "error": str(e)
            }, {"id": f"eq.{job_id}"})
        raise HTTPException(status_code=500, detail=f"Internal processing error: {str(e)}")

@router.post("/manual-bypass")
async def manual_bypass(req: BypassRequest, payload: dict = Depends(verify_token)):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token payload: missing sub")

    # Find active job
    job_id = None
    job = await call_convex("query", "processingJobs:getLatestActiveJob", {
        "clerkId": clerk_id,
        "jobType": "resume_parse"
    })
    if job:
        job_id = job.get("_id")
    else:
        supabase_jobs = await query_supabase("processing_jobs", {
            "clerk_id": f"eq.{clerk_id}",
            "job_type": "eq.resume_parse",
            "status": "eq.pending"
        })
        if supabase_jobs:
            job_id = supabase_jobs[0].get("id")

    # Empty profile structure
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

    # Create draft
    profile_id = await call_convex("mutation", "profiles:createDraft", {
        "resumeId": req.resumeId,
        "profile": empty_profile,
        "rawText": ""
    })

    supabase_user = await query_supabase("users", {"clerk_id": f"eq.{clerk_id}"})
    s_profile_id = profile_id or f"prof_bypass_{req.resumeId[:12]}_{int(time.time())}"
    if supabase_user:
        now_ms = int(time.time() * 1000)
        supabase_record = {
            "id": s_profile_id,
            "user_id": supabase_user[0].get("id"),
            "resume_id": req.resumeId,
            "summary": "",
            "experience_years": 0.0,
            "skills": json.dumps([]),
            "education": json.dumps([]),
            "projects": json.dumps([]),
            "leadership": json.dumps([]),
            "certifications": json.dumps([]),
            "other_links": json.dumps([]),
            "status": "draft",
            "metadata": json.dumps(empty_profile["metadata"]),
            "raw_text": "",
            "created_at": now_ms,
            "creation_time": now_ms
        }
        await insert_supabase("candidate_profiles", [supabase_record])

    if job_id:
        await call_convex("mutation", "processingJobs:updateStatus", {
            "jobId": job_id,
            "status": "completed",
            "targetId": req.resumeId
        })
        await update_supabase("processing_jobs", {
            "status": "completed",
            "target_id": req.resumeId
        }, {"id": f"eq.{job_id}"})

    return {
        "status": "success",
        "resumeId": req.resumeId,
        "profileId": s_profile_id,
        "profile": empty_profile
    }
