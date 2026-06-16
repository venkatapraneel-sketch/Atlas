from typing import Tuple, Dict, Any, Set
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class TechnologyEngine(BaseEngine):
    def normalize_skill(self, name: str) -> str:
        cleaned = name.strip().lower()
        return self.config.synonyms.get(cleaned, cleaned)

    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        # Exclude languages, check frameworks, cloud, devops, databases, tools
        tech_categories = {"frontend", "backend", "cloud", "devops", "databases", "developer tools", "testing", "mobile", "ai / machine learning", "data engineering"}
        
        cand_techs: Set[str] = set()
        for skill in candidate.canonicalSkills:
            if skill.category.lower() in tech_categories:
                cand_techs.add(self.normalize_skill(skill.name))

        job_techs: Set[str] = set()
        for skill in job.requiredSkills:
            if skill.category.lower() in tech_categories:
                job_techs.add(self.normalize_skill(skill.name))

        if not job_techs:
            # Check preferred
            for skill in job.preferredSkills:
                if skill.category.lower() in tech_categories:
                    job_techs.add(self.normalize_skill(skill.name))

        if not job_techs:
            return 100.0, {"coverage": 1.0, "matched": [], "missing": []}

        matched = list(job_techs.intersection(cand_techs))
        missing = list(job_techs.difference(cand_techs))
        coverage = len(matched) / len(job_techs)
        score = coverage * 100.0

        details = {
            "coverage": coverage,
            "matched": matched,
            "missing": missing
        }

        return score, details
