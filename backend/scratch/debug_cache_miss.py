import sys
import os
sys.path.append(r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\backend")

from app.matching.intelligence import compile_candidate_intelligence
from app.matching.service import MatchingCoordinator
from app.schemas.matching import JobIntelligence, EducationRequirements, ExperienceRequirements, LegalRequirements

mock_profile = {
    "summary": "Python Developer",
    "experienceYears": 1.0,
    "education": [{"degree": "bachelors"}],
    "skills": [{"skills": ["python"]}],
    "projects": [{"name": "project"}]
}
mock_resume = {
    "rawText": "Portland, OR"
}

cand_intel = compile_candidate_intelligence(
    profile_dict=mock_profile,
    raw_resume_text=mock_resume["rawText"],
    user_id="user_123",
    resume_id="resume_123"
)

# Simulate router side
# Note: we need to verify if router has the same user_id and resume_id, and if profiles:getByResumeId is exact same as mock_profile
cand_profile = mock_profile
raw_text = mock_resume["rawText"]
user_id = "user_123"
resume_id = "resume_123"

candidate_intel_router = compile_candidate_intelligence(
    profile_dict=cand_profile,
    raw_resume_text=raw_text,
    user_id=user_id,
    resume_id=resume_id
)

job_intel = JobIntelligence(
    jobId="job_123",
    title="Python Developer",
    company="Stripe",
    location="San Francisco, CA",
    requiredSkills=[],
    preferredSkills=[],
    educationRequirements=EducationRequirements(degreeRequired="none", fieldOfStudy=[], details=""),
    experienceRequirements=ExperienceRequirements(minYears=2.0, seniorityRequired="mid", details=""),
    legalRequirements=LegalRequirements(workAuthorizationRequired="unspecified", sponsorshipAvailable=False),
    remotePolicy="remote",
    responsibilities=[],
    createdAt=1718000000.0
)

coordinator = MatchingCoordinator()
prof_ver, job_ver = coordinator.get_version_signatures(cand_intel, job_intel)
prof_ver_router, job_ver_router = coordinator.get_version_signatures(candidate_intel_router, job_intel)

print("Test prof_ver:", prof_ver)
print("Router prof_ver:", prof_ver_router)
print("Are candidate intels equal?", cand_intel == candidate_intel_router)
print("Cand intel test keys:", cand_intel.model_dump().keys())
print("Test profile data fields:")
print("  skills:", [s.model_dump() for s in cand_intel.canonicalSkills])
print("  timeline:", cand_intel.experienceTimeline.model_dump())
print("  years:", cand_intel.experienceYears)
print("  location:", cand_intel.location)

print("Router profile data fields:")
print("  skills:", [s.model_dump() for s in candidate_intel_router.canonicalSkills])
print("  timeline:", candidate_intel_router.experienceTimeline.model_dump())
print("  years:", candidate_intel_router.experienceYears)
print("  location:", candidate_intel_router.location)
