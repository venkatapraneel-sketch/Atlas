from typing import Tuple, Dict, Any
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class ExplanationEngine(BaseEngine):
    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        # Non-scoring analysis engine. Returns 100 and a stub details.
        # The actual explanation text compiles dynamically in the Matching Coordinator
        # when it has all final engine scores and weights.
        return 100.0, {
            "details": "Explanation engine placeholder. See Matching Coordinator for dynamic synthesis."
        }

    def generate_explanation(self, score: float, breakdown: Dict[str, float], missing_skills: list[str]) -> str:
        # Formulates user-friendly text
        skills_points = breakdown.get("Skills", 0.0)
        exp_points = breakdown.get("Experience", 0.0)
        
        explanation = f"Compatibility score is {score:.1f}%. "
        if score >= 85:
            explanation += "Excellent fit! "
        elif score >= 75:
            explanation += "Strong fit! "
        elif score >= 55:
            explanation += "Good foundation, with some growth areas. "
        else:
            explanation += "Significant gaps identified. "
            
        explanation += f"Calculated as Skills contribution (+{skills_points:.1f} pts), and Experience duration (+{exp_points:.1f} pts)."
        if missing_skills:
            explanation += f" Gaps include missing required skills: {', '.join(missing_skills[:3])}."
            
        return explanation
