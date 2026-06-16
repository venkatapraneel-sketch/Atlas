# ATLAS Career Copilot: Testing Guide

This testing guide documents the backend, integration, and validation test suites for the ATLAS Career Copilot (Phase 5 & 6).

---

## 1. Setup & Pre-requisites

Make sure you have activated the virtual environment and installed all dependencies in the backend.

```bash
cd backend
.\venv\Scripts\activate
pip install -r requirements.txt
```

---

## 2. Running the Test Suites

### 2.1. Run All Backend Tests
Run the entire backend test suite (40 tests total) verifying all matching engines, database operations, caching, schemas, and copilot endpoints:

```bash
python -m pytest
```

### 2.2. Run Only Career Copilot Tests
Run only the tests specifically written for the Career Copilot services and endpoints:

```bash
python -m pytest tests/test_career_copilot.py
```

### 2.3. Run with Verbose Log Output
To inspect full prints or details during test runs:

```bash
python -m pytest -s -v
```

---

## 3. Test Coverage

The test suite covers:

1. **ResumeOptimizationService**: Verifies keyword density analysis, ATS score calculations, missing skills, and quantification revisions.
2. **CoverLetterService**: Verifies the cover letters are fully grounded on candidates' actual experience and targeted job responsibilities (no fabrications).
3. **InterviewService**: Verifies question generation lists (behavioral, technical, etc.) and evaluates grading logic.
4. **CareerRecommendationService**: Checks prioritizations, expected impact levels, and ROI indicators.
5. **CareerAnalyticsService**: Verifies deterministic math calculation for offer rates, response rates, and application pipelines.
6. **OpportunityRadarService**: Assesses high-matching alerts alerts based on scoring limits and salary bounds.
7. **FastAPI Route Intercepts**: Verifies endpoint response schemas, type checks, and mocked call responses.
