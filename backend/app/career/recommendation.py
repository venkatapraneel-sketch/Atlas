import logging
from typing import List
from app.schemas.matching import CandidateIntelligence, JobIntelligence, MatchIntelligence
from app.schemas.career import CareerRecommendationModel

logger = logging.getLogger(__name__)

class CareerRecommendationService:
    def generate_recommendations(
        self,
        candidate: CandidateIntelligence,
        matches: List[MatchIntelligence]
    ) -> List[CareerRecommendationModel]:
        """
        Generate prioritized skill, resume, and project suggestions by comparing
        Candidate Intelligence deficiencies against Job Matches.
        """
        recs = []

        # 1. Resume Quality Recommendations
        quality = candidate.resumeQuality
        if quality.score < 80:
            recs.append(CareerRecommendationModel(
                recommendationType="resume",
                priority="high",
                reason=f"Resume score is low ({quality.score}/100) due to weak bullet descriptions or low details completeness.",
                confidence=0.95,
                expectedImpact="Increases ATS readability and match scores across all active jobs by up to 15%.",
                status="pending"
            ))

        # Check for completeness sections
        if quality.completeness < 0.75:
            recs.append(CareerRecommendationModel(
                recommendationType="resume",
                priority="high",
                reason="Your profile has missing sections (projects or certifications). Adding these provides critical context.",
                confidence=0.90,
                expectedImpact="Improves initial resume screening success rates.",
                status="pending"
            ))

        # 2. Skill & Project Recommendations based on Matches
        # Aggregate missing skills from matches
        missing_counts = {}
        for m in matches:
            all_missing = m.skillsComparison.criticalMissing + m.skillsComparison.missing
            for sk in all_missing:
                missing_counts[sk] = missing_counts.get(sk, 0) + 1

        # Sort missing skills by popularity in matches
        sorted_missing = sorted(missing_counts.items(), key=lambda x: x[1], reverse=True)
        
        # Skill roadmap recommendation
        if sorted_missing:
            top_missing_skill = sorted_missing[0][0]
            recs.append(CareerRecommendationModel(
                recommendationType="skill",
                priority="high" if sorted_missing[0][1] > 1 else "medium",
                reason=f"The skill '{top_missing_skill}' is missing on {sorted_missing[0][1]} active job match(es) in your search.",
                confidence=0.88,
                expectedImpact=f"Acquiring '{top_missing_skill}' unlocks higher match scores on key target roles.",
                status="pending"
            ))

            # Suggest a project to practice the missing skill
            recs.append(CareerRecommendationModel(
                recommendationType="project",
                priority="medium",
                reason=f"Practicing '{top_missing_skill}' through a personal project bridges the experience gap for target roles.",
                confidence=0.85,
                expectedImpact="Adds direct project evidence to your profile, resolving project engine penalties.",
                status="pending"
            ))

        # 3. Certification Recommendations
        if not candidate.certifications or len(candidate.certifications) == 0:
            recs.append(CareerRecommendationModel(
                recommendationType="certification",
                priority="low",
                reason="Adding cloud or developer certifications (e.g. AWS Practitioner, Kubernetes Administrator) builds professional credibility.",
                confidence=0.80,
                expectedImpact="Aids in passing base ATS certification checks.",
                status="pending"
            ))

        # 4. Networking / Experience Recommendations
        if candidate.experienceYears < 2.0:
            recs.append(CareerRecommendationModel(
                recommendationType="networking",
                priority="medium",
                reason="As an entry-level candidate, engaging with tech communities or attending open-source meetups offsets years-of-experience deficits.",
                confidence=0.85,
                expectedImpact="Builds direct referral channels to companies bypass ATS checks.",
                status="pending"
            ))

        # Fallback if no specific recommendations found
        if not recs:
            recs.append(CareerRecommendationModel(
                recommendationType="resume",
                priority="low",
                reason="Your candidate profile is highly complete and matches current job applications well.",
                confidence=0.90,
                expectedImpact="Keep profile updated with fresh project descriptions.",
                status="pending"
            ))

        return recs
