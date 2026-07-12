import pytest
import asyncio
from unittest.mock import patch, AsyncMock
from app.company.discovery import normalize_url, detect_ats_platform, discover_all_sources, validate_and_promote_queue

def test_normalize_url():
    assert normalize_url("https://www.google.com/careers?ref=123#test") == "google.com/careers"
    assert normalize_url("http://sub.domain.co.in/") == "sub.domain.co.in"
    assert normalize_url("") == ""

@pytest.mark.anyio
@patch("httpx.AsyncClient.get")
async def test_detect_ats_platform_greenhouse(mock_get):
    # Setup mock response containing greenhouse link
    mock_resp = AsyncMock()
    mock_resp.status_code = 200
    mock_resp.text = '<html><body><a href="https://boards.greenhouse.io/databricks">Careers Page</a></body></html>'
    mock_get.return_value = mock_resp
    
    with patch("app.discovery.ats_detector.ATSDetector._verify_with_api", new_callable=AsyncMock) as mock_verify:
        def verify_side_effect(detection, client):
            detection.confidence = 1.0
            detection.job_count = 1
            detection.detection_method = "api_verification"
            return detection
        mock_verify.side_effect = verify_side_effect
        
        platform, slug, confidence, url = await detect_ats_platform("http://databricks.com", "Databricks")
        assert platform == "greenhouse"
        assert slug == "databricks"
        assert confidence == 1.0

@pytest.mark.anyio
@patch("httpx.AsyncClient.get")
async def test_detect_ats_platform_lever(mock_get):
    mock_resp = AsyncMock()
    mock_resp.status_code = 200
    mock_resp.text = '<html><body><a href="https://jobs.lever.co/stripe">Apply Here</a></body></html>'
    mock_get.return_value = mock_resp
    
    with patch("app.discovery.ats_detector.ATSDetector._verify_with_api", new_callable=AsyncMock) as mock_verify:
        def verify_side_effect(detection, client):
            detection.confidence = 1.0
            detection.job_count = 1
            detection.detection_method = "api_verification"
            return detection
        mock_verify.side_effect = verify_side_effect
        
        platform, slug, confidence, url = await detect_ats_platform("http://stripe.com", "Stripe")
        assert platform == "lever"
        assert slug == "stripe"
        assert confidence == 1.0

@pytest.mark.anyio
async def test_discover_all_sources():
    # Patch all network calls in discovery
    with patch("app.company.discovery.discover_yc_companies") as mock_yc, \
         patch("app.company.discovery.discover_indian_vc_companies") as mock_vc, \
         patch("app.company.discovery.discover_indian_incubators") as mock_inc, \
         patch("app.company.discovery.discover_product_hunt") as mock_ph, \
         patch("app.company.discovery.discover_crunchbase") as mock_cb, \
         patch("app.company.discovery.discover_techstars_antler") as mock_ts, \
         patch("app.company.discovery.discover_startup_india_nasscom") as mock_si, \
         patch("app.company.discovery.discover_github_orgs") as mock_gh, \
         patch("app.company.discovery.discover_news_and_user_submitted") as mock_news:
         
         mock_yc.return_value = [{"canonical_name": "YC1", "website": "yc1.com", "discovery_source": "yc"}]
         mock_vc.return_value = [{"canonical_name": "VC1", "website": "vc1.com", "discovery_source": "vc"}]
         mock_inc.return_value = [{"canonical_name": "INC1", "website": "inc1.com", "discovery_source": "inc"}]
         mock_ph.return_value = []
         mock_cb.return_value = []
         mock_ts.return_value = []
         mock_si.return_value = []
         mock_gh.return_value = []
         mock_news.return_value = []
         
         candidates = await discover_all_sources()
         assert len(candidates) == 3
         assert candidates[0]["canonical_name"] == "YC1"

@pytest.mark.anyio
@patch("app.company.discovery.query_supabase")
@patch("app.company.discovery.update_supabase")
@patch("app.company.discovery.insert_supabase")
@patch("app.company.discovery.detect_ats_platform")
async def test_validate_and_promote_queue(mock_detect, mock_insert, mock_update, mock_query):
    # Mock database responses
    mock_query.side_effect = [
        # Pending entries in queue
        [{"id": "disc_123", "company_name": "TestCompany", "website": "testcompany.com", "discovery_source": "test_src"}],
        # Existing in registry checks
        [], # canonical_name
        []  # website checks (all registry)
    ]
    
    mock_detect.return_value = ("greenhouse", "testcompany", 0.9, "http://testcompany.com/careers")
    
    results = await validate_and_promote_queue()
    
    assert results["processed"] == 1
    assert results["promoted"] == 1
    assert results["failed"] == 0
    
    # Ensure Supabase updates and insertions were called
    assert mock_update.called
    assert mock_insert.called
