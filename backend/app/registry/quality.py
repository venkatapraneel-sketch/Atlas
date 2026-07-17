import time
from typing import Tuple, Dict, Any

def compute_quality_score(
    company_metrics: Dict[str, Any]
) -> Tuple[float, dict]:
    """
    Computes a 0-100 quality score for a company's data integration health.
    Returns (score, breakdown).
    
    Metrics:
    - Careers Page (up to 20 pts)
    - ATS Confidence (up to 20 pts)
    - Active Jobs Count (up to 20 pts)
    - Broken Link Rate (up to 20 pts)
    - Response Time/Latency (up to 20 pts)
    """
    breakdown = {}

    # 1. Careers Page (0-20 pts)
    has_careers_page = company_metrics.get("has_careers_page", False)
    careers_score = 20.0 if has_careers_page else 0.0
    breakdown["careersPagePresence"] = careers_score

    # 2. ATS Confidence (0-20 pts)
    ats_conf = company_metrics.get("ats_confidence")
    ats_conf = 1.0 if ats_conf is None else ats_conf
    ats_score = round(ats_conf * 20.0, 2)
    breakdown["atsConfidenceScore"] = ats_score

    # 3. Active Jobs (0-20 pts)
    jobs_count = company_metrics.get("active_jobs_count", 0)
    jobs_score = 20.0 if jobs_count > 0 else 0.0
    breakdown["activeJobsCountScore"] = jobs_score

    # 4. Broken Link Rate / Ingestion Failures (0-20 pts)
    broken_rate = company_metrics.get("broken_link_rate", 0.0)
    broken_score = round(max(0.0, (1.0 - broken_rate) * 20.0), 2)
    breakdown["brokenLinkRateScore"] = broken_score

    # 5. Response Time / Latency (0-20 pts)
    latency = company_metrics.get("response_time_ms", 500.0)
    if latency <= 0:
        latency_score = 10.0 # Degraded default
    elif latency < 500.0:
        latency_score = 20.0
    elif latency < 1500.0:
        latency_score = 15.0
    elif latency < 3000.0:
        latency_score = 10.0
    else:
        latency_score = 5.0
    breakdown["responseTimeScore"] = latency_score

    # Compute Total Quality Score (0 - 100)
    total_score = careers_score + ats_score + jobs_score + broken_score + latency_score
    total_score = round(min(100.0, max(0.0, total_score)), 1)
    
    breakdown["computedAt"] = time.time()

    return total_score, breakdown
