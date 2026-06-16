import pytest
from app.schemas.matching import (
    CandidateIntelligence,
    JobIntelligence,
    ExperienceTimeline,
    ResumeQualityMetrics,
    AlgorithmConfig,
    EducationRequirements,
    ExperienceRequirements,
    LegalRequirements,
    CanonicalSkill
)
from app.matching.service import MatchingCoordinator

@pytest.fixture
def test_data():
    candidate = CandidateIntelligence(
        userId="user_123",
        resumeId="resume_123",
        careerSummary="Python Developer",
        seniorityEstimate="junior",
        experienceYears=1.0,
        location="Portland, OR",
        careerDomains=["backend"],
        specializationAreas=[],
        experienceTimeline=ExperienceTimeline(totalMonths=12, intervals=[], gaps=[]),
        resumeQuality=ResumeQualityMetrics(score=80, completeness=1.0, experienceQuality=1.0, projectQuality=1.0, leadershipQuality=0.0, educationQuality=1.0, certificationCoverage=0.0, skillsCoverage=1.0, improvementFeedback=[]),
        canonicalSkills=[
            CanonicalSkill(name="Python", category="Programming Languages", extractionSource="resume", surroundingTextSpan="python coder")
        ],
        createdAt=1718000000.0
    )
    job = JobIntelligence(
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
    return candidate, job

def test_cache_signatures_determinism(test_data):
    candidate, job = test_data
    coordinator = MatchingCoordinator()
    
    # 1. Signatures must be deterministic
    prof_ver1, job_ver1 = coordinator.get_version_signatures(candidate, job)
    prof_ver2, job_ver2 = coordinator.get_version_signatures(candidate, job)
    
    assert prof_ver1 == prof_ver2
    assert job_ver1 == job_ver2

def test_cache_invalidation_on_profile_skills_change(test_data):
    candidate, job = test_data
    coordinator = MatchingCoordinator()
    
    prof_ver1, _ = coordinator.get_version_signatures(candidate, job)
    
    # Modify candidate skills
    candidate.canonicalSkills.append(
        CanonicalSkill(name="FastAPI", category="Backend", extractionSource="resume", surroundingTextSpan="fastapi expert")
    )
    
    prof_ver2, _ = coordinator.get_version_signatures(candidate, job)
    
    assert prof_ver1 != prof_ver2

def test_cache_invalidation_on_job_requirements_change(test_data):
    candidate, job = test_data
    coordinator = MatchingCoordinator()
    
    _, job_ver1 = coordinator.get_version_signatures(candidate, job)
    
    # Modify job remote policy
    job.remotePolicy = "onsite"
    
    _, job_ver2 = coordinator.get_version_signatures(candidate, job)
    
    assert job_ver1 != job_ver2

def test_match_score_determinism(test_data):
    candidate, job = test_data
    coordinator = MatchingCoordinator()
    
    match1 = coordinator.match(candidate, job)
    match2 = coordinator.match(candidate, job)
    
    assert match1.score == match2.score
    assert match1.confidence == match2.confidence
    assert match1.breakdown == match2.breakdown
    assert match1.explanation == match2.explanation
