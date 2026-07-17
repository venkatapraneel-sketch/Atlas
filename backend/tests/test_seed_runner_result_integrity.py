import pytest
from unittest.mock import patch, AsyncMock
from app.jobs.seed_runner import run_seed_pass

@pytest.mark.anyio
async def test_dry_run_result_counts_match_processed_total():
    # Mock scrape_jobs_via_jobspy to return 3 jobs:
    # 1. Low trust: empty description/title (falls below TRUST_MANUAL_REVIEW_MIN)
    # 2. Duplicate: title='Duplicate Job', company_name='Figma', url='https://figma.com/1'
    # 3. Valid: title='Valid Job', company_name='Stripe', url='https://stripe.com/1'
    mock_jobs = [
        {
            "title": "",
            "company_name": "",
            "description": "",
            "url": ""
        },
        {
            "title": "Duplicate Job",
            "company_name": "Figma",
            "description": "This is a full software engineer job listing for figma at Austin TX.",
            "url": "https://figma.com/1",
            "locations": ["Austin, TX"]
        },
        {
            "title": "Valid Job",
            "company_name": "Stripe",
            "description": "This is a full software engineer job listing for stripe at San Francisco CA.",
            "url": "https://stripe.com/1",
            "locations": ["San Francisco, CA"]
        }
    ]

    with patch("app.jobs.seed_runner.scrape_jobs_via_jobspy", new_callable=AsyncMock) as mock_scrape, \
         patch("app.jobs.seed_runner.check_supply_health", new_callable=AsyncMock) as mock_health, \
         patch("app.jobs.seed_runner.check_duplicate_fuzzy", new_callable=AsyncMock) as mock_dup, \
         patch("app.jobs.seed_runner.extract_job_requirements", new_callable=AsyncMock) as mock_extract:

        mock_scrape.return_value = mock_jobs
        mock_health.return_value = {"active_pool_size": 0, "net_gain_7day": 0, "alerts": []}
        
        # mock_dup returns True for 'Duplicate Job' and False for 'Valid Job'
        async def mock_dup_side_effect(job, seen):
            return job.get("title") == "Duplicate Job"
        mock_dup.side_effect = mock_dup_side_effect
        
        mock_extract.return_value = AsyncMock() # Mock extract requirements return

        # Run seed pass with target_count=5 (we need 5, but we only scrape 3)
        results = await run_seed_pass(target_count=5, dry_run=True)
        
        total_reported = results["inserted"] + results["duplicates_skipped"] + results["rejected_low_trust"]
        
        print("Test results:", results)
        
        assert total_reported == results.get("total_processed", 0), (
            f"Result counts ({results}) do not sum to the actual number of "
            f"listings processed during this run — the summary is lying about what happened."
        )
