import pytest
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient
from app.main import app
from app.utils.security import verify_token
from app.schemas.matching import AlgorithmConfig
from app.matching.service import MatchingCoordinator

client = TestClient(app)

@pytest.fixture(autouse=True)
def override_verify_token():
    app.dependency_overrides[verify_token] = lambda: {"sub": "user_test123"}
    yield
    app.dependency_overrides.clear()

def test_run_matching_cache_miss():
    headers = {"Authorization": "Bearer dummy_token"}
    req_payload = {
        "resumeId": "resume_123",
        "jobIds": ["job_123"]
    }

    # Setup mocks
    with patch("app.matching.router.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "users:getUserByClerkId": {"_id": "user_123"},
            "profiles:getByResumeId": {
                "summary": "FastAPI Developer",
                "experienceYears": 2.5,
                "skills": [{"category": "Languages", "skills": ["Python"]}]
            },
            "matching:getCandidateIntelligence": None,
            "resumes:get": {"rawText": "My resume in Portland, OR"},
            "matching:upsertCandidateIntelligence": "cand_intel_123",
            "jobs:get": {
                "_id": "job_123",
                "title": "FastAPI Developer",
                "company": "Stripe",
                "location": "San Francisco, CA",
                "description": "We need a FastAPI backend developer"
            },
            "matching:getJobIntelligence": None,
            "matching:upsertJobIntelligence": "job_intel_123",
            "matching:getMatchByKeys": None,
            "matching:upsertMatch": "match_123",
            "matching:addMatchHistory": "history_123"
        }.get(path)

        # Mock extract_job_intelligence to avoid actual litellm/groq api calls
        with patch("app.matching.router.extract_job_intelligence", new_callable=AsyncMock) as mock_extract:
            from app.schemas.matching import JobIntelligence, EducationRequirements, ExperienceRequirements, LegalRequirements
            mock_extract.return_value = JobIntelligence(
                jobId="job_123",
                title="FastAPI Developer",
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

            response = client.post("/api/matching/run", json=req_payload, headers=headers)
            assert response.status_code == 200
            res = response.json()
            assert res["status"] == "success"
            assert res["matchesProcessed"] == 1
            assert res["cacheMisses"] == 1
            assert res["cacheHits"] == 0
            assert len(res["results"]) == 1
            assert res["results"][0]["jobId"] == "job_123"
            assert res["results"][0]["cacheStatus"] == "miss"

def test_run_matching_cache_hit():
    headers = {"Authorization": "Bearer dummy_token"}
    req_payload = {
        "resumeId": "resume_123",
        "jobIds": ["job_123"]
    }

    # Construct correct signatures to trigger cache hit
    coordinator = MatchingCoordinator()
    from app.schemas.matching import JobIntelligence, EducationRequirements, ExperienceRequirements, LegalRequirements
    from app.matching.intelligence import compile_candidate_intelligence
    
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
    prof_ver, job_ver = coordinator.get_version_signatures(cand_intel, job_intel)

    with patch("app.matching.router.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "users:getUserByClerkId": {"_id": "user_123"},
            "profiles:getByResumeId": mock_profile,
            "resumes:get": mock_resume,
            "matching:getCandidateIntelligence": cand_intel.model_dump(),
            "jobs:get": {
                "_id": "job_123",
                "title": "Python Developer",
                "company": "Stripe",
                "location": "San Francisco, CA",
                "employmentType": "full-time"
            },
            "matching:getJobIntelligence": job_intel.model_dump(),
            "matching:listMatches": [{
                "jobId": "job_123",
                "matchScore": 85.0,
                "profileVersion": prof_ver,
                "jobVersion": job_ver,
                "algorithmVersion": coordinator.config.version,
                "confidence": 92.0,
                "fitExplanation": "Strong Match"
            }],
            "matching:getMatchByKeys": {
                "matchScore": 85.0,
                "profileVersion": prof_ver,
                "jobVersion": job_ver,
                "algorithmVersion": coordinator.config.version,
                "confidence": 92.0,
                "fitExplanation": "Strong Match"
            }
        }.get(path)

        response = client.post("/api/matching/run", json=req_payload, headers=headers)
        assert response.status_code == 200
        res = response.json()
        assert res["status"] == "success"
        assert res["cacheHits"] == 1
        assert res["cacheMisses"] == 0
        assert res["results"][0]["score"] == 85.0
        assert res["results"][0]["cacheStatus"] == "hit"

def test_get_results():
    headers = {"Authorization": "Bearer dummy_token"}
    mock_matches = [
        {"jobId": "job_1", "matchScore": 92.0, "difficulty": "easy"},
        {"jobId": "job_2", "matchScore": 55.0, "difficulty": "hard"}
    ]

    with patch("app.matching.router.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "users:getUserByClerkId": {"_id": "user_123"},
            "matching:listMatches": mock_matches
        }.get(path)

        response = client.get("/api/matching/results?limit=10", headers=headers)
        assert response.status_code == 200
        assert len(response.json()) == 2
        assert response.json()[0]["jobId"] == "job_1"

def test_get_match_details():
    headers = {"Authorization": "Bearer dummy_token"}
    mock_match = {"jobId": "job_1", "matchScore": 92.0, "fitExplanation": "Great fit"}

    with patch("app.matching.router.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.return_value = mock_match

        response = client.get("/api/matching/match_123", headers=headers)
        assert response.status_code == 200
        assert response.json()["matchScore"] == 92.0
        assert response.json()["fitExplanation"] == "Great fit"

def test_refresh_match():
    headers = {"Authorization": "Bearer dummy_token"}
    req_payload = {
        "jobId": "job_123",
        "bypassCache": True
    }

    from app.schemas.matching import CandidateIntelligence, ExperienceTimeline, ResumeQualityMetrics, JobIntelligence, EducationRequirements, ExperienceRequirements, LegalRequirements
    cand_intel = CandidateIntelligence(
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
        canonicalSkills=[],
        createdAt=1718000000.0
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

    with patch("app.matching.router.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "users:getUserByClerkId": {"_id": "user_123"},
            "profiles:getVerified": None,
            "profiles:getDraft": {
                "_id": "profile_123",
                "resumeId": "resume_123",
                "summary": "Python Developer",
                "experienceYears": 1.0
            },
            "matching:getCandidateIntelligence": cand_intel.model_dump(),
            "jobs:get": {
                "_id": "job_123",
                "title": "Python Developer",
                "company": "Stripe"
            },
            "matching:getJobIntelligence": job_intel.model_dump(),
            "matching:upsertMatch": "match_123",
            "matching:addMatchHistory": "history_123"
        }.get(path)

        response = client.post("/api/matching/refresh", json=req_payload, headers=headers)
        assert response.status_code == 200
        assert "score" in response.json()
        assert "confidence" in response.json()

def test_resume_match_route():
    from unittest.mock import MagicMock
    headers = {"Authorization": "Bearer dummy_token"}
    req_payload = {
        "resumeId": "resume_123",
        "jobId": "job_123"
    }

    from app.matching_engine.models import MatchResult, ConfidenceScore, ConfidenceLevel

    mock_match_result = MatchResult(
        job_id="job_123",
        resume_version_id="ver_123",
        overall_score=85.5,
        overall_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="test"),
        gaps=[],
        hard_requirements_met=2,
        hard_requirements_total=2
    )

    with patch("app.matching.router.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "users:getUserByClerkId": {"_id": "user_123"},
            "resumes:get": {"rawText": "Candidate Resume Text", "versionId": "ver_123"},
            "jobs:get": {
                "_id": "job_123",
                "title": "React Engineer",
                "description": "We need a React engineer"
            }
        }.get(path)

        with patch("app.matching.router.parse_resume", new_callable=AsyncMock) as mock_parse_resume, \
             patch("app.matching.router.extract_job_requirements", new_callable=AsyncMock) as mock_extract_job, \
             patch("app.matching.router.match_resume_to_job", new_callable=AsyncMock) as mock_match_resume:
            
            mock_parse_resume.return_value = MagicMock()
            mock_extract_job.return_value = MagicMock()
            mock_match_resume.return_value = (mock_match_result, [])

            response = client.post("/api/matching/resume-match", json=req_payload, headers=headers)
            assert response.status_code == 200
            res = response.json()
            assert "matchResult" in res
            assert res["matchResult"]["overall_score"] == 85.5
            assert "tailoredBullets" in res
            assert res["tailoredBullets"] == []

