from typing import Tuple, Dict, Any, Set
import re
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class TitleEngine(BaseEngine):
    def clean_tokens(self, text: str) -> Set[str]:
        # Lowercase, find alphanumeric words of length > 1
        words = re.findall(r"\b[a-z0-9+]{2,}\b", text.lower())
        # Remove common stop words or title noise
        noise = {"engineer", "developer", "intern", "co-op", "specialist", "junior", "senior", "lead", "staff", "associate", "internship", "graduate", "new", "grad"}
        return {w for w in words if w not in noise}

    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        # In case job title is not explicitly passed in JobIntelligence (to prevent compilation issues),
        # we check if 'title' attribute exists, otherwise fallback to jobId.
        job_title = getattr(job, "title", job.jobId)
        
        job_tokens = self.clean_tokens(job_title)
        
        if not job_tokens:
            return 100.0, {"similarity": 1.0, "details": "Job title contains generic keywords only."}

        # Gather candidate tokens across past roles and summary
        cand_tokens: Set[str] = set()
        for interval in candidate.experienceTimeline.intervals:
            cand_tokens.update(self.clean_tokens(interval.role))
            
        cand_tokens.update(self.clean_tokens(candidate.careerSummary))

        intersection = job_tokens.intersection(cand_tokens)
        
        # Calculate overlap score
        similarity = len(intersection) / len(job_tokens)
        score = similarity * 100.0

        details = {
            "similarity": similarity,
            "matchedTokens": list(intersection),
            "details": f"Job title tokens: {list(job_tokens)}. Matched: {list(intersection)}."
        }

        return score, details
