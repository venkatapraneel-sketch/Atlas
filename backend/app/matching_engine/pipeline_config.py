"""
Confidence-pipeline thresholds — §1.5 of the strategy spec.

All escalation and matching thresholds are here, not scattered through code.
Different thresholds for different field types, as called for in the spec:
a wrong location is less damaging than a wrong must-have skill.
"""

from pydantic_settings import BaseSettings


class MatchingConfig(BaseSettings):
    # ── Escalation gate thresholds ────────────────────────────────────────────
    # Fraction of LOW-confidence requirements that triggers LLM escalation.
    # e.g. 0.3 → escalate if >30% of requirements are LOW-confidence.
    ESCALATION_LOW_CONF_RATIO: float = 0.30

    # Minimum number of requirements before the ratio check applies.
    # (Avoids escalating a 1-requirement job description for 1 LOW-conf field.)
    ESCALATION_MIN_REQUIREMENTS: int = 2

    # Always escalate when *any* required field is missing entirely.
    ESCALATION_ON_MISSING_TITLE: bool = True
    ESCALATION_ON_MISSING_SENIORITY: bool = True

    # Escalate if posting is suspiciously short (likely a scraping artifact).
    ESCALATION_MIN_DESCRIPTION_LENGTH: int = 150

    # A single LOW required field escalates regardless of ratio.
    ESCALATION_FORCES_ON_ANY_REQUIRED_LOW: bool = True

    # ── LLM Resilience ────────────────────────────────────────────────────────
    # Retry once on malformed/truncated response, then fall back — never loop indefinitely.
    LLM_MAX_RETRIES: int = 1
    LLM_TIMEOUT_SECONDS: float = 8.0
    LLM_CIRCUIT_BREAKER_FAILURE_THRESHOLD: int = 5
    # How long the circuit stays open before a trial request.
    LLM_CIRCUIT_BREAKER_COOLDOWN_SECONDS: float = 60.0

    # ── Feature Flags ─────────────────────────────────────────────────────────
    # Forces LLM escalation to be skipped entirely — for cost control / load testing.
    HEURISTIC_ONLY_MODE: bool = False

    # ── Semantic matcher thresholds ───────────────────────────────────────────
    # Cosine similarity above which a requirement is considered MET.
    # Tuned for all-MiniLM-L6-v2 saturation characteristics.
    SIMILARITY_THRESHOLD_MET: float = 0.72

    # Similarity above which a requirement is PARTIAL (below MET).
    SIMILARITY_THRESHOLD_PARTIAL: float = 0.50

    # Declared-skills exact-match bonus (forces MET; bypasses embedding check).
    DECLARED_SKILL_FORCES_MET: bool = True

    # Skill overlap boost added to cosine similarity (capped at 1.0).
    SKILL_OVERLAP_BOOST_MAX: float = 0.16

    # ── Score weights by necessity tier ───────────────────────────────────────
    WEIGHT_HARD_REQUIREMENT: float = 3.0
    WEIGHT_PREFERRED: float = 2.0
    WEIGHT_BONUS: float = 1.0

    # ── Partial-match credit ──────────────────────────────────────────────────
    # Fraction of a requirement's weight awarded for PARTIAL status.
    PARTIAL_CREDIT_FRACTION: float = 0.5

    # ── Seed supply thresholds (§4) ───────────────────────────────────────────
    # Target minimum live job pool before considering the product "seeded".
    SEED_TARGET_JOB_COUNT: int = 500

    # Hours between automated seed runs during cold-start phase.
    SEED_INTERVAL_HOURS: int = 6

    # Community contribution dedup window in seconds.
    CONTRIBUTION_DEDUP_WINDOW_SECONDS: int = 3600

    # Minimum contributor reputation to auto-approve without moderation.
    CONTRIBUTION_AUTO_APPROVE_MIN_REPUTATION: int = 3

    class Config:
        env_prefix = "ATLAS_"
        env_file = ".env"
        extra = "ignore"


# Singleton — import this everywhere instead of hardcoding values.
matching_config = MatchingConfig()
