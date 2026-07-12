"""
E2E Integration Test: Full Matching Pipeline
============================================
Runs the complete matching_engine pipeline against real data
from the local Convex dev instance.

Usage:
    python scripts/e2e_matching_test.py

Requirements:
    - Local Convex instance running (npx convex dev)
    - Embedding model loaded (sentence-transformers)
    - CONVEX_URL and CONVEX_DEPLOY_KEY set in .env or environment
"""
import asyncio
import os
import sys
import time

# Add backend root to path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Load .env if present
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

import httpx


CONVEX_URL = os.environ.get("CONVEX_URL", "http://127.0.0.1:3210")
CONVEX_KEY = os.environ.get("CONVEX_DEPLOY_KEY", "")


async def convex_query(path: str, args: dict):
    """Call a Convex query via HTTP action API."""
    url = f"{CONVEX_URL}/api/query"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Convex {CONVEX_KEY}"
    }
    payload = {"path": path, "args": args, "format": "json"}
    async with httpx.AsyncClient() as client:
        resp = await client.post(url, json=payload, headers=headers, timeout=30.0)
        resp.raise_for_status()
        result = resp.json()
        if result.get("status") == "error":
            raise RuntimeError(f"Convex query error: {result.get('errorMessage')}")
        return result.get("value")


async def fetch_sample_data():
    """Fetch one job and one resume from Convex for testing."""
    print("[*] Fetching sample data from Convex...")

    # Fetch latest resume with rawText
    resumes_page = await convex_query("resumes:listWithText", {"limit": 5})
    resume = None
    if resumes_page:
        for r in resumes_page:
            if r.get("rawText") and len(r.get("rawText", "")) > 100:
                resume = r
                break

    # Fetch a recent active job
    jobs_page = await convex_query("matching:listActiveJobsWithIntelligence", {
        "paginationOpts": {"numItems": 10, "cursor": None}
    })
    job = None
    if jobs_page and jobs_page.get("page"):
        for j in jobs_page["page"]:
            if j.get("description") and len(j.get("description", "")) > 100:
                job = j
                break

    return resume, job


async def run_pipeline(resume_data: dict, job_data: dict):
    """Run the full matching pipeline on given data."""
    from app.embeddings.model import EmbeddingModel
    from app.matching_engine import parse_resume, extract_job_requirements, match_resume_to_job

    raw_resume_text = resume_data["rawText"]
    raw_job_description = job_data["description"]
    user_id = resume_data.get("userId", "test_user")
    resume_id = resume_data.get("_id", "test_resume")
    version_id = resume_data.get("versionId", f"ver_{int(time.time())}")
    job_id = job_data.get("_id", "test_job")
    job_title = job_data.get("title", "Unknown Role")

    print(f"\n[R] Resume: {resume_id} ({len(raw_resume_text)} chars)")
    print(f"[J] Job: '{job_title}' ({len(raw_job_description)} chars)")
    print("\n" + "="*60)

    # Step 1: Initialize embedding model
    print("\n[..] Loading embedding model...")
    t0 = time.time()
    await EmbeddingModel.initialize()
    print(f"[OK] Embedding model ready ({time.time()-t0:.1f}s)")

    # Step 2: Parse resume
    print("\n[..] Parsing resume...")
    t0 = time.time()
    parsed_resume = await parse_resume(raw_resume_text, user_id=user_id, version_id=version_id)
    print(f"[OK] Resume parsed ({time.time()-t0:.2f}s)")
    print(f"   Bullets extracted: {len(parsed_resume.bullets)}")
    print(f"   Declared skills:   {parsed_resume.skills_declared}")

    # Step 3: Extract job requirements
    print("\n[..] Extracting job requirements...")
    t0 = time.time()
    job_reqs = await extract_job_requirements(
        raw_text=raw_job_description,
        job_id=job_id,
        title=job_title,
        location=job_data.get("location", "")
    )
    print(f"[OK] Job requirements extracted ({time.time()-t0:.2f}s)")
    print(f"   Title: {job_reqs.title}  ({job_reqs.title_confidence.level.value})")
    print(f"   Seniority: {job_reqs.seniority}  ({job_reqs.seniority_confidence.level.value})")
    print(f"   Requirements: {len(job_reqs.requirements)}")
    for r in job_reqs.requirements:
        print(f"     [{r.tier.value[:4]}|{r.tier_confidence.level.value[:3]}] {r.text[:70]}")

    # Step 4: Match resume to job (async with embeddings)
    print("\n[..] Running semantic matching pipeline...")
    t0 = time.time()
    match_result, tailored_bullets = await match_resume_to_job(parsed_resume, job_reqs)
    elapsed = time.time() - t0
    print(f"[OK] Matching complete ({elapsed:.2f}s)")

    # Step 5: Print results
    print("\n" + "="*60)
    print("[=] MATCH RESULT")
    print("="*60)
    print(f"  Overall Score:      {match_result.overall_score:.1f}/100")
    print(f"  Confidence:         {match_result.overall_confidence.level.value} ({match_result.overall_confidence.source})")
    print(f"  Hard Reqs Met:      {match_result.hard_requirements_met}/{match_result.hard_requirements_total}")
    print(f"\n  Gap Breakdown:")
    for gap in match_result.gaps:
        icon = {"met": "[OK]", "partial": "[~]", "missing": "[X]"}.get(gap.status.value, "?")
        print(f"    {icon} [{gap.status.value:7}|sim={gap.similarity_score:.2f}] {gap.requirement.text[:65]}")

    if tailored_bullets:
        print(f"\n[>]️  Tailored Bullets ({len(tailored_bullets)}):")
        for tb in tailored_bullets:
            print(f"   Original:  {tb.original_text[:60]}")
            print(f"   Tailored:  {tb.tailored_text[:60]}")
            print(f"   Validated: {'[OK]' if tb.validation_passed else '[X]'}")
            if tb.validation_notes:
                print(f"   Notes:     {tb.validation_notes}")
            print()
    else:
        print("\n[>]️  No tailored bullets (all requirements MET or MISSING).")

    print("\n" + "="*60)
    return match_result


async def main():
    print("[ATLAS] ATLAS Matching Engine — End-to-End Integration Test")
    print("="*60)

    try:
        resume_data, job_data = await fetch_sample_data()
    except Exception as e:
        print(f"\n[!]️  Could not fetch from Convex: {e}")
        print("   Running with synthetic test data instead...\n")
        # Synthetic fallback
        resume_data = {
            "_id": "synthetic_resume",
            "userId": "synthetic_user",
            "versionId": "v1",
            "rawText": """
John Smith
john@example.com | github.com/johnsmith

EXPERIENCE
Software Engineer at Stripe (2021-2023)
- Built React dashboard reducing load time by 40% using TypeScript and Next.js
- Wrote Python FastAPI microservices handling 10k req/s on AWS Lambda
- Deployed Docker containers via GitHub Actions CI/CD pipeline

SKILLS
Python, React, TypeScript, Node.js, FastAPI, Docker, PostgreSQL, AWS, Git

PROJECTS
Career Dashboard
- Built a job tracking app using React, FastAPI, and PostgreSQL
- Deployed on AWS EC2 with Docker Compose

EDUCATION
BS Computer Science, University of Oregon, 2021
"""
        }
        job_data = {
            "_id": "synthetic_job",
            "title": "Senior Full Stack Engineer",
            "location": "San Francisco, CA",
            "description": """
Senior Full Stack Engineer — Remote

We are looking for a talented Full Stack Engineer to join our team.

Requirements:
- Must have 3+ years of Python backend development experience
- Must have strong React and TypeScript skills
- Must have experience with PostgreSQL or similar relational databases
- Must have experience with Docker and CI/CD pipelines

Preferred:
- Experience with AWS or GCP cloud platforms
- Familiarity with GraphQL APIs
- Experience with Kubernetes is a plus

Nice to have: Kafka, Terraform, or Redis experience.
"""
        }

    if not resume_data:
        print("[X] No resume with rawText found in Convex. Use synthetic fallback.")
        return
    if not job_data:
        print("[X] No job with description found in Convex. Use synthetic fallback.")
        return

    await run_pipeline(resume_data, job_data)
    print("[OK] E2E integration test complete!\n")


if __name__ == "__main__":
    asyncio.run(main())
