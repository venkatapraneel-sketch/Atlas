import logging
import time
import httpx
from typing import List, Dict, Any, Optional, Tuple
from fastapi import HTTPException

from app.config import settings
from app.schemas.matching import CandidateIntelligence, JobIntelligence, MatchIntelligence
from app.matching.intelligence import compile_candidate_intelligence
from app.schemas.career import (
    CareerProfileModel,
    ResumeVersionModel,
    CoverLetterModel,
    InterviewSessionModel,
    InterviewAnswer,
    OptimizeResumeResponse,
    CareerAnalyticsModel,
    OpportunityRadarAlert,
    FollowUpEmailModel
)

from app.career.resume_opt import ResumeOptimizationService
from app.career.cover_letter import CoverLetterService
from app.career.interview import InterviewService
from app.career.company import CompanyIntelligenceService
from app.career.recommendation import CareerRecommendationService
from app.career.analytics import CareerAnalyticsService
from app.career.opportunity import OpportunityRadarService
from app.career.follow_up import FollowUpEmailService

logger = logging.getLogger(__name__)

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

async def _load_job_intelligence_optional(job_id: str) -> Optional[JobIntelligence]:
    job_intel_dict = await call_convex("query", "matching:getJobIntelligence", {"jobId": job_id})
    if not job_intel_dict:
        return None
    job = await call_convex("query", "jobs:get", {"id": job_id})
    if job:
        job_intel_dict["title"] = job.get("title", "")
        job_intel_dict["company"] = job.get("company", "")
        job_intel_dict["location"] = job.get("location", "") or "Unknown"
        job_intel_dict["employmentType"] = job.get("employmentType") or "full-time"
    return JobIntelligence.model_validate(job_intel_dict)

async def _get_job_intelligence(job_id: str) -> JobIntelligence:
    job_intel = await _load_job_intelligence_optional(job_id)
    if not job_intel:
        raise HTTPException(status_code=404, detail="Job intelligence not found")
    return job_intel

def parse_db_match(m: dict) -> MatchIntelligence:
    """Safely map flat Convex database keys and metadata fields into the MatchIntelligence schema."""
    if not m:
        raise ValueError("Match record is empty")
    
    score = m.get("score") or m.get("matchScore") or 0.0
    explanation = m.get("explanation") or m.get("fitExplanation") or ""
    
    meta = m.get("metadata") or {}
    metadata = {
        "algorithmVersion": meta.get("algorithmVersion") or m.get("algorithmVersion") or "v1.0",
        "weightsVersion": meta.get("weightsVersion") or m.get("weightsVersion") or "w1.0-default",
        "profileVersion": meta.get("profileVersion") or m.get("profileVersion") or "",
        "jobVersion": meta.get("jobVersion") or m.get("jobVersion") or "",
        "generatedAt": meta.get("generatedAt") or m.get("createdAt") or m.get("_creationTime") or 0.0,
        "processingTimeMs": meta.get("processingTimeMs") or m.get("processingTimeMs") or 0.0,
        "cacheStatus": meta.get("cacheStatus") or m.get("cacheStatus") or "miss"
    }
    
    skills_comp = m.get("skillsComparison") or {
        "matched": [],
        "missing": [],
        "transferable": [],
        "criticalMissing": []
    }
    
    alignments = m.get("alignments") or {
        "education": {"matched": True, "details": ""},
        "experience": {"matched": True, "requiredYears": 0.0, "actualYears": 0.0, "details": ""},
        "projects": {"relevanceScore": 0.0, "details": ""},
        "location": {"compatible": True, "candidateLocation": "", "jobLocation": "", "details": ""}
    }
    
    gap_analysis = m.get("gapAnalysis") or {
        "topMissingSkills": [],
        "topStrengths": [],
        "weaknesses": [],
        "missingCertifications": [],
        "experienceGaps": [],
        "educationGaps": [],
        "projectGaps": [],
        "careerSummary": ""
    }
    
    career_alignment = m.get("careerAlignment") or []
    
    parsed = {
        "jobId": m.get("jobId"),
        "score": score,
        "confidence": m.get("confidence") or 80.0,
        "difficulty": m.get("difficulty") or "medium",
        "explanation": explanation,
        "breakdown": m.get("breakdown") or {
            "Skills": 0.0,
            "Experience": 0.0,
            "Projects": 0.0,
            "Education": 0.0,
            "Domain": 0.0,
            "Title": 0.0,
            "Location": 0.0,
            "Leadership": 0.0,
            "Dealbreakers": 0.0
        },
        "skillsComparison": skills_comp,
        "alignments": alignments,
        "gapAnalysis": gap_analysis,
        "careerAlignment": career_alignment,
        "metadata": metadata
    }
    return MatchIntelligence.model_validate(parsed)


class CareerCopilotOrchestrator:
    def __init__(self):
        self.resume_opt_service = ResumeOptimizationService()
        self.cover_letter_service = CoverLetterService()
        self.interview_service = InterviewService()
        self.company_service = CompanyIntelligenceService()
        self.recommendation_service = CareerRecommendationService()
        self.analytics_service = CareerAnalyticsService()
        self.opportunity_service = OpportunityRadarService()
        self.follow_up_service = FollowUpEmailService()

    async def get_candidate_context(self, clerk_id: str) -> Tuple[CandidateIntelligence, str]:
        """Fetch candidate intelligence and resume context from Convex."""
        # 1. Resolve Convex User ID
        user = await call_convex("query", "users:getUserByClerkId", {"clerkId": clerk_id})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = user["_id"]

        # 2. Get verified profile or draft
        profile = await call_convex("query", "profiles:getVerified", {"clerkId": clerk_id})
        if not profile:
            profile = await call_convex("query", "profiles:getDraft", {"clerkId": clerk_id})
        if not profile:
            raise HTTPException(status_code=404, detail="Active profile not found")

        resume_id = profile["resumeId"]

        # 3. Load Candidate Intelligence
        resume = await call_convex("query", "resumes:get", {"resumeId": resume_id})
        raw_text = resume.get("rawText", "") if resume else ""
        candidate_intel = compile_candidate_intelligence(
            profile_dict=profile,
            raw_resume_text=raw_text,
            user_id=user_id,
            resume_id=resume_id
        )
        return candidate_intel, user_id

    async def optimize_resume(self, clerk_id: str, resume_id: str, job_id: str) -> OptimizeResumeResponse:
        """Analyze and build bullet optimization suggestions for a specific job."""
        # Fetch candidate details
        candidate, _ = await self.get_candidate_context(clerk_id)
        
        # Load target job intelligence
        job_intel = await _get_job_intelligence(job_id)

        # Retrieve match details
        match_dict = await call_convex("query", "matching:getMatchByKeys", {
            "userId": candidate.userId, 
            "jobId": job_id
        })
        if not match_dict:
            # Fallback mock match to perform optimization anyway
            from app.matching.service import MatchingCoordinator
            coordinator = MatchingCoordinator()
            match_intel = coordinator.match(candidate, job_intel)
        else:
            match_intel = parse_db_match(match_dict)

        # Optimize
        return await self.resume_opt_service.optimize(candidate, job_intel, match_intel)

    async def generate_cover_letter(self, clerk_id: str, job_id: str, template: str = "standard") -> CoverLetterModel:
        """Draft a grounded cover letter for a job."""
        candidate, _ = await self.get_candidate_context(clerk_id)

        job_intel = await _get_job_intelligence(job_id)

        match_dict = await call_convex("query", "matching:getMatchByKeys", {
            "userId": candidate.userId, 
            "jobId": job_id
        })
        if not match_dict:
            from app.matching.service import MatchingCoordinator
            coordinator = MatchingCoordinator()
            match_intel = coordinator.match(candidate, job_intel)
        else:
            match_intel = parse_db_match(match_dict)

        # Generate and save letter to Convex
        cover_letter = await self.cover_letter_service.generate(candidate, job_intel, match_intel, template)
        
        await call_convex("mutation", "career:upsertCoverLetter", _strip_nulls({
            "clerkId": clerk_id,
            "jobId": job_id,
            "companyId": getattr(job_intel, "companyId", None),
            "template": cover_letter.template,
            "content": cover_letter.content,
            "version": cover_letter.version
        }))

        return cover_letter

    async def generate_mock_interview(self, clerk_id: str, job_id: str) -> InterviewSessionModel:
        """Generate custom interview prep questions."""
        candidate, _ = await self.get_candidate_context(clerk_id)

        job_intel = await _get_job_intelligence(job_id)

        session = await self.interview_service.generate_session(candidate, job_intel)

        # Save session to Convex
        await call_convex("mutation", "career:upsertInterviewSession", _strip_nulls({
            "clerkId": clerk_id,
            "jobId": job_id,
            "companyId": getattr(job_intel, "companyId", None),
            "questions": [q.model_dump() for q in session.questions],
            "answers": [],
        }))

        return session

    async def evaluate_mock_interview(self, clerk_id: str, job_id: str, answers: List[InterviewAnswer]) -> InterviewSessionModel:
        """Grade and save mock interview session answers."""
        candidate, _ = await self.get_candidate_context(clerk_id)

        session_dict = await call_convex("query", "career:getInterviewSession", {
            "clerkId": clerk_id,
            "jobId": job_id
        })
        if not session_dict:
            raise HTTPException(status_code=404, detail="Interview session not initialized")

        session = InterviewSessionModel.model_validate(session_dict)
        graded_session = await self.interview_service.evaluate_answers(session, answers)

        # Save updates to Convex
        await call_convex("mutation", "career:upsertInterviewSession", _strip_nulls({
            "clerkId": clerk_id,
            "jobId": job_id,
            "companyId": session_dict.get("companyId"),
            "questions": [q.model_dump() for q in graded_session.questions],
            "answers": [a.model_dump() for a in graded_session.answers or []],
            "feedback": [f.model_dump() for f in graded_session.feedback or []],
            "readinessScore": graded_session.readinessScore,
            "weakAreas": graded_session.weakAreas
        }))

        # Trigger copilot dashboard update on answer submission
        await self.refresh_copilot_profile(clerk_id)

        return graded_session

    async def refresh_copilot_profile(self, clerk_id: str) -> Dict[str, Any]:
        """Orchestrate recomputation of copilot scoring metrics, analytics, radar and recommendations."""
        candidate, user_id = await self.get_candidate_context(clerk_id)

        # 1. Fetch matching and application history
        matches_list = await call_convex("query", "matching:listMatches", {"userId": user_id, "limit": 100})
        applications_list = await call_convex("query", "applications:listByUser", {"userId": user_id}) or []
        versions_list = await call_convex("query", "career:listResumeVersions", {"clerkId": clerk_id}) or []

        matches = [parse_db_match(m) for m in matches_list]
        avg_match_score = sum(m.score for m in matches) / len(matches) if matches else 75.0

        # 2. Build prioritized recommendations
        recs = self.recommendation_service.generate_recommendations(candidate, matches)
        for r in recs:
            await call_convex("mutation", "career:upsertRecommendation", _strip_nulls({
                "clerkId": clerk_id,
                **r.model_dump()
            }))

        # 3. Compile career analytics
        analytics = self.analytics_service.calculate_analytics(
            applications=applications_list,
            match_history=matches_list,
            active_versions_count=len(versions_list),
            resume_quality_score=candidate.resumeQuality.score,
            career_score=avg_match_score
        )
        await call_convex("mutation", "career:upsertCareerAnalytics", _strip_nulls({
            "clerkId": clerk_id,
            **analytics.model_dump()
        }))

        # 4. Scan opportunity radar
        # Fetch JobIntelligence details for matches to display description notes
        jobs_dict = {}
        for m in matches[:10]:
            job_intel = await _load_job_intelligence_optional(m.jobId)
            if job_intel:
                jobs_dict[m.jobId] = job_intel

        radar_alerts = self.opportunity_service.scan_opportunities(candidate, matches, jobs_dict)
        for alert in radar_alerts:
            await call_convex("mutation", "career:upsertOpportunity", _strip_nulls({
                "clerkId": clerk_id,
                **alert.model_dump()
            }))

        # 5. Recompute aggregated profile metrics
        overall_score = round(avg_match_score * 0.70 + candidate.resumeQuality.score * 0.30, 1)
        
        # Calculate interview readiness based on completed mock sessions
        sessions = await call_convex("query", "career:listInterviewSessions", {"clerkId": clerk_id}) or []
        graded_sessions = [s for s in sessions if s.get("readinessScore") is not None]
        interview_readiness = (
            sum(s["readinessScore"] for s in graded_sessions) / len(graded_sessions)
            if graded_sessions else 70.0
        )

        profile_data = {
            "clerkId": clerk_id,
            "overallCareerScore": overall_score,
            "atsScore": candidate.resumeQuality.score,
            "resumeQuality": candidate.resumeQuality.score,
            "interviewReadiness": round(interview_readiness, 1),
            "careerHealth": round(overall_score * 0.8 + interview_readiness * 0.2, 1),
            "profileCompleteness": round(candidate.resumeQuality.completeness * 100.0, 1)
        }
        await call_convex("mutation", "career:upsertCareerProfile", _strip_nulls(profile_data))

        return profile_data

    async def generate_follow_up_email(self, clerk_id: str, job_id: str, stage: str = "post_apply") -> FollowUpEmailModel:
        """Draft a grounded follow-up email for a job application stage."""
        candidate, _ = await self.get_candidate_context(clerk_id)

        job_intel = await _get_job_intelligence(job_id)

        return await self.follow_up_service.generate(candidate, job_intel, stage)
