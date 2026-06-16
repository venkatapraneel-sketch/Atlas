from typing import Tuple, Dict, Any, List
from app.matching.engines.base import BaseEngine
from app.schemas.matching import CandidateIntelligence, JobIntelligence, TransferableSkillEntry

class SkillEngine(BaseEngine):
    def normalize_skill(self, name: str) -> str:
        # Lowercase, strip spaces
        cleaned = name.strip().lower()
        # Resolve synonym
        return self.config.synonyms.get(cleaned, cleaned)

    def evaluate(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[float, Dict[str, Any]]:
        # Extract normalized candidate skills
        cand_skills = {}
        for skill in candidate.canonicalSkills:
            norm_name = self.normalize_skill(skill.name)
            cand_skills[norm_name] = skill

        matched = []
        missing = []
        transferable_entries = []
        critical_missing = []
        
        # We classify every required job skill
        total_req_points = 0.0
        earned_req_points = 0.0
        
        # Identify transferability clusters
        cluster_maps = self.config.transferability
        
        for job_skill in job.requiredSkills:
            norm_req = self.normalize_skill(job_skill.name)
            total_req_points += 1.0
            
            # 1. Direct match
            if norm_req in cand_skills:
                matched.append(job_skill.name)
                earned_req_points += 1.0
                continue
                
            # 2. Check transferable match
            is_transferable = False
            for cluster_name, cluster_skills in cluster_maps.items():
                if norm_req in cluster_skills:
                    # Find if candidate has ANY skill in this cluster
                    for cand_norm_name, cand_skill in cand_skills.items():
                        if cand_norm_name in cluster_skills and cand_norm_name != norm_req:
                            score = cluster_skills[cand_norm_name]
                            transferable_entries.append(TransferableSkillEntry(
                                requiredSkill=job_skill.name,
                                candidateSkill=cand_skill.name,
                                category=job_skill.category,
                                transferabilityScore=score
                            ))
                            earned_req_points += score
                            is_transferable = True
                            break
                    if is_transferable:
                        break
            
            if is_transferable:
                continue
                
            # 3. Related skills check (same taxonomy category)
            is_related = False
            req_category = job_skill.category
            category_skills = self.config.taxonomy.get(req_category, [])
            # Convert taxonomy list to normalized forms
            category_skills_norm = {self.normalize_skill(s) for s in category_skills}
            
            if norm_req in category_skills_norm:
                for cand_norm_name in cand_skills:
                    if cand_norm_name in category_skills_norm:
                        # Earn 0.5 points for general category match
                        earned_req_points += 0.5
                        is_related = True
                        break
            
            if is_related:
                # Still consider it missing, but credited partially
                missing.append(job_skill.name)
                continue
                
            # 4. Critical Missing
            if job_skill.isCritical:
                critical_missing.append(job_skill.name)
            else:
                missing.append(job_skill.name)

        # Handle preferred/bonus skills (adds up to 100 on preferred)
        total_pref = len(job.preferredSkills)
        matched_pref = 0
        for job_skill in job.preferredSkills:
            norm_pref = self.normalize_skill(job_skill.name)
            if norm_pref in cand_skills:
                matched_pref += 1
                matched.append(job_skill.name)
            else:
                # Check transferable for preferred
                is_trans = False
                for cluster_name, cluster_skills in cluster_maps.items():
                    if norm_pref in cluster_skills:
                        for cand_norm_name in cand_skills:
                            if cand_norm_name in cluster_skills:
                                matched_pref += 1
                                is_trans = True
                                break
                        if is_trans:
                            break
                
        # Calculate scores
        required_score = (earned_req_points / total_req_points * 100.0) if total_req_points > 0 else 100.0
        preferred_score = (matched_pref / total_pref * 100.0) if total_pref > 0 else 100.0
        
        # Skill engine final output is required_score
        # Preferred is kept in details for separate scoring weighting in coordinator/ranking
        details = {
            "matched": matched,
            "missing": missing,
            "transferable": transferable_entries,
            "criticalMissing": critical_missing,
            "required_score": required_score,
            "preferred_score": preferred_score
        }
        
        return required_score, details
