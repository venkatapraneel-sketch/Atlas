import pytest
import asyncio
from unittest.mock import patch, AsyncMock, MagicMock
from fastapi.testclient import TestClient
from app.main import app
from app.utils.security import verify_token

client = TestClient(app)

@pytest.fixture(autouse=True)
def override_verify_token():
    app.dependency_overrides[verify_token] = lambda: {"sub": "user_test123"}
    yield
    app.dependency_overrides.clear()

@pytest.fixture
def mock_download():
    # Mock httpx.AsyncClient.get to return a mock HTTP response
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.content = b"Mock PDF/DOCX content bytes"
    
    # Async mock for get
    async_mock_get = AsyncMock(return_value=mock_resp)
    
    with patch("httpx.AsyncClient.get", async_mock_get):
        yield async_mock_get

def test_test6_unsupported_file_format(mock_download):
    # Verify that trying to upload unsupported file format results in a validation check error
    headers = {"Authorization": "Bearer dummy_token"}
    with patch("app.resume.router.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "resumes:get": {"fileName": "resume.txt", "userId": "user_id_123"},
            "processingJobs:getLatestActiveJob": {"_id": "job_id_123"},
            "resumes:getDownloadUrl": "https://dummy-signed-storage-url.com/file",
        }.get(path)
        
        response = client.post(
            "/api/resume/process",
            json={"resumeId": "res_123", "fileStorageId": "fs_123"},
            headers=headers
        )
        assert response.status_code == 400
        assert "Unsupported file format" in response.json()["detail"]

def test_test5_scanned_pdf_heuristic(mock_download):
    # Verify that scanned PDF heuristically triggers ScannedDocumentException (returns HTTP 422 SCANNED_PDF)
    headers = {"Authorization": "Bearer dummy_token"}
    with patch("app.resume.router.call_convex", new_callable=AsyncMock) as mock_cc, \
         patch("app.resume.router.parse_document", new_callable=AsyncMock) as mock_parse:
        
        mock_cc.side_effect = lambda endpoint_type, path, args: {
            "resumes:get": {"fileName": "resume.pdf", "userId": "user_id_123"},
            "processingJobs:getLatestActiveJob": {"_id": "job_id_123"},
            "processingJobs:updateStatus": None,
            "profiles:createDraft": None,
            "resumes:getDownloadUrl": "https://dummy-signed-storage-url.com/file",
        }.get(path)
        
        # Scanned PDF returns very short parsed text or few alphanumeric characters
        mock_parse.return_value = "Scanned image text metadata."
        
        response = client.post(
            "/api/resume/process",
            json={"resumeId": "res_123", "fileStorageId": "fs_123"},
            headers=headers
        )
        assert response.status_code == 422
        assert response.json()["detail"] == "SCANNED_PDF"
