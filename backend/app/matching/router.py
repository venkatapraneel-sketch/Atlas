import logging
import httpx
import time
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.utils.security import verify_token, require_admin
from app.utils.rate_limiter import RateLimiter
from app.config import settings
from app.schemas.matching import MatchIntelligence, AlgorithmConfig, ExtractionConfidencePayload

matching_rate_limiter = RateLimiter(limit=10, window=60, endpoint_name="matching")
from app.matching.service import MatchingCoordinator
from app.matching.intelligence import compile_candidate_intelligence, extract_job_intelligence, fallback_extract_job_intelligence
from app.matching_engine import parse_resume, extract_job_requirements, match_resume_to_job
from app.matching_engine.models import MatchResult as EngineMatchResult, TailoredBullet as EngineTailoredBullet
from app.matching_engine import telemetry as pipeline_telemetry

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/matching", tags=["matching"])


@router.get("/pipeline-metrics", summary="Escalation rate and LLM usage counters (admin)")
async def get_pipeline_metrics(_=Depends(require_admin)):
    """
    Returns in-process telemetry counters for the matching engine.
    Use this to monitor escalation rate drift over time (cost proxy)
    and LLM failure rate under load.
    """
    return pipeline_telemetry.get_counters()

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
    confidence: Optional[float] = None
    cacheStatus: str
    extractionConfidence: Optional[ExtractionConfidencePayload] = None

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

def get_group_key(company: str, title: str, location: Optional[str], employment_type: Optional[str], remote_status: Optional[str]) -> str:
    import re
    # Company normalization
    norm_company = company.lower()
    norm_company = re.sub(r'\b(inc|corp|corporation|technologies|technology|llc|co|ltd|limited|group|systems|solutions)\b', '', norm_company)
    norm_company = re.sub(r'[^\w\s]', '', norm_company)
    norm_company = " ".join(norm_company.split())

    # Title normalization
    norm_title = title.lower()
    norm_title = re.sub(r'\s*[\(\-\[].*?(remote|hybrid|onsite|contract|full\s*time|intern|grad|united\s*states|us|usa|canada|uk|germany|india)[\)\-\]].*', '', norm_title)
    norm_title = re.sub(r'[^\w\s]', '', norm_title)
    norm_title = " ".join(norm_title.split())

    # Location, employment type, remote status normalization
    norm_location = (location or "").lower().strip()
    norm_location = " ".join(norm_location.split())
    norm_employment = (employment_type or "").lower().strip()
    norm_remote = (remote_status or "").lower().strip()

    return f"{norm_company}|{norm_title}|{norm_location}|{norm_employment}|{norm_remote}"

def get_job_sort_key(job: dict, existing_matches: dict) -> tuple:
    # 1. Match score (descending, negated)
    job_id = job.get("_id")
    match_score = -1.0
    if job_id in existing_matches:
        match_score = existing_matches[job_id].get("matchScore", -1.0)
    
    # 2. Date posted (descending, negated)
    date_posted = job.get("datePosted", 0)
    
    # 3. Salary max or min (descending, negated)
    salary_val = 0
    salary_dict = job.get("salary")
    if salary_dict:
        salary_val = salary_dict.get("max") or salary_dict.get("min") or 0
        
    # 4. Description length (descending, negated)
    desc_len = len(job.get("description") or "")
    
    # 5. Verified link (https starts is preferred, so map to -1 for True, 0 for False)
    is_https = -1 if (job.get("url") or "").startswith("https://") else 0
    
    # 6. Updated date (descending, negated)
    updated_at = job.get("updatedAt") or job.get("createdAt") or 0
    
    return (-match_score, -date_posted, -salary_val, -desc_len, is_https, -updated_at)

@router.post("/run", response_model=RunMatchResponse, dependencies=[Depends(matching_rate_limiter)])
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
    parsed_resume = None
    if raw_text:
        try:
            parsed_resume = await parse_resume(raw_text, user_id=user_id, version_id=req.resumeId)
        except Exception as e:
            logger.error(f"Failed to parse resume for overall_confidence: {e}")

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

    # 6. Group jobs by company, title, location, employment type, and remote status
    groups = {}
    for job in job_records:
        key = get_group_key(
            job.get("company", ""),
            job.get("title", ""),
            job.get("location"),
            job.get("employmentType"),
            job.get("remoteStatus")
        )
        if key not in groups:
            groups[key] = []
        groups[key].append(job)

    # 7. Run matching for each group representative and replicate scores
    for key, group_jobs in groups.items():
        # Sort jobs in the group to find the representative
        group_jobs.sort(key=lambda j: get_job_sort_key(j, matches_by_job))
        rep_job = group_jobs[0]
        rep_job_id = rep_job["_id"]

        try:
            # Get or generate JobIntelligence (immutable, generated on ingestion - fallback if missing)
            job_intel_dict = rep_job.get("jobIntel")
            if job_intel_dict:
                from app.schemas.matching import JobIntelligence
                job_intel_dict["title"] = rep_job.get("title", "")
                job_intel_dict["company"] = rep_job.get("company", "")
                job_intel_dict["location"] = rep_job.get("location", "") or "Unknown"
                job_intel_dict["employmentType"] = rep_job.get("employmentType") or "full-time"
                job_intel = JobIntelligence.model_validate(job_intel_dict)
            else:
                # Legacy fallback to generate JobIntelligence if missing (pure algorithm/no LLM)
                job_intel = fallback_extract_job_intelligence(
                    job_id=rep_job_id,
                    title=rep_job.get("title", ""),
                    company=rep_job.get("company", ""),
                    description=rep_job.get("description", "")
                )
                job_intel.location = rep_job.get("location", "") or "Unknown"
                await call_convex("mutation", "matching:upsertJobIntelligence", _strip_nulls(_format_job_intel(job_intel)))

            # Check cache in Convex using signatures
            profile_ver, job_ver = coordinator.get_version_signatures(candidate_intel, job_intel)
            cached_match = matches_by_job.get(rep_job_id)

            job_reqs = None
            if parsed_resume and rep_job.get("description"):
                try:
                    job_reqs = await extract_job_requirements(
                        raw_text=rep_job.get("description", ""),
                        job_id=rep_job_id,
                        title=rep_job.get("title", ""),
                        location=rep_job.get("location", "")
                    )
                except Exception as e:
                    logger.error(f"Failed to extract job requirements for {rep_job_id}: {e}")

            overall_confidence = None
            if parsed_resume and job_reqs:
                from app.matching_engine.confidence import aggregate
                overall_confidence = aggregate(
                    [job_reqs.title_confidence, job_reqs.seniority_confidence]
                    + [r.tier_confidence for r in job_reqs.requirements]
                    + [b.extraction_confidence for b in parsed_resume.bullets]
                )

            from app.matching_engine.models import ConfidenceLevel
            extraction_confidence_payload = None
            if overall_confidence and overall_confidence.level in (ConfidenceLevel.LOW, ConfidenceLevel.ESTIMATED):
                extraction_confidence_payload = {
                    "level": overall_confidence.level.value,
                    "reason": overall_confidence.reason,
                }

            is_cache_hit = (
                cached_match is not None and
                cached_match.get("profileVersion") == profile_ver and
                cached_match.get("jobVersion") == job_ver and
                cached_match.get("algorithmVersion") == coordinator.config.version
            )

            if is_cache_hit:
                cache_hits += 1
                score = cached_match["matchScore"]
                tier_thresholds = coordinator.config.thresholds
                score_tier = "Weak Match"
                if score >= tier_thresholds["dreamMatch"]: score_tier = "Dream Match"
                elif score >= tier_thresholds["excellentMatch"]: score_tier = "Excellent Match"
                elif score >= tier_thresholds["strongMatch"]: score_tier = "Strong Match"
                elif score >= tier_thresholds["goodMatch"]: score_tier = "Good Match"
                elif score >= tier_thresholds["growthOpportunity"]: score_tier = "Growth Opportunity"
                elif score >= tier_thresholds["stretchRole"]: score_tier = "Stretch Role"

                match_result_dict = {
                    "score": score,
                    "tier": score_tier,
                    "confidence": cached_match.get("confidence"),
                    "extractionConfidence": cached_match.get("extractionConfidence") or extraction_confidence_payload,
                    "cacheStatus": "hit",
                    "fitReasons": cached_match.get("fitReasons", []),
                    "missingSkills": cached_match.get("missingSkills", []),
                    "difficulty": cached_match.get("difficulty", "medium"),
                    "fitExplanation": cached_match.get("fitExplanation"),
                    "breakdown": cached_match.get("breakdown"),
                    "skillsComparison": cached_match.get("skillsComparison"),
                    "alignments": cached_match.get("alignments"),
                    "gapAnalysis": cached_match.get("gapAnalysis"),
                    "careerAlignment": cached_match.get("careerAlignment"),
                    "profileVersion": profile_ver,
                    "jobVersion": job_ver,
                    "processingTimeMs": cached_match.get("processingTimeMs", 0),
                }
            else:
                cache_misses += 1
                match_intel = coordinator.match(candidate_intel, job_intel, cache_status="miss")
                match_payload = match_intel.model_dump()

                tier_thresholds = coordinator.config.thresholds
                score_tier = "Weak Match"
                if match_intel.score >= tier_thresholds["dreamMatch"]: score_tier = "Dream Match"
                elif match_intel.score >= tier_thresholds["excellentMatch"]: score_tier = "Excellent Match"
                elif match_intel.score >= tier_thresholds["strongMatch"]: score_tier = "Strong Match"
                elif match_intel.score >= tier_thresholds["goodMatch"]: score_tier = "Good Match"
                elif match_intel.score >= tier_thresholds["growthOpportunity"]: score_tier = "Growth Opportunity"
                elif match_intel.score >= tier_thresholds["stretchRole"]: score_tier = "Stretch Role"

                match_result_dict = {
                    "score": match_intel.score,
                    "tier": score_tier,
                    "confidence": match_intel.confidence,
                    "extractionConfidence": extraction_confidence_payload,
                    "cacheStatus": "miss",
                    "fitReasons": match_intel.gapAnalysis.topStrengths,
                    "missingSkills": match_intel.gapAnalysis.topMissingSkills,
                    "difficulty": match_intel.difficulty,
                    "fitExplanation": match_intel.explanation,
                    "breakdown": match_payload.get("breakdown"),
                    "skillsComparison": match_payload.get("skillsComparison"),
                    "alignments": match_payload.get("alignments"),
                    "gapAnalysis": match_payload.get("gapAnalysis"),
                    "careerAlignment": match_payload.get("careerAlignment"),
                    "profileVersion": profile_ver,
                    "jobVersion": job_ver,
                    "processingTimeMs": match_intel.metadata.processingTimeMs,
                }

            # Replicate match score & details to ALL jobs in the group
            for member_job in group_jobs:
                member_id = member_job["_id"]
                db_payload = {
                    "userId": user_id,
                    "jobId": member_id,
                    "matchScore": match_result_dict["score"],
                    "matchingVersion": coordinator.config.version,
                    "fitReasons": match_result_dict["fitReasons"],
                    "missingSkills": match_result_dict["missingSkills"],
                    "difficulty": match_result_dict["difficulty"],
                    "tailoredResumeId": req.resumeId,

                    "confidence": match_result_dict["confidence"],
                    "extractionConfidence": match_result_dict.get("extractionConfidence"),
                    "fitExplanation": match_result_dict["fitExplanation"],
                    "breakdown": match_result_dict["breakdown"],
                    "skillsComparison": match_result_dict["skillsComparison"],
                    "alignments": match_result_dict["alignments"],
                    "gapAnalysis": match_result_dict["gapAnalysis"],
                    "careerAlignment": match_result_dict["careerAlignment"],

                    "algorithmVersion": coordinator.config.version,
                    "weightsVersion": "w1.0-default",
                    "profileVersion": match_result_dict["profileVersion"],
                    "jobVersion": match_result_dict["jobVersion"],
                    "processingTimeMs": match_result_dict["processingTimeMs"],
                    "cacheStatus": match_result_dict["cacheStatus"],
                }
                matches_to_upsert.append(_strip_nulls(db_payload))

                history_to_add.append({
                    "userId": user_id,
                    "jobId": member_id,
                    "matchScore": match_result_dict["score"],
                    "algorithmVersion": coordinator.config.version,
                    "weightsVersion": "w1.0-default",
                    "profileVersion": match_result_dict["profileVersion"]
                })

                results.append(RunMatchResponseEntry(
                    jobId=member_id,
                    score=match_result_dict["score"],
                    tier=match_result_dict["tier"],
                    confidence=match_result_dict["confidence"],
                    cacheStatus=match_result_dict["cacheStatus"],
                    extractionConfidence=match_result_dict.get("extractionConfidence")
                ))
        except Exception as group_err:
            logger.error(f"Error matching group {key} (rep_job: {rep_job_id}): {group_err}")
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

@router.post("/refresh", response_model=MatchIntelligence, dependencies=[Depends(matching_rate_limiter)])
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
    match_payload = match_intel.model_dump()
    profile_ver, job_ver = coordinator.get_version_signatures(candidate_intel, job_intel)

    parsed_resume = None
    if raw_text:
        try:
            parsed_resume = await parse_resume(raw_text, user_id=user_id, version_id=resume_id)
        except Exception as e:
            logger.error(f"Failed to parse resume for refresh overall_confidence: {e}")

    job_reqs = None
    if parsed_resume and job.get("description"):
        try:
            job_reqs = await extract_job_requirements(
                raw_text=job.get("description", ""),
                job_id=req.jobId,
                title=job.get("title", ""),
                location=job.get("location", "")
            )
        except Exception as e:
            logger.error(f"Failed to extract job requirements for refresh: {e}")

    overall_confidence = None
    if parsed_resume and job_reqs:
        from app.matching_engine.confidence import aggregate
        overall_confidence = aggregate(
            [job_reqs.title_confidence, job_reqs.seniority_confidence]
            + [r.tier_confidence for r in job_reqs.requirements]
            + [b.extraction_confidence for b in parsed_resume.bullets]
        )

    from app.matching_engine.models import ConfidenceLevel
    extraction_confidence_payload = None
    if overall_confidence and overall_confidence.level in (ConfidenceLevel.LOW, ConfidenceLevel.ESTIMATED):
        extraction_confidence_payload = {
            "level": overall_confidence.level.value,
            "reason": overall_confidence.reason,
        }

    match_intel.extractionConfidence = extraction_confidence_payload

    # 5. Group replication: find all active jobs with the same group key
    current_group_key = get_group_key(
        job.get("company", ""),
        job.get("title", ""),
        job.get("location"),
        job.get("employmentType"),
        job.get("remoteStatus")
    )

    # Fetch all active jobs to find members of this group
    member_jobs = []
    cursor = None
    while True:
        res = await call_convex("query", "matching:listActiveJobsWithIntelligence", {
            "paginationOpts": {
                "numItems": 1000,
                "cursor": cursor
            }
        })
        if not res or not res.get("page"):
            break
        for j in res.get("page", []):
            j_key = get_group_key(
                j.get("company", ""),
                j.get("title", ""),
                j.get("location"),
                j.get("employmentType"),
                j.get("remoteStatus")
            )
            if j_key == current_group_key:
                member_jobs.append(j)
        cursor = res.get("continueCursor")
        if res.get("isDone") or not cursor:
            break

    # If no member jobs were found (should at least contain 'job'), fall back to just req.jobId
    if not any(j["_id"] == req.jobId for j in member_jobs):
        member_jobs.append(job)

    # Replicate match score & details to ALL jobs in the group
    matches_to_upsert = []
    history_to_add = []
    for member_job in member_jobs:
        member_id = member_job["_id"]
        db_payload = {
            "userId": user_id,
            "jobId": member_id,
            "matchScore": match_intel.score,
            "matchingVersion": coordinator.config.version,
            "fitReasons": match_intel.gapAnalysis.topStrengths,
            "missingSkills": match_intel.gapAnalysis.topMissingSkills,
            "difficulty": match_intel.difficulty,
            "tailoredResumeId": resume_id,

            "confidence": match_intel.confidence,
            "extractionConfidence": extraction_confidence_payload,
            "fitExplanation": match_intel.explanation,
            "breakdown": match_payload.get("breakdown"),
            "skillsComparison": match_payload.get("skillsComparison"),
            "alignments": match_payload.get("alignments"),
            "gapAnalysis": match_payload.get("gapAnalysis"),
            "careerAlignment": match_payload.get("careerAlignment"),

            "algorithmVersion": coordinator.config.version,
            "weightsVersion": "w1.0-default",
            "profileVersion": profile_ver,
            "jobVersion": job_ver,
            "processingTimeMs": match_intel.metadata.processingTimeMs,
            "cacheStatus": match_intel.metadata.cacheStatus,
        }
        matches_to_upsert.append(_strip_nulls(db_payload))

        history_to_add.append({
            "userId": user_id,
            "jobId": member_id,
            "matchScore": match_intel.score,
            "algorithmVersion": coordinator.config.version,
            "weightsVersion": "w1.0-default",
            "profileVersion": profile_ver
        })

    # Bulk upsert match records and history
    batch_size = 200
    for i in range(0, len(matches_to_upsert), batch_size):
        batch = matches_to_upsert[i:i + batch_size]
        await call_convex("mutation", "matching:upsertMatchesBulk", {"matches": batch})

    for i in range(0, len(history_to_add), batch_size):
        batch = history_to_add[i:i + batch_size]
        await call_convex("mutation", "matching:addMatchHistoryBulk", {"historyItems": batch})

    return match_intel


class ResumeMatchRequest(BaseModel):
    resumeId: str
    jobId: str

class ResumeMatchResponse(BaseModel):
    matchResult: EngineMatchResult
    tailoredBullets: List[EngineTailoredBullet]

@router.post("/resume-match", response_model=ResumeMatchResponse)
async def resume_match(
    req: ResumeMatchRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    # 1. Fetch user to verify they exist
    user = await call_convex("query", "users:getUserByClerkId", {"clerkId": clerk_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user_id = user["_id"]

    # 2. Fetch Resume raw text from Convex
    resume = await call_convex("query", "resumes:get", {"resumeId": req.resumeId})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    raw_resume_text = resume.get("rawText", "")
    if not raw_resume_text:
        raise HTTPException(status_code=400, detail="Resume is empty")

    # 3. Fetch Job description from Convex
    job = await call_convex("query", "jobs:get", {"id": req.jobId})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    raw_job_description = job.get("description", "")
    if not raw_job_description:
        raise HTTPException(status_code=400, detail="Job description is empty")

    # 4. Run the modular matching pipeline
    try:
        # A. Parse resume to structured versioned format
        version_id = resume.get("versionId") or f"ver_{int(time.time())}"
        parsed_resume = await parse_resume(raw_resume_text, user_id=user_id, version_id=version_id)
        
        # B. Parse job requirements with necessity tiering
        job_reqs = await extract_job_requirements(
            raw_text=raw_job_description,
            job_id=req.jobId,
            title=job.get("title", ""),
            location=job.get("location", "")
        )
        
        # C. Match resume to job via coordinator
        match_result, tailored_bullets = await match_resume_to_job(parsed_resume, job_reqs)
        
        return ResumeMatchResponse(
            matchResult=match_result,
            tailoredBullets=tailored_bullets
        )
    except Exception as e:
        logger.error(f"Error executing resume matching pipeline: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to match resume: {str(e)}"
        )

