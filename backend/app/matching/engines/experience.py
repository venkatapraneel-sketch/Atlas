from typing import Tuple, Dict, Any
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class ExperienceEngine(BaseEngine):
    SENIORITY_LEVELS = {
        "intern": 0,
        "junior": 1,
        "entry": 1,
        "mid": 2,
        "senior": 3,
        "lead": 4
    }

    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        cand_years = candidate.experienceYears
        req_years = job.experienceRequirements.minYears

        # 1. Base Score
        if req_years <= 0.0:
            score = 100.0
        else:
            score = min(100.0, (cand_years / req_years) * 100.0)

        # 2. Seniority Level Match
        cand_level_str = candidate.seniorityEstimate.lower()
        req_level_str = job.experienceRequirements.seniorityRequired.lower()

        cand_level = self.SENIORITY_LEVELS.get(cand_level_str, 1)
        req_level = self.SENIORITY_LEVELS.get(req_level_str, 1)

        seniority_mismatch = False
        details_msg = f"Candidate has {cand_years:.1f} years of experience vs required {req_years:.1f} years."

        if cand_level < req_level:
            # Candidate is junior to job requirement
            seniority_mismatch = True
            mismatch_diff = req_level - cand_level
            # Subtract 15 points per level difference for sub-seniority
            level_penalty = mismatch_diff * 15.0
            score = max(0.0, score - level_penalty)
            details_msg += f" Seniority mismatch: Candidate is '{cand_level_str}' but job requires '{req_level_str}'."

        matched = score >= 70.0

        details = {
            "matched": matched,
            "requiredYears": req_years,
            "actualYears": cand_years,
            "seniorityMismatch": seniority_mismatch,
            "details": details_msg
        }

        return score, details
