import logging
from typing import List, Dict, Any
from app.schemas.matching import CandidateIntelligence, JobIntelligence, MatchIntelligence
from app.schemas.career import OpportunityRadarAlert

logger = logging.getLogger(__name__)

class OpportunityRadarService:
    def scan_opportunities(
        self,
        candidate: CandidateIntelligence,
        matches: List[MatchIntelligence],
        jobs_dict: Dict[str, JobIntelligence]
    ) -> List[OpportunityRadarAlert]:
        """
        Scan active job matches to flag outstanding opportunities (high score, high salary,
        or unlockable skill alignments).
        """
        alerts = []
        
        # Sort matches by score descending
        sorted_matches = sorted(matches, key=lambda m: m.score, reverse=True)
        
        for m in sorted_matches[:5]:  # Focus on top matches
            job = jobs_dict.get(m.jobId)
            if not job:
                continue
            
            # 1. High Score Alignment Alert
            if m.score >= 85.0:
                alerts.append(OpportunityRadarAlert(
                    jobId=m.jobId,
                    reason=f"Dream match alert: you have a {m.score}% compatibility rating with {job.title} at {job.company}.",
                    scoreIncrease=m.score - 50.0,  # relative gain indicator
                    newSkillsUnlocked=m.skillsComparison.matched[:3]
                ))
                continue
                
            # 2. Key Unlocked Skills Alert
            matched_skills = m.skillsComparison.matched
            if len(matched_skills) >= 4:
                alerts.append(OpportunityRadarAlert(
                    jobId=m.jobId,
                    reason=f"Your profile strongly covers the required stack for {job.title} ({len(matched_skills)} core skills matched).",
                    scoreIncrease=15.0,
                    newSkillsUnlocked=matched_skills[:3]
                ))
                continue

            # 3. High Value Salary Bound Alert
            if job.salaryRange and job.salaryRange.max and job.salaryRange.max > 120000:
                alerts.append(OpportunityRadarAlert(
                    jobId=m.jobId,
                    reason=f"High-earning alignment found: {job.title} offers up to {job.salaryRange.max} USD.",
                    scoreIncrease=10.0,
                    newSkillsUnlocked=[]
                ))

        return alerts
