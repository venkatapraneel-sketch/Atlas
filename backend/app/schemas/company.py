from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class CompanyFactEnrichment(BaseModel):
    canonicalName: str = Field(description="Normalized unique corporate name")
    aliases: List[str] = Field(default_factory=list, description="Common alternate names or acquired entities")
    officialWebsite: Optional[str] = Field(default=None, description="Corporate landing website")
    careersWebsite: Optional[str] = Field(default=None, description="Official company careers portal")
    logo: Optional[str] = Field(default=None, description="Company logo URL image asset")
    headquarters: Optional[str] = Field(default=None, description="HQ city, state/country")
    officeLocations: List[str] = Field(default_factory=list, description="Global office location lists")
    industry: Optional[str] = Field(default=None, description="Primary industry sector")
    subIndustry: Optional[str] = Field(default=None, description="Specific industry niche")
    companySize: Optional[str] = Field(default=None, description="Employee count tier (e.g. '1000-5000')")
    foundedYear: Optional[int] = Field(default=None, description="Year established")
    publicPrivateStatus: str = Field(default="private", description="'public' or 'private'")
    stockTicker: Optional[str] = Field(default=None, description="Stock exchange ticker (if public)")
    fundingStage: Optional[str] = Field(default=None, description="Venture funding stage (if private, e.g. 'Series C')")
    description: Optional[str] = Field(default=None, description="General corporate overview")
    productsServices: List[str] = Field(default_factory=list, description="Top products, software, or services")
    businessDomains: List[str] = Field(default_factory=list, description="Target markets or business verticals")
    
    # Interview Insights
    interviewStages: List[str] = Field(default_factory=list, description="Standard progression stages (e.g. 'Screen', 'Technical Loop')")
    interviewFormat: Optional[str] = Field(default=None, description="Interview style (e.g., 'Virtual Onsite')")
    commonTechnicalTopics: List[str] = Field(default_factory=list, description="Key concepts tested (e.g. 'System Design')")
    behavioralFocus: List[str] = Field(default_factory=list, description="Core values assessed (e.g. 'Ownership')")
    codingExpectations: Optional[str] = Field(default=None, description="Coding style expected (e.g., 'Leetcode Medium')")
    systemDesignExpectations: Optional[str] = Field(default=None, description="Architecture depth (e.g. 'Horizontal scaling')")
    estimatedInterviewDifficulty: str = Field(default="medium", description="'easy' | 'medium' | 'hard'")

class MetricScore(BaseModel):
    score: float
    reasoning: str
    confidence: float

class CompanyAnalytics(BaseModel):
    hiringScore: MetricScore
    engineeringHiringScore: MetricScore
    aiHiringScore: MetricScore
    internshipFriendliness: MetricScore
    newGradFriendliness: MetricScore
    careerGrowthScore: MetricScore
    applicationCompetitiveness: MetricScore

class TechnologyStack(BaseModel):
    languages: List[str] = Field(default_factory=list)
    frameworks: List[str] = Field(default_factory=list)
    cloudPlatforms: List[str] = Field(default_factory=list)
    databases: List[str] = Field(default_factory=list)
    developerTools: List[str] = Field(default_factory=list)
    aiTechnologies: List[str] = Field(default_factory=list)
    infrastructureTools: List[str] = Field(default_factory=list)

class RolesDistribution(BaseModel):
    commonTitles: List[str] = Field(default_factory=list)
    commonDepartments: List[str] = Field(default_factory=list)
    engineeringRolesCount: int = 0
    dataRolesCount: int = 0
    aiRolesCount: int = 0
    productRolesCount: int = 0
    businessRolesCount: int = 0

class SkillFrequency(BaseModel):
    name: str
    count: int
    category: str

class SkillIntelligence(BaseModel):
    skillsRequested: List[SkillFrequency] = Field(default_factory=list)
    fastestGrowingSkills: List[str] = Field(default_factory=list)
    certificationsRequested: List[str] = Field(default_factory=list)
    educationRequirements: List[str] = Field(default_factory=list)
    experienceRequirements: List[str] = Field(default_factory=list)

class ATSIntelligence(BaseModel):
    atsProvider: Optional[str] = None
    atsPlatform: Optional[str] = None
    applicationUrlPatterns: List[str] = Field(default_factory=list)
    applicationSuccessValidation: Optional[str] = None
    jobFreshnessDays: Optional[int] = None

class CompanyIntelligenceResponse(BaseModel):
    companyId: str
    canonicalName: str
    aliases: List[str]
    officialWebsite: Optional[str] = None
    careersWebsite: Optional[str] = None
    logo: Optional[str] = None
    headquarters: Optional[str] = None
    officeLocations: List[str]
    industry: Optional[str] = None
    subIndustry: Optional[str] = None
    companySize: Optional[str] = None
    foundedYear: Optional[int] = None
    publicPrivateStatus: str
    stockTicker: Optional[str] = None
    fundingStage: Optional[str] = None
    description: Optional[str] = None
    productsServices: List[str]
    businessDomains: List[str]
    
    # Hiring Intelligence
    hiringActivity: str
    hiringVelocity: float
    hiringTrend: str
    activeOpenings: int
    hiringLocations: List[str]
    internshipHiring: bool
    newGradHiring: bool
    experiencedHiring: bool
    remoteHiring: bool
    hybridHiring: bool
    onsiteHiring: bool
    historicalHiringPatterns: Optional[List[Dict[str, Any]]] = None

    # Extracted stacks
    technologyStack: TechnologyStack
    rolesDistribution: RolesDistribution
    skillsRequested: List[SkillFrequency]
    fastestGrowingSkills: List[str]
    certificationsRequested: List[str]
    educationRequirements: List[str]
    experienceRequirements: List[str]
    
    # ATS and Interviews
    atsProvider: Optional[str] = None
    atsPlatform: Optional[str] = None
    applicationUrlPatterns: List[str]
    applicationSuccessValidation: Optional[str] = None
    jobFreshnessDays: Optional[int] = None
    
    interviewStages: List[str]
    interviewFormat: Optional[str] = None
    commonTechnicalTopics: List[str]
    behavioralFocus: List[str]
    codingExpectations: Optional[str] = None
    systemDesignExpectations: Optional[str] = None
    estimatedInterviewDifficulty: str
    
    analytics: CompanyAnalytics
    createdAt: float
    updatedAt: float

class CompanySearchQuery(BaseModel):
    queryText: Optional[str] = None
    industry: Optional[str] = None
    technology: Optional[str] = None
    location: Optional[str] = None
    companySize: Optional[str] = None
    publicPrivateStatus: Optional[str] = None
    remoteHiring: Optional[bool] = None
    internshipHiring: Optional[bool] = None
    newGradHiring: Optional[bool] = None
    engineeringHiring: Optional[bool] = None
