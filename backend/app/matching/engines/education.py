from typing import Tuple, Dict, Any
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class EducationEngine(BaseEngine):
    DEGREE_TIERS = {
        "none": 0,
        "high school": 1,
        "associates": 2,
        "bachelors": 3,
        "bs": 3,
        "ba": 3,
        "b.s.": 3,
        "b.a.": 3,
        "masters": 4,
        "ms": 4,
        "ma": 4,
        "m.s.": 4,
        "m.b.a.": 4,
        "mba": 4,
        "phd": 5,
        "p.h.d.": 5,
        "doctorate": 5
    }

    def parse_degree_tier(self, degree_str: str) -> int:
        cleaned = degree_str.strip().lower()
        # Direct lookup or substring search
        for k, v in self.DEGREE_TIERS.items():
            if k in cleaned:
                return v
        return 3  # Default to Bachelors level if unknown

    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        req_degree_str = job.educationRequirements.degreeRequired.lower()
        if req_degree_str == "none" or not req_degree_str:
            return 100.0, {"matched": True, "details": "No specific degree required."}

        req_tier = self.DEGREE_TIERS.get(req_degree_str, 3)

        # Get highest candidate degree
        highest_cand_tier = 0
        highest_cand_deg = "none"
        for edu in candidate.education:
            tier = self.parse_degree_tier(edu.degree)
            if tier > highest_cand_tier:
                highest_cand_tier = tier
                highest_cand_deg = edu.degree

        # Determine degree match points
        if highest_cand_tier >= req_tier:
            degree_score = 100.0
        else:
            # Underqualified
            if highest_cand_tier == 3 and req_tier == 4:
                degree_score = 50.0  # BS for MS
            elif highest_cand_tier == 3 and req_tier == 5:
                degree_score = 25.0  # BS for PhD
            elif highest_cand_tier == 4 and req_tier == 5:
                degree_score = 75.0  # MS for PhD
            else:
                degree_score = 0.0

        # Field of Study (Major) Match Multiplier
        req_majors = [m.lower().strip() for m in job.educationRequirements.fieldOfStudy]
        
        field_match_multiplier = 1.0
        major_matched = False
        
        if req_majors:
            field_match_multiplier = 0.25 # Default penalty for unrelated major
            for edu in candidate.education:
                cand_major = edu.fieldOfStudy.lower().strip()
                # Check for exact or substring match
                for req_major in req_majors:
                    if req_major in cand_major or cand_major in req_major:
                        field_match_multiplier = 1.0
                        major_matched = True
                        break
                    # Related majors check
                    if ("computer" in cand_major and "computer" in req_major) or \
                       ("software" in cand_major and "software" in req_major) or \
                       ("information" in cand_major and "information" in req_major) or \
                       ("data" in cand_major and "data" in req_major) or \
                       ("electrical" in cand_major and "electrical" in req_major):
                        field_match_multiplier = 0.85
                        major_matched = True
                        break
                if major_matched:
                    break

        final_score = degree_score * field_match_multiplier
        matched = final_score >= 70.0
        
        details_msg = f"Candidate's highest degree '{highest_cand_deg}' vs required '{req_degree_str}'."
        if req_majors:
            details_msg += f" Major check: {'Passed' if major_matched else 'Failed'}."

        details = {
            "matched": matched,
            "details": details_msg
        }

        return final_score, details
