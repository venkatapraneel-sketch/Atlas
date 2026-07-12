import pytest
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient
from app.main import app
from app.utils.security import verify_token


@pytest.fixture(autouse=True)
def override_verify_token():
    app.dependency_overrides[verify_token] = lambda: {"sub": "user_test123"}
    yield
    app.dependency_overrides.clear()


@pytest.mark.anyio
@patch("app.matching.router.call_convex")
async def test_run_matching_includes_extraction_confidence(mock_call_convex):
    mock_call_convex.side_effect = lambda action, query_name, args=None: (
        {"_id": "user_123"} if query_name == "users:getUserByClerkId" else
        {"_id": "profile_123", "resumeId": "resume_123"} if query_name == "profiles:getByResumeId" else
        {"resumeId": "resume_123", "rawText": "Experience: building React frontends."} if query_name == "resumes:get" else
        {"_id": "job_123", "title": "", "description": "Needs 5 years of Python. No title provided.", "location": "Remote"} if query_name == "jobs:get" else
        None
    )

    client = TestClient(app)
    response = client.post("/api/matching/run", json={
        "resumeId": "resume_123",
        "jobIds": ["job_123"]
    }, headers={"Authorization": "Bearer dummy_token"})
    
    assert response.status_code == 200
    data = response.json()
    assert "results" in data
    assert len(data["results"]) > 0
    entry = data["results"][0]
    
    assert entry["extractionConfidence"] is not None
    assert entry["extractionConfidence"]["level"] in ("low", "estimated")