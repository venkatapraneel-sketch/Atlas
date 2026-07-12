from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class FeatureFlags(BaseModel):
    useEmbeddings: bool = Field(default=False)
    useKnowledgeGraph: bool = Field(default=False)
    useCareerGraph: bool = Field(default=False)
    useGraphRAG: bool = Field(default=False)

class AlgorithmConfig(BaseModel):
    version: str = Field(default="v1.0")
    weights: Dict[str, float] = Field(default_factory=lambda: {
        "requiredSkills": 30.0,
        "preferredSkills": 5.0,
        "experience": 20.0,
        "projects": 10.0,
        "education": 5.0,
        "leadership": 5.0,
        "certifications": 5.0,
        "domainSimilarity": 10.0,
        "titleSimilarity": 10.0,
        "locationPreference": 5.0,
        "employmentType": 5.0
    })
    penalties: Dict[str, float] = Field(default_factory=lambda: {
        "criticalMissingSkill": 15.0,
        "seniorityMismatch": 20.0,
        "locationMismatch": 20.0,
        "employmentMismatch": 15.0,
        "degreeMismatch": 15.0
    })
    boosts: Dict[str, float] = Field(default_factory=lambda: {
        "recentExperience": 5.0,
        "highGpa": 2.0,
        "leadershipExperience": 5.0
    })
    thresholds: Dict[str, float] = Field(default_factory=lambda: {
        "dreamMatch": 95.0,
        "excellentMatch": 85.0,
        "strongMatch": 75.0,
        "goodMatch": 65.0,
        "growthOpportunity": 55.0,
        "stretchRole": 45.0
    })
    transferability: Dict[str, Dict[str, float]] = Field(default_factory=lambda: {
        "databases": {
            "mysql": 0.85,
            "sqlite": 0.85,
            "mariadb": 0.85,
            "sqlserver": 0.85,
            "oracle": 0.85,
            "postgresql": 0.85
        },
        "frontend": {
            "react": 0.80,
            "vue": 0.80,
            "angular": 0.80,
            "svelte": 0.80
        },
        "deeplearning": {
            "pytorch": 0.90,
            "tensorflow": 0.90,
            "keras": 0.90,
            "jax": 0.90
        },
        "cloud": {
            "aws": 0.75,
            "gcp": 0.75,
            "azure": 0.75
        }
    })
    taxonomy: Dict[str, List[str]] = Field(default_factory=lambda: {
        "Programming Languages": ["python", "javascript", "typescript", "java", "c++", "c#", "go", "rust", "ruby", "php", "swift", "kotlin", "sql", "html", "css"],
        "Frontend": ["react", "angular", "vue", "svelte", "next.js", "nuxt", "tailwind", "sass", "webpack", "vite", "gsap", "three.js", "jquery"],
        "Backend": ["node.js", "django", "flask", "fastapi", "spring boot", "express", "nest.js", "laravel", "rails", "asp.net"],
        "Cloud": ["aws", "gcp", "azure", "heroku", "netlify", "vercel", "cloudflare"],
        "DevOps": ["docker", "kubernetes", "jenkins", "github actions", "gitlab ci", "terraform", "ansible", "prometheus", "grafana"],
        "Databases": ["postgresql", "mysql", "mongodb", "redis", "sqlite", "cassandra", "dynamodb", "neo4j", "mariadb", "sql server", "oracle"],
        "AI / Machine Learning": ["pytorch", "tensorflow", "keras", "scikit-learn", "numpy", "pandas", "huggingface", "opencv", "nltk", "spacy", "openai", "llama", "langchain"],
        "Data Engineering": ["spark", "hadoop", "kafka", "flink", "airflow", "dbt", "snowflake", "databricks"],
        "Cybersecurity": ["wireshark", "metasploit", "nmap", "snort", "burp suite", "owasp"],
        "Mobile": ["react native", "flutter", "swiftui", "jetpack compose", "xamarin", "cordova"],
        "Testing": ["jest", "mocha", "cypress", "playwright", "selenium", "pytest", "unittest"],
        "Version Control": ["git", "github", "gitlab", "bitbucket"],
        "Developer Tools": ["vscode", "postman", "docker desktop", "npm", "yarn", "pnpm", "pip", "poetry", "webpack"]
    })
    synonyms: Dict[str, str] = Field(default_factory=lambda: {
        "js": "javascript",
        "ts": "typescript",
        "py": "python",
        "node": "node.js",
        "nodejs": "node.js",
        "ml": "machine learning",
        "ai": "artificial intelligence",
        "llm": "large language models",
        "llms": "large language models",
        "genai": "large language models",
        "aws": "amazon web services",
        "gcp": "google cloud platform",
        "postgres": "postgresql",
        "postgresql": "postgresql",
        "mongo": "mongodb",
        "k8s": "kubernetes",
        "docker": "docker",
        "git": "git",
        "github": "git"
    })
    featureFlags: FeatureFlags = Field(default_factory=FeatureFlags)

class CanonicalSkill(BaseModel):
    name: str
    category: str
    confidence: float = 1.0
    extractionSource: str
    surroundingTextSpan: str
    extractionMethod: str = "regex_taxonomy"

class TimelineInterval(BaseModel):
    company: str
    role: str
    durationMonths: int
    isRecent: bool

class TimelineGap(BaseModel):
    afterCompany: str
    gapMonths: int

class ExperienceTimeline(BaseModel):
    totalMonths: int
    intervals: List[TimelineInterval]
    gaps: List[TimelineGap]

class ResumeQualityMetrics(BaseModel):
    score: int
    completeness: float
    experienceQuality: float
    projectQuality: float
    leadershipQuality: float
    educationQuality: float
    certificationCoverage: float
    skillsCoverage: float
    improvementFeedback: List[str]

class CandidateEducation(BaseModel):
    institution: str
    degree: str
    fieldOfStudy: str
    years: str
    gpa: Optional[str] = None

class CandidateProject(BaseModel):
    name: str
    description: List[str] = Field(default_factory=list)
    technologies: List[str] = Field(default_factory=list)
    url: Optional[str] = None

class CandidateLeadership(BaseModel):
    organization: str
    role: str
    years: str
    description: List[str] = Field(default_factory=list)

class CandidateCertification(BaseModel):
    name: str
    issuer: str
    date: Optional[str] = None
    credentialId: Optional[str] = None

class CandidateIntelligence(BaseModel):
    userId: str
    resumeId: str
    careerSummary: str
    seniorityEstimate: str
    experienceYears: float
    location: str
    careerDomains: List[str]
    specializationAreas: List[str]
    experienceTimeline: ExperienceTimeline
    resumeQuality: ResumeQualityMetrics
    canonicalSkills: List[CanonicalSkill]
    education: List[CandidateEducation] = Field(default_factory=list)
    projects: List[CandidateProject] = Field(default_factory=list)
    leadership: Optional[List[CandidateLeadership]] = Field(default_factory=list)
    certifications: Optional[List[CandidateCertification]] = Field(default_factory=list)
    employmentPreferences: List[str] = Field(default_factory=lambda: ["full-time", "internship"])
    createdAt: float

class JobSkill(BaseModel):
    name: str
    category: str
    isCritical: bool = False
    surroundingTextSpan: str
    necessityTier: str = "preferred"


class EducationRequirements(BaseModel):
    degreeRequired: str
    fieldOfStudy: List[str]
    details: str

class ExperienceRequirements(BaseModel):
    minYears: float
    seniorityRequired: str
    details: str

class LegalRequirements(BaseModel):
    workAuthorizationRequired: str
    sponsorshipAvailable: bool

class SalaryBounds(BaseModel):
    min: Optional[float] = None
    max: Optional[float] = None
    currency: str = "USD"
    interval: str = "yearly"

class JobIntelligence(BaseModel):
    jobId: str
    title: str
    company: str
    location: str
    requiredSkills: List[JobSkill]
    preferredSkills: List[JobSkill]
    educationRequirements: EducationRequirements
    experienceRequirements: ExperienceRequirements
    legalRequirements: LegalRequirements
    remotePolicy: str
    employmentType: str = "full-time"
    salaryRange: Optional[SalaryBounds] = None
    responsibilities: List[str]
    createdAt: float
    confidence: float = 1.0
    fieldConfidences: Dict[str, float] = Field(default_factory=dict)


class TransferableSkillEntry(BaseModel):
    requiredSkill: str
    candidateSkill: str
    category: str
    transferabilityScore: float

class SkillsComparison(BaseModel):
    matched: List[str]
    missing: List[str]
    transferable: List[TransferableSkillEntry]
    criticalMissing: List[str]

class EducationAlignment(BaseModel):
    matched: bool
    details: str

class ExperienceAlignment(BaseModel):
    matched: bool
    requiredYears: float
    actualYears: float
    details: str

class ProjectsAlignment(BaseModel):
    relevanceScore: float
    details: str

class LocationAlignment(BaseModel):
    compatible: bool
    candidateLocation: str
    jobLocation: str
    details: str

class Alignments(BaseModel):
    education: EducationAlignment
    experience: ExperienceAlignment
    projects: ProjectsAlignment
    location: LocationAlignment

class GapAnalysis(BaseModel):
    topMissingSkills: List[str]
    topStrengths: List[str]
    weaknesses: List[str]
    missingCertifications: List[str]
    experienceGaps: List[str]
    educationGaps: List[str]
    projectGaps: List[str]
    careerSummary: str
    clearlyMet: List[str] = Field(default_factory=list)
    partiallyMet: List[str] = Field(default_factory=list)
    missing: List[str] = Field(default_factory=list)


class CareerAlignmentEntry(BaseModel):
    path: str
    score: float
    reasoning: str

class MatchMetadata(BaseModel):
    algorithmVersion: str
    weightsVersion: str
    profileVersion: str
    jobVersion: str
    generatedAt: float
    processingTimeMs: float
    cacheStatus: str

class ExtractionConfidencePayload(BaseModel):
    level: str
    reason: Optional[str] = None


class MatchIntelligence(BaseModel):
    jobId: Optional[str] = None
    score: float
    confidence: float
    difficulty: str
    explanation: str
    breakdown: Dict[str, float]
    skillsComparison: SkillsComparison
    alignments: Alignments
    gapAnalysis: GapAnalysis
    careerAlignment: List[CareerAlignmentEntry]
    metadata: MatchMetadata
    extractionConfidence: Optional[ExtractionConfidencePayload] = None
