import os
import sys
import asyncio
import httpx
import traceback
from typing import Any
from dotenv import load_dotenv

sys.path.append(r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\backend")
load_dotenv(r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\backend\.env")

from app.matching.intelligence import compile_candidate_intelligence, fallback_extract_job_intelligence
from app.matching.service import MatchingCoordinator
from app.schemas.matching import JobIntelligence

async def call_convex(endpoint_type: str, path: str, args: dict) -> Any:
    url = f"{os.getenv('CONVEX_URL')}/api/{endpoint_type}"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {os.getenv('CONVEX_DEPLOY_KEY')}"
    }
    payload = {
        "path": path,
        "args": args,
        "format": "json"
    }
    async with httpx.AsyncClient() as client:
        response = await client.post(url, json=payload, headers=headers, timeout=10.0)
        return response.json().get("value")

async def main():
    job_id = "j97eg8wharhymp7kbmnmzt7t3h88vq6r"
    print(f"Fetching job details for {job_id}...")
    job = await call_convex("query", "jobs:get", {"id": job_id})
    if not job:
        print("Job not found by hardcoded ID, fetching first active job...")
        active_jobs = await call_convex("query", "jobs:listActive", {})
        if active_jobs:
            job = active_jobs[0]
            job_id = job["_id"]
            print(f"Found active job: {job.get('company')} - {job.get('title')}")
        else:
            print("No active jobs found!")
            return

    print(f"Job found: {job.get('company')} - {job.get('title')}")
    
    print("Fetching resumes...")
    resumes = await call_convex("query", "resumes:listAll", {})
    if not resumes:
        print("No resumes found")
        return
        
    profile = None
    resume_id = None
    user_id = None
    raw_text = ""
    for r in resumes:
        r_id = r["_id"]
        p = await call_convex("query", "profiles:getByResumeId", {"resumeId": r_id})
        if p:
            profile = p
            resume_id = r_id
            user_id = r["userId"]
            raw_text = r.get("rawText", "")
            print(f"Found profile! resumeId: {resume_id}, userId: {user_id}")
            break
            
    if not profile:
        print("No profile found for any of the resumes.")
        return
    
    print("Compiling candidate intelligence...")
    candidate_intel = compile_candidate_intelligence(
        profile_dict=p,
        raw_resume_text=raw_text,
        user_id=user_id,
        resume_id=resume_id
    )
    
    print("Loading job intelligence...")
    try:
        job_intel_dict = await call_convex("query", "matching:getJobIntelligence", {"jobId": job_id})
        if job_intel_dict:
            job_intel_dict["title"] = job.get("title", "")
            job_intel_dict["company"] = job.get("company", "")
            job_intel_dict["location"] = job.get("location", "") or "Unknown"
            job_intel_dict["employmentType"] = job.get("employmentType") or "full-time"
            job_intel = JobIntelligence.model_validate(job_intel_dict)
        else:
            job_intel = fallback_extract_job_intelligence(
                job_id=job_id,
                title=job.get("title", ""),
                company=job.get("company", ""),
                description=job.get("description", "")
            )
            job_intel.location = job.get("location", "") or "Unknown"
        print("Job intelligence loaded successfully!")
    except Exception as e:
        print("Failed to load job intelligence:")
        traceback.print_exc()
        return

    coordinator = MatchingCoordinator()
    print("Running matching...")
    try:
        match_intel = coordinator.match(candidate_intel, job_intel, cache_status="miss")
        print("MATCH COMPLETED SUCCESSFULLY!")
        print("Score:", match_intel.score)
    except Exception as e:
        print("MATCH FAILED:")
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(main())
