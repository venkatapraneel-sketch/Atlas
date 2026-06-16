from typing import Tuple, Dict, Any
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class EmploymentEngine(BaseEngine):
    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        job_type = getattr(job, "employmentType", "full-time")
        if not job_type:
            job_type = "full-time"
            
        job_type = job_type.lower().strip()

        # In case preference is not explicitly mapped, default to True
        cand_pref = getattr(candidate, "employmentPreferences", ["full-time", "internship"])
        cand_pref_lower = [p.lower().strip() for p in cand_pref]

        compatible = (job_type in cand_pref_lower) or ("intern" in job_type and "internship" in cand_pref_lower)
        
        score = 100.0 if compatible else 0.0
        
        # Apply mismatch penalty
        if not compatible:
            score = max(0.0, score - self.config.penalties.get("employmentMismatch", 15.0))

        details = {
            "compatible": compatible,
            "required": job_type,
            "preferred": cand_pref
        }

        return score, details
