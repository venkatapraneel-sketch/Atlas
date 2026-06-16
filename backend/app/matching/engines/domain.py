from typing import Tuple, Dict, Any, Set
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class DomainEngine(BaseEngine):
    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        cand_domains: Set[str] = {d.lower().strip() for d in candidate.careerDomains}
        
        # Determine job domains from required skills categories or title keywords
        job_domains: Set[str] = set()
        
        # Simple heuristics to map title to career domains
        title_lower = job.jobId.lower()  # In standard case, we'd use title, but job intelligence or details work
        # Let's check the required skills categories
        for skill in job.requiredSkills:
            cat = skill.category.lower()
            if "frontend" in cat:
                job_domains.add("frontend")
            elif "backend" in cat:
                job_domains.add("backend")
            elif "ai" in cat or "machine learning" in cat:
                job_domains.add("ml")
            elif "devops" in cat or "cloud" in cat:
                job_domains.add("devops")
            elif "data engineering" in cat:
                job_domains.add("data")
            elif "cybersecurity" in cat:
                job_domains.add("security")
            elif "mobile" in cat:
                job_domains.add("mobile")

        if not job_domains:
            # Default to fullstack/general
            job_domains.add("fullstack")

        intersection = cand_domains.intersection(job_domains)
        if intersection:
            score = 100.0
        elif "fullstack" in cand_domains or "fullstack" in job_domains:
            # Full stack matches frontend or backend partially
            score = 75.0
        else:
            score = 0.0

        details = {
            "matchingDomains": list(intersection),
            "details": f"Candidate domains '{cand_domains}' vs job domains '{job_domains}'."
        }

        return score, details
