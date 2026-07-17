import asyncio
import pytest
from unittest.mock import AsyncMock, patch


@pytest.mark.asyncio
async def test_concurrent_identical_requests_only_call_llm_once():
    """Fire 10 concurrent requests with IDENTICAL raw_text (same hash).
    If the dedup lock works, the underlying LLM call should fire exactly
    ONCE, and all 10 callers should receive the same result."""
    from app.matching_engine.job_requirements import extract_job_requirements

    call_count = 0

    async def fake_extract(raw_text, job_id, title="", location="", company_name=""):
        nonlocal call_count
        call_count += 1
        await asyncio.sleep(0.2)  # simulate real LLM latency, forcing overlap
        # Import the model to return a valid object
        from app.matching_engine.models import JobRequirements, ConfidenceScore, ConfidenceLevel
        return JobRequirements(
            job_id=job_id,
            title="Engineer",
            title_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h"),
            seniority="mid",
            seniority_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h"),
            requirements=[],
            location=location,
            raw_text_hash="hash"
        )

    # Patch the internal _run_extract_job_requirements function which is wrapped by extract_job_requirements
    with patch("app.matching_engine.job_requirements._run_extract_job_requirements", side_effect=fake_extract):
        identical_text = "Senior Engineer role requiring 5+ years Python."
        results = await asyncio.gather(*[
            extract_job_requirements(identical_text, f"job_{i}") for i in range(10)
        ])

    assert call_count == 1, (
        f"Expected exactly 1 real extraction call for 10 concurrent identical "
        f"requests, but got {call_count} — the dedup lock is not preventing "
        f"redundant LLM calls under real concurrency."
    )