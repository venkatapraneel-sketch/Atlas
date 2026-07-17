import time
import hashlib
import json
import logging
from typing import List, Tuple, Dict, Any, Optional

from app.schemas.matching import (
    CandidateIntelligence,
    JobIntelligence,
    MatchIntelligence,
    AlgorithmConfig,
    SkillsComparison,
    Alignments,
    EducationAlignment,
    ExperienceAlignment,
    ProjectsAlignment,
    LocationAlignment,
    GapAnalysis,
    CareerAlignmentEntry,
    MatchMetadata
)
from app.matching.engines.skills import SkillEngine
from app.matching.engines.experience import ExperienceEngine
from app.matching.engines.projects import ProjectEngine
from app.matching.engines.education import EducationEngine
from app.matching.engines.leadership import LeadershipEngine
from app.matching.engines.certifications import CertificationEngine
from app.matching.engines.technology import TechnologyEngine
from app.matching.engines.domain import DomainEngine
from app.matching.engines.title import TitleEngine
from app.matching.engines.location import LocationEngine
from app.matching.engines.employment import EmploymentEngine
from app.matching.engines.gap import GapEngine
from app.matching.engines.explanation import ExplanationEngine
from app.matching.engines.ranking import RankingEngine

logger = logging.getLogger(__name__)

class MatchingCoordinator:
    def __init__(self, config: Optional[AlgorithmConfig] = None):
        self.config = config or AlgorithmConfig()

    def generate_hash(self, data: Any) -> str:
        """Helper to generate deterministic hash signatures for caching."""
        dumped = json.dumps(data, sort_keys=True, default=str)
        return hashlib.md5(dumped.encode("utf-8")).hexdigest()

    def get_version_signatures(self, candidate: CandidateIntelligence, job: JobIntelligence) -> Tuple[str, str]:
        """Generate version hash signatures for candidate profile and job data."""
        # Candidate profile version based on skills, timeline, and location
        profile_data = {
            "skills": [s.model_dump() for s in candidate.canonicalSkills],
            "experienceTimeline": candidate.experienceTimeline.model_dump(),
            "experienceYears": candidate.experienceYears,
            "location": candidate.location
        }
        profile_version = self.generate_hash(profile_data)

        # Job version based on required skills, remote policy, and location
        job_data = {
            "requiredSkills": [s.model_dump() for s in job.requiredSkills],
            "preferredSkills": [s.model_dump() for s in job.preferredSkills],
            "educationRequirements": job.educationRequirements.model_dump(),
            "experienceRequirements": job.experienceRequirements.model_dump(),
            "remotePolicy": job.remotePolicy,
            "location": job.location,
            "employmentType": job.employmentType
        }
        job_version = self.generate_hash(job_data)

        return profile_version, job_version

    def calculate_career_alignments(self, candidate: CandidateIntelligence) -> List[CareerAlignmentEntry]:
        """Calculate dynamic career domain compatibility based on skill taxonomy categories."""
        alignments = []
        taxonomy = self.config.taxonomy
        
        cand_skills_norm = {s.name.strip().lower() for s in candidate.canonicalSkills}
        
        paths = [
            ("Backend Engineering", ["Backend", "Databases", "Programming Languages"]),
            ("Frontend Engineering", ["Frontend", "Programming Languages"]),
            ("Full Stack", ["Frontend", "Backend", "Databases", "Programming Languages"]),
            ("AI / ML", ["AI / Machine Learning", "Programming Languages"]),
            ("Data Engineering", ["Data Engineering", "Databases"]),
            ("DevOps", ["DevOps", "Cloud"]),
            ("Mobile", ["Mobile"]),
            ("Cloud", ["Cloud"]),
            ("Cybersecurity", ["Cybersecurity"]),
            ("Research", ["AI / Machine Learning", "Programming Languages"])
        ]

        for path_name, categories in paths:
            # Count skills in categories
            target_keywords = []
            for cat in categories:
                target_keywords.extend(taxonomy.get(cat, []))
            
            target_keywords_norm = {k.strip().lower() for k in target_keywords}
            if not target_keywords_norm:
                score = 0.0
            else:
                matches = cand_skills_norm.intersection(target_keywords_norm)
                score = min(1.0, len(matches) / 5.0)  # Max compatibility if candidate has 5+ matching skills
                
            # Boost score if career domains or summary overlaps
            boost = 0.0
            summary_lower = candidate.careerSummary.lower()
            for cat in categories:
                if cat.lower() in summary_lower:
                    boost += 0.15
            for domain in candidate.careerDomains:
                if domain.lower() in path_name.lower():
                    boost += 0.20
                    
            final_score = min(1.0, score + boost)
            
            # Simple reasoning string
            reasoning = f"Matched {len(cand_skills_norm.intersection(target_keywords_norm))} canonical skills in domain categories."
            if boost > 0:
                reasoning += " Career summary/target domain aligns directly with this path."

            alignments.append(CareerAlignmentEntry(
                path=path_name,
                score=round(final_score, 2),
                reasoning=reasoning
            ))

        return alignments

    def match(self, candidate: CandidateIntelligence, job: JobIntelligence, cache_status: str = "miss") -> MatchIntelligence:
        """
        Orchestrate the 14 isolated engines deterministic matching pipeline.
        Execution pipeline:
        Validation -> Matching Engines -> Gap Analysis -> Ranking -> Explanation -> Persistence.
        """
        start_time = time.time()

        # 1. Instantiate Engines
        skill_engine = SkillEngine(self.config)
        exp_engine = ExperienceEngine(self.config)
        proj_engine = ProjectEngine(self.config)
        edu_engine = EducationEngine(self.config)
        lead_engine = LeadershipEngine(self.config)
        cert_engine = CertificationEngine(self.config)
        tech_engine = TechnologyEngine(self.config)
        dom_engine = DomainEngine(self.config)
        title_engine = TitleEngine(self.config)
        loc_engine = LocationEngine(self.config)
        emp_engine = EmploymentEngine(self.config)
        gap_engine = GapEngine(self.config)
        explanation_engine = ExplanationEngine(self.config)
        ranking_engine = RankingEngine(self.config)

        # 2. Evaluate base scores
        skill_score, skill_details = skill_engine.evaluate(candidate, job)
        exp_score, exp_details = exp_engine.evaluate(candidate, job)
        proj_score, proj_details = proj_engine.evaluate(candidate, job)
        edu_score, edu_details = edu_engine.evaluate(candidate, job)
        lead_score, lead_details = lead_engine.evaluate(candidate, job)
        cert_score, cert_details = cert_engine.evaluate(candidate, job)
        tech_score, tech_details = tech_engine.evaluate(candidate, job)
        dom_score, dom_details = dom_engine.evaluate(candidate, job)
        title_score, title_details = title_engine.evaluate(candidate, job)
        loc_score, loc_details = loc_engine.evaluate(candidate, job)
        emp_score, emp_details = emp_engine.evaluate(candidate, job)

        # 3. Gap Analysis
        _, gap_details = gap_engine.evaluate(candidate, job)

        # 4. Count penalties
        # Detect technical-to-non-technical mismatch
        tech_domains = {"backend", "frontend", "fullstack", "ml", "devops", "data", "security", "mobile", "software", "engineering"}
        candidate_domains = {d.lower().strip() for d in candidate.careerDomains}
        has_tech_domains = bool(candidate_domains.intersection(tech_domains))
        
        tech_keywords = {"python", "javascript", "react", "java", "c++", "c#", "golang", "rust", "typescript", "sql", "git", "aws", "docker", "kubernetes", "machine learning", "software"}
        candidate_skills = {s.name.lower().strip() for s in candidate.canonicalSkills}
        has_tech_skills = bool(candidate_skills.intersection(tech_keywords))
        
        is_tech_candidate = has_tech_domains or has_tech_skills

        non_tech_titles = {
            "receptionist", "clerk", "cashier", "attendant", "driver", "operator", "secretary", 
            "assistant", "sales associate", "customer service", "front desk", "retail", "barista", 
            "waiter", "waitress", "janitor", "packer", "assembler", "caregiver", "host", "hostess", 
            "cook", "nurse", "teller", "coordinator", "administrative", "admin", "office manager"
        }
        job_title_lower = job.title.lower().strip()
        is_non_tech_title = any(term in job_title_lower for term in non_tech_titles)
        is_tech_support_or_engineer = any(term in job_title_lower for term in ["software", "engineer", "developer", "programmer", "technician", "support", "helpdesk", "administrator"])
        
        is_non_tech_job = is_non_tech_title and not is_tech_support_or_engineer

        domain_mismatch = 0
        if is_tech_candidate and is_non_tech_job:
            domain_mismatch = 1
            if "domainMismatch" not in self.config.penalties:
                self.config.penalties["domainMismatch"] = 35.0

        penalties_count = {
            "criticalMissingSkill": len(skill_details.get("criticalMissing", [])),
            "seniorityMismatch": 1 if exp_details.get("seniorityMismatch") else 0,
            "locationMismatch": 1 if not loc_details.get("compatible") else 0,
            "employmentMismatch": 1 if not emp_details.get("compatible") else 0,
            "degreeMismatch": 1 if not edu_details.get("matched") else 0,
            "domainMismatch": domain_mismatch
        }

        # 5. Ranking Engine (Aggregation)
        engine_scores = {
            "requiredSkills": skill_score,
            "preferredSkills": skill_details.get("preferred_score", 100.0),
            "experience": exp_score,
            "projects": proj_score,
            "education": edu_score,
            "leadership": lead_score,
            "certifications": cert_score,
            "domainSimilarity": dom_score,
            "titleSimilarity": title_score,
            "locationPreference": loc_score,
            "employmentType": emp_score
        }

        final_score, difficulty_tier, breakdown = ranking_engine.aggregate_score(engine_scores, penalties_count)

        # 6. Explanation Engine
        explanation = explanation_engine.generate_explanation(
            final_score, breakdown, skill_details.get("criticalMissing", [])
        )

        # 7. Match Confidence rating
        # Completeness of profile: summary, education, skills, projects
        resume_comp = 0.25 * (1 if candidate.careerSummary else 0) + \
                      0.25 * (1 if candidate.education else 0) + \
                      0.25 * (1 if candidate.canonicalSkills else 0) + \
                      0.25 * (1 if candidate.projects else 0)
                      
        job_comp = 0.25 * (1 if job.requiredSkills else 0) + \
                   0.25 * (1 if job.educationRequirements.degreeRequired else 0) + \
                   0.25 * (1 if job.experienceRequirements.minYears else 0) + \
                   0.25 * (1 if job.responsibilities else 0)

        # Extraction confidence proxy from metadata
        extraction_conf = getattr(candidate.resumeQuality, "completeness", 0.90)
        url_conf = getattr(job, "atsConfidence", 0.90) if getattr(job, "atsConfidence", None) is not None else 0.90
        
        confidence_val = (
            0.3 * resume_comp +
            0.2 * job_comp +
            0.2 * extraction_conf +
            0.2 * url_conf +
            0.1 * 1.0  # Data quality constant
        )
        confidence = round(confidence_val * 100.0, 1)

        # 8. Career alignments
        career_alignment = self.calculate_career_alignments(candidate)

        # 9. Signatures and Meta
        profile_version, job_version = self.get_version_signatures(candidate, job)
        processing_time = round((time.time() - start_time) * 1000.0, 1)

        metadata = MatchMetadata(
            algorithmVersion=self.config.version,
            weightsVersion="w1.0-default",
            profileVersion=profile_version,
            jobVersion=job_version,
            generatedAt=time.time(),
            processingTimeMs=processing_time,
            cacheStatus=cache_status
        )

        skills_comparison = SkillsComparison(
            matched=skill_details.get("matched", []),
            missing=skill_details.get("missing", []),
            transferable=skill_details.get("transferable", []),
            criticalMissing=skill_details.get("criticalMissing", [])
        )

        alignments = Alignments(
            education=EducationAlignment(matched=edu_details.get("matched", True), details=edu_details.get("details", "")),
            experience=ExperienceAlignment(
                matched=exp_details.get("matched", True),
                requiredYears=exp_details.get("requiredYears", 0.0),
                actualYears=exp_details.get("actualYears", 0.0),
                details=exp_details.get("details", "")
            ),
            projects=ProjectsAlignment(relevanceScore=proj_details.get("relevanceScore", 0.0), details=proj_details.get("details", "")),
            location=LocationAlignment(
                compatible=loc_details.get("compatible", True),
                candidateLocation=loc_details.get("candidateLocation", ""),
                jobLocation=loc_details.get("jobLocation", ""),
                details=loc_details.get("details", "")
            )
        )

        gap_analysis = GapAnalysis(
            topMissingSkills=gap_details.get("topMissingSkills", []),
            topStrengths=gap_details.get("topStrengths", []),
            weaknesses=gap_details.get("weaknesses", []),
            missingCertifications=gap_details.get("missingCertifications", []),
            experienceGaps=gap_details.get("experienceGaps", []),
            educationGaps=gap_details.get("educationGaps", []),
            projectGaps=gap_details.get("projectGaps", []),
            careerSummary=gap_details.get("careerSummary", ""),
            clearlyMet=gap_details.get("clearlyMet", []),
            partiallyMet=gap_details.get("partiallyMet", []),
            missing=gap_details.get("missing", [])
        )


        return MatchIntelligence(
            jobId=job.jobId,
            score=final_score,
            confidence=confidence,
            difficulty=difficulty_tier.lower().replace(" ", "_"),
            explanation=explanation,
            breakdown=breakdown,
            skillsComparison=skills_comparison,
            alignments=alignments,
            gapAnalysis=gap_analysis,
            careerAlignment=career_alignment,
            metadata=metadata
        )
