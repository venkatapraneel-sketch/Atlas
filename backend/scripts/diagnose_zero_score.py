import asyncio
import json
import os
import sys

# Ensure backend directory is in sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.matching.router import call_convex
from app.matching_engine import parse_resume, extract_job_requirements, match_resume_to_job

async def main():
    # Initialize EmbeddingModel
    from app.embeddings.model import EmbeddingModel
    await EmbeddingModel.initialize()

    # Fetch resume text
    resume_id = "res_1784135236"
    user_id = "ms778y0z98hsd0wy54bbvty0z58918tt"
    job_id = "job_7e4026401ad8"
    
    resume_data = await call_convex("query", "resumes:get", {"resumeId": resume_id})
    if not resume_data:
        print("ERROR: Resume not found")
        return
    raw_resume_text = resume_data.get("rawText", "")
    
    job_data = await call_convex("query", "jobs:get", {"id": job_id})
    if not job_data:
        print("ERROR: Job not found")
        return
    raw_job_description = job_data.get("description", "")
    
    # Parse resume & job requirements
    parsed_resume = await parse_resume(raw_resume_text, user_id=user_id, version_id=resume_id)
    job_reqs = await extract_job_requirements(
        raw_text=raw_job_description,
        job_id=job_id,
        title=job_data.get("title", ""),
        location=job_data.get("location", ""),
        company_name=job_data.get("company", "")
    )
    
    # Run matching coordinator
    result, tailored = await match_resume_to_job(parsed_resume, job_reqs)
    
    os.makedirs("./verification_output", exist_ok=True)
    with open("./verification_output/full_match_result.json", "w") as f:
        json.dump(result.model_dump(), f, indent=2)
        
    print(f"hard_requirements_met: {result.hard_requirements_met} / {result.hard_requirements_total}")
    print(f"overall_score: {result.overall_score}")
    print(f"\n{'STATUS':<10}{'TIER':<12}{'SKILL':<20}{'SIMILARITY':<12}REQUIREMENT TEXT")
    for gap in result.gaps:
        print(f"{gap.status.value:<10}{gap.requirement.tier.value:<12}{str(gap.requirement.canonical_skill_id):<20}{gap.similarity_score:<12.3f}{gap.requirement.text[:80]}")

if __name__ == "__main__":
    asyncio.run(main())
