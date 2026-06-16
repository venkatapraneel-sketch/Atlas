from typing import Tuple, Dict, Any
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class LeadershipEngine(BaseEngine):
    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        has_leadership = False
        if candidate.leadership and len(candidate.leadership) > 0:
            has_leadership = True

        score = 100.0 if has_leadership else 0.0
        details = {
            "present": has_leadership,
            "details": "Candidate has leadership experience listed." if has_leadership else "No specific leadership experience found."
        }

        return score, details
