import logging
import re
from typing import Dict, List, Any
from app.utils.ai_gateway import ai_gateway
completion = ai_gateway.completion
from app.schemas.matching import CandidateIntelligence, JobIntelligence, MatchIntelligence
from app.schemas.career import OptimizeResumeResponse, OptimizeBulletSuggestion

logger = logging.getLogger(__name__)

# System prompt for bullet rewrites (STAR framework)
BULLET_REWRITE_SYSTEM = """You are a professional resume optimization assistant.
Your task is to rewrite a resume bullet point to highlight specific missing skills and align it with a target job description.
Follow these rules strictly:
1. Grounding: You must ONLY use the information present in the original bullet. Do NOT invent new achievements, metrics, companies, or technologies that are not mentioned in the input.
2. Formats: Follow the STAR framework (Situation, Task, Action, Result) where possible. Include action verbs.
3. Keep the output concise and under 30 words.
4. Output JSON format matching the schema.
"""

BULLET_REWRITE_USER = """Original Bullet: {original}
Target Job Title: {job_title}
Highlight Skill: {skill}
"""

def validate_tailored_bullet(original: str, suggested: str, candidate_skills: List[str]) -> bool:
    """
    Validate that the suggested tailored bullet point does not introduce any fabricated technologies
    or numerical achievements not present in the original bullet or candidate's profile.
    """
    # 1. Numeric verification (no new numbers/digits introduced)
    orig_numbers = set(re.findall(r'\b\d+(?:\.\d+)?\b', original))
    sugg_numbers = set(re.findall(r'\b\d+(?:\.\d+)?\b', suggested))
    new_numbers = sugg_numbers - orig_numbers
    if new_numbers:
        logger.warning(f"Bullet optimization fabrication validation failed: suggested text introduced new numbers: {new_numbers}")
        return False

    # 2. Technology validation (no brand new technology keywords introduced)
    from app.schemas.matching import AlgorithmConfig
    config = AlgorithmConfig()
    
    # Flatten all taxonomy and synonym keys to lowercase
    all_techs = set()
    for category, skills in config.taxonomy.items():
        for s in skills:
            all_techs.add(s.lower().strip())
    for syn in config.synonyms.keys():
        all_techs.add(syn.lower().strip())
        
    sugg_lower = suggested.lower()
    orig_lower = original.lower()
    cand_skills_lower = {s.lower().strip() for s in candidate_skills}
    
    for tech in all_techs:
        # Check if the tech keyword appears in the suggested text
        pattern = r'\b' + re.escape(tech) + r'\b'
        if re.search(pattern, sugg_lower):
            # If present in suggestion, it must either be present in the original bullet OR in candidate's skills
            if not re.search(pattern, orig_lower) and tech not in cand_skills_lower:
                logger.warning(f"Bullet optimization fabrication validation failed: suggested text introduced new technology: '{tech}'")
                return False
                
    return True

class ResumeOptimizationService:
    async def optimize(
        self, 
        candidate: CandidateIntelligence, 
        job: JobIntelligence, 
        match: MatchIntelligence
    ) -> OptimizeResumeResponse:
        """
        Analyze a candidate resume against job requirements to build optimization metrics
        and grounded bullet point rewrite suggestions.
        """
        # 1. Deterministic ATS Readiness Score (No LLM)
        # Combine matching score and resume completeness quality score
        ats_score = round(min(100.0, max(0.0, match.score * 0.90 + candidate.resumeQuality.score * 0.10)), 1)

        # 2. Keyword Density Analysis
        # Count occurrence frequencies of skills inside candidate profile fields
        skills_norm = {s.name.lower().strip() for s in candidate.canonicalSkills}
        
        density = {}
        for skill in job.requiredSkills:
            name_lower = skill.name.lower().strip()
            # Count density proxy based on match
            if name_lower in skills_norm:
                density[skill.name] = 1.2 # Present
            else:
                density[skill.name] = 0.0 # Missing
                
        # 3. Missing Skills
        missing_skills = match.skillsComparison.criticalMissing + match.skillsComparison.missing

        # 4. Quantification Suggestions (deterministic)
        quant_suggestions = []
        has_numbers = any(char.isdigit() for s in candidate.canonicalSkills for char in s.surroundingTextSpan)
        if not has_numbers:
            quant_suggestions.append("Incorporate metrics (e.g. '% budget saved', 'X ms latency reduction') to demonstrate impact.")
        if len(candidate.projects) < 2:
            quant_suggestions.append("Add at least 2 detailed project entries highlighting technologies in the target stack.")
        if candidate.resumeQuality.leadershipQuality < 0.5:
            quant_suggestions.append("Highlight coordinating or mentoring achievements under your work experience intervals.")

        # 5. Grounded Bullet Suggestions via LLM
        bullet_suggestions = []
        
        # Pick up to 2 items from projects/experience to optimize
        items_to_optimize = []
        for p in candidate.projects:
            if p.description and len(items_to_optimize) < 2:
                items_to_optimize.append((p.name, p.description[0]))
                
        # If we have missing skills, let the LLM rewrite bullets to frame them
        if items_to_optimize and missing_skills:
            target_skill = missing_skills[0]
            for name, desc in items_to_optimize:
                if len(desc.strip()) < 10:
                    continue
                try:
                    prompt = BULLET_REWRITE_USER.format(
                        original=desc,
                        job_title=job.title,
                        skill=target_skill
                    )
                    
                    # LLM bullet rewriting is allowed under LLM policy
                    response = completion(
                        model="openai/gpt-oss-120b",
                        messages=[
                            {"role": "system", "content": BULLET_REWRITE_SYSTEM},
                            {"role": "user", "content": prompt}
                        ],
                        temperature=0.1,
                        max_tokens=150,
                        workload="resume_optimization"
                    )
                    suggested_text = response.choices[0].message.content.strip()
                    
                    # Strip any surrounding markdown blocks if LLM output wraps it in quotes/blocks
                    suggested_text = suggested_text.strip('"').strip("'")
                    if "Original" in suggested_text:
                        suggested_text = desc # Rollback if LLM hallucinations occurred
                    else:
                        cand_skills = [s.name for s in candidate.canonicalSkills]
                        is_valid = validate_tailored_bullet(desc, suggested_text, cand_skills)
                        if not is_valid:
                            logger.warning("Factual validation failed, falling back to original bullet.")
                            suggested_text = desc

                        
                    bullet_suggestions.append(OptimizeBulletSuggestion(
                        originalText=desc,
                        suggestedText=suggested_text,
                        reason=f"Framed project scope under target stack skill '{target_skill}' to boost ATS relevance.",
                        expectedImpact="Increases ATS keyword matching alignment.",
                        confidence=0.85
                    ))
                except Exception as llm_err:
                    logger.error(f"Failed to generate bullet rewrite suggestion: {llm_err}")
                    
        # Guarantee fallback suggestions if LLM fails or no bullet points found
        if not bullet_suggestions and items_to_optimize:
            for name, desc in items_to_optimize:
                bullet_suggestions.append(OptimizeBulletSuggestion(
                    originalText=desc,
                    suggestedText=desc,
                    reason="Add metrics or detail project stack explicitly.",
                    expectedImpact="Aids keyword frequency matching.",
                    confidence=0.90
                ))

        return OptimizeResumeResponse(
            atsScoreEstimate=ats_score,
            keywordDensityAnalysis=density,
            missingSkills=missing_skills,
            quantificationSuggestions=quant_suggestions,
            bulletSuggestions=bullet_suggestions
        )
