import pytest
from app.jobs.change_detector import compute_job_hash, detect_change, ChangeAction
from app.connectors.registry import get_connector
from app.connectors.base import RawJob

def test_job_hashing_is_deterministic():
    job1 = {
        "title": "Software Engineer",
        "description": "Develop cool features using React and Node.",
        "location": "Remote",
        "salary_min": 100000.0,
        "salary_max": 120000.0,
        "employment_type": "full-time",
        "experience_level": "entry",
        "requirements": ["React", "Node"]
    }
    job2 = job1.copy()
    
    hash1 = compute_job_hash(job1)
    hash2 = compute_job_hash(job2)
    
    assert hash1 == hash2
    assert len(hash1) == 16
    assert isinstance(hash1, str)

def test_change_detector_actions():
    incoming = {
        "title": "Software Engineer",
        "description": "Develop cool features using React and Node.",
        "location": "Remote",
        "salary_min": 100000.0,
        "salary_max": 120000.0,
        "employment_type": "full-time",
        "experience_level": "entry",
        "requirements": ["React", "Node"]
    }
    
    # New job
    assert detect_change(incoming, None) == ChangeAction.INSERT

    # No changes
    existing_same = incoming.copy()
    existing_same["content_hash"] = compute_job_hash(incoming)
    existing_same["active"] = True
    assert detect_change(incoming, existing_same) == ChangeAction.SKIP

    # Description change
    existing_diff_desc = existing_same.copy()
    existing_diff_desc["description"] = "Different description content."
    existing_diff_desc["content_hash"] = compute_job_hash(existing_diff_desc)
    assert detect_change(incoming, existing_diff_desc) == ChangeAction.UPDATE_DESCRIPTION

    # Salary change
    existing_diff_salary = existing_same.copy()
    existing_diff_salary["salary_max"] = 150000.0
    existing_diff_salary["content_hash"] = compute_job_hash(existing_diff_salary)
    assert detect_change(incoming, existing_diff_salary) == ChangeAction.UPDATE_SALARY

    # URL change
    existing_diff_url = existing_same.copy()
    existing_diff_url["url"] = "http://differenturl.com"
    existing_diff_url["content_hash"] = compute_job_hash(existing_diff_url)
    incoming_with_url = incoming.copy()
    incoming_with_url["url"] = "http://originalurl.com"
    assert detect_change(incoming_with_url, existing_diff_url) == ChangeAction.UPDATE_URL

def test_connector_registry_lookups():
    gh = get_connector("greenhouse")
    assert gh is not None
    assert gh.connector_id == "greenhouse"
    assert gh.supports_incremental_sync() is False

    lv = get_connector("lever")
    assert lv is not None
    assert lv.connector_id == "lever"

    ab = get_connector("ashby")
    assert ab is not None
    assert ab.connector_id == "ashby"

    wd = get_connector("workday")
    assert wd is not None
    assert wd.connector_id == "workday"

    db = get_connector("darwinbox")
    assert db is not None
    assert db.connector_id == "darwinbox"

    cust = get_connector("custom")
    assert cust is not None
    assert cust.connector_id == "custom_api"

    cust_api = get_connector("custom_api")
    assert cust_api is not None
    assert cust_api.connector_id == "custom_api"

    sr = get_connector("smartrecruiters")
    assert sr is not None
    assert sr.connector_id == "smartrecruiters"

    pa = get_connector("public_apis")
    assert pa is not None
    assert pa.connector_id == "public_apis"

    assert get_connector("invalid_platform") is None

def test_raw_job_instantiation():
    raw = RawJob(
        external_id="12345",
        title="Frontend Developer",
        company_name="Awesome Startup",
        url="http://awesome.com/jobs/12345",
        locations=["San Francisco, CA"],
        description="Great role for React experts.",
        date_posted=1718919600,
        ats_source="greenhouse",
        ats_company_slug="awesome",
        employment_type="full-time",
        experience_level="mid",
        sponsors_visa=True,
        country="USA"
    )
    
    assert raw.external_id == "12345"
    assert raw.sponsors_visa is True
    assert raw.country == "USA"
    assert raw.to_dict()["external_id"] == "12345"
