import logging
from typing import Tuple, List
from .models import ParsedResume, JobRequirements, MatchResult, TailoredBullet
from .semantic_matcher import analyze_gaps, compute_match_score
from .tailoring import tailor_bullets_for_gaps
from .confidence import aggregate

logger = logging.getLogger(__name__)


async def match_resume_to_job(resume: ParsedResume, job: JobRequirements) -> Tuple[MatchResult, List[TailoredBullet]]:
    """
    Single entry point to match a candidate's resume to a job description.
    """
    # 1. Analyze gaps via embedding similarity
    gaps = await analyze_gaps(resume, job)
    
    # 2. Compute weighted match score
    overall_score, hard_met, hard_total = compute_match_score(gaps)

    # 3. Aggregate overall confidence across extraction + matching stages
    overall_confidence = aggregate(
        [job.title_confidence, job.seniority_confidence]
        + [r.tier_confidence for r in job.requirements]
        + [b.extraction_confidence for b in resume.bullets]
    )

    match_result = MatchResult(
        job_id=job.job_id,
        resume_version_id=resume.version_id,
        overall_score=overall_score,
        overall_confidence=overall_confidence,
        gaps=gaps,
        hard_requirements_met=hard_met,
        hard_requirements_total=hard_total,
    )

    # 4. Tailor bullets for PARTIAL gaps
    tailored_bullets = await tailor_bullets_for_gaps(resume.bullets, gaps)
    
    # Only bullets that passed fabrication validation should ever reach the UI
    safe_tailored = [t for t in tailored_bullets if t.validation_passed]

    return match_result, safe_tailored
