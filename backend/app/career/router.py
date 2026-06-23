import logging
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.utils.security import verify_token
from app.career.service import CareerCopilotOrchestrator, call_convex, _strip_nulls
from app.schemas.career import (
    OptimizeResumeRequest,
    OptimizeResumeResponse,
    GenerateCoverLetterRequest,
    CoverLetterModel,
    GenerateInterviewRequest,
    InterviewSessionModel,
    SubmitInterviewAnswersRequest,
    CareerAnalyticsModel,
    CareerRecommendationModel,
    OpportunityRadarAlert,
    FollowUpEmailModel,
    GenerateFollowUpEmailRequest
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/career", tags=["career"])
orchestrator = CareerCopilotOrchestrator()

# Request schemas for versions
class CreateVersionRequest(BaseModel):
    resumeId: str
    baseResumeId: str
    versionName: str
    createdFrom: str
    targetCompany: Optional[str] = None
    targetJob: Optional[str] = None

class SetActiveVersionRequest(BaseModel):
    versionId: str

class UpdateApplicationRequest(BaseModel):
    jobId: str
    status: str
    coverLetter: Optional[str] = None

# ──────────────────────────────────────────────────────────────────────────────
# RESUME ENDPOINTS
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/resume/optimize", response_model=OptimizeResumeResponse)
async def optimize_resume(
    req: OptimizeResumeRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    return await orchestrator.optimize_resume(clerk_id, req.resumeId, req.jobId)

@router.post("/resume/version")
async def create_resume_version(
    req: CreateVersionRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    version_id = await call_convex("mutation", "career:createResumeVersion", _strip_nulls({
        "clerkId": clerk_id,
        "resumeId": req.resumeId,
        "baseResumeId": req.baseResumeId,
        "versionName": req.versionName,
        "createdFrom": req.createdFrom,
        "targetCompany": req.targetCompany,
        "targetJob": req.targetJob,
        "optimizationHistory": []
    }))
    return {"status": "success", "versionId": version_id}

@router.get("/resume/versions")
async def get_resume_versions(
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    return await call_convex("query", "career:listResumeVersions", {"clerkId": clerk_id})

@router.post("/resume/restore")
async def restore_resume_version(
    req: SetActiveVersionRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    await call_convex("mutation", "career:setActiveResumeVersion", {
        "clerkId": clerk_id,
        "versionId": req.versionId
    })
    return {"status": "success"}

# ──────────────────────────────────────────────────────────────────────────────
# COVER LETTER ENDPOINTS
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/cover-letter/generate", response_model=CoverLetterModel)
async def generate_cover_letter(
    req: GenerateCoverLetterRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    return await orchestrator.generate_cover_letter(clerk_id, req.jobId, req.template or "standard")

@router.get("/cover-letter/{job_id}", response_model=Optional[CoverLetterModel])
async def get_cover_letter(
    job_id: str,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    letter_dict = await call_convex("query", "career:getCoverLetter", {
        "clerkId": clerk_id,
        "jobId": job_id
    })
    if not letter_dict:
        return None
    return CoverLetterModel.model_validate(letter_dict)

# ──────────────────────────────────────────────────────────────────────────────
# INTERVIEW ENDPOINTS
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/interview/generate", response_model=InterviewSessionModel)
async def generate_interview_prep(
    req: GenerateInterviewRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    return await orchestrator.generate_mock_interview(clerk_id, req.jobId)

@router.post("/interview/feedback", response_model=InterviewSessionModel)
async def submit_interview_answers(
    req: SubmitInterviewAnswersRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    return await orchestrator.evaluate_mock_interview(clerk_id, req.jobId, req.answers)

@router.get("/interview/history")
async def get_interview_history(
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    return await call_convex("query", "career:listInterviewSessions", {"clerkId": clerk_id})

# ──────────────────────────────────────────────────────────────────────────────
# CAREER DASHBOARD & ANALYTICS ENDPOINTS
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/dashboard")
async def get_career_dashboard(
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    # Recompute copilot metrics to guarantee fresh status indicators
    await orchestrator.refresh_copilot_profile(clerk_id)
    
    profile = await call_convex("query", "career:getCareerProfile", {"clerkId": clerk_id})
    return profile

@router.get("/analytics", response_model=Optional[CareerAnalyticsModel])
async def get_career_analytics(
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    analytics_dict = await call_convex("query", "career:getCareerAnalytics", {"clerkId": clerk_id})
    if not analytics_dict:
        return None
    return CareerAnalyticsModel.model_validate(analytics_dict)

@router.get("/recommendations", response_model=List[CareerRecommendationModel])
async def get_recommendations(
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    recs_list = await call_convex("query", "career:listRecommendations", {"clerkId": clerk_id}) or []
    return [CareerRecommendationModel.model_validate(r) for r in recs_list]

@router.get("/opportunities", response_model=List[OpportunityRadarAlert])
async def get_opportunities(
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    alerts_list = await call_convex("query", "career:listOpportunities", {"clerkId": clerk_id}) or []
    # filter out dismissed alerts
    active_alerts = [a for a in alerts_list if not a.get("dismissed", False)]
    return [OpportunityRadarAlert.model_validate(a) for a in active_alerts]

# ──────────────────────────────────────────────────────────────────────────────
# APPLICATIONS TRACKER ENDPOINTS
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/application/update")
async def update_application_status(
    req: UpdateApplicationRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    
    user = await call_convex("query", "users:getUserByClerkId", {"clerkId": clerk_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    await call_convex("mutation", "applications:upsert", _strip_nulls({
        "userId": user["_id"],
        "jobId": req.jobId,
        "status": req.status,
        "coverLetter": req.coverLetter
    }))
    
    # Recalculate rates
    await orchestrator.refresh_copilot_profile(clerk_id)
    return {"status": "success"}

@router.get("/application/history")
async def get_application_history(
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
        
    user = await call_convex("query", "users:getUserByClerkId", {"clerkId": clerk_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    return await call_convex("query", "applications:listByUser", {"userId": user["_id"]})

# ──────────────────────────────────────────────────────────────────────────────
# COMPANY INTELLIGENCE ENDPOINTS
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/company/{company_id}/intelligence")
async def get_company_intelligence(
    company_id: str,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
        
    company = await call_convex("query", "companies:get", {"id": company_id})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
        
    return await orchestrator.company_service.resolve_intelligence(company)

# ──────────────────────────────────────────────────────────────────────────────
# FOLLOW UP EMAIL ENDPOINTS
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/follow-up/generate", response_model=FollowUpEmailModel)
async def generate_follow_up_email(
    req: GenerateFollowUpEmailRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    return await orchestrator.generate_follow_up_email(clerk_id, req.jobId, req.stage)


# ──────────────────────────────────────────────────────────────────────────────
# INTERNSHIP ORACLE AI CHAT ENDPOINTS
# ──────────────────────────────────────────────────────────────────────────────

class OracleAskRequest(BaseModel):
    question: str
    history: Optional[List[Dict[str, str]]] = Field(default_factory=list)

class OracleAskResponse(BaseModel):
    answer: str

@router.post("/oracle/ask", response_model=OracleAskResponse)
async def ask_oracle(
    req: OracleAskRequest,
    payload: dict = Depends(verify_token)
):
    clerk_id = payload.get("sub")
    if not clerk_id:
        raise HTTPException(status_code=401, detail="Invalid token")

    from app.utils.ai_gateway import ai_gateway
    completion = ai_gateway.completion

    system_prompt = (
        "You are 'Internship Oracle', a world-class AI career advisor specializing in helping students and "
        "early-career professionals secure high-quality internships. Provide expert, actionable, encouraging, "
        "and clear answers. Use structured formatting with headers or bullet points when appropriate."
    )

    messages = [{"role": "system", "content": system_prompt}]
    
    if req.history:
        for msg in req.history[-10:]:
            messages.append({"role": msg.get("role", "user"), "content": msg.get("content", "")})

    messages.append({"role": "user", "content": req.question})

    try:
        response = completion(
            model="openai/gpt-oss-120b",
            messages=messages,
            temperature=0.7,
            max_tokens=1000,
            workload="default"
        )
        answer = response.choices[0].message.content.strip()
        return OracleAskResponse(answer=answer)
    except Exception as e:
        logger.error(f"Error calling Groq for Oracle: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"AI advisor service failed: {str(e)}"
        )

