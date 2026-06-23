import logging
import uuid
import json
from typing import List, Optional
from app.utils.ai_gateway import ai_gateway
completion = ai_gateway.completion
from app.schemas.matching import CandidateIntelligence, JobIntelligence, MatchIntelligence
from app.schemas.career import (
    InterviewSessionModel, 
    InterviewQuestion, 
    InterviewAnswer, 
    InterviewFeedbackEntry
)

logger = logging.getLogger(__name__)

INTERVIEW_GEN_SYSTEM = """You are an elite software engineering interviewer.
Create 4 custom, role-specific interview questions for a candidate based on their profile and the target job description.
Your output must be a valid JSON array of objects, each representing an InterviewQuestion with the following keys:
- "id": string (unique identifier like "q1", "q2")
- "question": string (the question text)
- "type": string ("behavioral" | "technical" | "resume" | "project")
- "difficulty": string ("easy" | "medium" | "hard")
- "whyAsked": string (explanation of what the interviewer wants to see)
- "idealAnswerStructure": string (STAR checklist or key components of an ideal answer)
- "hint": string (helpful tip for the candidate if they get stuck)

Strictly ensure questions relate directly to:
1. Candidate's actual projects, experiences, and skills.
2. Target role's core required technical skills.
Do not hallucinate candidate achievements or make generic templates. Output ONLY the JSON array.
"""

INTERVIEW_GEN_USER = """Target Role: {job_title}
Target Company: {company}
{company_interview_context}
Candidate Summary: {summary}
Candidate Experience Level: {seniority}
Candidate Skills: {skills}
"""

INTERVIEW_GRADER_SYSTEM = """You are an expert software engineering interviewer.
Grade the candidate's answers to the interview questions.
Your output must be a valid JSON object with the following keys:
- "feedback": an array of feedback objects, each with:
  - "questionId": string
  - "score": number (0 to 100)
  - "comments": string
  - "strengths": array of strings
  - "weaknesses": array of strings
- "readinessScore": number (overall average score, 0 to 100)
- "weakAreas": array of strings (e.g. ['Missing STAR metrics', 'Database optimization details'])

Grounding: Rate strictly based on the provided answer text. Do not hallucinate candidate capability.
"""

class InterviewService:
    async def generate_session(
        self,
        candidate: CandidateIntelligence,
        job: JobIntelligence
    ) -> InterviewSessionModel:
        """
        Generate custom, tailored technical and behavioral questions for the mock interview workspace.
        """
        skills_str = ", ".join([s.name for s in candidate.canonicalSkills])

        # Fetch Company Intelligence
        company_interview_context = ""
        if getattr(job, "companyId", None):
            try:
                from app.company.service import call_convex
                intel = await call_convex("query", "company_intelligence:getByCompanyId", {"companyId": job.companyId})
                if intel:
                    stages = ", ".join(intel.get("interviewStages", []))
                    topics = ", ".join(intel.get("commonTechnicalTopics", []))
                    behaviors = ", ".join(intel.get("behavioralFocus", []))
                    format_style = intel.get("interviewFormat") or "standard loops"
                    coding_exp = intel.get("codingExpectations") or ""
                    sys_exp = intel.get("systemDesignExpectations") or ""
                    
                    company_interview_context = (
                        f"Company interview info:\n"
                        f"- Process Stages: {stages}\n"
                        f"- Format: {format_style}\n"
                        f"- Standard Topics: {topics}\n"
                        f"- Behavioral Core Values: {behaviors}\n"
                    )
                    if coding_exp:
                        company_interview_context += f"- Coding Assessment Expectations: {coding_exp}\n"
                    if sys_exp:
                        company_interview_context += f"- System Design Expectations: {sys_exp}\n"
            except Exception as e:
                logger.warning(f"Could not load company intelligence for interview generation: {e}")

        user_prompt = INTERVIEW_GEN_USER.format(
            job_title=job.title,
            company=job.company,
            company_interview_context=company_interview_context,
            summary=candidate.careerSummary,
            seniority=candidate.seniorityEstimate,
            skills=skills_str
        )

        questions = []
        try:
            response = completion(
                model="openai/gpt-oss-120b",
                messages=[
                    {"role": "system", "content": INTERVIEW_GEN_SYSTEM},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.4,
                max_tokens=1000,
                workload="interview_prep"
            )
            raw_content = response.choices[0].message.content.strip()
            # Parse json list
            # Strip markdown formatting
            if raw_content.startswith("```json"):
                raw_content = raw_content.split("```json")[1].split("```")[0].strip()
            elif raw_content.startswith("```"):
                raw_content = raw_content.split("```")[1].split("```")[0].strip()
                
            q_list = json.loads(raw_content)
            for item in q_list:
                questions.append(InterviewQuestion(
                    id=item.get("id", str(uuid.uuid4())[:8]),
                    question=item.get("question", "Question placeholder"),
                    type=item.get("type", "technical"),
                    difficulty=item.get("difficulty", "medium"),
                    whyAsked=item.get("whyAsked", ""),
                    idealAnswerStructure=item.get("idealAnswerStructure", ""),
                    hint=item.get("hint", "")
                ))
        except Exception as e:
            logger.error(f"Failed to generate custom interview questions: {e}. Using fallback.")
            # Fallback questions based on required skills
            questions = [
                InterviewQuestion(
                    id="q1",
                    question=f"Can you explain your experience building systems with {', '.join([s.name for s in candidate.canonicalSkills[:2]])}?",
                    type="resume",
                    difficulty="medium",
                    whyAsked="Verify foundational hands-on proficiency.",
                    idealAnswerStructure="STAR framework detailing tech choices.",
                    hint="Focus on details, trade-offs, and metrics."
                ),
                InterviewQuestion(
                    id="q2",
                    question=f"How would you approach designing a high-performance backend for a role like {job.title}?",
                    type="technical",
                    difficulty="hard",
                    whyAsked="Assess architecture design ability.",
                    idealAnswerStructure="Explain caching, horizontal scaling, database selections.",
                    hint="Think about system bottleneck hotspots."
                ),
                InterviewQuestion(
                    id="q3",
                    question="Describe a time when you had to resolve a severe technical disagreement on your team.",
                    type="behavioral",
                    difficulty="medium",
                    whyAsked="Check communication and conflict management capabilities.",
                    idealAnswerStructure="STAR framework outlining mutual resolution steps.",
                    hint="Highlight how you focused on technical trade-offs objectively."
                )
            ]

        return InterviewSessionModel(
            jobId=job.jobId,
            companyId=getattr(job, "companyId", None),
            questions=questions,
            answers=[],
            feedback=None,
            readinessScore=None,
            weakAreas=None
        )

    async def evaluate_answers(
        self,
        session: InterviewSessionModel,
        answers: List[InterviewAnswer]
    ) -> InterviewSessionModel:
        """
        Evaluate candidate mock answers and compile constructive scores and STAR feedback.
        """
        session.answers = answers
        
        # Prepare evaluation payload
        grading_payload = []
        for q in session.questions:
            ans_text = next((a.answerText for a in answers if a.questionId == q.id), "No answer provided.")
            grading_payload.append({
                "questionId": q.id,
                "question": q.question,
                "type": q.type,
                "answer": ans_text
            })

        try:
            response = completion(
                model="openai/gpt-oss-120b",
                messages=[
                    {"role": "system", "content": INTERVIEW_GRADER_SYSTEM},
                    {"role": "user", "content": json.dumps(grading_payload)}
                ],
                temperature=0.2,
                max_tokens=1000,
                workload="interview_prep"
            )
            raw_content = response.choices[0].message.content.strip()
            if raw_content.startswith("```json"):
                raw_content = raw_content.split("```json")[1].split("```")[0].strip()
            elif raw_content.startswith("```"):
                raw_content = raw_content.split("```")[1].split("```")[0].strip()
                
            res = json.loads(raw_content)
            
            fb_entries = []
            for item in res.get("feedback", []):
                fb_entries.append(InterviewFeedbackEntry(
                    questionId=item.get("questionId", ""),
                    score=float(item.get("score", 70.0)),
                    comments=item.get("comments", "No comments provided."),
                    strengths=item.get("strengths", []),
                    weaknesses=item.get("weaknesses", [])
                ))
            
            session.feedback = fb_entries
            session.readinessScore = float(res.get("readinessScore", 70.0))
            session.weakAreas = res.get("weakAreas", [])
            
        except Exception as e:
            logger.error(f"Failed to grade interview answers: {e}. Using deterministic fallback.")
            # Fallback grading
            fb_entries = []
            for q in session.questions:
                ans = next((a.answerText for a in answers if a.questionId == q.id), "")
                score = 80.0 if len(ans.strip()) > 30 else 50.0
                fb_entries.append(InterviewFeedbackEntry(
                    questionId=q.id,
                    score=score,
                    comments="Answer processed. Ensure STAR metrics are present." if len(ans.strip()) > 10 else "Answer was too brief.",
                    strengths=["Attempted question"] if ans else [],
                    weaknesses=["Could describe context more deeply"] if len(ans.strip()) < 50 else []
                ))
            session.feedback = fb_entries
            session.readinessScore = sum(f.score for f in fb_entries) / len(fb_entries) if fb_entries else 70.0
            session.weakAreas = ["Quantifiable STAR results metrics are missing."]

        return session
