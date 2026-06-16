from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class OptimizationHistoryEntry(BaseModel):
    field: str
    original: str
    suggested: str
    accepted: bool

class CareerProfileModel(BaseModel):
    overallCareerScore: float = Field(..., ge=0.0, le=100.0)
    atsScore: float = Field(..., ge=0.0, le=100.0)
    resumeQuality: float = Field(..., ge=0.0, le=100.0)
    interviewReadiness: float = Field(..., ge=0.0, le=100.0)
    careerHealth: float = Field(..., ge=0.0, le=100.0)
    profileCompleteness: float = Field(..., ge=0.0, le=100.0)

class ResumeVersionModel(BaseModel):
    resumeId: str
    baseResumeId: str
    versionName: str
    createdFrom: str
    targetCompany: Optional[str] = None
    targetJob: Optional[str] = None
    optimizationHistory: List[OptimizationHistoryEntry] = Field(default_factory=list)
    isActive: bool = True

class CoverLetterModel(BaseModel):
    template: str
    content: str
    version: int

class InterviewQuestion(BaseModel):
    id: str
    question: str
    type: str  # "behavioral" | "technical" | "resume" | "project" | "company" | "role"
    difficulty: str  # "easy" | "medium" | "hard"
    whyAsked: str
    idealAnswerStructure: str
    hint: str

class InterviewAnswer(BaseModel):
    questionId: str
    answerText: str

class InterviewFeedbackEntry(BaseModel):
    questionId: str
    score: float
    comments: str
    strengths: List[str] = Field(default_factory=list)
    weaknesses: List[str] = Field(default_factory=list)

class InterviewSessionModel(BaseModel):
    jobId: str
    companyId: Optional[str] = None
    questions: List[InterviewQuestion] = Field(default_factory=list)
    answers: Optional[List[InterviewAnswer]] = None
    feedback: Optional[List[InterviewFeedbackEntry]] = None
    readinessScore: Optional[float] = None
    weakAreas: Optional[List[str]] = None

class CareerRecommendationModel(BaseModel):
    recommendationType: str
    priority: str
    reason: str
    confidence: float
    expectedImpact: str
    status: str

class HistoricalMetricEntry(BaseModel):
    date: float
    careerScore: float
    resumeScore: float
    applications: int
    interviews: int

class CareerAnalyticsModel(BaseModel):
    applications: int
    responses: int
    interviews: int
    offers: int
    acceptances: int
    resumeVersions: int
    profileGrowth: float
    skillGrowth: float
    historicalMetrics: List[HistoricalMetricEntry] = Field(default_factory=list)

class OpportunityRadarAlert(BaseModel):
    jobId: str
    reason: str
    scoreIncrease: float
    newSkillsUnlocked: List[str] = Field(default_factory=list)

# Requests & Responses
class OptimizeResumeRequest(BaseModel):
    resumeId: str
    jobId: str

class OptimizeBulletSuggestion(BaseModel):
    originalText: str
    suggestedText: str
    reason: str
    expectedImpact: str
    confidence: float

class OptimizeResumeResponse(BaseModel):
    atsScoreEstimate: float
    keywordDensityAnalysis: Dict[str, float]
    missingSkills: List[str]
    quantificationSuggestions: List[str]
    bulletSuggestions: List[OptimizeBulletSuggestion]

class GenerateCoverLetterRequest(BaseModel):
    jobId: str
    template: Optional[str] = "standard"

class GenerateInterviewRequest(BaseModel):
    jobId: str

class SubmitInterviewAnswersRequest(BaseModel):
    jobId: str
    answers: List[InterviewAnswer]

class IngestCompanyDetailsRequest(BaseModel):
    companyId: str
    industry: str
    companySize: str
    website: str
    summary: str
    hiringTrend: str
    activeOpeningsCount: int
    technologyStack: List[str]

class FollowUpEmailModel(BaseModel):
    subject: str
    content: str

class GenerateFollowUpEmailRequest(BaseModel):
    jobId: str
    stage: str = "post_apply"
