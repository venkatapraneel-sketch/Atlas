import pytest
from unittest.mock import patch, MagicMock, AsyncMock
from app.matching_engine.models import (
    ParsedResume,
    ResumeBullet,
    ConfidenceScore,
    ConfidenceLevel,
    JobRequirements,
    RequirementItem,
    NecessityTier,
    GapStatus,
    RequirementGap,
    MatchResult,
    TailoredBullet
)
from app.matching_engine.resume_parser import parse_resume, _detect_sections_heuristic
from app.matching_engine.job_requirements import extract_job_requirements
from app.matching_engine.semantic_matcher import _find_best_match, compute_match_score
from app.matching_engine.tailoring import _validate_no_fabrication
from app.matching_engine.coordinator import match_resume_to_job


def test_detect_sections_heuristic():
    raw_resume = """
    Navatej
    navatej@example.com
    
    EXPERIENCE
    - Software Engineer at Stripe building React dashboard, 40% latency reduction.
    
    SKILLS
    - Python, React, Postgres, Docker
    
    PROJECTS
    - Created career copilot app using Python and FastAPI.
    
    EDUCATION
    - BS in Computer Science from University of Oregon
    """
    sections = _detect_sections_heuristic(raw_resume)
    assert "experience" in sections
    assert "skills" in sections
    assert "projects" in sections
    assert "education" in sections
    assert "Stripe" in sections["experience"]
    assert "Oregon" in sections["education"]


@pytest.mark.anyio
@patch("app.matching_engine.resume_parser.run_llm_structured")
async def test_parse_resume_with_mocked_llm(mock_llm):
    from app.matching_engine.resume_parser import ExtractedBullet, SectionBulletsSchema
    
    # Mock LLM structure outputs — must be AsyncMock since run_llm_structured is now async
    mock_llm.return_value = SectionBulletsSchema(bullets=[
        ExtractedBullet(text="Software Engineer at Stripe building React dashboard", canonical_skills=["React"], confidence_reason="Explicit Stripe experience")
    ])
    mock_llm.side_effect = None  # clear any side_effect; return_value takes precedence
    
    raw_resume = """
    EXPERIENCE
    - Software Engineer at Stripe building React dashboard
    """
    
    res = await parse_resume(raw_resume, user_id="user_1", version_id="ver_1")
    assert res.user_id == "user_1"
    assert res.version_id == "ver_1"
    assert len(res.bullets) == 1
    assert res.bullets[0].section == "experience"
    assert "react" in [s.lower() for s in res.bullets[0].canonical_skills]


@pytest.mark.anyio
async def test_extract_job_requirements_heuristic():
    job_desc = """
    We are looking for a Senior Software Engineer.
    Must have 3+ years of experience with Python.
    Nice to have: Docker familiarity.
    """
    requirements = await extract_job_requirements(job_desc, job_id="job_123", title="Senior Software Engineer")
    assert requirements.job_id == "job_123"
    assert requirements.title == "Senior Software Engineer"
    assert requirements.seniority == "senior"
    
    # Python should be detected as a hard requirement due to "must have / years of" patterns
    python_req = [r for r in requirements.requirements if "Python" in r.text or "python" in r.text.lower()]
    assert len(python_req) > 0
    assert python_req[0].tier == NecessityTier.HARD_REQUIREMENT
    
    # Docker should be detected as a bonus due to "nice to have" patterns
    docker_req = [r for r in requirements.requirements if "Docker" in r.text or "docker" in r.text.lower()]
    assert len(docker_req) > 0
    assert docker_req[0].tier == NecessityTier.BONUS


@pytest.mark.anyio
@patch("app.matching_engine.job_requirements.run_llm_structured", new_callable=AsyncMock)
async def test_extract_job_requirements_llm_assist(mock_llm):
    from app.matching_engine.job_requirements import LLMResolveSchema, LLMRequirementResolve
    
    # Simulate LLM resolving ambiguous requirements
    mock_llm.return_value = LLMResolveSchema(
        title="Senior Software Engineer",
        seniority="senior",
        requirements=[
            LLMRequirementResolve(
                original_text="FastAPI skill.",
                resolved_tier="preferred",
                canonical_skill_id="FastAPI",
                reason="explicit match preferred tier"
            )
        ]
    )
    
    # This description contains an ambiguous skill requirement that defaults to low confidence
    job_desc = "We need an engineer.\nFastAPI skill."
    from app.matching_engine.pipeline_config import matching_config
    with patch.object(matching_config, "HEURISTIC_ONLY_MODE", False):
        requirements = await extract_job_requirements(job_desc, job_id="job_123", title="")
    
    assert requirements.title == "Senior Software Engineer"
    assert requirements.seniority == "senior"
    
    fastapi_req = [r for r in requirements.requirements if "FastAPI" in r.text]
    assert len(fastapi_req) > 0
    assert fastapi_req[0].tier == NecessityTier.PREFERRED
    assert fastapi_req[0].tier_confidence.level == ConfidenceLevel.MEDIUM


def test_find_best_match():
    # Setup mock embeddings (L2 normalized unit vectors)
    req_emb = [1.0, 0.0, 0.0]
    resume_embs = {
        "bullet_1": [1.0, 0.0, 0.0], # perfect match
        "bullet_2": [-1.0, 0.0, 0.0] # opposite match
    }
    
    bullets = [
        ResumeBullet(
            id="bullet_1",
            section="experience",
            raw_text="I coded in Python and React",
            canonical_skills=["Python", "React"],
            extraction_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")
        ),
        ResumeBullet(
            id="bullet_2",
            section="experience",
            raw_text="No tech skills here",
            canonical_skills=[],
            extraction_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")
        )
    ]
    
    best_id, score = _find_best_match(req_emb, resume_embs, "React required", bullets)
    assert best_id == "bullet_1"
    # Similarity should be 1.0 + skills overlap boost (0.05) -> capped at 1.0
    assert score == pytest.approx(1.0)


def test_compute_match_score():
    from app.matching_engine.models import RequirementGap, RequirementItem
    
    gaps = [
        # Hard requirement: MET -> full weight of 3
        RequirementGap(
            requirement=RequirementItem(
                text="Python",
                tier=NecessityTier.HARD_REQUIREMENT,
                tier_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h")
            ),
            status=GapStatus.MET,
            similarity_score=0.9,
            supporting_bullet_ids=["1"]
        ),
        # Preferred requirement: PARTIAL -> half weight of 2
        RequirementGap(
            requirement=RequirementItem(
                text="Docker",
                tier=NecessityTier.PREFERRED,
                tier_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h")
            ),
            status=GapStatus.PARTIAL,
            similarity_score=0.6,
            supporting_bullet_ids=["2"]
        ),
        # Bonus requirement: MISSING -> zero weight of 1
        RequirementGap(
            requirement=RequirementItem(
                text="Kubernetes",
                tier=NecessityTier.BONUS,
                tier_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h")
            ),
            status=GapStatus.MISSING,
            similarity_score=0.2,
            supporting_bullet_ids=[]
        )
    ]
    
    # Weights: hard=3, preferred=2, bonus=1. Total weight = 6.0
    # Earned: hard met = 3, preferred partial = 1. Total earned = 4.0
    # Expected score = (4.0 / 6.0) * 100 = 66.7%
    score, hard_met, hard_total = compute_match_score(gaps)
    assert score == pytest.approx(66.7, abs=0.1)
    assert hard_met == 1
    assert hard_total == 1


def test_validate_no_fabrication():
    bullet = ResumeBullet(
        id="bullet_1",
        section="experience",
        raw_text="Engineered stripe payment systems in React, reducing load times by 40%.",
        canonical_skills=["React", "Python"],
        extraction_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h")
    )
    
    req = RequirementItem(
        text="React development",
        tier=NecessityTier.HARD_REQUIREMENT,
        tier_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h")
    )
    
    # 1. Valid rephrase
    res_valid = _validate_no_fabrication(bullet, "Optimized React payment pages, achieving 40% latency improvements.", req)
    assert res_valid.validation_passed is True
    assert res_valid.tailored_text == "Optimized React payment pages, achieving 40% latency improvements."
    
    # 2. Fabricated metric (40% -> 50%)
    res_invalid_num = _validate_no_fabrication(bullet, "Optimized React payment pages, achieving 50% latency improvements.", req)
    assert res_invalid_num.validation_passed is False
    assert "claims" in res_invalid_num.validation_notes
    assert res_invalid_num.tailored_text == bullet.raw_text  # returns original text
    
    # 3. Fabricated technology (Next.js is unlisted in candidate skills/bullet)
    res_invalid_tech = _validate_no_fabrication(bullet, "Optimized React and Next.js payment pages, achieving 40% latency improvements.", req)
    assert res_invalid_tech.validation_passed is False
    assert "technology" in res_invalid_tech.validation_notes
    assert res_invalid_tech.tailored_text == bullet.raw_text  # returns original text


@pytest.mark.anyio
@patch("app.matching_engine.coordinator.analyze_gaps")
@patch("app.matching_engine.coordinator.tailor_bullets_for_gaps")
async def test_coordinator_matching(mock_tailor, mock_gaps):
    # Mock parsed resume and job requirements
    resume = ParsedResume(
        user_id="user_1",
        version_id="ver_1",
        bullets=[
            ResumeBullet(
                id="bullet_1",
                section="experience",
                raw_text="Worked in Python",
                canonical_skills=["Python"],
                extraction_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h")
            )
        ],
        skills_declared=["Python"],
        raw_text_hash="hash"
    )
    
    job = JobRequirements(
        job_id="job_1",
        title="Python Developer",
        title_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h"),
        seniority="mid",
        seniority_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h"),
        requirements=[
            RequirementItem(
                text="Python knowledge",
                tier=NecessityTier.HARD_REQUIREMENT,
                tier_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h")
            )
        ],
        location="SF",
        raw_text_hash="hash"
    )
    
    # Mock gaps
    mock_gaps.return_value = [
        RequirementGap(
            requirement=job.requirements[0],
            status=GapStatus.MET,
            supporting_bullet_ids=["bullet_1"],
            similarity_score=0.9
        )
    ]
    
    # Mock tailoring
    mock_tailor.return_value = [
        TailoredBullet(
            original_bullet_id="bullet_1",
            original_text="Worked in Python",
            tailored_text="Worked professionally in Python",
            target_requirement=job.requirements[0],
            validation_passed=True
        )
    ]
    
    match_result, tailored = await match_resume_to_job(resume, job)
    
    assert match_result.overall_score == 100.0
    assert match_result.overall_confidence.level == ConfidenceLevel.HIGH
    assert len(tailored) == 1
    assert tailored[0].tailored_text == "Worked professionally in Python"


@pytest.mark.anyio
async def test_declared_skill_forces_met_toggling():
    from app.matching_engine.semantic_matcher import analyze_gaps
    from app.matching_engine.pipeline_config import matching_config
    
    resume = ParsedResume(
        user_id="user_1",
        version_id="ver_1",
        bullets=[
            ResumeBullet(
                id="bullet_1",
                section="experience",
                raw_text="Developer using some technology.",
                canonical_skills=[],
                extraction_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h")
            )
        ],
        skills_declared=["ReactJS"],
        raw_text_hash="hash"
    )
    
    job = JobRequirements(
        job_id="job_1",
        title="Frontend Developer",
        title_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h"),
        seniority="mid",
        seniority_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h"),
        requirements=[
            RequirementItem(
                text="React required",
                tier=NecessityTier.HARD_REQUIREMENT,
                tier_confidence=ConfidenceScore(level=ConfidenceLevel.HIGH, source="h"),
                canonical_skill_id="React.js"
            )
        ],
        location="Remote",
        raw_text_hash="hash"
    )
    
    # Enable the fast path (it should normalize ReactJS and React.js to react)
    matching_config.DECLARED_SKILL_FORCES_MET = True
    # We patch the embeddings call so the fast path test doesn't actually call LLM models
    with patch("app.matching_engine.semantic_matcher._embed_text", new_callable=AsyncMock) as mock_embed_text, \
         patch("app.matching_engine.semantic_matcher._embed_bullets", new_callable=AsyncMock) as mock_embed_bullets, \
         patch("app.matching_engine.semantic_matcher._find_best_match") as mock_find_best_match:
        
        mock_embed_text.return_value = [0.1] * 384
        mock_embed_bullets.return_value = {"bullet_1": [0.1] * 384}
        mock_find_best_match.return_value = ("bullet_1", 0.5)
        
        gaps_enabled = await analyze_gaps(resume, job)
        assert gaps_enabled[0].status == GapStatus.MET
        assert gaps_enabled[0].similarity_score >= 0.72

    # Disable the fast path
    matching_config.DECLARED_SKILL_FORCES_MET = False
    with patch("app.matching_engine.semantic_matcher._embed_text", new_callable=AsyncMock) as mock_embed_text, \
         patch("app.matching_engine.semantic_matcher._embed_bullets", new_callable=AsyncMock) as mock_embed_bullets, \
         patch("app.matching_engine.semantic_matcher._find_best_match") as mock_find_best_match:
        
        mock_embed_text.return_value = [0.1] * 384
        mock_embed_bullets.return_value = {"bullet_1": [0.1] * 384}
        mock_find_best_match.return_value = ("bullet_1", 0.3)  # low similarity score
        
        gaps_disabled = await analyze_gaps(resume, job)
        # Should NOT use the fast path; status should be MISSING since similarity_score is 0.3
        assert gaps_disabled[0].status == GapStatus.MISSING
        assert gaps_disabled[0].similarity_score == 0.3

    # Reset config value back to default True
    matching_config.DECLARED_SKILL_FORCES_MET = True
