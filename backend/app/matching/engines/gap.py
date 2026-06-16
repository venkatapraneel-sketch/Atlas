from typing import Tuple, Dict, Any, List, Set
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence

class GapEngine(BaseEngine):
    def normalize_skill(self, name: str) -> str:
        cleaned = name.strip().lower()
        return self.config.synonyms.get(cleaned, cleaned)

    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        cand_skills: Set[str] = {self.normalize_skill(s.name) for s in candidate.canonicalSkills}
        
        top_missing_skills: List[str] = []
        top_strengths: List[str] = []
        weaknesses: List[str] = []
        missing_certs: List[str] = []
        experience_gaps: List[str] = []
        education_gaps: List[str] = []
        project_gaps: List[str] = []

        # 1. Skills deficiencies
        for js in job.requiredSkills:
            norm_name = self.normalize_skill(js.name)
            if norm_name not in cand_skills:
                # Check if transferable
                is_trans = False
                for cluster_name, cluster_skills in self.config.transferability.items():
                    if norm_name in cluster_skills:
                        for cs in cand_skills:
                            if cs in cluster_skills:
                                is_trans = True
                                break
                if not is_trans:
                    top_missing_skills.append(js.name)
                    if js.isCritical:
                        weaknesses.append(f"Missing critical skill: {js.name}")

        # Strengths
        for js in job.requiredSkills:
            norm_name = self.normalize_skill(js.name)
            if norm_name in cand_skills:
                top_strengths.append(f"Proficient in {js.name}")

        # 2. Experience check
        req_years = job.experienceRequirements.minYears
        cand_years = candidate.experienceYears
        if cand_years >= req_years:
            if req_years > 0:
                top_strengths.append(f"Exceeds required experience: {cand_years:.1f} years vs {req_years:.1f} years required")
        else:
            diff = req_years - cand_years
            experience_gaps.append(f"Needs {diff:.1f} more years of experience (has {cand_years:.1f}, requires {req_years:.1f})")
            weaknesses.append("Experience duration falls below target requirements")

        # 3. Education Check
        # Simplified degree verification for strengths
        # BS=3, MS=4, PhD=5
        DEGREE_LEVELS = {"bs": 3, "ms": 4, "phd": 5}
        req_deg = job.educationRequirements.degreeRequired.lower()
        req_lvl = DEGREE_LEVELS.get(req_deg, 0)
        
        cand_lvl = 0
        for edu in candidate.education:
            edu_deg = edu.degree.lower()
            lvl = 3 if "bachelor" in edu_deg or "bs" in edu_deg else (4 if "master" in edu_deg or "ms" in edu_deg else (5 if "phd" in edu_deg or "doctor" in edu_deg else 2))
            if lvl > cand_lvl:
                cand_lvl = lvl

        if req_lvl > 0:
            if cand_lvl < req_lvl:
                education_gaps.append(f"Requires '{req_deg}' degree level")
                weaknesses.append("Degree level below requirement")
            elif cand_lvl > req_lvl:
                top_strengths.append(f"Advanced degree: Candidate has higher level than required '{req_deg}'")

        # 4. Project Check
        proj_techs = set()
        for p in candidate.projects:
            for t in p.technologies:
                proj_techs.add(self.normalize_skill(t))
                
        req_techs = {self.normalize_skill(s.name) for s in job.requiredSkills}
        proj_intersection = req_techs.intersection(proj_techs)
        if len(proj_techs) > 0 and len(proj_intersection) == 0:
            project_gaps.append("Projects do not demonstrate experience in target tech stack")

        # 5. Career Summary Summary
        career_sum = f"Candidate is a '{candidate.seniorityEstimate}' with expertise in {', '.join(candidate.careerDomains[:3])}."

        details = {
            "topMissingSkills": top_missing_skills[:5],
            "topStrengths": top_strengths[:5],
            "weaknesses": weaknesses[:3],
            "missingCertifications": missing_certs,
            "experienceGaps": experience_gaps,
            "educationGaps": education_gaps,
            "projectGaps": project_gaps,
            "careerSummary": career_sum
        }

        # Non-scoring engine returns 100
        return 100.0, details
