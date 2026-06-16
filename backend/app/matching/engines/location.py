from typing import Tuple, Dict, Any
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class LocationEngine(BaseEngine):
    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        job_policy = job.remotePolicy.lower().strip()
        
        # In case location is not directly under candidate (to prevent compilation issues),
        # we check for candidate.location, else default.
        cand_loc = getattr(candidate, "location", "unspecified").lower().strip()
        job_loc = getattr(job, "location", "unspecified").lower().strip() # Job location

        # 1. Remote is always compatible
        if job_policy == "remote":
            return 100.0, {
                "compatible": True,
                "candidateLocation": cand_loc,
                "jobLocation": job_loc,
                "details": "Job is remote. Fully compatible."
            }

        # 2. Onsite/Hybrid checks city/state matching
        if cand_loc == "unspecified" or job_loc == "unspecified":
            # Neutral compatibility
            return 50.0, {
                "compatible": False,
                "candidateLocation": cand_loc,
                "jobLocation": job_loc,
                "details": "Location details are unspecified."
            }

        # Substring city/state check
        if cand_loc in job_loc or job_loc in cand_loc:
            score = 100.0
            compatible = True
            details_msg = f"Locations match: Candidate is in '{cand_loc}', Job is in '{job_loc}'."
        else:
            # Relocation check: if different cities, score 0
            score = 0.0
            compatible = False
            details_msg = f"Location mismatch: Job is '{job_policy}' in '{job_loc}', candidate resides in '{cand_loc}'."

        # Apply configurable penalty for location mismatch
        if not compatible:
            score = max(0.0, score - self.config.penalties.get("locationMismatch", 20.0))

        details = {
            "compatible": compatible,
            "candidateLocation": cand_loc,
            "jobLocation": job_loc,
            "details": details_msg
        }

        return score, details
