from pydantic import BaseModel, Field
from typing import Optional

class CategorySkills(BaseModel):
    category: str
    skills: list[str]

class EducationEntry(BaseModel):
    institution: str
    degree: str
    fieldOfStudy: str
    years: str
    gpa: Optional[str] = None

class ProjectEntry(BaseModel):
    name: str
    description: list[str]
    technologies: list[str]
    url: Optional[str] = None

class LeadershipEntry(BaseModel):
    organization: str
    role: str
    years: str
    description: list[str]

class CertificationEntry(BaseModel):
    name: str
    issuer: str
    date: Optional[str] = None
    credentialId: Optional[str] = None

class LinkEntry(BaseModel):
    label: str
    url: str

class ExtractionMetadata(BaseModel):
    parserVersion: str = "v1.2-hybrid"
    extractedAt: float
    confidenceScore: float

class PersonalInfo(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    location: str

class CandidateProfile(BaseModel):
    personalInfo: PersonalInfo
    summary: str
    experienceYears: float
    skills: list[CategorySkills] = Field(default_factory=list)
    education: list[EducationEntry] = Field(default_factory=list)
    projects: list[ProjectEntry] = Field(default_factory=list)
    leadership: Optional[list[LeadershipEntry]] = None
    certifications: Optional[list[CertificationEntry]] = None
    githubUrl: Optional[str] = None
    linkedinUrl: Optional[str] = None
    portfolioUrl: Optional[str] = None
    leetcodeUrl: Optional[str] = None
    otherLinks: Optional[list[LinkEntry]] = None
    metadata: ExtractionMetadata
