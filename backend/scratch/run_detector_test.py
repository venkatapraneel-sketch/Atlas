import sys
import asyncio
from unittest.mock import patch, MagicMock

sys.path.append(r"c:\Users\Navat\Downloads\ATLAS-Jobs-main\backend")

from app.discovery.ats_detector import ATSDetector

async def test_greenhouse():
    with patch("httpx.AsyncClient.get") as mock_get, \
         patch("httpx.AsyncClient.head") as mock_head:
         
        mock_head.return_value = MagicMock(status_code=200, url="https://boards.greenhouse.io/razorpay")
        
        mock_resp = MagicMock(status_code=200)
        mock_resp.json.return_value = {"jobs": [{"id": 1, "title": "Software Engineer"}]}
        mock_get.return_value = mock_resp

        detector = ATSDetector()
        result = await detector.detect("razorpay.com", "Razorpay")
        print("Platform:", result.platform)
        print("Slug:", result.slug)
        print("Confidence:", result.confidence)
        print("Job count:", result.job_count)
        assert result.platform == "greenhouse"
        assert result.slug == "razorpay"
        assert result.confidence == 1.0

if __name__ == "__main__":
    asyncio.run(test_greenhouse())
