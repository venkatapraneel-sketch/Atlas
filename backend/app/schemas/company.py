from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class CompensationData(BaseModel):
    internSalary: Optional[str] = Field(default=None, description="Factual hourly/monthly pay for interns")
    newGradSalary: Optional[str] = Field(default=None, description="Factual base salary range for new grads")
    seniorSalary: Optional[str] = Field(default=None, description="Factual base salary range for seniors")
    bonus: Optional[str] = Field(default=None, description="Typical annual performance bonus details")
    rsus: Optional[str] = Field(default=None, description="Typical stock / equity compensation details")
    signingBonus: Optional[str] = Field(default=None, description="Standard sign-on bonus range")
    locationDifferences: Optional[str] = Field(default=None, description="Noteworthy regional pay differences")
    salarySource: Optional[str] = Field(default=None, description="Trusted source attribution (e.g. self-disclosed/verified)")

class JobQualityData(BaseModel):
    overallScore: float = Field(description="Rating from 0 to 10")
    remoteFlexibility: str = Field(description="Remote policy grading")
    salaryTransparency: str = Field(description="Level of transparency in postings")
    responseRate: str = Field(description="Historic applicant callback rate")
    postingFreshness: str = Field(description="Average listing age / activity speed")
    postingQuality: str = Field(description="Detailedness and lack of fluff in job descriptions")
    duplicateFrequency: str = Field(description="Occurrence of duplicate listings")
    expiredFrequency: str = Field(description="Occurrence of stale/expired listings")
    recruiterResponsiveness: str = Field(description="Aggregated recruiter response behavior")

class TimelineEvent(BaseModel):
    year: int = Field(description="Calendar year")
    event: str = Field(description="Corporate milestone or major transition")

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
    parentCompany: Optional[str] = Field(default=None, description="Parent company name, if applicable")
    description: Optional[str] = Field(default=None, description="General corporate overview")
    productsServices: List[str] = Field(default_factory=list, description="Top products, software, or services")
    businessDomains: List[str] = Field(default_factory=list, description="Target markets or business verticals")
    
    # Layer 2 Updates
    engineeringCulture: Optional[str] = Field(default=None, description="Description of the engineering culture")
    mobileStack: List[str] = Field(default_factory=list, description="Common mobile technologies used")
    backendStack: List[str] = Field(default_factory=list, description="Common backend technologies used")
    frontendStack: List[str] = Field(default_factory=list, description="Common frontend technologies used")

    # Layer 3 Updates
    growthRate: Optional[float] = Field(default=None, description="Hiring growth rate (percentage)")
    growthIndicator: Optional[str] = Field(default=None, description="Hiring growth summary")
    remotePercentage: Optional[float] = Field(default=None, description="Remote workforce percentage")
    hybridPercentage: Optional[float] = Field(default=None, description="Hybrid workforce percentage")

    # Layer 4 Updates
    resumeParsingStrictness: Optional[str] = Field(default=None, description="Resume parsing strictness: 'low', 'moderate', 'strict'")
    knownApplicationFlow: List[str] = Field(default_factory=list, description="List of hiring stages")

    # Layer 5 Updates
    typicalRounds: Optional[int] = Field(default=None, description="Typical interview rounds")
    codingRounds: Optional[int] = Field(default=None, description="Coding specific rounds")
    behavioralRounds: Optional[int] = Field(default=None, description="Behavioral rounds")
    systemDesignRounds: Optional[int] = Field(default=None, description="System design rounds")
    oaProvider: Optional[str] = Field(default=None, description="Online Assessment provider (e.g. CodeSignal)")
    preparationTips: List[str] = Field(default_factory=list, description="Specific interview preparation tips")

    # Layer 6 Updates
    compensation: Optional[CompensationData] = Field(default=None, description="Compensation ranges and details")

    # Layer 8 Updates
    funding: Optional[str] = Field(default=None, description="Funding details or last round valuation")
    ipoStatus: Optional[str] = Field(default=None, description="IPO status and details")
    valuation: Optional[str] = Field(default=None, description="Valuation amount")
    revenue: Optional[str] = Field(default=None, description="Revenue details")
    layoffs: Optional[str] = Field(default=None, description="Layoffs details")
    hiringFreeze: Optional[bool] = Field(default=None, description="Is hiring freeze active?")
    acquisitions: List[str] = Field(default_factory=list, description="Acquired companies")
    expansionPlans: Optional[str] = Field(default=None, description="Details about office/market expansion")

    # Layer 9 Updates
    jobQuality: Optional[JobQualityData] = Field(default=None, description="Factual metrics for job listings")

    # Layer 10 Updates
    whyWorkHere: List[str] = Field(default_factory=list, description="2-4 reasons why to join (bullet points grounded on facts)")

    # Layer 14 Updates
    timeline: List[TimelineEvent] = Field(default_factory=list, description="Factual historical events of the company")

    # Legacy fields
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
    mobileStack: List[str] = Field(default_factory=list)
    backendStack: List[str] = Field(default_factory=list)
    frontendStack: List[str] = Field(default_factory=list)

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
    parentCompany: Optional[str] = None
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
    growthRate: Optional[float] = None
    growthIndicator: Optional[str] = None
    remotePercentage: Optional[float] = None
    hybridPercentage: Optional[float] = None

    # Extracted stacks
    technologyStack: TechnologyStack
    engineeringCulture: Optional[str] = None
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
    resumeParsingStrictness: Optional[str] = None
    knownApplicationFlow: List[str] = Field(default_factory=list)
    
    interviewStages: List[str]
    interviewFormat: Optional[str] = None
    commonTechnicalTopics: List[str]
    behavioralFocus: List[str]
    codingExpectations: Optional[str] = None
    systemDesignExpectations: Optional[str] = None
    estimatedInterviewDifficulty: str
    typicalRounds: Optional[int] = None
    codingRounds: Optional[int] = None
    behavioralRounds: Optional[int] = None
    systemDesignRounds: Optional[int] = None
    oaProvider: Optional[str] = None
    preparationTips: List[str] = Field(default_factory=list)

    # Compensation, Health, Quality, Summary, Timeline
    compensation: Optional[CompensationData] = None
    funding: Optional[str] = None
    ipoStatus: Optional[str] = None
    valuation: Optional[str] = None
    revenue: Optional[str] = None
    layoffs: Optional[str] = None
    hiringFreeze: Optional[bool] = None
    acquisitions: List[str] = Field(default_factory=list)
    expansionPlans: Optional[str] = None
    jobQuality: Optional[JobQualityData] = None
    whyWorkHere: List[str] = Field(default_factory=list)
    timeline: List[TimelineEvent] = Field(default_factory=list)
    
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
