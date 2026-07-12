"""
§13 Connector Test Matrix — COMPANY DATA2 spec.
Tests the interface contract for all registered connectors.
Every connector must:
  1. Have required class attributes
  2. Return a valid ConnectorHealthReport from health()
  3. Never raise from discover_jobs() — always return a list
  4. Return RawJob instances with required fields set
  5. Return a valid normalized dict from normalize()
  6. Not have TERMS_RESTRICTED compliance
"""

import pytest
import asyncio
import time
from unittest.mock import patch, AsyncMock, MagicMock
from typing import List

from app.connectors.base import (
    ATSConnector,
    RawJob,
    ConnectorHealthReport,
    ConnectorCapability,
    ComplianceClassification,
)
from app.connectors.greenhouse.connector import GreenhouseConnector
from app.connectors.lever.connector import LeverConnector
from app.connectors.ashby.connector import AshbyConnector
from app.connectors.freshteam.connector import FreshteamConnector
from app.connectors.darwinbox.connector import DarwinboxConnector
from app.connectors.workday.connector import WorkdayConnector
from app.connectors.successfactors.connector import SuccessFactorsConnector
from app.connectors.smartrecruiters.connector import SmartRecruitersConnector
from app.connectors.public_apis.connector import PublicApisConnector
from app.connectors.adzuna.connector import AdzunaConnector
from app.connectors.my_careers_future.connector import MyCareersFutureConnector
from app.connectors.bundesagentur.connector import BundesagenturConnector
from app.connectors.google_careers.connector import GoogleCareersConnector
from app.connectors.json_ld_scraper.connector import JsonLdScraperConnector


# ---------------------------------------------------------------------------
# Helper: build a minimal valid RawJob for testing normalize()
# ---------------------------------------------------------------------------

def _make_raw_job(connector_name: str) -> RawJob:
    return RawJob(
        external_id=f"{connector_name}_test_001",
        title="Software Engineer",
        company_name="Test Corp",
        url="https://example.com/job/1",
        locations=["San Francisco, CA"],
        description="We are looking for a talented software engineer.",
        date_posted=int(time.time()),
        ats_source=connector_name,
        ats_company_slug="testcorp",
        employment_type="full-time",
        experience_level="mid",
        sponsors_visa=None,
        salary_min=None,
        salary_max=None,
        salary_currency=None,
        remote_status="onsite",
        country="USA",
    )


# ---------------------------------------------------------------------------
# Parametrized connector instances
# ---------------------------------------------------------------------------

ALL_CONNECTORS: List[ATSConnector] = [
    GreenhouseConnector(),
    LeverConnector(),
    AshbyConnector(),
    FreshteamConnector(),
    DarwinboxConnector(),
    WorkdayConnector(),
    SuccessFactorsConnector(),
    SmartRecruitersConnector(),
    PublicApisConnector(),
    AdzunaConnector(),
    MyCareersFutureConnector(),
    BundesagenturConnector(),
    GoogleCareersConnector(),
    JsonLdScraperConnector(),
]

CONNECTOR_IDS = [c.__class__.__name__ for c in ALL_CONNECTORS]


# ---------------------------------------------------------------------------
# Test 1: Required class attributes
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("connector", ALL_CONNECTORS, ids=CONNECTOR_IDS)
def test_has_required_class_attributes(connector):
    assert hasattr(connector, "connector_name"), f"{connector.__class__.__name__} missing connector_name"
    assert isinstance(connector.connector_name, str) and connector.connector_name, "connector_name must be non-empty str"
    assert hasattr(connector, "connector_version"), f"{connector.__class__.__name__} missing connector_version"
    assert hasattr(connector, "capabilities"), f"{connector.__class__.__name__} missing capabilities"
    assert isinstance(connector.capabilities, list), "capabilities must be a list"
    assert hasattr(connector, "compliance"), f"{connector.__class__.__name__} missing compliance"
    assert hasattr(connector, "rate_limit_per_second"), f"{connector.__class__.__name__} missing rate_limit_per_second"
    assert hasattr(connector, "supports_regions"), f"{connector.__class__.__name__} missing supports_regions"


# ---------------------------------------------------------------------------
# Test 2: Compliance not TERMS_RESTRICTED
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("connector", ALL_CONNECTORS, ids=CONNECTOR_IDS)
def test_compliance_not_terms_restricted(connector):
    assert connector.compliance != ComplianceClassification.TERMS_RESTRICTED, (
        f"{connector.__class__.__name__} is TERMS_RESTRICTED — must not be deployed"
    )


# ---------------------------------------------------------------------------
# Test 3: discover_jobs never raises (mocked HTTP)
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
@pytest.mark.parametrize("connector", ALL_CONNECTORS, ids=CONNECTOR_IDS)
async def test_discover_jobs_never_raises(connector):
    """discover_jobs must always return a list — never raise."""
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {}
    mock_resp.text = ""

    # Patch httpx at transport level so all HTTP calls are blocked
    with patch("httpx.AsyncClient.get", new_callable=AsyncMock, return_value=mock_resp), \
         patch("httpx.AsyncClient.post", new_callable=AsyncMock, return_value=mock_resp), \
         patch("httpx.AsyncClient.head", new_callable=AsyncMock, return_value=mock_resp):
        try:
            result = await connector.discover_jobs(
                "this_slug_does_not_exist_99999",
                since_timestamp=None
            )
            assert isinstance(result, list), (
                f"{connector.__class__.__name__}.discover_jobs must return list, got {type(result)}"
            )
        except Exception as e:
            pytest.fail(
                f"{connector.__class__.__name__}.discover_jobs raised an exception: {e}"
            )


# ---------------------------------------------------------------------------
# Test 4: discover_companies returns a list
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
@pytest.mark.parametrize("connector", ALL_CONNECTORS, ids=CONNECTOR_IDS)
async def test_discover_companies_returns_list(connector):
    result = await connector.discover_companies()
    assert isinstance(result, list), (
        f"{connector.__class__.__name__}.discover_companies must return list"
    )
    for item in result:
        assert isinstance(item, dict), "Each company entry must be a dict"
        assert "ats_platform" in item, "Company dict must have ats_platform key"


# ---------------------------------------------------------------------------
# Test 5: normalize() returns valid dict with required keys
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("connector", ALL_CONNECTORS, ids=CONNECTOR_IDS)
def test_normalize_returns_valid_dict(connector):
    raw = _make_raw_job(connector.connector_name)
    result = connector.normalize(raw)

    assert isinstance(result, dict), f"{connector.__class__.__name__}.normalize must return dict"
    required_keys = ["externalId", "source", "title", "company", "url", "active"]
    for key in required_keys:
        assert key in result, f"{connector.__class__.__name__}.normalize missing key: {key}"
    assert result["title"] == "Software Engineer"
    assert isinstance(result["active"], bool)
    assert result["url"] == "https://example.com/job/1"


# ---------------------------------------------------------------------------
# Test 6: supports_incremental_sync returns bool
# ---------------------------------------------------------------------------

@pytest.mark.parametrize("connector", ALL_CONNECTORS, ids=CONNECTOR_IDS)
def test_supports_incremental_sync_returns_bool(connector):
    result = connector.supports_incremental_sync()
    assert isinstance(result, bool), (
        f"{connector.__class__.__name__}.supports_incremental_sync must return bool"
    )


# ---------------------------------------------------------------------------
# Test 7: health() returns ConnectorHealthReport (mocked network)
# ---------------------------------------------------------------------------

@pytest.mark.asyncio
@pytest.mark.parametrize("connector", ALL_CONNECTORS, ids=CONNECTOR_IDS)
async def test_health_returns_report(connector):
    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {"jobs": [{"id": 1, "title": "Test"}]}
    mock_resp.text = '{"jobs": []}'

    with patch("httpx.AsyncClient.get", new_callable=AsyncMock, return_value=mock_resp), \
         patch("httpx.AsyncClient.post", new_callable=AsyncMock, return_value=mock_resp), \
         patch("httpx.AsyncClient.head", new_callable=AsyncMock, return_value=mock_resp):
        try:
            report = await connector.health()
            assert isinstance(report, ConnectorHealthReport), (
                f"{connector.__class__.__name__}.health must return ConnectorHealthReport"
            )
            assert report.status in ("healthy", "degraded", "dead"), (
                f"status must be healthy|degraded|dead, got {report.status}"
            )
            assert isinstance(report.avg_response_ms, (int, float))
            assert isinstance(report.last_check, float)
        except Exception as e:
            pytest.fail(f"{connector.__class__.__name__}.health() raised: {e}")


# ---------------------------------------------------------------------------
# Test 8: connector instantiated from registry returns correct class
# ---------------------------------------------------------------------------

def test_registry_returns_all_connectors():
    from app.connectors.registry import get_connector, CONNECTOR_CLASSES

    expected_platforms = [
        "greenhouse", "lever", "ashby", "workday", "successfactors",
        "darwinbox", "smartrecruiters", "public_apis", "adzuna",
        "my_careers_future", "bundesagentur", "google_careers", "json_ld",
        "custom", "custom_api", "custom_rss", "custom_json",
    ]

    for platform in expected_platforms:
        connector = get_connector(platform)
        assert connector is not None, f"get_connector('{platform}') returned None"
        assert isinstance(connector, ATSConnector), (
            f"get_connector('{platform}') must return ATSConnector subclass"
        )


# ---------------------------------------------------------------------------
# Test 9: Extension router — contribute endpoint (mocked Supabase)
# ---------------------------------------------------------------------------

@pytest.fixture
def client():
    from fastapi.testclient import TestClient
    from app.main import app
    from app.utils.security import verify_token
    app.dependency_overrides[verify_token] = lambda: {"sub": "user_test_ext"}
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_extension_contribute_quality_rejection(client):
    """Short title should be rejected with 422."""
    resp = client.post("/api/extension/contribute", json={
        "title": "X",
        "url": "https://linkedin.com/jobs/1",
        "source_platform": "linkedin",
        "page_url": "https://linkedin.com/jobs/1",
        "captured_at": time.time(),
    })
    # 422 from either pydantic validator or quality check
    assert resp.status_code in (422,), f"Expected 422, got {resp.status_code}: {resp.text}"


def test_extension_contribute_invalid_url(client):
    """Non-http URL should be rejected."""
    resp = client.post("/api/extension/contribute", json={
        "title": "Software Engineer Internship",
        "url": "not-a-url",
        "source_platform": "linkedin",
        "page_url": "https://linkedin.com",
        "captured_at": time.time(),
    })
    assert resp.status_code == 422


@patch("app.routers.extension._get_user_contribution_count", new_callable=AsyncMock, return_value=0)
@patch("app.routers.extension._check_url_exists", new_callable=AsyncMock, return_value=False)
@patch("app.utils.supabase.insert_supabase", new_callable=AsyncMock, return_value=[])
def test_extension_contribute_success(mock_insert, mock_exists, mock_count, client):
    """Valid contribution returns queued status."""
    resp = client.post("/api/extension/contribute", json={
        "title": "Software Engineer Internship",
        "url": "https://careers.google.com/jobs/results/12345",
        "company_name": "Google",
        "description": "We are looking for a passionate software engineering intern to join our team. You will work on real projects.",
        "source_platform": "company_page",
        "page_url": "https://careers.google.com",
        "captured_at": time.time(),
    })
    assert resp.status_code == 200, f"Expected 200, got {resp.status_code}: {resp.text}"
    data = resp.json()
    assert data["status"] == "queued"
    assert "contribution_id" in data
    assert isinstance(data["credits_awarded"], int)
    assert isinstance(data["duplicate"], bool)


def test_extension_stats_requires_auth():
    """Without the dependency override, stats should reject unauthenticated."""
    from fastapi.testclient import TestClient
    from app.main import app
    raw_client = TestClient(app, raise_server_exceptions=False)
    resp = raw_client.get("/api/extension/contributions/stats")
    assert resp.status_code in (401, 403, 422)
