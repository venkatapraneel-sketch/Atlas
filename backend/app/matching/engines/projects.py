from typing import Tuple, Dict, Any, Set
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class ProjectEngine(BaseEngine):
    def normalize_skill(self, name: str) -> str:
        cleaned = name.strip().lower()
        return self.config.synonyms.get(cleaned, cleaned)

    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        # Gather all unique normalized project technologies
        project_techs: Set[str] = set()
        for proj in candidate.projects:
            for tech in proj.technologies:
                project_techs.add(self.normalize_skill(tech))

        # Check required job skills
        req_skills: Set[str] = set()
        for s in job.requiredSkills:
            req_skills.add(self.normalize_skill(s.name))

        if not req_skills:
            # If no skills are required, check preferred
            for s in job.preferredSkills:
                req_skills.add(self.normalize_skill(s.name))

        if not req_skills:
            score = 100.0
            relevance = 1.0
            details_msg = "No required tech stack listed. Projects default to relevant."
        else:
            intersection = req_skills.intersection(project_techs)
            relevance = len(intersection) / len(req_skills)
            score = relevance * 100.0
            details_msg = f"Candidate projects cover {len(intersection)}/{len(req_skills)} required tech skills."

        details = {
            "relevanceScore": relevance,
            "matchedTechs": list(req_skills.intersection(project_techs)),
            "details": details_msg
        }

        return score, details
