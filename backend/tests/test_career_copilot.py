import pytest
from unittest.mock import patch, AsyncMock, MagicMock
from fastapi.testclient import TestClient

from app.main import app
from app.utils.security import verify_token
from app.schemas.matching import (
    CandidateIntelligence,
    JobIntelligence,
    MatchIntelligence,
    ExperienceTimeline,
    ResumeQualityMetrics,
    EducationRequirements,
    ExperienceRequirements,
    LegalRequirements,
    CanonicalSkill,
    JobSkill,
    SkillsComparison,
    Alignments,
    EducationAlignment,
    ExperienceAlignment,
    ProjectsAlignment,
    LocationAlignment,
    GapAnalysis,
    MatchMetadata
)
from app.schemas.career import InterviewAnswer
from app.career.resume_opt import ResumeOptimizationService
from app.career.cover_letter import CoverLetterService
from app.career.interview import InterviewService
from app.career.recommendation import CareerRecommendationService
from app.career.analytics import CareerAnalyticsService
from app.career.opportunity import OpportunityRadarService

client = TestClient(app)

@pytest.fixture(autouse=True)
def override_verify_token():
    app.dependency_overrides[verify_token] = lambda: {"sub": "user_test123"}
    yield
    app.dependency_overrides.clear()

@pytest.fixture
def mock_candidate():
    return CandidateIntelligence(
        userId="user_123",
        resumeId="resume_123",
        careerSummary="Senior Backend Software Engineer React Node Python",
        seniorityEstimate="senior",
        experienceYears=6.5,
        location="San Francisco, CA",
        careerDomains=["backend"],
        specializationAreas=["distributed systems"],
        experienceTimeline=ExperienceTimeline(totalMonths=78, intervals=[], gaps=[]),
        resumeQuality=ResumeQualityMetrics(
            score=85, completeness=0.90, experienceQuality=0.85, 
            projectQuality=0.80, leadershipQuality=0.80, educationQuality=0.85, 
            certificationCoverage=0.0, skillsCoverage=0.85, improvementFeedback=[]
        ),
        canonicalSkills=[
            CanonicalSkill(name="Python", category="Programming Languages", extractionSource="resume", surroundingTextSpan="python expert"),
            CanonicalSkill(name="React", category="Frontend", extractionSource="resume", surroundingTextSpan="React components"),
            CanonicalSkill(name="Postgres", category="Databases", extractionSource="resume", surroundingTextSpan="Postgres DB")
        ],
        education=[],
        projects=[],
        leadership=[],
        certifications=[],
        createdAt=1718000000.0
    )

@pytest.fixture
def mock_job():
    return JobIntelligence(
        jobId="job_123",
        title="Senior Software Engineer",
        company="Stripe",
        location="San Francisco, CA",
        requiredSkills=[
            JobSkill(name="Python", category="Programming Languages", isCritical=True, surroundingTextSpan="Must know Python"),
            JobSkill(name="Docker", category="DevOps", isCritical=False, surroundingTextSpan="Docker background")
        ],
        preferredSkills=[],
        educationRequirements=EducationRequirements(degreeRequired="none", fieldOfStudy=[], details=""),
        experienceRequirements=ExperienceRequirements(minYears=5.0, seniorityRequired="senior", details=""),
        legalRequirements=LegalRequirements(workAuthorizationRequired="unspecified", sponsorshipAvailable=False),
        remotePolicy="remote",
        responsibilities=["Develop payment backends"],
        createdAt=1718000000.0
    )

@pytest.fixture
def mock_match():
    return MatchIntelligence(
        jobId="job_123",
        score=85.0,
        confidence=90.0,
        difficulty="medium",
        explanation="Strong fit.",
        breakdown={},
        skillsComparison=SkillsComparison(
            matched=["Python"],
            missing=["Docker"],
            transferable=[],
            criticalMissing=[]
        ),
        alignments=Alignments(
            education=EducationAlignment(matched=True, details=""),
            experience=ExperienceAlignment(matched=True, requiredYears=5.0, actualYears=6.5, details=""),
            projects=ProjectsAlignment(relevanceScore=0.8, details=""),
            location=LocationAlignment(compatible=True, candidateLocation="San Francisco", jobLocation="San Francisco", details="")
        ),
        gapAnalysis=GapAnalysis(
            topMissingSkills=["Docker"],
            topStrengths=["Python"],
            weaknesses=[],
            missingCertifications=[],
            experienceGaps=[],
            educationGaps=[],
            projectGaps=[],
            careerSummary=""
        ),
        careerAlignment=[],
        metadata=MatchMetadata(
            algorithmVersion="v1.0",
            weightsVersion="w1.0",
            profileVersion="p1.0",
            jobVersion="j1.0",
            generatedAt=1718000000.0,
            processingTimeMs=20.0,
            cacheStatus="miss"
        )
    )

# ──────────────────────────────────────────────────────────────────────────────
# SERVICE UNIT TESTS
# ──────────────────────────────────────────────────────────────────────────────

@pytest.mark.anyio
async def test_resume_optimization_service(mock_candidate, mock_job, mock_match):
    service = ResumeOptimizationService()
    # Mock litellm completion inside service to avoid network requests
    with patch("app.career.resume_opt.completion") as mock_comp:
        mock_comp.return_value.choices = [
            MagicMock(message=MagicMock(content="Suggested Bullet Text"))
        ]
        
        res = await service.optimize(mock_candidate, mock_job, mock_match)
        
        assert res.atsScoreEstimate > 0
        assert "Docker" in res.missingSkills
        assert len(res.quantificationSuggestions) > 0

@pytest.mark.anyio
async def test_cover_letter_service(mock_candidate, mock_job, mock_match):
    service = CoverLetterService()
    with patch("app.career.cover_letter.completion") as mock_comp:
        mock_comp.return_value.choices = [
            MagicMock(message=MagicMock(content="Dear Stripe, here is my cover letter."))
        ]
        
        res = await service.generate(mock_candidate, mock_job, mock_match, "professional")
        
        assert "Dear Stripe" in res.content
        assert res.version == 1

@pytest.mark.anyio
async def test_interview_service(mock_candidate, mock_job):
    service = InterviewService()
    
    # 1. Test generate_session
    mock_questions_json = '[{"id": "q1", "question": "Explain system designs", "type": "technical", "difficulty": "hard", "whyAsked": "architecture skills", "idealAnswerStructure": "STAR", "hint": "caching"}]'
    with patch("app.career.interview.completion") as mock_comp:
        mock_comp.return_value.choices = [
            MagicMock(message=MagicMock(content=mock_questions_json))
        ]
        
        session = await service.generate_session(mock_candidate, mock_job)
        assert len(session.questions) == 1
        assert session.questions[0].question == "Explain system designs"

    # 2. Test evaluate_answers
    mock_feedback_json = '{"feedback": [{"questionId": "q1", "score": 90, "comments": "Excellent", "strengths": ["Clear design"], "weaknesses": []}], "readinessScore": 90, "weakAreas": []}'
    with patch("app.career.interview.completion") as mock_comp:
        mock_comp.return_value.choices = [
            MagicMock(message=MagicMock(content=mock_feedback_json))
        ]
        
        answers = [InterviewAnswer(questionId="q1", answerText="I scale backends using Redis caches.")]
        graded = await service.evaluate_answers(session, answers)
        assert graded.readinessScore == 90
        assert len(graded.feedback) == 1
        assert graded.feedback[0].score == 90

def test_recommendation_service(mock_candidate, mock_match):
    service = CareerRecommendationService()
    recs = service.generate_recommendations(mock_candidate, [mock_match])
    
    assert len(recs) > 0
    # Must contain missing skill recommendation
    skill_recs = [r for r in recs if r.recommendationType == "skill"]
    assert len(skill_recs) > 0
    assert "Docker" in skill_recs[0].reason

def test_analytics_service():
    service = CareerAnalyticsService()
    apps = [
        {"status": "applied"},
        {"status": "interview"},
        {"status": "offered"}
    ]
    res = service.calculate_analytics(
        applications=apps,
        match_history=[],
        active_versions_count=1,
        resume_quality_score=85.0,
        career_score=80.0
    )
    
    assert res.applications == 3
    assert res.interviews == 2
    assert res.offers == 1

def test_opportunity_radar(mock_candidate, mock_match, mock_job):
    service = OpportunityRadarService()
    alerts = service.scan_opportunities(mock_candidate, [mock_match], {"job_123": mock_job})
    
    assert len(alerts) > 0
    assert "Dream match alert" in alerts[0].reason

# ──────────────────────────────────────────────────────────────────────────────
# API ENDPOINT INTEGRATION TESTS
# ──────────────────────────────────────────────────────────────────────────────

def test_optimize_resume_endpoint():
    with patch("app.career.service.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "users:getUserByClerkId": {"_id": "user_123"},
            "profiles:getVerified": {"resumeId": "resume_123"},
            "matching:getCandidateIntelligence": {
                "userId": "user_123", "resumeId": "resume_123", "careerSummary": "",
                "seniorityEstimate": "mid", "experienceYears": 2.0, "location": "",
                "careerDomains": [], "specializationAreas": [],
                "experienceTimeline": {"totalMonths": 24, "intervals": [], "gaps": []},
                "resumeQuality": {"score": 80, "completeness": 0.8, "experienceQuality": 0.8, "projectQuality": 0.8, "leadershipQuality": 0.8, "educationQuality": 0.8, "certificationCoverage": 0.8, "skillsCoverage": 0.8, "improvementFeedback": []},
                "canonicalSkills": [], "createdAt": 1718000000.0
            },
            "matching:getJobIntelligence": {
                "jobId": "job_123", "title": "SWE", "company": "Company", "location": "",
                "requiredSkills": [], "preferredSkills": [],
                "educationRequirements": {"degreeRequired": "none", "fieldOfStudy": [], "details": ""},
                "experienceRequirements": {"minYears": 2.0, "seniorityRequired": "mid", "details": ""},
                "legalRequirements": {"workAuthorizationRequired": "unspecified", "sponsorshipAvailable": False},
                "remotePolicy": "remote", "responsibilities": [], "createdAt": 1718000000.0
            },
            "matching:getMatchByKeys": None
        }.get(path)

        with patch("app.career.resume_opt.completion") as mock_comp:
            mock_comp.return_value.choices = [MagicMock(message=MagicMock(content="Suggested bullet."))]
            
            response = client.post(
                "/api/career/resume/optimize",
                json={"resumeId": "resume_123", "jobId": "job_123"},
                headers={"Authorization": "Bearer dummy"}
            )
            assert response.status_code == 200
            assert "atsScoreEstimate" in response.json()

def test_generate_cover_letter_endpoint():
    with patch("app.career.service.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "users:getUserByClerkId": {"_id": "user_123"},
            "profiles:getVerified": {"resumeId": "resume_123"},
            "matching:getCandidateIntelligence": {
                "userId": "user_123", "resumeId": "resume_123", "careerSummary": "",
                "seniorityEstimate": "mid", "experienceYears": 2.0, "location": "",
                "careerDomains": [], "specializationAreas": [],
                "experienceTimeline": {"totalMonths": 24, "intervals": [], "gaps": []},
                "resumeQuality": {"score": 80, "completeness": 0.8, "experienceQuality": 0.8, "projectQuality": 0.8, "leadershipQuality": 0.8, "educationQuality": 0.8, "certificationCoverage": 0.8, "skillsCoverage": 0.8, "improvementFeedback": []},
                "canonicalSkills": [], "createdAt": 1718000000.0
            },
            "matching:getJobIntelligence": {
                "jobId": "job_123", "title": "SWE", "company": "Company", "location": "",
                "requiredSkills": [], "preferredSkills": [],
                "educationRequirements": {"degreeRequired": "none", "fieldOfStudy": [], "details": ""},
                "experienceRequirements": {"minYears": 2.0, "seniorityRequired": "mid", "details": ""},
                "legalRequirements": {"workAuthorizationRequired": "unspecified", "sponsorshipAvailable": False},
                "remotePolicy": "remote", "responsibilities": [], "createdAt": 1718000000.0
            },
            "matching:getMatchByKeys": None,
            "career:upsertCoverLetter": "letter_123"
        }.get(path)

        with patch("app.career.cover_letter.completion") as mock_comp:
            mock_comp.return_value.choices = [MagicMock(message=MagicMock(content="Generated cover letter content."))]
            
            response = client.post(
                "/api/career/cover-letter/generate",
                json={"jobId": "job_123", "template": "confident"},
                headers={"Authorization": "Bearer dummy"}
            )
            assert response.status_code == 200
            assert "content" in response.json()

def test_generate_interview_endpoint():
    with patch("app.career.service.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "users:getUserByClerkId": {"_id": "user_123"},
            "profiles:getVerified": {"resumeId": "resume_123"},
            "matching:getCandidateIntelligence": {
                "userId": "user_123", "resumeId": "resume_123", "careerSummary": "",
                "seniorityEstimate": "mid", "experienceYears": 2.0, "location": "",
                "careerDomains": [], "specializationAreas": [],
                "experienceTimeline": {"totalMonths": 24, "intervals": [], "gaps": []},
                "resumeQuality": {"score": 80, "completeness": 0.8, "experienceQuality": 0.8, "projectQuality": 0.8, "leadershipQuality": 0.8, "educationQuality": 0.8, "certificationCoverage": 0.8, "skillsCoverage": 0.8, "improvementFeedback": []},
                "canonicalSkills": [], "createdAt": 1718000000.0
            },
            "matching:getJobIntelligence": {
                "jobId": "job_123", "title": "SWE", "company": "Company", "location": "",
                "requiredSkills": [], "preferredSkills": [],
                "educationRequirements": {"degreeRequired": "none", "fieldOfStudy": [], "details": ""},
                "experienceRequirements": {"minYears": 2.0, "seniorityRequired": "mid", "details": ""},
                "legalRequirements": {"workAuthorizationRequired": "unspecified", "sponsorshipAvailable": False},
                "remotePolicy": "remote", "responsibilities": [], "createdAt": 1718000000.0
            },
            "career:upsertInterviewSession": "session_123"
        }.get(path)

        with patch("app.career.interview.completion") as mock_comp:
            mock_comp.return_value.choices = [MagicMock(message=MagicMock(content="[]"))]
            
            response = client.post(
                "/api/career/interview/generate",
                json={"jobId": "job_123"},
                headers={"Authorization": "Bearer dummy"}
            )
            assert response.status_code == 200
            assert "questions" in response.json()

def test_follow_up_service(mock_candidate, mock_job):
    from app.career.follow_up import FollowUpEmailService
    service = FollowUpEmailService()
    with patch("app.career.follow_up.completion") as mock_comp:
        mock_comp.return_value.choices = [
            MagicMock(message=MagicMock(content="Subject: Following up\n\nDear Stripe Team, following up..."))
        ]
        import anyio
        res = anyio.run(service.generate, mock_candidate, mock_job, "post_apply")
        assert "Following up" in res.subject
        assert "Dear Stripe Team" in res.content

def test_generate_follow_up_endpoint():
    with patch("app.career.service.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "users:getUserByClerkId": {"_id": "user_123"},
            "profiles:getVerified": {"resumeId": "resume_123"},
            "matching:getCandidateIntelligence": {
                "userId": "user_123", "resumeId": "resume_123", "careerSummary": "",
                "seniorityEstimate": "mid", "experienceYears": 2.0, "location": "",
                "careerDomains": [], "specializationAreas": [],
                "experienceTimeline": {"totalMonths": 24, "intervals": [], "gaps": []},
                "resumeQuality": {"score": 80, "completeness": 0.8, "experienceQuality": 0.8, "projectQuality": 0.8, "leadershipQuality": 0.8, "educationQuality": 0.8, "certificationCoverage": 0.8, "skillsCoverage": 0.8, "improvementFeedback": []},
                "canonicalSkills": [], "createdAt": 1718000000.0
            },
            "matching:getJobIntelligence": {
                "jobId": "job_123", "title": "SWE", "company": "Company", "location": "",
                "requiredSkills": [], "preferredSkills": [],
                "educationRequirements": {"degreeRequired": "none", "fieldOfStudy": [], "details": ""},
                "experienceRequirements": {"minYears": 2.0, "seniorityRequired": "mid", "details": ""},
                "legalRequirements": {"workAuthorizationRequired": "unspecified", "sponsorshipAvailable": False},
                "remotePolicy": "remote", "responsibilities": [], "createdAt": 1718000000.0
            }
        }.get(path)

        with patch("app.career.follow_up.completion") as mock_comp:
            mock_comp.return_value.choices = [MagicMock(message=MagicMock(content="Subject: Follow Up\n\nBody content"))]
            
            response = client.post(
                "/api/career/follow-up/generate",
                json={"jobId": "job_123", "stage": "post_apply"},
                headers={"Authorization": "Bearer dummy"}
            )
            assert response.status_code == 200
            assert "subject" in response.json()

def test_validate_tailored_bullet():
    from app.career.resume_opt import validate_tailored_bullet
    
    # Baseline original bullet
    original = "I interned at Stripe building React dashboards, reduced load times by 40%."
    
    # 1. Valid rephrase
    valid_rephrase = "At Stripe, engineered React dashboards and optimized performance, cutting loading latency by 40%."
    assert validate_tailored_bullet(original, valid_rephrase, ["React", "Python"]) is True
    
    # 2. Invalid rephrase due to fabricated numeric metric (40% -> 50%)
    invalid_metric = "At Stripe, engineered React dashboards, reducing load times by 50%."
    assert validate_tailored_bullet(original, invalid_metric, ["React", "Python"]) is False
    
    # 3. Invalid rephrase due to fabricated technology (Next.js is a known tech, not in original/skills)
    invalid_tech = "At Stripe, designed React and Next.js dashboards, reducing load times by 40%."
    assert validate_tailored_bullet(original, invalid_tech, ["React", "Python"]) is False
    
    # 4. Valid rephrase using a technology from candidate skills list (Docker is in candidate skills)
    valid_tech_from_skills = "Deployed React dashboards at Stripe with 40% load time gains utilizing Docker."
    assert validate_tailored_bullet(original, valid_tech_from_skills, ["React", "Docker"]) is True


