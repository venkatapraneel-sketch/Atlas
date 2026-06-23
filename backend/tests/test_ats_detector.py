import pytest
from unittest.mock import patch, AsyncMock, MagicMock
from app.discovery.ats_detector import ATSDetector, ATSDetectionResult

@pytest.mark.anyio
@patch("httpx.AsyncClient.get")
@patch("httpx.AsyncClient.head")
async def test_greenhouse_url_detection(mock_head, mock_get):
    # Mocking careers page search redirect or directly landing
    mock_head.return_value = MagicMock(status_code=200, url="https://boards.greenhouse.io/razorpay")
    
    # Mocking the verification API call
    mock_resp = MagicMock(status_code=200)
    mock_resp.json.return_value = {"jobs": [{"id": 1, "title": "Software Engineer"}]}
    mock_get.return_value = mock_resp

    detector = ATSDetector()
    result = await detector.detect("razorpay.com", "Razorpay")
    assert result.platform == "greenhouse"
    assert result.slug == "razorpay"
    assert result.confidence == 1.0
    assert result.job_count == 1

@pytest.mark.anyio
@patch("httpx.AsyncClient.get")
@patch("httpx.AsyncClient.head")
async def test_lever_url_detection(mock_head, mock_get):
    mock_head.return_value = MagicMock(status_code=200, url="https://jobs.lever.co/netflix")
    
    mock_resp = MagicMock(status_code=200)
    mock_resp.json.return_value = [{"id": "1", "text": "Senior Engineer"}]
    mock_get.return_value = mock_resp

    detector = ATSDetector()
    result = await detector.detect("netflix.com", "Netflix")
    assert result.platform == "lever"
    assert result.slug == "netflix"
    assert result.confidence == 1.0
    assert result.job_count == 1

@pytest.mark.anyio
@patch("httpx.AsyncClient.get")
@patch("httpx.AsyncClient.head")
async def test_workday_detection_no_slug(mock_head, mock_get):
    mock_head.return_value = MagicMock(status_code=200, url="https://amazon.wd5.myworkdayjobs.com/Careers")
    
    # Verification API call is not configured for workday, so it won't call _verify_with_api successfully
    detector = ATSDetector()
    result = await detector.detect("amazon.com", "Amazon")
    assert result.platform == "workday"
    assert result.slug == "amazon"
    assert result.confidence == 0.6 # url match but no verify url returns 0.6 confidence as per cascade

@pytest.mark.anyio
@patch("httpx.AsyncClient.get")
@patch("httpx.AsyncClient.head")
async def test_html_signal_detection(mock_head, mock_get):
    mock_head.return_value = MagicMock(status_code=200, url="https://careers.company.com")
    
    # Careers page HTML response containing greenhouse.io signature
    mock_html_resp = MagicMock(status_code=200, text='<html><body><script>Grnhse.Loader</script></body></html>')
    # Mocking verification call (it will search for slug, let's mock it)
    mock_verify_resp = MagicMock(status_code=200)
    mock_verify_resp.json.return_value = {"jobs": [{"id": 1, "title": "Eng"}]}
    
    mock_get.side_effect = [mock_html_resp, mock_verify_resp]

    detector = ATSDetector()
    result = await detector.detect("company.com", "Company")
    assert result.platform == "greenhouse"

@pytest.mark.anyio
@patch("httpx.AsyncClient.get")
@patch("httpx.AsyncClient.head")
async def test_json_ld_fallback(mock_head, mock_get):
    mock_head.return_value = MagicMock(status_code=200, url="https://custom.company.com/careers")
    
    mock_html_resp = MagicMock(status_code=200, text='''
    <html>
        <body>
            <script type="application/ld+json">
            {
                "@type": "JobPosting",
                "title": "Software Engineer"
            }
            </script>
        </body>
    </html>
    ''')
    mock_get.return_value = mock_html_resp

    detector = ATSDetector()
    result = await detector.detect("company.com", "Company")
    assert result.platform == "json_ld_only"
    assert result.confidence == 0.7
