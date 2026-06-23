import os
import sys
import asyncio
import httpx
from typing import Any
from dotenv import load_dotenv

# Add backend directory to sys.path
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
    print("Fetching resumes...")
    resumes = await call_convex("query", "resumes:listAll", {})
    if not resumes:
        print("No resumes")
        return
    
    profile = None
    resume_id = None
    user_id = None
    raw_text = ""
    
    for r in resumes:
        r_id = r["_id"]
        print(f"Checking resume {r_id}...")
        p = await call_convex("query", "profiles:getByResumeId", {"resumeId": r_id})
        if p:
            profile = p
            resume_id = r_id
            user_id = r["userId"]
            raw_text = r.get("rawText", "")
            print(f"Found profile! resumeId: {resume_id}, userId: {user_id}")
            break
            
    if not profile:
        print("No profiles found at all!")
        return
    
    print("Compiling Candidate Intelligence...")
    candidate_intel = compile_candidate_intelligence(
        profile_dict=profile,
        raw_resume_text=raw_text,
        user_id=user_id,
        resume_id=resume_id
    )
    
    print("Fetching active jobs...")
    active_jobs = await call_convex("query", "jobs:listActive", {})
    if not active_jobs:
        print("No active jobs")
        return
    
    job = active_jobs[0]
    job_id = job["_id"]
    print(f"Matching single job: {job['company']} - {job['title']}")
    
    job_intel = fallback_extract_job_intelligence(
        job_id=job_id,
        title=job.get("title", ""),
        company=job.get("company", ""),
        description=job.get("description", "")
    )
    job_intel.location = job.get("location", "") or "Unknown"
    
    coordinator = MatchingCoordinator()
    print("Running match...")
    match_intel = coordinator.match(candidate_intel, job_intel, cache_status="miss")
    print("Match Success!")
    print("Score:", match_intel.score)
    print("Tier:", match_intel.difficulty)
    print("Explanation:", match_intel.explanation)

if __name__ == "__main__":
    asyncio.run(main())
