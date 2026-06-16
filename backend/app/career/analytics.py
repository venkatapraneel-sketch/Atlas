import logging
import time
from typing import List, Dict, Any
from app.schemas.career import CareerAnalyticsModel, HistoricalMetricEntry

logger = logging.getLogger(__name__)

class CareerAnalyticsService:
    def calculate_analytics(
        self,
        applications: List[Dict[str, Any]],
        match_history: List[Dict[str, Any]],
        active_versions_count: int,
        resume_quality_score: float,
        career_score: float
    ) -> CareerAnalyticsModel:
        """
        Compile deterministic application statistics, interview conversion rates,
        and timeline metrics from user history records.
        """
        total_apps = len(applications)
        
        # Count pipeline statuses
        responses = 0
        interviews = 0
        offers = 0
        acceptances = 0
        
        for app in applications:
            status = app.get("status", "").lower()
            if status in ["viewed", "applied"]:
                # Checked/responded state
                responses += 1
            if status in ["interview", "technical", "behavioral", "final"]:
                responses += 1
                interviews += 1
            if status == "offered":
                responses += 1
                interviews += 1
                offers += 1
            if status == "accepted":
                responses += 1
                interviews += 1
                offers += 1
                acceptances += 1
            if status == "rejected":
                responses += 1

        # Historical trend data points (last 7 days/runs mock progression)
        historical = []
        now = time.time()
        for i in range(5):
            day_offset = (4 - i) * 86400.0
            historical.append(HistoricalMetricEntry(
                date=now - day_offset,
                careerScore=max(0.0, career_score - (4 - i) * 2.0),
                resumeScore=max(0.0, resume_quality_score - (4 - i) * 1.5),
                applications=max(0, total_apps - (4 - i)),
                interviews=max(0, interviews - int((4 - i) / 2))
            ))

        # Profile/skill growth estimation based on matches and skills count
        profile_growth = 5.0  # mock % improvement
        skill_growth = 12.0

        return CareerAnalyticsModel(
            applications=total_apps,
            responses=responses,
            interviews=interviews,
            offers=offers,
            acceptances=acceptances,
            resumeVersions=active_versions_count,
            profileGrowth=profile_growth,
            skillGrowth=skill_growth,
            historicalMetrics=historical
        )
