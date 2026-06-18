import logging
import httpx
import time
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.utils.security import verify_token
from app.config import settings
from app.schemas.matching import MatchIntelligence, AlgorithmConfig
from app.matching.service import MatchingCoordinator
from app.matching.intelligence import compile_candidate_intelligence, extract_job_intelligence, fallback_extract_job_intelligence

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/matching", tags=["matching"])

# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Request & Response Models
# ──────────────────────────────────────────────────────────────────────────────

class RunMatchRequest(BaseModel):
    userId: Optional[str] = None
    resumeId: str
    jobIds: Optional[List[str]] = Field(default_factory=list)

class RunMatchResponseEntry(BaseModel):
    jobId: str
    score: float
    tier: str
    confidence: float
    cacheStatus: str

class RunMatchResponse(BaseModel):
    status: str
    matchesProcessed: int
    cacheHits: int
    cacheMisses: int
    results: List[RunMatchResponseEntry]

class RefreshMatchRequest(BaseModel):
    userId: Optional[str] = None
    jobId: str
    bypassCache: Optional[bool] = True

# ──────────────────────────────────────────────────────────────────────────────
# Convex HTTP helpers
# ──────────────────────────────────────────────────────────────────────────────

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
        if res.get("status") == "error":
            error_msg = res.get("errorMessage") or res.get("error") or "Unknown Convex error"
            logger.error(f"Convex {endpoint_type} {path} failed: {error_msg}")
            raise HTTPException(
                status_code=500,
                detail=f"Convex error: {error_msg}"
            )
        return res.get("value")

def _strip_nulls(obj: Any) -> Any:
    """Recursively remove None values to satisfy Convex validator constraints."""
    if isinstance(obj, dict):
        return {k: _strip_nulls(v) for k, v in obj.items() if v is not None}
    if isinstance(obj, list):
        return [_strip_nulls(item) for item in obj]
    return obj

def _format_candidate_intel(candidate_intel: Any) -> dict:
    return {
        "userId": candidate_intel.userId,
        "resumeId": candidate_intel.resumeId,
        "careerSummary": candidate_intel.careerSummary,
        "seniorityEstimate": candidate_intel.seniorityEstimate,
        "careerDomains": candidate_intel.careerDomains,
        "specializationAreas": candidate_intel.specializationAreas,
        "experienceTimeline": {
            "totalMonths": candidate_intel.experienceTimeline.totalMonths,
            "intervals": [
                {
                    "company": i.company,
                    "role": i.role,
                    "durationMonths": i.durationMonths,
                    "isRecent": i.isRecent
                }
                for i in candidate_intel.experienceTimeline.intervals
            ],
            "gaps": [
                {
                    "afterCompany": g.afterCompany,
                    "gapMonths": g.gapMonths
                }
                for g in candidate_intel.experienceTimeline.gaps
            ]
        },
        "resumeQuality": {
            "score": candidate_intel.resumeQuality.score,
            "completeness": candidate_intel.resumeQuality.completeness,
            "experienceQuality": candidate_intel.resumeQuality.experienceQuality,
            "projectQuality": candidate_intel.resumeQuality.projectQuality,
            "leadershipQuality": candidate_intel.resumeQuality.leadershipQuality,
            "educationQuality": candidate_intel.resumeQuality.educationQuality,
            "certificationCoverage": candidate_intel.resumeQuality.certificationCoverage,
            "skillsCoverage": candidate_intel.resumeQuality.skillsCoverage,
            "improvementFeedback": candidate_intel.resumeQuality.improvementFeedback
        },
        "canonicalSkills": [
            {
                "name": s.name,
                "category": s.category,
                "confidence": s.confidence,
                "extractionSource": s.extractionSource,
                "surroundingTextSpan": s.surroundingTextSpan,
                "extractionMethod": s.extractionMethod
            }
            for s in candidate_intel.canonicalSkills
        ]
    }

def _format_job_intel(job_intel: Any) -> dict:
    return {
        "jobId": job_intel.jobId,
        "requiredSkills": [
            {
                "name": s.name,
                "category": s.category,
                "isCritical": s.isCritical,
                "surroundingTextSpan": s.surroundingTextSpan
            }
            for s in job_intel.requiredSkills
        ],
        "preferredSkills": [
            {
                "name": s.name,
                "category": s.category,
                "isCritical": s.isCritical,
                "surroundingTextSpan": s.surroundingTextSpan
            }
            for s in job_intel.preferredSkills
        ],
        "educationRequirements": {
            "degreeRequired": job_intel.educationRequirements.degreeRequired,
            "fieldOfStudy": job_intel.educationRequirements.fieldOfStudy,
            "details": job_intel.educationRequirements.details
        },
        "experienceRequirements": {
            "minYears": job_intel.experienceRequirements.minYears,
            "seniorityRequired": job_intel.experienceRequirements.seniorityRequired,
            "details": job_intel.experienceRequirements.details
        },
        "legalRequirements": {
            "workAuthorizationRequired": job_intel.legalRequirements.workAuthorizationRequired,
            "sponsorshipAvailable": job_intel.legalRequirements.sponsorshipAvailable
        },
        "remotePolicy": job_intel.remotePolicy,
        "salaryRange": {
            "min": job_intel.salaryRange.min,
            "max": job_intel.salaryRange.max,
            "currency": job_intel.salaryRange.currency,
            "interval": job_intel.salaryRange.interval
        } if job_intel.salaryRange else None,
        "responsibilities": job_intel.responsibilities
    }

# ──────────────────────────────────────────────────────────────────────────────
# Endpoints
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/run", response_model=RunMatchResponse)
async def run_matching(
    req: RunMatchRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token: missing sub")

    # 1. Resolve Convex User ID
    user = await call_convex("query", "users:getUserByClerkId", {"clerkId": clerk_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user_id = user["_id"]

    # 2. Retrieve Candidate Profile
    cand_profile = await call_convex("query", "profiles:getByResumeId", {"resumeId": req.resumeId})
    if not cand_profile:
        raise HTTPException(status_code=404, detail="Candidate profile not found for the given resumeId")

    # 3. Retrieve or compile CandidateIntelligence (immutable)
    cand_intel_dict = await call_convex("query", "matching:getCandidateIntelligence", {"resumeId": req.resumeId})
    coordinator = MatchingCoordinator()
    
    # We always compile/re-compile to ensure all derived profile fields are populated
    resume = await call_convex("query", "resumes:get", {"resumeId": req.resumeId})
    raw_text = resume.get("rawText", "") if resume else ""
    candidate_intel = compile_candidate_intelligence(
        profile_dict=cand_profile,
        raw_resume_text=raw_text,
        user_id=user_id,
        resume_id=req.resumeId
    )
    if not cand_intel_dict:
        # Save to database
        await call_convex("mutation", "matching:upsertCandidateIntelligence", _strip_nulls(_format_candidate_intel(candidate_intel)))

    # 4. Resolve Job records to match against
    job_records = []
    if req.jobIds:
        # Fetch only requested job IDs
        for job_id in req.jobIds:
            job = await call_convex("query", "jobs:get", {"id": job_id})
            if job:
                # Retrieve associated JobIntelligence
                job_intel_dict = await call_convex("query", "matching:getJobIntelligence", {"jobId": job_id})
                job["jobIntel"] = job_intel_dict
                job_records.append(job)
    else:
        # Fetch ALL active jobs from Convex using listActiveJobsWithIntelligence paginated
        cursor = None
        while True:
            res = await call_convex("query", "matching:listActiveJobsWithIntelligence", {
                "paginationOpts": {
                    "numItems": 1000,
                    "cursor": cursor
                }
            })
            job_records.extend(res.get("page", []))
            cursor = res.get("continueCursor")
            if res.get("isDone") or not cursor:
                break

    if not job_records:
        return RunMatchResponse(
            status="success",
            matchesProcessed=0,
            cacheHits=0,
            cacheMisses=0,
            results=[]
        )

    results = []
    cache_hits = 0
    cache_misses = 0
    matches_to_upsert = []
    history_to_add = []

    # 5. Fetch all existing matches for this user in one query to avoid N+1 database hits
    existing_matches_list = await call_convex("query", "matching:listMatches", {"userId": user_id, "limit": 999999})
    matches_by_job = {m["jobId"]: m for m in existing_matches_list} if existing_matches_list else {}

    # 6. Run matching for each job
    for job in job_records:
        job_id = job["_id"]
        try:
            # Get or generate JobIntelligence (immutable, generated on ingestion - fallback if missing)
            job_intel_dict = job.get("jobIntel")
            if job_intel_dict:
                from app.schemas.matching import JobIntelligence
                job_intel_dict["title"] = job.get("title", "")
                job_intel_dict["company"] = job.get("company", "")
                job_intel_dict["location"] = job.get("location", "") or "Unknown"
                job_intel_dict["employmentType"] = job.get("employmentType") or "full-time"
                job_intel = JobIntelligence.model_validate(job_intel_dict)
            else:
                # Legacy fallback to generate JobIntelligence if missing (pure algorithm/no LLM)
                job_intel = fallback_extract_job_intelligence(
                    job_id=job_id,
                    title=job.get("title", ""),
                    company=job.get("company", ""),
                    description=job.get("description", "")
                )
                job_intel.location = job.get("location", "") or "Unknown"
                await call_convex("mutation", "matching:upsertJobIntelligence", _strip_nulls(_format_job_intel(job_intel)))

            # Check cache in Convex using signatures
            profile_ver, job_ver = coordinator.get_version_signatures(candidate_intel, job_intel)
            cached_match = matches_by_job.get(job_id)
            
            # Match is a cache hit if:
            # - Existing match exists
            # - existing.profileVersion == profile_ver
            # - existing.jobVersion == job_ver
            # - existing.algorithmVersion == coordinator.config.version
            is_cache_hit = (
                cached_match is not None and
                cached_match.get("profileVersion") == profile_ver and
                cached_match.get("jobVersion") == job_ver and
                cached_match.get("algorithmVersion") == coordinator.config.version
            )

            if is_cache_hit:
                cache_hits += 1
                score = cached_match["matchScore"]
                # Let's retrieve matching tier mapping
                tier = coordinator.config.thresholds
                score_tier = "Weak Match"
                if score >= tier["dreamMatch"]: score_tier = "Dream Match"
                elif score >= tier["excellentMatch"]: score_tier = "Excellent Match"
                elif score >= tier["strongMatch"]: score_tier = "Strong Match"
                elif score >= tier["goodMatch"]: score_tier = "Good Match"
                elif score >= tier["growthOpportunity"]: score_tier = "Growth Opportunity"
                elif score >= tier["stretchRole"]: score_tier = "Stretch Role"
                
                results.append(RunMatchResponseEntry(
                    jobId=job_id,
                    score=score,
                    tier=score_tier,
                    confidence=cached_match.get("confidence", 80.0),
                    cacheStatus="hit"
                ))
            else:
                # Cache miss: compute match deterministically using coordination pipeline (no LLM, no Vector)
                cache_misses += 1
                match_intel = coordinator.match(candidate_intel, job_intel, cache_status="miss")
                
                # Save match record to Convex
                match_payload = match_intel.model_dump()
                # Populate base Convex table keys
                db_payload = {
                    "userId": user_id,
                    "jobId": job_id,
                    "matchScore": match_intel.score,
                    "matchingVersion": coordinator.config.version,
                    "fitReasons": match_intel.gapAnalysis.topStrengths,
                    "missingSkills": match_intel.gapAnalysis.topMissingSkills,
                    "difficulty": match_intel.difficulty,
                    "tailoredResumeId": req.resumeId,
                    
                    "confidence": match_intel.confidence,
                    "fitExplanation": match_intel.explanation,
                    "breakdown": match_payload.get("breakdown"),
                    "skillsComparison": match_payload.get("skillsComparison"),
                    "alignments": match_payload.get("alignments"),
                    "gapAnalysis": match_payload.get("gapAnalysis"),
                    "careerAlignment": match_payload.get("careerAlignment"),
                    
                    "algorithmVersion": match_intel.metadata.algorithmVersion,
                    "weightsVersion": match_intel.metadata.weightsVersion,
                    "profileVersion": match_intel.metadata.profileVersion,
                    "jobVersion": match_intel.metadata.jobVersion,
                    "processingTimeMs": match_intel.metadata.processingTimeMs,
                    "cacheStatus": match_intel.metadata.cacheStatus,
                }
                
                matches_to_upsert.append(_strip_nulls(db_payload))
                
                # Add to match history
                history_to_add.append({
                    "userId": user_id,
                    "jobId": job_id,
                    "matchScore": match_intel.score,
                    "algorithmVersion": coordinator.config.version,
                    "weightsVersion": "w1.0-default",
                    "profileVersion": profile_ver
                })
                
                # Map score to tier name
                tier_thresholds = coordinator.config.thresholds
                score_tier = "Weak Match"
                if match_intel.score >= tier_thresholds["dreamMatch"]: score_tier = "Dream Match"
                elif match_intel.score >= tier_thresholds["excellentMatch"]: score_tier = "Excellent Match"
                elif match_intel.score >= tier_thresholds["strongMatch"]: score_tier = "Strong Match"
                elif match_intel.score >= tier_thresholds["goodMatch"]: score_tier = "Good Match"
                elif match_intel.score >= tier_thresholds["growthOpportunity"]: score_tier = "Growth Opportunity"
                elif match_intel.score >= tier_thresholds["stretchRole"]: score_tier = "Stretch Role"

                results.append(RunMatchResponseEntry(
                    jobId=job_id,
                    score=match_intel.score,
                    tier=score_tier,
                    confidence=match_intel.confidence,
                    cacheStatus="miss"
                ))
        except Exception as job_err:
            logger.error(f"Error matching job {job_id}: {job_err}")
            continue

    # Bulk upsert matches in batches
    batch_size = 200
    for i in range(0, len(matches_to_upsert), batch_size):
        batch = matches_to_upsert[i:i + batch_size]
        await call_convex("mutation", "matching:upsertMatchesBulk", {"matches": batch})

    # Bulk add history in batches
    for i in range(0, len(history_to_add), batch_size):
        batch = history_to_add[i:i + batch_size]
        await call_convex("mutation", "matching:addMatchHistoryBulk", {"historyItems": batch})

    return RunMatchResponse(
        status="success",
        matchesProcessed=len(results),
        cacheHits=cache_hits,
        cacheMisses=cache_misses,
        results=results
    )


@router.get("/results")
async def get_results(
    limit: Optional[int] = 50,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    user = await call_convex("query", "users:getUserByClerkId", {"clerkId": clerk_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    matches = await call_convex("query", "matching:listMatches", {"userId": user["_id"], "limit": limit})
    return matches

@router.get("/{match_id}")
async def get_match_details(
    match_id: str,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    match_record = await call_convex("query", "matching:getMatch", {"matchId": match_id})
    if not match_record:
        raise HTTPException(status_code=404, detail="Match not found")

    return match_record

@router.post("/refresh", response_model=MatchIntelligence)
async def refresh_match(
    req: RefreshMatchRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    user = await call_convex("query", "users:getUserByClerkId", {"clerkId": clerk_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user_id = user["_id"]

    # 1. Retrieve Candidate Profile & ResumeId
    active_profile = await call_convex("query", "profiles:getVerified", {"clerkId": clerk_id})
    if not active_profile:
        active_profile = await call_convex("query", "profiles:getDraft", {"clerkId": clerk_id})
    if not active_profile:
        raise HTTPException(status_code=404, detail="No candidate profile found to match")
    resume_id = active_profile["resumeId"]

    # 2. Retrieve/compile Candidate Intelligence
    resume = await call_convex("query", "resumes:get", {"resumeId": resume_id})
    raw_text = resume.get("rawText", "") if resume else ""
    candidate_intel = compile_candidate_intelligence(
        profile_dict=active_profile,
        raw_resume_text=raw_text,
        user_id=user_id,
        resume_id=resume_id
    )
    cand_intel_dict = await call_convex("query", "matching:getCandidateIntelligence", {"resumeId": resume_id})
    if not cand_intel_dict:
        await call_convex("mutation", "matching:upsertCandidateIntelligence", _strip_nulls(_format_candidate_intel(candidate_intel)))

    # 3. Retrieve Job & Job Intelligence
    job = await call_convex("query", "jobs:get", {"id": req.jobId})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    job_intel_dict = await call_convex("query", "matching:getJobIntelligence", {"jobId": req.jobId})
    if job_intel_dict:
        from app.schemas.matching import JobIntelligence
        job_intel_dict["title"] = job.get("title", "")
        job_intel_dict["company"] = job.get("company", "")
        job_intel_dict["location"] = job.get("location", "") or "Unknown"
        job_intel_dict["employmentType"] = job.get("employmentType") or "full-time"
        job_intel = JobIntelligence.model_validate(job_intel_dict)
    else:
        # Pure algorithm fallback (no LLM)
        job_intel = fallback_extract_job_intelligence(
            job_id=req.jobId,
            title=job.get("title", ""),
            company=job.get("company", ""),
            description=job.get("description", "")
        )
        job_intel.location = job.get("location", "") or "Unknown"
        await call_convex("mutation", "matching:upsertJobIntelligence", _strip_nulls(_format_job_intel(job_intel)))

    # 4. Perform match bypassing cache
    coordinator = MatchingCoordinator()
    match_intel = coordinator.match(candidate_intel, job_intel, cache_status="miss")
    
    # 5. Save/Update match record
    match_payload = match_intel.model_dump()
    db_payload = {
        "userId": user_id,
        "jobId": req.jobId,
        "matchScore": match_intel.score,
        "matchingVersion": coordinator.config.version,
        "fitReasons": match_intel.gapAnalysis.topStrengths,
        "missingSkills": match_intel.gapAnalysis.topMissingSkills,
        "difficulty": match_intel.difficulty,
        "tailoredResumeId": resume_id,
        
        "confidence": match_intel.confidence,
        "fitExplanation": match_intel.explanation,
        "breakdown": match_payload.get("breakdown"),
        "skillsComparison": match_payload.get("skillsComparison"),
        "alignments": match_payload.get("alignments"),
        "gapAnalysis": match_payload.get("gapAnalysis"),
        "careerAlignment": match_payload.get("careerAlignment"),
        
        "algorithmVersion": match_intel.metadata.algorithmVersion,
        "weightsVersion": match_intel.metadata.weightsVersion,
        "profileVersion": match_intel.metadata.profileVersion,
        "jobVersion": match_intel.metadata.jobVersion,
        "processingTimeMs": match_intel.metadata.processingTimeMs,
        "cacheStatus": match_intel.metadata.cacheStatus,
    }
    await call_convex("mutation", "matching:upsertMatch", _strip_nulls(db_payload))
    
    # 6. Add to match history
    profile_ver, _ = coordinator.get_version_signatures(candidate_intel, job_intel)
    await call_convex("mutation", "matching:addMatchHistory", {
        "userId": user_id,
        "jobId": req.jobId,
        "matchScore": match_intel.score,
        "algorithmVersion": coordinator.config.version,
        "weightsVersion": "w1.0-default",
        "profileVersion": profile_ver
    })

    return match_intel
