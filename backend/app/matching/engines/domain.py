from typing import Tuple, Dict, Any, Set
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class DomainEngine(BaseEngine):
    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        cand_domains: Set[str] = {d.lower().strip() for d in candidate.careerDomains}
        
        # Determine job domains from required skills categories or title keywords
        job_domains: Set[str] = set()
        
        # Simple heuristics to map title to career domains
        title_lower = job.title.lower()
        
        # Title-based heuristics to classify job domains
        if "frontend" in title_lower:
            job_domains.add("frontend")
        if "backend" in title_lower:
            job_domains.add("backend")
        if "full stack" in title_lower or "fullstack" in title_lower:
            job_domains.add("fullstack")
        if any(w in title_lower for w in ["machine learning", "ml", "ai", "artificial intelligence"]):
            job_domains.add("ml")
        if any(w in title_lower for w in ["devops", "infrastructure", "sre", "cloud"]):
            job_domains.add("devops")
        if "data" in title_lower:
            job_domains.add("data")
        if any(w in title_lower for w in ["cyber", "security"]):
            job_domains.add("security")
        if any(w in title_lower for w in ["mobile", "android", "ios"]):
            job_domains.add("mobile")

        # Classify non-technical roles
        non_tech_titles = {
            "receptionist", "clerk", "cashier", "attendant", "driver", "operator", "secretary", 
            "assistant", "sales associate", "customer service", "front desk", "retail", "barista", 
            "waiter", "waitress", "janitor", "packer", "assembler", "caregiver", "host", "hostess", 
            "cook", "nurse", "teller", "coordinator"
        }
        is_non_tech = any(w in title_lower for w in non_tech_titles) and not any(w in title_lower for w in ["software", "engineer", "developer", "programmer", "technician"])
        if is_non_tech:
            job_domains.add("non-technical")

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
