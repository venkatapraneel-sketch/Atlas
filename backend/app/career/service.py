import logging
import time
from typing import List, Dict, Any, Optional, Tuple
from fastapi import HTTPException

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
    """Redirect all Convex queries/mutations to Supabase PostgREST."""
    from app.utils.supabase import query_supabase, insert_supabase, update_supabase
    import json as _json
    import re

    logger.info(f"[SupabaseRedirect] {endpoint_type} path={path}")

    def _to_snake(name: str) -> str:
        s1 = re.sub('(.)([A-Z][a-z]+)', r'\1_\2', name)
        return re.sub('([a-z0-9])([A-Z])', r'\1_\2', s1).lower()

    def _parse_json_fields(row, fields):
        for f in fields:
            val = row.get(f)
            if isinstance(val, str):
                try: row[f] = _json.loads(val)
                except: pass
        return row

    def _map_profile(p):
        _parse_json_fields(p, ["skills", "education", "projects", "leadership", "certifications", "other_links", "metadata"])
        return {
            "_id": p.get("id"), "userId": p.get("user_id"), "resumeId": p.get("resume_id"),
            "summary": p.get("summary"), "experienceYears": p.get("experience_years"),
            "skills": p.get("skills") or [], "education": p.get("education") or [],
            "projects": p.get("projects") or [], "leadership": p.get("leadership") or [],
            "certifications": p.get("certifications") or [],
            "githubUrl": p.get("github_url"), "linkedinUrl": p.get("linkedin_url"),
            "portfolioUrl": p.get("portfolio_url"), "leetcodeUrl": p.get("leetcode_url"),
            "otherLinks": p.get("other_links") or [], "status": p.get("status"),
            "metadata": p.get("metadata") or {}, "rawText": p.get("raw_text"),
        }

    # --- User queries ---
    if path == "users:getUserByClerkId":
        clerk_id = args.get("clerkId")
        rows = await query_supabase("users", {"clerk_id": f"eq.{clerk_id}"})
        if not rows:
            rows = await query_supabase("users", {"id": f"eq.{clerk_id}"})
        if rows:
            u = rows[0]
            return {"_id": u.get("id"), "clerkId": u.get("clerk_id"), "email": u.get("email"), "name": u.get("name")}
        return None

    # --- Profile queries ---
    elif path in ("profiles:getVerified", "profiles:getDraft"):
        clerk_id = args.get("clerkId") or args.get("clerkId")
        status = "verified" if "Verified" in path else "draft"
        uid = clerk_id
        if clerk_id == "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY":
            uid = "ms778y0z98hsd0wy54bbvty0z58918tt"
        rows = await query_supabase("candidate_profiles", {"user_id": f"eq.{uid}", "status": f"eq.{status}"})
        if not rows:
            rows = await query_supabase("candidate_profiles", {"user_id": f"eq.{clerk_id}", "status": f"eq.{status}"})
        return _map_profile(rows[0]) if rows else None

    # --- Resume queries ---
    elif path == "resumes:get":
        rid = args.get("resumeId")
        rows = await query_supabase("resumes", {"id": f"eq.{rid}"})
        if rows:
            r = rows[0]
            return {"_id": r.get("id"), "userId": r.get("user_id"), "fileName": r.get("file_name"),
                    "fileStorageId": r.get("file_storage_id"), "rawText": r.get("raw_text"), "status": r.get("status")}
        return None

    # --- Job queries ---
    elif path == "jobs:get":
        jid = args.get("id")
        rows = await query_supabase("jobs", {"id": f"eq.{jid}"})
        if rows:
            j = rows[0]
            return {"_id": j["id"], "title": j.get("title"), "company": j.get("company"),
                    "location": j.get("location"), "url": j.get("url"), "description": j.get("description"),
                    "active": j.get("active"), "companyId": j.get("company_id")}
        return None

    # --- Matching queries ---
    elif path == "matching:getJobIntelligence":
        jid = args.get("jobId")
        rows = await query_supabase("job_intelligence", {"job_id": f"eq.{jid}"})
        if rows:
            intel = rows[0]
            return {
                "_id": intel.get("id"), "jobId": intel.get("job_id"),
                "requiredSkills": intel.get("required_skills") or [],
                "preferredSkills": intel.get("preferred_skills") or [],
                "educationRequirements": intel.get("education_requirements") or {},
                "experienceRequirements": intel.get("experience_requirements") or {},
                "legalRequirements": intel.get("legal_requirements") or {},
                "remotePolicy": intel.get("remote_policy"),
                "salaryRange": intel.get("salary_range") or {},
                "responsibilities": intel.get("responsibilities") or [],
            }
        return None

    elif path == "matching:getMatchByKeys":
        uid = args.get("userId")
        jid = args.get("jobId")
        rows = await query_supabase("job_matches", {"user_id": f"eq.{uid}", "job_id": f"eq.{jid}"})
        if rows:
            m = rows[0]
            return {"_id": m.get("id"), "userId": m.get("user_id"), "jobId": m.get("job_id"),
                    "matchScore": m.get("match_score"), "confidence": m.get("confidence"),
                    "breakdown": m.get("breakdown"), "fitExplanation": m.get("fit_explanation"),
                    "fitReasons": m.get("fit_reasons") or [], "missingSkills": m.get("missing_skills") or [],
                    "active": m.get("active", True)}
        return None

    elif path == "matching:listMatches":
        uid = args.get("userId")
        limit = args.get("limit", 100)
        rows = await query_supabase("job_matches", {"user_id": f"eq.{uid}", "limit": str(limit), "order": "created_at.desc"})
        return [{"_id": m.get("id"), "userId": m.get("user_id"), "jobId": m.get("job_id"),
                 "matchScore": m.get("match_score"), "confidence": m.get("confidence")} for m in rows]

    # --- Application queries ---
    elif path == "applications:listByUser":
        uid = args.get("userId")
        rows = await query_supabase("applications", {"user_id": f"eq.{uid}"})
        return [{"_id": a.get("id"), "userId": a.get("user_id"), "jobId": a.get("job_id"),
                 "status": a.get("status"), "appliedAt": a.get("applied_at")} for a in rows]

    # --- Career queries ---
    elif path == "career:listResumeVersions":
        clerk_id = args.get("clerkId")
        uid = "ms778y0z98hsd0wy54bbvty0z58918tt" if clerk_id == "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY" else clerk_id
        return await query_supabase("resume_versions", {"user_id": f"eq.{uid}"})

    elif path == "career:getInterviewSession":
        clerk_id = args.get("clerkId")
        jid = args.get("jobId")
        uid = "ms778y0z98hsd0wy54bbvty0z58918tt" if clerk_id == "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY" else clerk_id
        rows = await query_supabase("interview_sessions", {"user_id": f"eq.{uid}", "job_id": f"eq.{jid}"})
        return rows[0] if rows else None

    elif path == "career:listInterviewSessions":
        clerk_id = args.get("clerkId")
        uid = "ms778y0z98hsd0wy54bbvty0z58918tt" if clerk_id == "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY" else clerk_id
        return await query_supabase("interview_sessions", {"user_id": f"eq.{uid}"})

    # --- Career mutations (upserts) ---
    elif path.startswith("career:upsert"):
        suffix = path.split(":upsert")[1]
        table_map = {
            "CoverLetter": "cover_letters",
            "InterviewSession": "interview_sessions",
            "Recommendation": "career_recommendations",
            "CareerAnalytics": "career_analytics",
            "Opportunity": "opportunity_radar",
            "CareerProfile": "career_profiles",
        }
        table = table_map.get(suffix)
        if not table:
            logger.warning(f"[SupabaseRedirect] Unknown upsert target: {path}")
            return None

        # Convert camelCase keys to snake_case
        record = {}
        for k, v in args.items():
            if k == "clerkId":
                uid = "ms778y0z98hsd0wy54bbvty0z58918tt" if v == "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY" else v
                record["user_id"] = uid
            elif k == "jobId":
                record["job_id"] = v
            elif k == "companyId":
                record["company_id"] = v
            else:
                snake_key = _to_snake(k)
                if isinstance(v, (dict, list)):
                    record[snake_key] = _json.dumps(v) if not isinstance(v, str) else v
                else:
                    record[snake_key] = v

        now_ms = int(time.time() * 1000)
        # Try to find existing record for upsert
        lookup_filters = {}
        if "user_id" in record:
            lookup_filters["user_id"] = f"eq.{record['user_id']}"
        if "job_id" in record:
            lookup_filters["job_id"] = f"eq.{record['job_id']}"

        existing = await query_supabase(table, lookup_filters) if lookup_filters else []
        if existing:
            record["id"] = existing[0]["id"]
            record["updated_at"] = now_ms
            await update_supabase(table, record, {"id": f"eq.{record['id']}"})
        else:
            import uuid as _uuid
            record["id"] = record.get("id") or f"{table[:4]}_{_uuid.uuid4().hex[:12]}"
            record["created_at"] = now_ms
            record["creation_time"] = now_ms
            record["updated_at"] = now_ms
            await insert_supabase(table, [record])
        return record["id"]

    else:
        logger.warning(f"[SupabaseRedirect] Unhandled career path: {path}")
        return None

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
        "confidence": m.get("confidence"),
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
