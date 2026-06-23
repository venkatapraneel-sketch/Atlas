from typing import Tuple, Dict, Any
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class RankingEngine(BaseEngine):
    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        # Non-scoring placeholder. Evaluates scoring aggregation.
        return 100.0, {}

    def aggregate_score(self, scores: Dict[str, float], penalties_count: Dict[str, int]) -> Tuple[float, str, Dict[str, float]]:
        weights = self.config.weights
        penalties = self.config.penalties

        total_weight = 0.0
        weighted_sum = 0.0
        raw_breakdown = {}

        # 1. Calculate weighted scores
        for name, score in scores.items():
            weight = weights.get(name, 0.0)
            if weight > 0.0:
                weighted_sum += (score / 100.0) * weight
                total_weight += weight
                raw_breakdown[name] = round((score / 100.0) * weight, 2)
            else:
                raw_breakdown[name] = 0.0

        base_score = (weighted_sum / total_weight * 100.0) if total_weight > 0.0 else 0.0

        # 2. Apply dealbreaker penalties
        total_penalties = 0.0
        for p_name, count in penalties_count.items():
            p_val = penalties.get(p_name, 0.0)
            if p_val > 0.0 and count > 0:
                total_penalties += count * p_val

        # 3. Final Overall Score
        final_score = base_score - total_penalties
        final_score = min(100.0, max(0.0, final_score))
        final_score = round(final_score, 1)

        # 4. Map to tier
        thresholds = self.config.thresholds
        if final_score >= thresholds.get("dreamMatch", 95.0):
            tier = "Dream Match"
        elif final_score >= thresholds.get("excellentMatch", 85.0):
            tier = "Excellent Match"
        elif final_score >= thresholds.get("strongMatch", 75.0):
            tier = "Strong Match"
        elif final_score >= thresholds.get("goodMatch", 65.0):
            tier = "Good Match"
        elif final_score >= thresholds.get("growthOpportunity", 55.0):
            tier = "Growth Opportunity"
        elif final_score >= thresholds.get("stretchRole", 45.0):
            tier = "Stretch Role"
        else:
            tier = "Weak Match"

        # 5. Map raw_breakdown keys → Convex schema keys:
        #    { Skills, Experience, Projects, Education, Domain, Title, Location, Leadership, Dealbreakers }
        breakdown: Dict[str, float] = {
            "Skills": round(
                raw_breakdown.get("requiredSkills", 0.0)
                + raw_breakdown.get("preferredSkills", 0.0)
                + raw_breakdown.get("certifications", 0.0),
                2,
            ),
            "Experience": raw_breakdown.get("experience", 0.0),
            "Projects": raw_breakdown.get("projects", 0.0),
            "Education": raw_breakdown.get("education", 0.0),
            "Domain": raw_breakdown.get("domainSimilarity", 0.0),
            "Title": raw_breakdown.get("titleSimilarity", 0.0),
            "Location": raw_breakdown.get("locationPreference", 0.0),
            "Leadership": raw_breakdown.get("leadership", 0.0),
            "Dealbreakers": -round(total_penalties, 2),
        }

        return final_score, tier, breakdown
