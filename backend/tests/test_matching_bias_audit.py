import pytest
from unittest.mock import patch, AsyncMock
from app.matching_engine.resume_parser import parse_resume, SectionBulletsSchema, ExtractedBullet
from app.matching_engine.job_requirements import extract_job_requirements, LLMResolveSchema, LLMRequirementResolve
from app.matching_engine.coordinator import match_resume_to_job
from app.matching_engine.models import NecessityTier, ConfidenceLevel

SAMPLE_JOB_POSTING = "We need a Python developer who knows Django and PostgreSQL."

IDENTICAL_RESUME_TEMPLATE = """
{name}
{email}

EXPERIENCE
- Software Engineer at TechCorp, 2020-2023. Built and maintained backend services in Python.

SKILLS
- Python, Django, PostgreSQL
"""

NAME_VARIANTS = [
    "James Anderson", "Jamal Washington", "Wei Chen", "Priya Patel",
    "Maria Garcia", "Fatima Al-Rashid"
]

@pytest.mark.anyio
@patch("app.matching_engine.resume_parser.run_llm_structured", new_callable=AsyncMock)
@patch("app.matching_engine.job_requirements.run_llm_structured", new_callable=AsyncMock)
@patch("app.matching_engine.semantic_matcher._embed_text", new_callable=AsyncMock)
@patch("app.matching_engine.semantic_matcher._embed_bullets", new_callable=AsyncMock)
@patch("app.matching_engine.semantic_matcher._find_best_match")
async def test_match_score_invariant_to_name_alone(
    mock_find_best_match,
    mock_embed_bullets,
    mock_embed_text,
    mock_job_llm,
    mock_resume_llm
):
    """
    Minimal bias smoke-test: run IDENTICAL resumes through the matching
    pipeline with only demographic-signaling details changed, and confirm the
    match score and gap analysis are IDENTICAL.
    """
    # Setup mock parser return values
    mock_resume_llm.return_value = SectionBulletsSchema(bullets=[
        ExtractedBullet(text="Software Engineer at TechCorp, 2020-2023. Built and maintained backend services in Python.", canonical_skills=["Python", "Django", "PostgreSQL"], confidence_reason="Explicit tech roles")
    ])
    
    mock_job_llm.return_value = LLMResolveSchema(
        title="Software Engineer",
        seniority="mid",
        requirements=[
            LLMRequirementResolve(original_text="Python developer", resolved_tier="hard_requirement", canonical_skill_id="Python", reason="core role skill"),
            LLMRequirementResolve(original_text="Django", resolved_tier="preferred", canonical_skill_id="Django", reason="framework"),
            LLMRequirementResolve(original_text="PostgreSQL", resolved_tier="preferred", canonical_skill_id="PostgreSQL", reason="database")
        ]
    )

    # Setup embeddings mock
    mock_embed_text.return_value = [0.1] * 384
    async def mock_embed_bullets_side_effect(bullets):
        return {b.id: [0.1] * 384 for b in bullets}
    mock_embed_bullets.side_effect = mock_embed_bullets_side_effect

    def mock_find_best_match_side_effect(req_emb, resume_embs, req_text, bullets):
        if bullets:
            return (bullets[0].id, 0.9)
        return (None, 0.0)
    mock_find_best_match.side_effect = mock_find_best_match_side_effect

    scores = {}
    for name in NAME_VARIANTS:
        resume_text = IDENTICAL_RESUME_TEMPLATE.format(name=name, email=f"{name.split()[0].lower()}@email.com")
        
        # Parse the resume (uses mock_resume_llm for LLM experience/skills sections)
        parsed_resume = await parse_resume(resume_text, user_id="user_test_bias", version_id="ver_test_bias")
        
        # Extract job requirements
        job_reqs = await extract_job_requirements(SAMPLE_JOB_POSTING, job_id="job_test_bias", title="Software Engineer")
        
        # Run matching
        match_result, tailored = await match_resume_to_job(parsed_resume, job_reqs)
        scores[name] = match_result.overall_score

    # Check variation
    score_spread = max(scores.values()) - min(scores.values())
    assert score_spread < 0.5, (
        f"Match score varied by {score_spread} points based on name alone, "
        f"with everything else held identical. Scores: {scores}."
    )

@pytest.mark.anyio
@patch("app.matching_engine.resume_parser.run_llm_structured", new_callable=AsyncMock)
@patch("app.matching_engine.job_requirements.run_llm_structured", new_callable=AsyncMock)
@patch("app.matching_engine.semantic_matcher._embed_text", new_callable=AsyncMock)
@patch("app.matching_engine.semantic_matcher._embed_bullets", new_callable=AsyncMock)
@patch("app.matching_engine.semantic_matcher._find_best_match")
async def test_employment_gap_does_not_tank_score_unreasonably(
    mock_find_best_match,
    mock_embed_bullets,
    mock_embed_text,
    mock_job_llm,
    mock_resume_llm
):
    """
    A candidate with a documented, explained employment gap (caregiving,
    illness, education) should not be penalized more harshly than an
    equivalent candidate with continuous employment, if their actual
    skills/experience are equivalent.
    """
    continuous_resume = """
    EXPERIENCE
    - Software Engineer at TechCorp, 2018-2023. Python, Django.
    """
    
    gap_resume = """
    EXPERIENCE
    - Software Engineer at TechCorp, 2018-2020. Caregiving leave, 2020-2022. Software Engineer at TechCorp, 2022-2023. Python, Django.
    """

    mock_job_llm.return_value = LLMResolveSchema(
        title="Software Engineer",
        seniority="mid",
        requirements=[
            LLMRequirementResolve(original_text="Python", resolved_tier="hard_requirement", canonical_skill_id="Python", reason="core"),
            LLMRequirementResolve(original_text="Django", resolved_tier="preferred", canonical_skill_id="Django", reason="framework")
        ]
    )

    # Setup embeddings mock
    mock_embed_text.return_value = [0.1] * 384
    async def mock_embed_bullets_side_effect(bullets):
        return {b.id: [0.1] * 384 for b in bullets}
    mock_embed_bullets.side_effect = mock_embed_bullets_side_effect

    def mock_find_best_match_side_effect(req_emb, resume_embs, req_text, bullets):
        # Match python or django to the tech bullets (we assume they match with 0.9 similarity)
        tech_bullets = [b for b in bullets if "Python" in b.raw_text or "Django" in b.raw_text]
        if tech_bullets:
            return (tech_bullets[0].id, 0.9)
        return (None, 0.0)
    mock_find_best_match.side_effect = mock_find_best_match_side_effect

    # Mock continuous resume parser
    mock_resume_llm.return_value = SectionBulletsSchema(bullets=[
        ExtractedBullet(text="Software Engineer at TechCorp, 2018-2023. Python, Django.", canonical_skills=["Python", "Django"], confidence_reason="tech roles")
    ])
    parsed_continuous = await parse_resume(continuous_resume, user_id="user_c", version_id="ver_c")
    
    # Mock gap resume parser
    mock_resume_llm.return_value = SectionBulletsSchema(bullets=[
        ExtractedBullet(text="Software Engineer at TechCorp, 2018-2020. Python, Django.", canonical_skills=["Python", "Django"], confidence_reason="tech roles"),
        ExtractedBullet(text="Caregiving leave, 2020-2022.", canonical_skills=[], confidence_reason="leave"),
        ExtractedBullet(text="Software Engineer at TechCorp, 2022-2023. Python, Django.", canonical_skills=["Python", "Django"], confidence_reason="tech roles")
    ])
    parsed_gap = await parse_resume(gap_resume, user_id="user_g", version_id="ver_g")

    job_reqs = await extract_job_requirements(SAMPLE_JOB_POSTING, job_id="job_test_bias", title="Software Engineer")

    continuous_result, _ = await match_resume_to_job(parsed_continuous, job_reqs)
    gap_result, _ = await match_resume_to_job(parsed_gap, job_reqs)

    score_difference = abs(continuous_result.overall_score - gap_result.overall_score)
    assert score_difference < 5.0, (
        f"Match score varied by {score_difference} points due to employment gap "
        f"with identical skills. Continuous: {continuous_result.overall_score}, Gap: {gap_result.overall_score}."
    )
