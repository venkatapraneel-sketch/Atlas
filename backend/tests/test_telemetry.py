import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.utils.security import verify_token
from app.matching_engine import telemetry


client = TestClient(app)

@pytest.fixture(autouse=True)
def override_verify_token():
    app.dependency_overrides[verify_token] = lambda: {"sub": "user_test123"}
    yield
    app.dependency_overrides.clear()


def test_pipeline_metrics_increment():
    headers = {"Authorization": "Bearer dummy_token"}
    
    # Get initial metrics
    resp = client.get("/api/matching/pipeline-metrics", headers=headers)
    assert resp.status_code == 200
    initial_data = resp.json()
    initial_extractions = initial_data.get("job_extractions_total", 0)

    # Trigger a telemetry record
    telemetry.record_job_extraction(
        job_id="job_test_123",
        escalated=False,
        llm_failed=False,
        low_conf_fields=[],
        duration_ms=10.0
    )

    # Get updated metrics
    resp2 = client.get("/api/matching/pipeline-metrics", headers=headers)
    assert resp2.status_code == 200
    updated_data = resp2.json()
    updated_extractions = updated_data.get("job_extractions_total", 0)

    assert updated_extractions == initial_extractions + 1