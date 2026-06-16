from typing import Tuple, Dict, Any, Set
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class CertificationEngine(BaseEngine):
    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        req_certs: Set[str] = set()
        
        # Check if job intelligence specifies certifications in legal or other sections
        # Note: If not explicitly represented, parse from requirements list
        # For simplicity in Phase 4 matching rules:
        # We look for certifications in job requiredSkills (if mapped as cert category)
        for skill in job.requiredSkills:
            if skill.category.lower() == "certifications":
                req_certs.add(skill.name.lower().strip())

        if not req_certs:
            return 100.0, {"matched": True, "details": "No specific certifications required."}

        cand_certs = set()
        if candidate.certifications:
            for cert in candidate.certifications:
                cand_certs.add(cert.name.lower().strip())

        intersection = req_certs.intersection(cand_certs)
        relevance = len(intersection) / len(req_certs)
        score = relevance * 100.0

        details = {
            "matched": score >= 100.0,
            "details": f"Candidate holds {len(intersection)}/{len(req_certs)} required certifications."
        }

        return score, details
