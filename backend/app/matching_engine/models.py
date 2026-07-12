from __future__ import annotations
from enum import Enum
from typing import Optional, List, Dict
from pydantic import BaseModel, Field


class ConfidenceLevel(str, Enum):
    HIGH = "high"           # heuristic-only, clean match, no ambiguity
    MEDIUM = "medium"       # escalated to LLM, resolved with reasonable certainty
    LOW = "low"             # escalated, still ambiguous, or LLM unavailable
    ESTIMATED = "estimated" # LLM was unavailable; heuristic-only fallback for a
                            # field that would normally need escalation


class ConfidenceScore(BaseModel):
    """Attached to every extracted field / computed result in the pipeline.
    This is the structural backbone of the confidence-scoring pattern."""
    level: ConfidenceLevel
    source: str              # e.g. "heuristic", "llm", "llm_fallback_heuristic"
    reason: Optional[str] = None   # human-readable, e.g. "ambiguous seniority signal"


class NecessityTier(str, Enum):
    HARD_REQUIREMENT = "hard_requirement"
    PREFERRED = "preferred"
    BONUS = "bonus"


class RequirementItem(BaseModel):
    text: str                          # normalized requirement, e.g. "3+ years React"
    tier: NecessityTier
    tier_confidence: ConfidenceScore
    canonical_skill_id: Optional[str] = None  # maps to skills taxonomy, if matched


class JobRequirements(BaseModel):
    job_id: str
    title: str
    title_confidence: ConfidenceScore
    seniority: Optional[str] = None
    seniority_confidence: ConfidenceScore
    requirements: List[RequirementItem]
    location: Optional[str] = None
    raw_text_hash: str          # for caching/dedup — avoid re-extracting unchanged postings


class ResumeBullet(BaseModel):
    id: str                      # stable id, so tailored versions can reference the original
    section: str                 # e.g. "experience", "skills", "projects"
    raw_text: str
    canonical_skills: List[str] = Field(default_factory=list)
    extraction_confidence: ConfidenceScore


class ParsedResume(BaseModel):
    user_id: str
    version_id: str               # every parse/edit gets a new version_id — never overwrite
    bullets: List[ResumeBullet]
    skills_declared: List[str]    # from an explicit "Skills" section, if present
    raw_text_hash: str


class GapStatus(str, Enum):
    MET = "met"
    PARTIAL = "partial"
    MISSING = "missing"


class RequirementGap(BaseModel):
    requirement: RequirementItem
    status: GapStatus
    supporting_bullet_ids: List[str] = Field(default_factory=list)  # empty if MISSING
    similarity_score: float        # raw embedding similarity, for debugging/tuning thresholds


class MatchResult(BaseModel):
    job_id: str
    resume_version_id: str
    overall_score: float                     # 0-100, weighted by necessity tier
    overall_confidence: ConfidenceScore       # aggregated from extraction + matching confidence
    gaps: List[RequirementGap]
    hard_requirements_met: int
    hard_requirements_total: int


class TailoredBullet(BaseModel):
    original_bullet_id: str
    original_text: str
    tailored_text: str
    target_requirement: RequirementItem
    validation_passed: bool
    validation_notes: Optional[str] = None   # populated if validation flagged anything
