import re
import numpy as np
import logging
from typing import List, Dict, Tuple
from .models import ParsedResume, JobRequirements, RequirementGap, GapStatus, RequirementItem, ResumeBullet, NecessityTier
from .pipeline_config import matching_config

logger = logging.getLogger(__name__)


def _normalize_skill(skill: str) -> str:
    """
    Normalise skill names like 'React.js', 'React', 'ReactJS', 'react' to canonical form
    to prevent trivial casing/punctuation mismatch.
    """
    s = skill.strip().lower().replace(" ", "")
    if s.endswith(".js"):
        s = s[:-3]
    elif s.endswith("js"):
        s = s[:-2]
    return s



async def analyze_gaps(resume: ParsedResume, job: JobRequirements) -> List[RequirementGap]:
    """
    For each job requirement, find the best-matching resume bullet(s) via
    embedding similarity, and classify as MET / PARTIAL / MISSING.

    Fast-path: if the requirement's canonical_skill_id appears in the
    resume's declared skills list, we mark it MET immediately without
    needing embedding similarity (the candidate explicitly listed the skill).
    """
    gaps: List[RequirementGap] = []

    if not resume.bullets:
        # If resume has no bullets, all requirements are missing
        for req in job.requirements:
            gaps.append(RequirementGap(
                requirement=req,
                status=GapStatus.MISSING,
                supporting_bullet_ids=[],
                similarity_score=0.0
            ))
        return gaps

    # Build a normalised set from the declared skills section
    declared_skills_normalized = {_normalize_skill(s) for s in resume.skills_declared}

    resume_embeddings = await _embed_bullets(resume.bullets)

    for requirement in job.requirements:
        # --- Fast-path: declared skills exact match -------------------------
        canonical_id = requirement.canonical_skill_id or ""
        normalized_canonical = _normalize_skill(canonical_id) if canonical_id else ""
        if (
            matching_config.DECLARED_SKILL_FORCES_MET
            and normalized_canonical
            and normalized_canonical in declared_skills_normalized
        ):
            # Find the best supporting bullet even for fast-path so we have
            # something to tailor if needed (though MET bullets aren't tailored)
            req_embedding = await _embed_text(requirement.text)
            best_bullet_id, best_score = _find_best_match(
                req_embedding, resume_embeddings, requirement.text, resume.bullets
            )
            gaps.append(RequirementGap(
                requirement=requirement,
                status=GapStatus.MET,
                supporting_bullet_ids=[best_bullet_id] if best_bullet_id else [],
                similarity_score=max(best_score, matching_config.SIMILARITY_THRESHOLD_MET),
            ))
            logger.debug(f"Fast-path MET for '{canonical_id}' (in declared skills)")
            continue
        # --------------------------------------------------------------------

        req_embedding = await _embed_text(requirement.text)
        best_bullet_id, best_score = _find_best_match(
            req_embedding, resume_embeddings, requirement.text, resume.bullets
        )

        status = _classify_gap(best_score)
        supporting_ids = [best_bullet_id] if status != GapStatus.MISSING else []

        gaps.append(RequirementGap(
            requirement=requirement,
            status=status,
            supporting_bullet_ids=supporting_ids,
            similarity_score=best_score,
        ))

    return gaps


def _classify_gap(similarity_score: float) -> GapStatus:
    if similarity_score >= matching_config.SIMILARITY_THRESHOLD_MET:
        return GapStatus.MET
    elif similarity_score >= matching_config.SIMILARITY_THRESHOLD_PARTIAL:
        return GapStatus.PARTIAL
    return GapStatus.MISSING


async def _embed_bullets(bullets: List[ResumeBullet]) -> Dict[str, List[float]]:
    """
    Batch-embed all resume bullet texts.
    """
    from app.embeddings.model import EmbeddingModel
    
    model = await EmbeddingModel.get_instance()
    texts = [b.raw_text for b in bullets]
    embeddings = await model.encode_batch(texts)
    
    return {bullets[i].id: embeddings[i] for i in range(len(bullets))}


async def _embed_text(text: str) -> List[float]:
    """
    Embed a single string (job requirement text).
    """
    from app.embeddings.model import EmbeddingModel
    
    model = await EmbeddingModel.get_instance()
    return await model.encode(text)


def _find_best_match(
    req_embedding: List[float], 
    resume_embeddings: Dict[str, List[float]], 
    requirement_text: str,
    bullets: List[ResumeBullet]
) -> Tuple[str, float]:
    """
    Cosine similarity against all resume bullet embeddings.
    Checks canonical_skills overlap as a secondary signal alongside embedding similarity.
    """
    best_id = ""
    best_score = 0.0
    
    bullets_by_id = {b.id: b for b in bullets}
    req_words = set(re.sub(r'[^a-zA-Z0-9\s]', '', requirement_text).lower().split())
    
    for bullet_id, bullet_emb in resume_embeddings.items():
        sim = float(np.dot(req_embedding, bullet_emb))
        
        # Canonical skills overlap boost: +0.08 per matching skill (capped at SKILL_OVERLAP_BOOST_MAX)
        bullet = bullets_by_id[bullet_id]
        overlap_boost = 0.0
        
        bullet_skills = {s.lower().strip() for s in bullet.canonical_skills}
        for bs in bullet_skills:
            # Match against individual words of the requirement (handles multi-word techs)
            bs_words = set(re.sub(r'[^a-zA-Z0-9\s]', '', bs).lower().split())
            if bs_words & req_words:  # any word overlap
                overlap_boost = min(overlap_boost + (matching_config.SKILL_OVERLAP_BOOST_MAX / 2.0), matching_config.SKILL_OVERLAP_BOOST_MAX)
                
        total_score = min(1.0, sim + overlap_boost)
        if total_score > best_score:
            best_score = total_score
            best_id = bullet_id
            
    return best_id, best_score


def compute_match_score(gaps: List[RequirementGap]) -> Tuple[float, int, int]:
    """
    Weighted score: hard requirements matter far more than preferred or bonus ones.
    Returns (overall_score_0_to_100, hard_requirements_met, hard_requirements_total).
    """
    total_weight = 0.0
    earned_weight = 0.0
    
    hard_total = 0
    hard_met = 0
    
    tier_weights = {
        NecessityTier.HARD_REQUIREMENT: matching_config.WEIGHT_HARD_REQUIREMENT,
        NecessityTier.PREFERRED: matching_config.WEIGHT_PREFERRED,
        NecessityTier.BONUS: matching_config.WEIGHT_BONUS,
    }
    
    for gap in gaps:
        tier = gap.requirement.tier
        weight = tier_weights.get(tier, matching_config.WEIGHT_BONUS)
        
        if tier == NecessityTier.HARD_REQUIREMENT:
            hard_total += 1
            if gap.status == GapStatus.MET:
                hard_met += 1
            
        total_weight += weight
        if gap.status == GapStatus.MET:
            earned_weight += weight
        elif gap.status == GapStatus.PARTIAL:
            earned_weight += (weight * matching_config.PARTIAL_CREDIT_FRACTION)
            
    if total_weight == 0.0:
        return 100.0, 0, 0
        
    score = (earned_weight / total_weight) * 100.0
    return round(score, 1), hard_met, hard_total
