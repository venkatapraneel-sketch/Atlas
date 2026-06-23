import logging
from typing import Optional
from app.utils.ai_gateway import ai_gateway
completion = ai_gateway.completion
from app.schemas.matching import CandidateIntelligence, JobIntelligence, MatchIntelligence
from app.schemas.career import CoverLetterModel

logger = logging.getLogger(__name__)

COVER_LETTER_SYSTEM = """You are an expert executive cover letter writer.
Draft a professional, compelling cover letter based ONLY on the provided Candidate Intelligence and Job Intelligence.
Follow these rules strictly:
1. Grounding: Do NOT invent, hallucinate, or fabricate any candidate experience, certifications, degrees, project metrics, or companies. ONLY talk about experiences, skills, and projects listed in the Candidate profile.
2. Structure: Write 3 to 4 paragraphs. Start with introductory interest, expand on relevant projects/skills matching the job required skills, and conclude with a call to action.
3. Tone: Maintain a "{template}" (e.g. professional, confident, technical) tone throughout the letter.
"""

COVER_LETTER_USER = """Candidate Name: {cand_name}
Target Role: {job_title}
Target Company: {company}
Company Industry: {company_industry}
Company Headquarters: {company_hq}
Company Products/Services: {company_products}
Company Tech Stack: {company_tech}
Career Summary: {summary}
Canonical Skills: {skills}
Verified Projects: {projects}
Job Required Skills: {req_skills}
"""

class CoverLetterService:
    async def generate(
        self,
        candidate: CandidateIntelligence,
        job: JobIntelligence,
        match: MatchIntelligence,
        template: str = "standard"
    ) -> CoverLetterModel:
        """
        Generate a highly targeted, grounded cover letter mapping candidate experiences to job qualifications.
        """
        cand_name = "Candidate"
        # Gather information from candidate
        skills_str = ", ".join([s.name for s in candidate.canonicalSkills])
        projects_str = "; ".join([f"{p.name}: {', '.join(p.description)}" for p in candidate.projects])
        req_skills_str = ", ".join([s.name for s in job.requiredSkills])

        # Fetch Company Intelligence
        company_industry = "Technology"
        company_hq = "Unknown"
        company_products = "Enterprise solutions"
        company_tech = ""
        
        if getattr(job, "companyId", None):
            try:
                from app.company.service import call_convex
                intel = await call_convex("query", "company_intelligence:getByCompanyId", {"companyId": job.companyId})
                if intel:
                    company_industry = intel.get("industry") or company_industry
                    company_hq = intel.get("headquarters") or company_hq
                    if intel.get("productsServices"):
                        company_products = ", ".join(intel["productsServices"])
                    stack = intel.get("technologyStack", {})
                    tech_list = (stack.get("languages", []) + stack.get("frameworks", []) + stack.get("cloudPlatforms", []))
                    if tech_list:
                        company_tech = ", ".join(tech_list)
            except Exception as e:
                logger.warning(f"Could not load company intelligence for cover letter: {e}")

        user_prompt = COVER_LETTER_USER.format(
            cand_name=cand_name,
            job_title=job.title,
            company=job.company,
            company_industry=company_industry,
            company_hq=company_hq,
            company_products=company_products,
            company_tech=company_tech,
            summary=candidate.careerSummary,
            skills=skills_str,
            projects=projects_str,
            req_skills=req_skills_str
        )

        try:
            response = completion(
                model="openai/gpt-oss-120b",
                messages=[
                    {"role": "system", "content": COVER_LETTER_SYSTEM.format(template=template)},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.3,
                max_tokens=800,
                workload="cover_letter"
            )
            content = response.choices[0].message.content.strip()
        except Exception as e:
            logger.error(f"Failed to generate cover letter: {e}")
            # Safe deterministic fallback letter if LLM service is offline
            content = (
                f"Dear Hiring Team at {job.company},\n\n"
                f"I am writing to express my strong interest in the {job.title} position. "
                f"With my experience as a {candidate.seniorityEstimate} software engineer and skills "
                f"in {', '.join([s.name for s in candidate.canonicalSkills[:4]])}, I am confident in my "
                f"ability to contribute effectively to your engineering organization.\n\n"
                f"In my previous projects, I have successfully designed, built, and deployed robust software "
                f"solutions. I look forward to discussing how my experience aligns with the needs of {job.company}.\n\n"
                f"Sincerely,\n[Your Name]"
            )

        return CoverLetterModel(
            template=template,
            content=content,
            version=1
        )
