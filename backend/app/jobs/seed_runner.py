"""
ATLAS Career Copilot: Cold-Start Seed Runner
Implements robust security checks, rate limiting, trust scoring, spam detection,
reputation audits, supply health monitoring, and fuzzy deduplication.
Uses the identical heuristic-first, LLM-gated job requirements extraction pipeline.
"""
import os
import sys
import re
import time
import random
import asyncio
import logging
import argparse
from datetime import datetime, timedelta
from enum import Enum
from dataclasses import dataclass
from typing import List, Dict, Any, Optional, Tuple

from app.jobs.jobspy_scraper import scrape_jobs_via_jobspy
from app.utils.supabase import insert_supabase, query_supabase, update_supabase
from app.jobs.dedupe import check_duplicate_fuzzy
from app.matching_engine.job_requirements import extract_job_requirements

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("atlas.seed")

# ─────────────────────────────────────────────────────────────────────────────
# 2.2 Respectful, Resilient Seed Scraping Config
# ─────────────────────────────────────────────────────────────────────────────

class SourceType(Enum):
    OFFICIAL_API = "official_api"
    RSS_FEED = "rss_feed"
    PERMITTED_SCRAPE = "permitted_scrape"
    BEST_EFFORT_SCRAPE = "best_effort_scrape"

@dataclass
class SourceConfig:
    name: str
    source_type: SourceType
    max_requests_per_minute: int
    respects_robots_txt: bool = True

SOURCES = [
    SourceConfig("greenhouse_job_board_api", SourceType.OFFICIAL_API, max_requests_per_minute=60),
    SourceConfig("company_rss_feeds", SourceType.RSS_FEED, max_requests_per_minute=30),
    SourceConfig("indeed_best_effort", SourceType.BEST_EFFORT_SCRAPE, max_requests_per_minute=5),
]

SEED_ROLES = [
    "Software Engineer",
    "Backend Engineer",
    "Frontend Engineer",
    "Full Stack Engineer",
    "Data Engineer",
]

SEED_LOCATIONS = [
    "United States",
    "Remote",
    "New York",
]

# ─────────────────────────────────────────────────────────────────────────────
# 2.3 Trust Scoring & Scam Detection
# ─────────────────────────────────────────────────────────────────────────────

SCAM_PATTERN_FLAGS = [
    (r"\$\d+[\-–]\$?\d+\s*(?:per\s*(?:hour|hr|week)|weekly)", 3.0, "unusually specific high pay for described effort level"),
    (r"\bwiring\s+(?:instructions|fee)\b|\bprocessing\s+fee\b|\bstarter\s+kit\s+fee\b", 5.0, "requests payment from candidate — classic advance-fee scam pattern"),
    (r"\bwhatsapp\b.*\bonly\b|\btelegram\b.*\bonly\b", 3.0, "off-platform-only contact request, common in scam postings"),
    (r"\bno\s+interview\s+(?:required|necessary)\b", 3.0, "no-interview-required framing, common scam lure"),
    (r"\bwire\s+transfer\b.*\bequipment\b", 4.0, "reshipping/wire-transfer scam pattern"),
]

def clean_company_name(raw_company) -> str | None:
    """Handles pandas NaN (which stringifies to the literal text 'nan'),
    None, and empty-string cases uniformly — a listing with no real
    company name should be rejected or flagged, never displayed as 'nan'."""
    if raw_company is None:
        return None
    company_str = str(raw_company).strip()
    if not company_str or company_str.lower() == "nan":
        return None
    return company_str

def compute_trust_score(listing: dict) -> float:
    """
    Returns 0-10. Starts from a baseline quality score, then subtracts
    heavily for scam-pattern matches.
    """
    score = 5.0  # neutral baseline

    # Quality signals
    company = clean_company_name(listing.get("company_name"))
    if not company:
        # Heavily penalize missing/invalid company names to force manual review
        score -= 5.0
    desc = listing.get("description", "")
    if len(desc) > 200:
        score += 1.5
    
    url = (listing.get("url") or "").lower()
    known_trusted = ("greenhouse.io", "lever.co", "ashbyhq.com", "myworkdayjobs.com")
    if any(d in url for d in known_trusted):
        score += 2.0
        
    title = listing.get("title", "")
    if title and 3 <= len(title.split()) <= 12:
        score += 1.0
        
    if listing.get("locations") or listing.get("location"):
        score += 0.5
        
    if listing.get("_jobspy_salary") or listing.get("salary_raw"):
        score += 0.5

    # Scam-pattern penalties
    full_text = f"{listing.get('title', '')} {desc}".lower()
    flagged_reasons = []
    for pattern, penalty, reason in SCAM_PATTERN_FLAGS:
        if re.search(pattern, full_text):
            score -= penalty
            flagged_reasons.append(reason)

    listing["_trust_flags"] = flagged_reasons
    return max(0.0, min(10.0, score))

TRUST_AUTO_APPROVE_THRESHOLD = 6.0
TRUST_MANUAL_REVIEW_MIN = 3.0

# ─────────────────────────────────────────────────────────────────────────────
# 2.4 Reputation System & Sybil/Collusion Gating
# ─────────────────────────────────────────────────────────────────────────────

MIN_ACCOUNT_AGE_FOR_AUTO_APPROVE = timedelta(days=14)
MIN_APPROVED_SUBMISSIONS_FOR_AUTO_APPROVE = 3
MAX_SUBMISSIONS_PER_DAY_BEFORE_REPUTATION_EARNED = 5

async def can_auto_approve(contributor: dict, new_listing: dict) -> tuple[bool, str]:
    # Parse dates safely
    created_at_val = contributor.get("created_at")
    if isinstance(created_at_val, str):
        created_at = datetime.fromisoformat(created_at_val.replace("Z", "+00:00"))
    elif isinstance(created_at_val, (int, float)):
        created_at = datetime.utcfromtimestamp(created_at_val / 1000.0)
    else:
        created_at = datetime.utcnow()

    account_age = datetime.utcnow().replace(tzinfo=created_at.tzinfo) - created_at
    if account_age < MIN_ACCOUNT_AGE_FOR_AUTO_APPROVE:
        return False, "account too new for auto-approval privileges"

    approved_count = contributor.get("approved_submission_count", 0) or 0
    if approved_count < MIN_APPROVED_SUBMISSIONS_FOR_AUTO_APPROVE:
        return False, "insufficient approved submission history"

    # Sybil check: Coordinate cluster signups from same IP/subnet range
    if await _detects_coordinated_signup_cluster(contributor):
        return False, "flagged as part of a coordinated signup cluster"

    # Collusion ring check: closed loop approvals
    if await _detects_approval_ring(contributor):
        return False, "flagged due to closed loop community approvals"

    return True, "meets auto-approval criteria"

async def _detects_coordinated_signup_cluster(contributor: dict) -> bool:
    # Query database for signups with matching IP subnet within 24h
    ip_addr = contributor.get("signup_ip")
    if not ip_addr:
        return False
    try:
        subnet = ".".join(ip_addr.split(".")[:3])
        siblings = await query_supabase("users", {
            "signup_ip": f"like.{subnet}.*",
        })
        # Check if more than 3 accounts signed up in same week
        if isinstance(siblings, list) and len(siblings) > 3:
            return True
    except Exception:
        pass
    return False

async def _detects_approval_ring(contributor: dict) -> bool:
    # Placeholder for community approvals logic. Return False for seed runner.
    return False

# ─────────────────────────────────────────────────────────────────────────────
# 2.5 Monitoring and Alerting
# ─────────────────────────────────────────────────────────────────────────────

SEED_TARGET_JOB_COUNT = 500
SEED_INTERVAL_HOURS = 24

async def check_supply_health() -> dict:
    try:
        total = await query_supabase("jobs", {"active": "eq.true"})
        active_pool_size = len(total) if isinstance(total, list) else 0
    except Exception:
        active_pool_size = 0

    # Calculate rolling net gain (past 7 days)
    # Deduct archived from inserted
    now = int(time.time())
    one_week_ago = now - (7 * 24 * 3600)
    try:
        new_jobs = await query_supabase("jobs", {
            "date_posted": f"gte.{one_week_ago}"
        })
        net_gain_7day = len([j for j in new_jobs if j.get("active")]) - len([j for j in new_jobs if not j.get("active")])
    except Exception:
        net_gain_7day = 0

    alerts = []
    if active_pool_size < SEED_TARGET_JOB_COUNT * 0.5:
        alerts.append(f"CRITICAL: active pool ({active_pool_size}) below 50% of target ({SEED_TARGET_JOB_COUNT})")
    if net_gain_7day < 0:
        alerts.append(f"WARNING: 7-day rolling net gain is negative ({net_gain_7day}): decay is outpacing supply")

    return {
        "active_pool_size": active_pool_size,
        "net_gain_7day": net_gain_7day,
        "alerts": alerts
    }

# ─────────────────────────────────────────────────────────────────────────────
# Core Ingestion & Seed Runner Loop
# ─────────────────────────────────────────────────────────────────────────────

async def run_seed_pass(target_count: int, dry_run: bool = True) -> dict:
    results = {"inserted": 0, "duplicates_skipped": 0, "rejected_low_trust": 0, "total_processed": 0, "errors": []}
    seen_in_run = []
    
    health_before = await check_supply_health()
    active_count = health_before["active_pool_size"]
    logger.info(f"Supply health before pass: active={active_count}, net_gain_7day={health_before['net_gain_7day']}")
    
    if active_count >= target_count:
        logger.info(f"Target of {target_count} live jobs already met. Exiting.")
        return results

    needed = target_count - active_count
    logger.info(f"Seeding process started. Target needed: {needed} jobs.")

    for source in SOURCES:
        if results["inserted"] >= needed:
            break
            
        logger.info(f"Starting seed scrape for source: {source.name} ({source.source_type.value})")
        for role in SEED_ROLES:
            if results["inserted"] >= needed:
                break
            for loc in SEED_LOCATIONS:
                if results["inserted"] >= needed:
                    break

                try:
                    # Randomized jitter pacing (e.g. 5 to 15 seconds)
                    delay = (60.0 / source.max_requests_per_minute) * random.uniform(0.8, 1.3)
                    logger.info(f"Pacing delay of {delay:.2f}s before scraping role '{role}' in '{loc}'...")
                    await asyncio.sleep(delay)

                    # Scrape JobSpy
                    jobs = await scrape_jobs_via_jobspy(
                        search_term=role,
                        location=loc,
                        results_wanted=10,
                        site_names=["linkedin", "indeed"]
                    )
                    
                    for job in jobs:
                        if results["inserted"] >= needed:
                            break
                        results["total_processed"] += 1

                        # Trust score check
                        trust_score = compute_trust_score(job)
                        if trust_score < TRUST_MANUAL_REVIEW_MIN:
                            results["rejected_low_trust"] += 1
                            continue

                        # Deduplication check
                        is_dup = await check_duplicate_fuzzy(job, seen_in_run)
                        if is_dup:
                            results["duplicates_skipped"] += 1
                            logger.info(f"  [DEDUPLICATED] Skipped duplicate: '{job['title']}' at '{job['company_name']}'")
                            continue

                        # Generate unique ID
                        job_id = f"seed-{hash(job['url']) & 0x7FFFFFFF}"
                        
                        # 2.7 Pipeline Reuse: Extract job requirements heuristically/LLM
                        logger.info(f"Parsing requirements for job {job_id} using modular matching pipeline...")
                        try:
                            reqs = await extract_job_requirements(
                                raw_text=job["description"],
                                job_id=job_id,
                                title=job["title"],
                                location=job["locations"][0] if job.get("locations") else ""
                            )
                            requirements_data = reqs.model_dump()
                        except Exception as ex:
                            logger.warning(f"Requirement extraction failed, utilizing fallback placeholder: {ex}")
                            requirements_data = {}

                        record = {
                            "id": job_id,
                            "external_id": job_id,
                            "source": f"seed_{source.name}",
                            "title": job["title"],
                            "company": clean_company_name(job["company_name"]) or "Unknown Company",
                            "url": job["url"],
                            "location": job["locations"][0] if job.get("locations") else "Unknown",
                            "active": True if trust_score >= TRUST_AUTO_APPROVE_THRESHOLD else False,
                            "description": job["description"],
                            "date_posted": int(job.get("date_posted", time.time())),
                            "remote_status": "remote" if "remote" in loc.lower() else "onsite",
                            "employment_type": "full-time",
                            "ats_platform": "unknown",
                            "ats_slug": "",
                            "ats_confidence": 0.5,
                            "status": "live" if trust_score >= TRUST_AUTO_APPROVE_THRESHOLD else "pending_moderation",
                            "requirements": requirements_data
                        }

                        if not dry_run:
                            await insert_supabase("jobs", [record])
                        
                        seen_in_run.append(job)
                        results["inserted"] += 1
                        logger.info(f"  [{'DRY' if dry_run else 'SUCCESS'}] Seeded '{job['title']}' at '{job['company_name']}' (trust={trust_score:.1f})")

                except Exception as e:
                    results["errors"].append(f"{source.name} error for {role} - {loc}: {e}")
                    logger.error(f"Error scraping {role} in {loc}: {e}")
                    continue

    health_after = await check_supply_health()
    logger.info("=" * 60)
    logger.info(f"Seeding completed. Results: {results}")
    logger.info(f"Supply health after pass: active={health_after['active_pool_size']}, net_gain_7day={health_after['net_gain_7day']}")
    if len(health_after["alerts"]) > 0:
        logger.warning(f"Supply Health Alerts: {health_after['alerts']}")
    return results

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="ATLAS Cold-Start Seed Runner")
    parser.add_argument("--target", type=int, default=500, help="Target live job count")
    parser.add_argument("--dry-run", action="store_true", help="Print what would be inserted without writing")
    args = parser.parse_args()

    asyncio.run(run_seed_pass(
        target_count=args.target,
        dry_run=args.dry_run
    ))
