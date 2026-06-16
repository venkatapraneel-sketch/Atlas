import pytest
from app.jobs.company import canonicalize_company_name, make_company_slug
from app.jobs.normalize import normalize_title, make_title_slug, normalize_location, normalize_salary, detect_ats_platform
from app.jobs.dedupe import generate_signature, evaluate_duplicate

def test_company_canonicalization():
    assert canonicalize_company_name("Google LLC") == "google"
    assert canonicalize_company_name("Google Inc.") == "google"
    assert canonicalize_company_name("GOOGLE") == "google"
    assert make_company_slug("Google, Inc.") == "google"

def test_title_normalization():
    assert normalize_title("Software Engineer (Remote)") == "Software Engineer"
    assert normalize_title("Software Engineer [Hybrid]") == "Software Engineer"
    assert make_title_slug("Software Engineer - Backend") == "softwareengineerbackend"
    assert make_title_slug("Backend Software Engineer (L3)") == "softwareengineerbackend"
    assert make_title_slug("Junior Backend Developer") == "softwareengineerbackend"

def test_location_normalization():
    loc, status = normalize_location("San Francisco, CA (Hybrid)")
    assert loc == "San Francisco, CA"
    assert status == "hybrid"
    
    loc, status = normalize_location("Austin, Texas")
    assert loc == "Austin, TX"
    assert status == "onsite"
    
    loc, status = normalize_location("Remote, US")
    assert loc == "Remote"
    assert status == "remote"

def test_salary_normalization():
    sal = normalize_salary("$40 - $60 / hr")
    assert sal is not None
    assert sal["min"] == 40.0
    assert sal["max"] == 60.0
    assert sal["interval"] == "hourly"
    
    sal = normalize_salary("$120,000 / year")
    assert sal is not None
    assert sal["min"] == 120000.0
    assert sal["max"] == 120000.0
    assert sal["interval"] == "yearly"

def test_ats_detection():
    platform, slug, confidence = detect_ats_platform("https://boards.greenhouse.io/figma/jobs/40192?utm_source=simplify")
    assert platform == "greenhouse"
    assert slug == "figma"
    assert confidence == 1.0
    
    platform, slug, confidence = detect_ats_platform("https://jobs.lever.co/stripe/1234")
    assert platform == "lever"
    assert slug == "stripe"
    assert confidence == 1.0

def test_ats_description_scraping():
    from app.jobs.normalize import fetch_ats_description_sync
    # Fallback checks
    assert fetch_ats_description_sync("") == "Description available on company application page."
    assert fetch_ats_description_sync("https://google.com") == "Description available on company application page."
    
    # Lever mock/test (expired/invalid endpoint should return fallback)
    assert fetch_ats_description_sync("https://jobs.lever.co/stripe/invalid-id-here") == "Description available on company application page."

