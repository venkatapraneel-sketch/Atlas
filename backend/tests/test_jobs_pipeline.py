import pytest
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient
from app.main import app
from app.utils.security import verify_token

client = TestClient(app)

@pytest.fixture(autouse=True)
def override_verify_token():
    app.dependency_overrides[verify_token] = lambda: {"sub": "user_test123"}
    yield
    app.dependency_overrides.clear()

def test_trigger_ingest():
    headers = {"Authorization": "Bearer dummy_token"}
    with patch("app.jobs.router.get_active_ingestion_run", new_callable=AsyncMock) as mock_get_active, \
         patch("app.jobs.router.create_ingestion_run", new_callable=AsyncMock) as mock_create:
         
        mock_get_active.return_value = None
        mock_create.return_value = "run_id_123"

        # Mock the background worker function to avoid real fetches
        with patch("app.jobs.router.run_ingestion_workflow") as mock_workflow:
            response = client.post(
                "/api/pipeline/ingest",
                json={"sources": ["Summer2026-Internships"]},
                headers=headers
            )
            assert response.status_code == 200
            assert response.json()["status"] == "pending"
            assert response.json()["runId"] == "run_id_123"

def test_list_runs():
    headers = {"Authorization": "Bearer dummy_token"}
    mock_runs = [
        {"id": "run_1", "status": "completed", "started_at": 1000, "source": "SimplifyJobs"},
        {"id": "run_2", "status": "failed", "started_at": 2000, "source": "SimplifyJobs"}
    ]
    with patch("app.jobs.router.get_recent_ingestion_runs", new_callable=AsyncMock) as mock_get_recent:
        mock_get_recent.return_value = mock_runs
        
        response = client.get("/api/pipeline/runs?limit=10", headers=headers)
        assert response.status_code == 200
        assert len(response.json()) == 2
        assert response.json()[0]["id"] == "run_1"

