import pytest
from unittest.mock import patch, AsyncMock, MagicMock
from fastapi.testclient import TestClient
from app.main import app
from app.utils.security import verify_token
from app.company.service import company_intel_service
from app.schemas.company import CompanyFactEnrichment

client = TestClient(app)

@pytest.fixture(autouse=True)
def override_verify_token():
    app.dependency_overrides[verify_token] = lambda: {"sub": "user_test123"}
    yield
    app.dependency_overrides.clear()

class MockChoice:
    def __init__(self, content):
        self.message = MagicMock(content=content)

class MockResponse:
    def __init__(self, content):
        self.choices = [MockChoice(content)]
        self.usage = MagicMock(total_tokens=150)

# 1. Test company service enrichment logic
@pytest.mark.anyio
@patch("app.company.service.call_convex", new_callable=AsyncMock)
@patch("app.utils.ai_gateway.ai_gateway.completion")
async def test_enrich_company_success(mock_ai, mock_call_convex):
    # Setup mock Convex return values
    company_id = "company_123"
    company_record = {"_id": company_id, "name": "Google", "website": "https://google.com"}
    
    jobs_and_intel = [
        {
            "job": {
                "_id": "job_1",
                "active": True,
                "title": "Software Engineer Intern",
                "location": "Mountain View, CA",
                "datePosted": 1000,
                "experienceLevel": "intern",
                "employmentType": "internship"
            },
            "intelligence": {
                "requiredSkills": [{"name": "Python", "category": "Languages"}],
                "preferredSkills": [],
                "educationRequirements": {"degreeRequired": "bachelors"},
                "experienceRequirements": {"minYears": 0}
            }
        },
        {
            "job": {
                "_id": "job_2",
                "active": True,
                "title": "Machine Learning Engineer",
                "location": "Mountain View, CA",
                "datePosted": 2000,
                "experienceLevel": "entry"
            },
            "intelligence": {
                "requiredSkills": [{"name": "PyTorch", "category": "AI/ML"}],
                "preferredSkills": [],
                "educationRequirements": {"degreeRequired": "masters"},
                "experienceRequirements": {"minYears": 1}
            }
        }
    ]
    
    # Simple dispatcher for multiple mocked Convex paths
    def mock_convex_dispatcher(endpoint_type, path, args):
        if path == "companies:get":
            return company_record
        if path == "company_intelligence:getCompanyJobsAndIntel":
            return jobs_and_intel
        if path == "company_intelligence:upsert":
            return "intel_123"
        return None
        
    mock_call_convex.side_effect = mock_convex_dispatcher
    
    # Mock AI response
    fact_enrichment = CompanyFactEnrichment(
        canonicalName="Google Inc.",
        aliases=["Google", "Alphabet"],
        officialWebsite="https://google.com",
        careersWebsite="https://google.com/careers",
        logo="https://google.com/logo.png",
        headquarters="Mountain View, CA",
        officeLocations=["Mountain View, CA", "New York, NY"],
        industry="Technology",
        subIndustry="Internet Services",
        companySize="10000+",
        foundedYear=1998,
        publicPrivateStatus="public",
        stockTicker="GOOGL",
        fundingStage=None,
        description="Search engine company.",
        productsServices=["Search", "Android", "Cloud"],
        businessDomains=["Advertising", "Cloud computing"],
        interviewStages=["Phone Screen", "Coding Loop", "Onsite"],
        interviewFormat="Virtual Onsite",
        commonTechnicalTopics=["Algorithms", "System Design"],
        behavioralFocus=["Googlyness"],
        codingExpectations="Leetcode medium",
        systemDesignExpectations="Scale out architecture",
        estimatedInterviewDifficulty="hard"
    )
    
    mock_ai.return_value = MockResponse(fact_enrichment.model_dump_json())
    
    # Run the enrichment
    result = await company_intel_service.enrich_company(company_id)
    
    assert result["canonicalName"] == "Google Inc."
    assert result["activeOpenings"] == 2
    assert result["remoteHiring"] is False
    assert result["internshipHiring"] is True
    assert result["newGradHiring"] is True
    
    # Verify analytics calculations
    analytics = result["analytics"]
    assert analytics["internshipFriendliness"]["score"] == 90.0
    assert analytics["newGradFriendliness"]["score"] == 85.0
    assert analytics["aiHiringScore"]["score"] > 0
    assert analytics["engineeringHiringScore"]["score"] > 0

# 2. Test Router endpoints
def test_list_companies():
    headers = {"Authorization": "Bearer dummy_token"}
    mock_companies = [
        {"company": {"name": "Google"}, "intelligence": {"canonicalName": "Google Inc."}}
    ]
    with patch("app.company.router.query_supabase", new_callable=AsyncMock) as mock_qs:
        mock_qs.return_value = mock_companies
        
        response = client.get("/api/companies", headers=headers)
        assert response.status_code == 200
        assert len(response.json()) == 1
        assert response.json()[0]["company"]["name"] == "Google"

def test_get_company_details():
    headers = {"Authorization": "Bearer dummy_token"}
    
    async def mock_query(table, params=None):
        if table == "company_registry":
            return [{"company": {"name": "Google"}}]
        return []

    with patch("app.company.router.query_supabase", new_callable=AsyncMock) as mock_qs:
        mock_qs.side_effect = mock_query
        
        response = client.get("/api/companies/company_123", headers=headers)
        assert response.status_code == 200
        assert response.json()["company"]["name"] == "Google"

def test_ingest_company():
    headers = {"Authorization": "Bearer dummy_token"}
    with patch("app.company.router.call_convex", new_callable=AsyncMock) as mock_cc:
        mock_cc.return_value = "company_123"
        
        # We patch enrich_company to avoid actual call during the ingestion test
        with patch("app.company.service.company_intel_service.enrich_company", new_callable=AsyncMock) as mock_enrich:
            response = client.post(
                "/api/companies/ingest",
                json={
                    "name": "Google",
                    "website": "https://google.com",
                    "industry": "Technology"
                },
                headers=headers
            )
            assert response.status_code == 200
            assert response.json()["status"] == "success"
            assert response.json()["companyId"] == "company_123"
