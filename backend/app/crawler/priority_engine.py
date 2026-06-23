import time
import logging
from dataclasses import dataclass
from datetime import datetime
from typing import Optional, List

logger = logging.getLogger(__name__)

PRIORITY_INTERVALS = {
    "realtime":  30 * 60,       # 30 minutes
    "high":       1 * 60 * 60,  # 1 hour
    "standard":   4 * 60 * 60,  # 4 hours
    "low":       12 * 60 * 60,  # 12 hours
    "dormant":   24 * 60 * 60,  # 24 hours
    "inactive":  None,           # Never crawled
}

@dataclass
class PriorityResult:
    level: str
    # "realtime" | "high" | "standard" | "low" | "dormant" | "inactive"
    reason: str
    # Human-readable explanation
    next_crawl_seconds: Optional[int]
    confidence: float

def _build_reason_string(
    company_size: str,
    hiring_frequency: Optional[str],
    is_peak_month: bool,
    funding_stage: Optional[str]
) -> str:
    reasons = [f"Company size: {company_size}"]
    if hiring_frequency:
        reasons.append(f"Hiring frequency: {hiring_frequency}")
    if is_peak_month:
        reasons.append("Peak hiring month active")
    if funding_stage:
        reasons.append(f"Funding stage: {funding_stage}")
    return " | ".join(reasons)

def compute_crawl_priority(
    company_size: str,
    hiring_frequency: Optional[str],
    current_active_jobs: int,
    funding_stage: Optional[str],
    peak_hiring_months: Optional[List[int]],
    consecutive_zero_job_crawls: int,
    last_job_delta: Optional[int],
    manual_override: Optional[str] = None,
    manual_override_expiry: Optional[float] = None,
    company_name: Optional[str] = None
) -> PriorityResult:
    """
    Computes crawl priority from observable signals.
    Enforces rules:
      - Google -> 1 Hour (high)
      - Microsoft -> 2 Hours (standard)
      - Startup -> 12 Hours (low)
      - Inactive -> Paused (None)
    And scales priority dynamically:
      - Lots of hiring -> increase priority
      - No hiring -> decrease priority
    """
    name_lower = (company_name or "").lower().strip()

    # 1. Manual override wins if not expired
    if (manual_override and manual_override_expiry
            and time.time() < manual_override_expiry):
        return PriorityResult(
            level=manual_override,
            reason="Manual override active",
            next_crawl_seconds=PRIORITY_INTERVALS.get(manual_override, 4 * 3600),
            confidence=1.0,
        )

    # 2. Inactive check (0 jobs for 22+ crawls, or name is 'inactive')
    if consecutive_zero_job_crawls >= 22 or name_lower == "inactive":
        return PriorityResult(
            level="inactive",
            reason=f"Crawl paused. Zero jobs found for {consecutive_zero_job_crawls} consecutive crawls",
            next_crawl_seconds=None,
            confidence=1.0,
        )

    # 3. Explicit company profile rules
    if name_lower == "google":
        return PriorityResult(
            level="high",
            reason="Google dedicated priority profile",
            next_crawl_seconds=1 * 60 * 60, # 1 Hour
            confidence=1.0,
        )
    elif name_lower == "microsoft":
        return PriorityResult(
            level="standard",
            reason="Microsoft dedicated priority profile",
            next_crawl_seconds=2 * 60 * 60, # 2 Hours
            confidence=1.0,
        )

    # 4. Determine base priority based on size & type
    norm_size = (company_size or "mid").lower().strip()
    if norm_size in ("1-20", "21-100", "1-50", "51-200", "micro", "small", "startup"):
        # Startup profile default: 12 Hours
        base_interval = 12 * 60 * 60
        base_level = "low"
    else:
        # Standard corporate default: 6 Hours
        base_interval = 6 * 60 * 60
        base_level = "standard"

    # 5. Dynamic Crawl Priority (Hiring Volume Scaling)
    # Lots of hiring -> increase priority
    if current_active_jobs > 30 or (last_job_delta is not None and last_job_delta >= 5):
        # Boost priority to standard (4h) or high (1h)
        if base_level == "low":
            base_interval = 4 * 60 * 60 # Boost startup to 4 Hours
            base_level = "standard"
        else:
            base_interval = 1 * 60 * 60 # Boost large corporate to 1 Hour
            base_level = "high"
        reason = f"Hiring volume increase: {current_active_jobs} active openings (+{last_job_delta or 0})"
    
    # No hiring / slow hiring -> decrease priority
    elif current_active_jobs == 0:
        if consecutive_zero_job_crawls >= 6:
            base_interval = 24 * 60 * 60 # Dormant: 24 Hours
            base_level = "dormant"
        else:
            base_interval = 12 * 60 * 60 # Startup/low: 12 Hours
            base_level = "low"
        reason = f"No active hiring detected (consecutive zeroes: {consecutive_zero_job_crawls})"
    else:
        reason = f"Standard priority calculation based on size: {norm_size}"

    # Peak hiring season boost
    current_month = datetime.now().month
    if peak_hiring_months and current_month in peak_hiring_months:
        # Reduce interval by 50%
        base_interval = max(30 * 60, int(base_interval * 0.5))
        reason += " | Peak hiring month active (50% interval boost)"

    return PriorityResult(
        level=base_level,
        reason=reason,
        next_crawl_seconds=base_interval,
        confidence=0.85
    )
