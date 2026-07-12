import pytest
import asyncio
from fastapi.testclient import TestClient
from app.main import app
from app.jobs.scheduler import control_state, validate_link
from app.utils.security import verify_token
from app.auth.admin import verify_admin_key

client = TestClient(app)

# Mock headers for API authentication bypass
MOCK_HEADERS = {
    "Authorization": "Bearer mock-token",
    "X-Admin-Key": "admin-secret-key"
}

@pytest.fixture(autouse=True)
def override_verify_token():
    app.dependency_overrides[verify_token] = lambda: {"sub": "user_test123"}
    app.dependency_overrides[verify_admin_key] = lambda: "admin-secret-key"
    yield
    app.dependency_overrides.clear()

@pytest.fixture(autouse=True)
def run_around_tests():
    # Reset control state before and after each test
    control_state.status = "idle"
    control_state.paused = False
    control_state.cancel_requested = False
    control_state.dry_run = False
    control_state.validate_only = False
    control_state.live_logs = []
    yield

def test_pipeline_status_endpoint():
    response = client.get("/api/pipeline/status", headers=MOCK_HEADERS)
    assert response.status_code == 200
    data = response.json()
    assert "status" in data
    assert data["status"] == "idle"
    assert data["paused"] is False

def test_pipeline_control_pause_resume():
    # Test Pause
    response = client.post("/api/pipeline/control", json={"action": "pause"}, headers=MOCK_HEADERS)
    assert response.status_code == 200
    assert control_state.paused is True
    
    # Test Resume
    response = client.post("/api/pipeline/control", json={"action": "resume"}, headers=MOCK_HEADERS)
    assert response.status_code == 200
    assert control_state.paused is False

def test_pipeline_control_stop():
    response = client.post("/api/pipeline/control", json={"action": "stop"}, headers=MOCK_HEADERS)
    assert response.status_code == 200
    assert control_state.cancel_requested is True
    assert control_state.status == "stopped"

def test_pipeline_control_dry_run():
    response = client.post("/api/pipeline/control", json={"action": "dry_run_on"}, headers=MOCK_HEADERS)
    assert response.status_code == 200
    assert control_state.dry_run is True

    response = client.post("/api/pipeline/control", json={"action": "dry_run_off"}, headers=MOCK_HEADERS)
    assert response.status_code == 200
    assert control_state.dry_run is False

def test_link_validation_closed_keyword():
    import httpx
    
    # Mock httpx response containing closed keywords
    class MockResponse:
        status_code = 200
        text = "This listing is closed. Thank you for your interest."
        
    class MockClient:
        async def head(self, url, **kwargs):
            return MockResponse()
        async def get(self, url, **kwargs):
            return MockResponse()
            
    is_valid = asyncio.run(validate_link(MockClient(), "mock-id", "http://example.com/expired-job"))
    # Should be detected as expired/invalid due to "is closed" keyword match
    assert is_valid is False

def test_link_validation_404():
    class MockResponse404:
        status_code = 404
        text = "Not Found"
        
    class MockClient:
        async def head(self, url, **kwargs):
            return MockResponse404()
        async def get(self, url, **kwargs):
            return MockResponse404()
            
    is_valid = asyncio.run(validate_link(MockClient(), "mock-id", "http://example.com/dead-job"))
    assert is_valid is False
