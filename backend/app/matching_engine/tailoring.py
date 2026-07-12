import re
import logging
from typing import List, Dict, Tuple, Optional
from pydantic import BaseModel, Field
from .models import ResumeBullet, RequirementGap, GapStatus, TailoredBullet, RequirementItem

logger = logging.getLogger(__name__)


class TailoredBulletOutput(BaseModel):
    rewritten_text: str = Field(..., description="The rewritten bullet text adhering to grounding rules")
    reason: str = Field(..., description="Reason for the rephrasing choices")


TAILOR_BULLET_SYSTEM = """You are a professional resume optimization assistant.
Your task is to rewrite a resume bullet point to align it with a target job requirement.
Follow these rules strictly:
1. Grounding: You must ONLY use the information present in the original bullet. Do NOT invent new achievements, metrics, companies, or technologies that are not mentioned in the input.
2. Formats: Follow the STAR framework (Situation, Task, Action, Result) where possible. Include action verbs.
3. Keep the output concise and under 30 words.
4. Output valid JSON matching the schema.
"""

TAILOR_BULLET_USER = """Original Bullet: {original}
Target Requirement: {requirement}
"""


async def tailor_bullets_for_gaps(bullets: List[ResumeBullet], gaps: List[RequirementGap]) -> List[TailoredBullet]:
    """
    Only processes PARTIAL gaps. MET gaps need no tailoring. MISSING gaps
    must NEVER be tailored — there's no source content to rewrite.
    """
    tailored: List[TailoredBullet] = []
    bullets_by_id = {b.id: b for b in bullets}

    for gap in gaps:
        if gap.status != GapStatus.PARTIAL:
            continue

        for bullet_id in gap.supporting_bullet_ids:
            if bullet_id not in bullets_by_id:
                continue
            source_bullet = bullets_by_id[bullet_id]
            try:
                candidate_text = await _generate_tailored_bullet(source_bullet, gap.requirement)
                validated = _validate_no_fabrication(source_bullet, candidate_text, gap.requirement)
                tailored.append(validated)
            except Exception as e:
                logger.error(f"Tailoring failed for bullet {bullet_id}: {e}")
                # Append a failed validation bullet as fallback
                tailored.append(TailoredBullet(
                    original_bullet_id=source_bullet.id,
                    original_text=source_bullet.raw_text,
                    tailored_text=source_bullet.raw_text,
                    target_requirement=gap.requirement,
                    validation_passed=False,
                    validation_notes=f"Generation error: {e}"
                ))

    return tailored


async def _generate_tailored_bullet(source_bullet: ResumeBullet, requirement: RequirementItem) -> str:
    """
    Scoped LLM call to tailor a bullet point.
    """
    from .llm_client import run_llm_structured
    
    prompt = TAILOR_BULLET_USER.format(
        original=source_bullet.raw_text,
        requirement=requirement.text
    )
    
    res = await run_llm_structured(
        prompt=prompt,
        system_instruction=TAILOR_BULLET_SYSTEM,
        response_schema=TailoredBulletOutput,
        temperature=0.1,
        max_tokens=150,
        workload="resume_optimization"
    )
    
    return res.rewritten_text.strip().strip('"').strip("'")


def _validate_no_fabrication(source_bullet: ResumeBullet, candidate_text: str, requirement: RequirementItem) -> TailoredBullet:
    """
    Factual consistency check. Verify no new tech or numbers are introduced.
    """
    validation_passed = True
    validation_notes = []
    
    # 1. Numeric check
    orig_numbers = set(re.findall(r'\b\d+(?:\.\d+)?\b', source_bullet.raw_text))
    sugg_numbers = set(re.findall(r'\b\d+(?:\.\d+)?\b', candidate_text))
    new_numbers = sugg_numbers - orig_numbers
    if new_numbers:
        validation_passed = False
        validation_notes.append(f"Introduced new numerical claims: {new_numbers}")
        
    # 2. Technology check
    from app.schemas.matching import AlgorithmConfig
    config = AlgorithmConfig()
    all_techs = set()
    for cat, skill_list in config.taxonomy.items():
        for s in skill_list:
            all_techs.add(s.lower().strip())
    for syn in config.synonyms.keys():
        all_techs.add(syn.lower().strip())
        
    sugg_lower = candidate_text.lower()
    orig_lower = source_bullet.raw_text.lower()
    cand_skills_lower = {s.lower().strip() for s in source_bullet.canonical_skills}
    
    for tech in all_techs:
        pattern = r'\b' + re.escape(tech) + r'\b'
        if re.search(pattern, sugg_lower):
            if not re.search(pattern, orig_lower) and tech not in cand_skills_lower:
                validation_passed = False
                validation_notes.append(f"Introduced unlisted technology keyword: '{tech}'")
                
    notes_str = "; ".join(validation_notes) if validation_notes else None
    
    return TailoredBullet(
        original_bullet_id=source_bullet.id,
        original_text=source_bullet.raw_text,
        tailored_text=candidate_text if validation_passed else source_bullet.raw_text,
        target_requirement=requirement,
        validation_passed=validation_passed,
        validation_notes=notes_str
    )
