import logging
from app.utils.ai_gateway import ai_gateway
completion = ai_gateway.completion
from app.schemas.matching import CandidateIntelligence, JobIntelligence
from app.schemas.career import FollowUpEmailModel

logger = logging.getLogger(__name__)

FOLLOW_UP_SYSTEM = """You are an expert career advisor and email copywriter.
Draft a professional, compelling follow-up email to the hiring manager for the specified job, based on the candidate's details and the stage of the application.
Follow these rules strictly:
1. Grounding: Do NOT invent, hallucinate, or fabricate any experiences or credentials. ONLY reference skills/projects from the Candidate profile.
2. Structure: Keep it under 200 words. Start with a clear subject line, reference the target role, highlight a matching skill or recent project relevance, and ask politely about the next steps.
3. Stage: Adjust tone for stage "{stage}" (e.g. "post_apply" - tracking application status, "post_interview" - thanking them for the interview).
"""

FOLLOW_UP_USER = """Candidate Name: {cand_name}
Target Role: {job_title}
Target Company: {company}
Career Summary: {summary}
Canonical Skills: {skills}
"""

class FollowUpEmailService:
    async def generate(
        self,
        candidate: CandidateIntelligence,
        job: JobIntelligence,
        stage: str = "post_apply"
    ) -> FollowUpEmailModel:
        cand_name = "Candidate"
        skills_str = ", ".join([s.name for s in candidate.canonicalSkills[:5]])

        user_prompt = FOLLOW_UP_USER.format(
            cand_name=cand_name,
            job_title=job.title,
            company=job.company,
            summary=candidate.careerSummary,
            skills=skills_str
        )

        try:
            response = completion(
                model="openai/gpt-oss-120b",
                messages=[
                    {"role": "system", "content": FOLLOW_UP_SYSTEM.format(stage=stage)},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.3,
                max_tokens=400,
                workload="default"
            )
            raw = response.choices[0].message.content.strip()
            
            # Split Subject and Body
            if "Subject:" in raw:
                parts = raw.split("Subject:", 1)[1].split("\n", 1)
                subject = parts[0].strip()
                content = parts[1].strip() if len(parts) > 1 else raw
            else:
                subject = f"Following up on {job.title} application at {job.company}"
                content = raw
        except Exception as e:
            logger.error(f"Failed to generate follow up email: {e}")
            subject = f"Following up: {job.title} application at {job.company}"
            content = (
                f"Dear Hiring Team,\n\n"
                f"I hope this email finds you well. I wanted to follow up on my application for the {job.title} "
                f"position at {job.company}. I remain highly interested in the opportunity and am confident "
                f"that my background as a {candidate.seniorityEstimate} software engineer makes me a strong fit for your team.\n\n"
                f"Please let me know if you need any additional information from my side.\n\n"
                f"Best regards,\n[Your Name]"
            )

        return FollowUpEmailModel(subject=subject, content=content)
