import re
import os
import time
import logging
from typing import Dict, Any, List, Optional
from app.utils.ai_gateway import ai_gateway
completion = ai_gateway.completion
from pydantic import BaseModel, Field

from app.schemas.matching import (
    CandidateIntelligence,
    JobIntelligence,
    CanonicalSkill,
    ExperienceTimeline,
    TimelineInterval,
    TimelineGap,
    ResumeQualityMetrics,
    JobSkill,
    EducationRequirements,
    ExperienceRequirements,
    LegalRequirements,
    SalaryBounds,
    AlgorithmConfig,
    CandidateEducation,
    CandidateProject,
    CandidateLeadership,
    CandidateCertification
)

logger = logging.getLogger(__name__)

# ──────────────────────────────────────────────────────────────────────────────
# Pydantic Schemas for LLM Extraction Structured Outputs
# ──────────────────────────────────────────────────────────────────────────────

class ExtractedSkill(BaseModel):
    name: str = Field(..., description="Name of the skill, e.g., Python")
    category: str = Field(..., description="Category of the skill, e.g., Programming Languages")
    isCritical: bool = Field(default=False, description="True if marked as mandatory / must-have in text")
    surroundingTextSpan: str = Field(..., description="Exact context snippet containing the keyword")

class ExtractedEducation(BaseModel):
    degreeRequired: str = Field(default="none", description="none | bachelors | masters | phd")
    fieldOfStudy: List[str] = Field(default_factory=list, description="e.g., ['Computer Science', 'Mathematics']")
    details: str = Field(default="", description="Any details about education")

class ExtractedExperience(BaseModel):
    minYears: float = Field(default=0.0, description="Minimum years of experience required")
    seniorityRequired: str = Field(default="entry", description="intern | entry | mid | senior | lead")
    details: str = Field(default="", description="Any details about experience")

class ExtractedLegal(BaseModel):
    workAuthorizationRequired: str = Field(default="unspecified", description="us_citizen | green_card | unspecified")
    sponsorshipAvailable: bool = Field(default=False, description="True if sponsorship is available")

class ExtractedSalary(BaseModel):
    min: Optional[float] = None
    max: Optional[float] = None
    currency: str = "USD"
    interval: str = "yearly"

class JobIntelligenceExtractionSchema(BaseModel):
    requiredSkills: List[ExtractedSkill] = []
    preferredSkills: List[ExtractedSkill] = []
    educationRequirements: ExtractedEducation = Field(default_factory=ExtractedEducation)
    experienceRequirements: ExtractedExperience = Field(default_factory=ExtractedExperience)
    legalRequirements: ExtractedLegal = Field(default_factory=ExtractedLegal)
    remotePolicy: str = Field(default="onsite", description="remote | hybrid | onsite")
    employmentType: str = Field(default="full-time", description="full-time | part-time | internship | contract")
    salaryRange: Optional[ExtractedSalary] = None
    responsibilities: List[str] = []


EXTRACT_JOB_INTEL_PROMPT = """You are a factual entity extractor. Parse the job description into a structured JobIntelligence model.
Strictly adhere to the following rules:
1. Required Skills: Extract skills mentioned as mandatory or must-have. For each, specify name, category, isCritical=True, and the exact surrounding text span.
2. Preferred Skills: Extract skills mentioned as optional, nice-to-have, or desired. For each, specify name, category, isCritical=False, and the exact surrounding text span.
3. Education Requirements: Extract degree level (none | bachelors | masters | phd), fields of study (e.g. ['Computer Science']), and any details.
4. Experience Requirements: Extract minYears of experience needed (default to 0.0) and required seniority level (intern | entry | mid | senior | lead).
5. Legal Requirements: Extract required work authorization (us_citizen | green_card | unspecified) and whether sponsorship is available (true/false).
6. Remote Policy: Classify remote policy as 'remote', 'hybrid', or 'onsite'.
7. Employment Type: Classify employment type as 'full-time', 'part-time', 'internship', or 'contract'.
8. Salary Bounds: Extract salary details if present (min, max, currency, interval).
9. Responsibilities: Extract a list of core responsibilities.

Job Title: {title}
Company: {company}
Job Description:
---
{description}
---
"""

# ──────────────────────────────────────────────────────────────────────────────
# Candidate Intelligence Deterministic Compiler
# ──────────────────────────────────────────────────────────────────────────────

def extract_location_from_text(text: str) -> str:
    """Helper to deterministically extract location from text using simple regex."""
    if not text:
        return "San Francisco, CA"
    # Look for City, State pattern (e.g., Portland, OR) in first 1000 characters
    snippet = text[:1000]
    match = re.search(r'\b([A-Z][a-zA-Z\s.]+),\s*([A-Z]{2})\b', snippet)
    if match:
        return f"{match.group(1).strip()}, {match.group(2).strip()}"
    return "San Francisco, CA"

def compile_candidate_intelligence(
    profile_dict: Dict[str, Any],
    raw_resume_text: str,
    user_id: str,
    resume_id: str
) -> CandidateIntelligence:
    """
    Deterministically compiles CandidateIntelligence from the candidate profile draft
    saved in the database and the raw resume text.
    No LLM is called during this compilation.
    """
    summary = profile_dict.get("summary") or ""
    exp_years = float(profile_dict.get("experienceYears") or 0.0)
    
    # Estimate seniority
    if exp_years < 1.0:
        seniority = "intern"
    elif exp_years < 3.0:
        seniority = "junior"
    elif exp_years < 6.0:
        seniority = "mid"
    elif exp_years < 10.0:
        seniority = "senior"
    else:
        seniority = "lead"

    # Extract location
    location = extract_location_from_text(raw_resume_text)

    # Classify domains
    domains = []
    summary_lower = summary.lower()
    
    # Skills aggregation
    all_skills_lower = []
    for skill_group in profile_dict.get("skills", []):
        all_skills_lower.extend([s.lower().strip() for s in skill_group.get("skills", [])])
    skills_str = " ".join(all_skills_lower)

    if any(k in summary_lower or k in skills_str for k in ["backend", "django", "flask", "fastapi", "spring boot", "node.js"]):
        domains.append("backend")
    if any(k in summary_lower or k in skills_str for k in ["frontend", "react", "angular", "vue", "typescript", "javascript", "css", "html"]):
        domains.append("frontend")
    if "fullstack" in summary_lower or "full-stack" in summary_lower or ("backend" in domains and "frontend" in domains):
        domains.append("fullstack")
    if any(k in summary_lower or k in skills_str for k in ["machine learning", "ml", "pytorch", "tensorflow", "nlp", "computer vision"]):
        domains.append("ml")
    if any(k in summary_lower or k in skills_str for k in ["devops", "docker", "kubernetes", "terraform", "jenkins"]):
        domains.append("devops")
    if any(k in summary_lower or k in skills_str for k in ["data engineer", "spark", "hadoop", "kafka"]):
        domains.append("data")
    if any(k in summary_lower or k in skills_str for k in ["ios", "android", "flutter", "react native", "swift"]):
        domains.append("mobile")
    if any(k in summary_lower or k in skills_str for k in ["security", "cybersecurity", "penetration", "encryption"]):
        domains.append("security")
        
    if not domains:
        domains = ["fullstack"]

    # Specialization areas
    specs = []
    if "distributed systems" in summary_lower:
        specs.append("distributed systems")
    if "cloud native" in summary_lower:
        specs.append("cloud native")
    if "ui/ux" in summary_lower:
        specs.append("ui/ux")
        
    # Standard quality metrics calculation
    completeness = 0.0
    if summary: completeness += 0.25
    if profile_dict.get("education"): completeness += 0.25
    if profile_dict.get("skills"): completeness += 0.25
    if profile_dict.get("projects"): completeness += 0.25

    quality = ResumeQualityMetrics(
        score=int(completeness * 100),
        completeness=completeness,
        experienceQuality=0.85 if exp_years > 0 else 0.0,
        projectQuality=0.80 if profile_dict.get("projects") else 0.0,
        leadershipQuality=0.80 if profile_dict.get("leadership") else 0.0,
        educationQuality=0.85 if profile_dict.get("education") else 0.0,
        certificationCoverage=0.80 if profile_dict.get("certifications") else 0.0,
        skillsCoverage=0.85 if profile_dict.get("skills") else 0.0,
        improvementFeedback=[]
    )

    # Experience timeline
    intervals = []
    timeline = ExperienceTimeline(
        totalMonths=int(exp_years * 12),
        intervals=intervals,
        gaps=[]
    )

    # Resolve taxonomy skills
    canonical_skills = []
    config = AlgorithmConfig()
    for group in profile_dict.get("skills", []):
        category = group.get("category", "")
        skills_list = group.get("skills", [])
        for sk in skills_list:
            clean_name = sk.strip().lower()
            norm_name = config.synonyms.get(clean_name, sk.strip())
            
            # Find matching category in config taxonomy
            matched_category = None
            for cat, kw_list in config.taxonomy.items():
                if norm_name.lower() in [k.lower() for k in kw_list]:
                    matched_category = cat
                    break
                    
            canonical_skills.append(CanonicalSkill(
                name=norm_name,
                category=matched_category or category or "Developer Tools",
                confidence=1.0,
                extractionSource="profile.skills",
                surroundingTextSpan=sk,
                extractionMethod="regex_taxonomy"
            ))

    # Map profile sub-models
    education = []
    for edu in profile_dict.get("education", []):
        education.append(CandidateEducation(
            institution=edu.get("institution") or "",
            degree=edu.get("degree") or "",
            fieldOfStudy=edu.get("fieldOfStudy") or "",
            years=edu.get("years") or "",
            gpa=edu.get("gpa")
        ))
        
    projects = []
    for proj in profile_dict.get("projects", []):
        projects.append(CandidateProject(
            name=proj.get("name") or "",
            description=proj.get("description") or [],
            technologies=proj.get("technologies") or [],
            url=proj.get("url")
        ))
        
    leadership = []
    for lead in profile_dict.get("leadership", []) or []:
        leadership.append(CandidateLeadership(
            organization=lead.get("organization") or "",
            role=lead.get("role") or "",
            years=lead.get("years") or "",
            description=lead.get("description") or []
        ))
        
    certifications = []
    for cert in profile_dict.get("certifications", []) or []:
        certifications.append(CandidateCertification(
            name=cert.get("name") or "",
            issuer=cert.get("issuer") or "",
            date=cert.get("date"),
            credentialId=cert.get("credentialId")
        ))

    return CandidateIntelligence(
        userId=user_id,
        resumeId=resume_id,
        careerSummary=summary,
        seniorityEstimate=seniority,
        experienceYears=exp_years,
        location=location,
        careerDomains=domains,
        specializationAreas=specs,
        experienceTimeline=timeline,
        resumeQuality=quality,
        canonicalSkills=canonical_skills,
        education=education,
        projects=projects,
        leadership=leadership,
        certifications=certifications,
        employmentPreferences=["full-time", "internship"],
        createdAt=time.time()
    )


# ──────────────────────────────────────────────────────────────────────────────
# Job Intelligence LLM Extractor (With Fallback)
# ──────────────────────────────────────────────────────────────────────────────

def fallback_extract_job_intelligence(job_id: str, title: str, company: str, description: str) -> JobIntelligence:
    """Fallback parser if LLM extraction fails."""
    logger.info(f"Using rule-based fallback job intelligence extraction for job: {title}")
    
    desc_lower = description.lower() if description else ""
    title_lower = title.lower() if title else ""
    
    # Simple remote check
    remote_confidence = 1.0
    if any(k in desc_lower or k in title_lower for k in ["remote", "work from home"]):
        remote = "remote"
    elif any(k in desc_lower or k in title_lower for k in ["hybrid"]):
        remote = "hybrid"
    else:
        remote = "onsite"
        remote_confidence = 0.5  # defaulted
        
    # Seniority check
    seniority_confidence = 1.0
    if "intern" in title_lower or "co-op" in title_lower or "intern" in desc_lower:
        seniority = "intern"
        emp_type = "internship"
    elif "senior" in title_lower or "senior" in desc_lower:
        seniority = "senior"
        emp_type = "full-time"
    elif "lead" in title_lower or "lead" in desc_lower:
        seniority = "lead"
        emp_type = "full-time"
    else:
        seniority = "entry"
        emp_type = "full-time"
        seniority_confidence = 0.6  # defaulted
        
    # Simple regex for experience years
    min_years = 0.0
    exp_confidence = 1.0
    exp_match = re.search(r'(\d+)\+?\s*years?\s+of\s+experience', desc_lower)
    if exp_match:
        min_years = float(exp_match.group(1))
    else:
        exp_confidence = 0.7  # defaulted to 0
        
    # Basic degree checks
    degree = "none"
    edu_confidence = 1.0
    if "ph.d" in desc_lower or "phd" in desc_lower:
        degree = "phd"
    elif "master" in desc_lower or "ms" in desc_lower:
        degree = "masters"
    elif "bachelor" in desc_lower or "bs" in desc_lower or "degree in computer science" in desc_lower:
        degree = "bachelors"
    else:
        edu_confidence = 0.7  # defaulted to none
        
    # Deterministic skill extraction from description using the taxonomy mapping
    config = AlgorithmConfig()
    req_skills = []
    
    for category, skills in config.taxonomy.items():
        for skill in skills:
            escaped = re.escape(skill)
            # Use strict boundaries for short alnum keywords to prevent false positives (e.g. 'go', 'c')
            if len(skill) <= 2 or skill in ("go", "r", "c", "as", "git", "npm", "yarn", "pip"):
                pattern = r'\b' + escaped + r'\b'
            else:
                pattern = r'\b' + escaped + r'\b' if skill.replace(".", "").replace(" ", "").isalnum() else escaped
                
            match = re.search(pattern, desc_lower)
            if match:
                start = max(0, match.start() - 30)
                end = min(len(description) if description else 0, match.end() + 30)
                span = description[start:end].replace("\n", " ").strip() if description else ""
                
                # Determine necessity tier based on surrounding text span
                span_lower = span.lower() if span else ""
                hard_keywords = ["required", "must have", "must", "essential", "minimum", "necessary", "need", "critical", "mandatory", "expected"]
                bonus_keywords = ["preferred", "nice to have", "bonus", "plus", "desired", "beneficial", "optional", "familiarity", "experience with"]
                
                if any(k in span_lower for k in hard_keywords):
                    tier = "hard"
                    is_crit = True
                elif any(k in span_lower for k in bonus_keywords):
                    tier = "bonus"
                    is_crit = False
                else:
                    tier = "preferred"
                    is_crit = False
                
                req_skills.append(JobSkill(
                    name=skill,
                    category=category,
                    isCritical=is_crit,
                    surroundingTextSpan=f"... {span} ...",
                    necessityTier=tier
                ))
 
    skills_confidence = 1.0
    if not req_skills:
        skills_confidence = 0.0
    elif len(req_skills) < 3:
        skills_confidence = 0.6
        
    title_confidence = 1.0
    if not title or len(title.strip()) < 3:
        title_confidence = 0.0
        
    field_confidences = {
        "title": title_confidence,
        "skills": skills_confidence,
        "seniority": seniority_confidence,
        "location": 0.0,  # Default, updated in caller
        "remotePolicy": remote_confidence,
        "education": edu_confidence,
        "experience": exp_confidence
    }
    
    weights = {
        "title": 0.20,
        "skills": 0.30,
        "seniority": 0.15,
        "location": 0.10,
        "remotePolicy": 0.10,
        "education": 0.08,
        "experience": 0.07
    }
    
    aggregate_confidence = sum(field_confidences[k] * weights[k] for k in weights)
 
    # Default matching location (e.g., from job database if available, otherwise general)
    return JobIntelligence(
        jobId=job_id,
        title=title,
        company=company,
        location="Unknown",
        requiredSkills=req_skills,
        preferredSkills=[],
        educationRequirements=EducationRequirements(
            degreeRequired=degree,
            fieldOfStudy=["Computer Science"],
            details="Degree required" if degree != "none" else "None specified"
        ),
        experienceRequirements=ExperienceRequirements(
            minYears=min_years,
            seniorityRequired=seniority,
            details=f"{min_years} years of experience required"
        ),
        legalRequirements=LegalRequirements(
            workAuthorizationRequired="unspecified",
            sponsorshipAvailable=False
        ),
        remotePolicy=remote,
        employmentType=emp_type,
        salaryRange=None,
        responsibilities=[],
        createdAt=time.time(),
        confidence=round(aggregate_confidence, 2),
        fieldConfidences=field_confidences
    )
 
 
async def extract_job_intelligence(job_id: str, title: str, company: str, location: str, description: str) -> JobIntelligence:
    """Extract structured JobIntelligence using litellm with Heuristic-First Confidence score."""
    # Stage A: Always run heuristic extraction first
    heuristic_intel = fallback_extract_job_intelligence(job_id, title, company, description)
    
    # Update location and recalculate location/aggregate confidence
    heuristic_intel.location = location or "Unknown"
    location_confidence = 0.0 if not location or location == "Unknown" else 1.0
    heuristic_intel.fieldConfidences["location"] = location_confidence
    
    weights = {
        "title": 0.20,
        "skills": 0.30,
        "seniority": 0.15,
        "location": 0.10,
        "remotePolicy": 0.10,
        "education": 0.08,
        "experience": 0.07
    }
    aggregate_confidence = sum(heuristic_intel.fieldConfidences[k] * weights[k] for k in weights)
    heuristic_intel.confidence = round(aggregate_confidence, 2)
    
    # Stage B: Escalation Gate
    escalation_needed = False
    
    # Rule 1: Aggregate confidence below threshold
    if heuristic_intel.confidence < 0.85:
        escalation_needed = True
    # Rule 2: Core fields have zero or low confidence
    elif heuristic_intel.fieldConfidences["title"] < 0.5 or heuristic_intel.fieldConfidences["skills"] < 0.5 or heuristic_intel.fieldConfidences["seniority"] < 0.5:
        escalation_needed = True
    # Rule 3: Structural anomalies
    elif not description or len(description.strip()) < 100:
        # If the description is too short, we don't escalate, we just use heuristic fallback
        escalation_needed = False
        
    # Check if FAST_INGEST is explicitly requested to override escalation
    if os.getenv("FAST_INGEST") == "true":
        logger.info(f"FAST_INGEST is enabled. Bypassing LLM escalation for '{title}'.")
        return heuristic_intel
        
    if not escalation_needed:
        logger.info(f"Heuristic extraction had high confidence ({heuristic_intel.confidence}) for '{title}'. Bypassing LLM escalation.")
        return heuristic_intel
        
    # Stage C: LLM Extraction (escalated case)
    logger.info(f"Escalating '{title}' to LLM extraction (heuristic confidence was {heuristic_intel.confidence}).")
    try:
        response = completion(
            model="openai/gpt-oss-120b",
            messages=[
                {"role": "system", "content": "You are a precise job data extractor."},
                {"role": "user", "content": EXTRACT_JOB_INTEL_PROMPT.format(title=title, company=company, description=description)}
            ],
            response_format=JobIntelligenceExtractionSchema,
            temperature=0.0,
            workload="matching"
        )
        extracted_json = response.choices[0].message.content
        extracted = JobIntelligenceExtractionSchema.model_validate_json(extracted_json)
        
        required_skills = [
            JobSkill(
                name=s.name, 
                category=s.category, 
                isCritical=s.isCritical, 
                surroundingTextSpan=s.surroundingTextSpan,
                necessityTier="hard" if s.isCritical else "preferred"
            )
            for s in extracted.requiredSkills
        ]
        preferred_skills = [
            JobSkill(
                name=s.name, 
                category=s.category, 
                isCritical=s.isCritical, 
                surroundingTextSpan=s.surroundingTextSpan,
                necessityTier="hard" if s.isCritical else "preferred"
            )
            for s in extracted.preferredSkills
        ]
        
        salary_bounds = None
        if extracted.salaryRange:
            salary_bounds = SalaryBounds(
                min=extracted.salaryRange.min,
                max=extracted.salaryRange.max,
                currency=extracted.salaryRange.currency,
                interval=extracted.salaryRange.interval
            )
            
        llm_field_confidences = {k: 1.0 for k in weights}
        
        return JobIntelligence(
            jobId=job_id,
            title=title,
            company=company,
            location=location or "Unknown",
            requiredSkills=required_skills,
            preferredSkills=preferred_skills,
            educationRequirements=EducationRequirements(
                degreeRequired=extracted.educationRequirements.degreeRequired,
                fieldOfStudy=extracted.educationRequirements.fieldOfStudy,
                details=extracted.educationRequirements.details
            ),
            experienceRequirements=ExperienceRequirements(
                minYears=extracted.experienceRequirements.minYears,
                seniorityRequired=extracted.experienceRequirements.seniorityRequired,
                details=extracted.experienceRequirements.details
            ),
            legalRequirements=LegalRequirements(
                workAuthorizationRequired=extracted.legalRequirements.workAuthorizationRequired,
                sponsorshipAvailable=extracted.legalRequirements.sponsorshipAvailable
            ),
            remotePolicy=extracted.remotePolicy,
            employmentType=extracted.employmentType,
            salaryRange=salary_bounds,
            responsibilities=extracted.responsibilities,
            createdAt=time.time(),
            confidence=0.95,  # Represent LLM high-confidence extraction
            fieldConfidences=llm_field_confidences
        )
        
    except Exception as e:
        # Stage D: Fallback under LLM unavailability / failure
        logger.error(f"Job intelligence extraction failed for '{title}': {e}. Falling back to heuristic with degraded confidence.")
        heuristic_intel.confidence = max(0.2, round(heuristic_intel.confidence - 0.3, 2))
        return heuristic_intel

