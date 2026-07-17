from typing import Tuple, Dict, Any, List, Set
import re
import logging
import numpy as np
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence
from app.embeddings.model import EmbeddingModel

logger = logging.getLogger(__name__)

class GapEngine(BaseEngine):
    _embedding_cache = {}

    def _get_embedding(self, text: str, local_model: Any) -> np.ndarray:
        if text not in self._embedding_cache:
            self._embedding_cache[text] = local_model.encode(
                text,
                normalize_embeddings=True,
                show_progress_bar=False
            )
        return self._embedding_cache[text]

    def normalize_skill(self, name: str) -> str:
        cleaned = name.strip().lower()
        return self.config.synonyms.get(cleaned, cleaned)

    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        cand_skill_names = [s.name for s in candidate.canonicalSkills]
        cand_skills_norm = {self.normalize_skill(s) for s in cand_skill_names}
        
        top_missing_skills: List[str] = []
        top_strengths: List[str] = []
        weaknesses: List[str] = []
        missing_certs: List[str] = []
        experience_gaps: List[str] = []
        education_gaps: List[str] = []
        project_gaps: List[str] = []

        # 1. Bucket-based Skill Classification
        clearly_met: List[str] = []
        partially_met: List[str] = []
        missing: List[str] = []

        # Check local embedding model availability
        local_model = None
        try:
            if EmbeddingModel._initialized and EmbeddingModel._instance is not None:
                instance = EmbeddingModel._instance
                if not instance.is_fallback and instance._model is not None:
                    local_model = instance._model
        except Exception as e:
            logger.warning(f"Could not load local model in GapEngine: {e}")

        # Check skills deficiencies
        for js in job.requiredSkills:
            norm_name = self.normalize_skill(js.name)
            
            # 1.1 Direct match
            if norm_name in cand_skills_norm:
                clearly_met.append(js.name)
                top_strengths.append(f"Proficient in {js.name}")
                continue
                
            # 1.2 Check transferable cluster match
            is_transferable = False
            for cluster_name, cluster_skills in self.config.transferability.items():
                if norm_name in cluster_skills:
                    for cs in cand_skills_norm:
                        if cs in cluster_skills:
                            partially_met.append(f"{js.name} (Transferable: user has {cs})")
                            is_transferable = True
                            break
                    if is_transferable:
                         break
            if is_transferable:
                continue

            # 1.3 Semantic match (local sentence-transformers cosine similarity)
            is_semantic = False
            if local_model is not None:
                try:
                    req_emb = self._get_embedding(js.name, local_model)
                    
                    # Compare to candidate skills
                    for cs in cand_skill_names:
                        cs_emb = self._get_embedding(cs, local_model)
                        sim = float(np.dot(req_emb, cs_emb))
                        if sim > 0.65:
                            partially_met.append(f"{js.name} (Related to {cs})")
                            is_semantic = True
                            break
                            
                    # Compare to candidate project technologies if not matched
                    if not is_semantic:
                        for proj in candidate.projects:
                            for tech in proj.technologies:
                                tech_emb = self._get_embedding(tech, local_model)
                                sim = float(np.dot(req_emb, tech_emb))
                                if sim > 0.65:
                                    partially_met.append(f"{js.name} (Related to project tech {tech})")
                                    is_semantic = True
                                    break
                            if is_semantic:
                                break
                except Exception as e:
                    logger.warning(f"Local embedding similarity check failed: {e}")

            if is_semantic:
                continue

            # 1.4 Category match (same taxonomy category)
            is_related = False
            req_category = js.category
            category_skills = self.config.taxonomy.get(req_category, [])
            category_skills_norm = {self.normalize_skill(s) for s in category_skills}
            
            if norm_name in category_skills_norm:
                for cs in cand_skills_norm:
                    if cs in category_skills_norm:
                        partially_met.append(f"{js.name} (Category match: user has {cs})")
                        is_related = True
                        break
            
            if is_related:
                continue

            # 1.5 Truly missing
            missing.append(js.name)
            top_missing_skills.append(js.name)
            if js.isCritical:
                weaknesses.append(f"Missing critical skill: {js.name}")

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

        # 5. Career Summary
        career_sum = f"Candidate is a '{candidate.seniorityEstimate}' with expertise in {', '.join(candidate.careerDomains[:3])}."

        details = {
            "topMissingSkills": top_missing_skills[:5],
            "topStrengths": top_strengths[:5],
            "weaknesses": weaknesses[:3],
            "missingCertifications": missing_certs,
            "experienceGaps": experience_gaps,
            "educationGaps": education_gaps,
            "projectGaps": project_gaps,
            "careerSummary": career_sum,
            "clearlyMet": clearly_met,
            "partiallyMet": partially_met,
            "missing": missing
        }

        # Non-scoring engine returns 100
        return 100.0, details

