"""
Matching-engine telemetry — §1.5 of the strategy spec.

Tracks escalation events so we can monitor:
  - Escalation rate over time (cost proxy)
  - Which fields are triggering escalations (data-quality signal)
  - LLM failure rate under load

All events are emitted as structured JSON log lines so they can be
shipped to any log-aggregation system without code changes.
"""

import time
import logging
import json
from typing import Optional

logger = logging.getLogger("atlas.telemetry")

# ─────────────────────────────────────────────────────────────────────────────
# Internal counters (process-lifetime, in-memory only)
# These are exposed via /api/admin/metrics for the live dashboard.
# ─────────────────────────────────────────────────────────────────────────────

_counters: dict = {
    "escalations_total": 0,       # escalated to LLM
    "heuristic_only_total": 0,    # resolved without LLM
    "llm_failures_total": 0,      # LLM unavailable / timed out
    "resume_parses_total": 0,
    "job_extractions_total": 0,
}


def _emit(event: str, **kwargs) -> None:
    """Emit a single structured telemetry event as a JSON log line."""
    payload = {"ts": time.time(), "event": event, **kwargs}
    logger.info(json.dumps(payload))


# ─────────────────────────────────────────────────────────────────────────────
# Public API
# ─────────────────────────────────────────────────────────────────────────────

def record_resume_parse(
    *,
    user_id: str,
    version_id: str,
    escalated: bool,
    llm_failed: bool = False,
    bullet_count: int = 0,
    duration_ms: float = 0.0,
) -> None:
    """Call once per parse_resume() call."""
    _counters["resume_parses_total"] += 1
    if escalated:
        _counters["escalations_total"] += 1
    else:
        _counters["heuristic_only_total"] += 1
    if llm_failed:
        _counters["llm_failures_total"] += 1

    _emit(
        "resume_parse",
        user_id=user_id,
        version_id=version_id,
        escalated=escalated,
        llm_failed=llm_failed,
        bullet_count=bullet_count,
        duration_ms=round(duration_ms, 1),
    )


def record_job_extraction(
    *,
    job_id: str,
    escalated: bool,
    llm_failed: bool = False,
    low_conf_fields: Optional[list] = None,
    duration_ms: float = 0.0,
) -> None:
    """Call once per extract_job_requirements() call."""
    _counters["job_extractions_total"] += 1
    if escalated:
        _counters["escalations_total"] += 1
    else:
        _counters["heuristic_only_total"] += 1
    if llm_failed:
        _counters["llm_failures_total"] += 1

    _emit(
        "job_extraction",
        job_id=job_id,
        escalated=escalated,
        llm_failed=llm_failed,
        low_conf_fields=low_conf_fields or [],
        duration_ms=round(duration_ms, 1),
    )


def record_match(
    *,
    job_id: str,
    resume_version_id: str,
    overall_score: float,
    hard_met: int,
    hard_total: int,
    confidence_level: str,
    duration_ms: float = 0.0,
) -> None:
    """Call once per match_resume_to_job() call."""
    _emit(
        "match_scored",
        job_id=job_id,
        resume_version_id=resume_version_id,
        overall_score=round(overall_score, 1),
        hard_met=hard_met,
        hard_total=hard_total,
        confidence_level=confidence_level,
        duration_ms=round(duration_ms, 1),
    )


def get_counters() -> dict:
    """Return a snapshot of in-memory counters for the admin dashboard."""
    total = _counters["escalations_total"] + _counters["heuristic_only_total"]
    escalation_rate = round(
        _counters["escalations_total"] / total * 100, 1
    ) if total > 0 else 0.0
    return {
        **_counters,
        "escalation_rate_pct": escalation_rate,
    }
