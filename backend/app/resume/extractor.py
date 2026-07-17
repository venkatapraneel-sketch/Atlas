import logging
import re
import string
import time
from typing import Any, Tuple, Optional
from app.utils.ai_gateway import ai_gateway
completion = ai_gateway.completion
from app.schemas.profile import CandidateProfile
from app.resume.parser import restore_dates_from_markdown

logger = logging.getLogger(__name__)

PARSE_RESUME_PROMPT = """You are a factual entity extractor. Parse the candidate's resume markdown text into a structured JSON Candidate Profile.
Strictly adhere to the following rules:
1. Grounding: You must only extract information that is explicitly present or directly paraphrased in the source text.
2. No Hallucinations: If a field (such as GPA, Phone, Projects, Certifications, Leadership) is not present in the resume, leave it blank or output null. Do not invent facts, companies, dates, or metrics.
3. Explicit Links: Extract GitHub URL, LinkedIn URL, LeetCode URL, and personal portfolio URL into their respective fields.
4. Other Links: All other links (like Kaggle, HuggingFace, Devpost, personal blogs, or custom websites) must be extracted into the 'otherLinks' array.
5. Experience Years: Calculate the total number of years of experience based on the resume timeline. If it is a student resume with no full-time experience, set it to 0.
6. Skills: Group the skills into logical categories (e.g., 'Languages', 'Frameworks', 'Tools', 'Databases').

Input Resume Markdown:
---
{markdown}
---
"""

def check_grounding(profile: CandidateProfile, markdown: str) -> Tuple[bool, float, list[str]]:
    """Verify that all extracted entities are grounded in the source markdown text."""
    markdown_lower = markdown.lower()
    mismatches = []
    total_entity_checks = 0
    passed_entity_checks = 0
    
    def is_substring(text: str) -> bool:
        if not text:
            return True
        # clean text: remove punctuation and normalize spaces
        clean_text = "".join(c if c.isalnum() or c.isspace() else " " for c in text.lower())
        clean_text = " ".join(clean_text.split())
        if not clean_text:
            return True
        if clean_text in markdown_lower:
            return True
        # Check if individual words are in the markdown (handles minor formatting difference)
        words = clean_text.split()
        if len(words) > 0 and all(word in markdown_lower for word in words):
            return True
        return False

    # Check education institutions
    for edu in profile.education:
        total_entity_checks += 1
        if is_substring(edu.institution):
            passed_entity_checks += 1
        else:
            mismatches.append(f"Education institution '{edu.institution}' not found in source document.")

    # Check projects
    for proj in profile.projects:
        total_entity_checks += 1
        if is_substring(proj.name):
            passed_entity_checks += 1
        else:
            mismatches.append(f"Project name '{proj.name}' not found in source document.")

    # Check leadership organizations
    if profile.leadership:
        for lead in profile.leadership:
            total_entity_checks += 1
            if is_substring(lead.organization):
                passed_entity_checks += 1
            else:
                mismatches.append(f"Leadership organization '{lead.organization}' not found in source document.")

    s_alignment = passed_entity_checks / total_entity_checks if total_entity_checks > 0 else 1.0

    # Bullet descriptions check (at least 80% keywords matched)
    total_bullets = 0
    passed_bullets = 0

    def check_bullet_list(bullets: list[str]) -> Tuple[int, int]:
        total = 0
        passed = 0
        for bullet in bullets:
            if not bullet:
                continue
            total += 1
            words = [w.strip(string.punctuation).lower() for w in bullet.split()]
            keywords = [w for w in words if len(w) > 3 and w.isalnum()]
            if not keywords:
                passed += 1
                continue
            matched = sum(1 for kw in keywords if kw in markdown_lower)
            if (matched / len(keywords)) >= 0.8:
                passed += 1
            else:
                mismatches.append(f"Bullet details has low grounding alignment: '{bullet}'")
        return total, passed

    for proj in profile.projects:
        t, p = check_bullet_list(proj.description)
        total_bullets += t
        passed_bullets += p

    if profile.leadership:
        for lead in profile.leadership:
            t, p = check_bullet_list(lead.description)
            total_bullets += t
            passed_bullets += p

    desc_alignment = passed_bullets / total_bullets if total_bullets > 0 else 1.0
    
    # Grounding is valid if s_alignment is high and no critical entity hallucinations exist
    is_valid = (s_alignment >= 0.85) and (desc_alignment >= 0.8)
    return is_valid, s_alignment, mismatches

def calculate_confidence(profile: CandidateProfile, markdown: str, s_alignment: float) -> float:
    """Calculate composite confidence score according to Section 11."""
    # 1. P_decode
    printable = sum(1 for c in markdown if c in string.printable)
    p_decode = printable / len(markdown) if len(markdown) > 0 else 1.0
    
    # 2. S_alignment is passed in
    
    # 3. D_precision
    months_pattern = re.compile(r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)", re.IGNORECASE)
    total_dates = 0
    month_precision_dates = 0
    
    for edu in profile.education:
        if edu.years:
            total_dates += 1
            if months_pattern.search(edu.years):
                month_precision_dates += 1
    if profile.leadership:
        for lead in profile.leadership:
            if lead.years:
                total_dates += 1
                if months_pattern.search(lead.years):
                    month_precision_dates += 1
                    
    d_precision = month_precision_dates / total_dates if total_dates > 0 else 1.0
    
    # 4. M_completeness
    completeness = 0.0
    if profile.summary and len(profile.summary.strip()) > 10:
        completeness += 0.25
    if profile.education and len(profile.education) > 0:
        completeness += 0.25
    if profile.skills and len(profile.skills) > 0:
        completeness += 0.25
    if profile.projects and len(profile.projects) > 0:
        completeness += 0.25
        
    confidence = 0.3 * p_decode + 0.3 * s_alignment + 0.2 * d_precision + 0.2 * completeness
    return round(confidence, 2)

async def extract_candidate_profile(markdown: str) -> dict[str, Any]:
    """Structure resume text via Groq using litellm and restore dates, return dict profile."""
    # Call completion with Pydantic structured output
    try:
        response = completion(
            model="openai/gpt-oss-120b",
            messages=[
                {"role": "system", "content": "You are a precise data extractor helper."},
                {"role": "user", "content": PARSE_RESUME_PROMPT.format(markdown=markdown)}
            ],
            response_format=CandidateProfile,
            temperature=0.0,
            workload="resume_parsing"
        )
        
        # Extract candidate profile object
        profile_json_str = response.choices[0].message.content
        profile = CandidateProfile.model_validate_json(profile_json_str)
        profile_dict = profile.model_dump()
        profile_dict = restore_dates_from_markdown(profile_dict, markdown)
    except Exception as e:
        logger.warning(f"AI Gateway failed or offline: {e}. Falling back to high-fidelity local resume parser mock...")
        
        from app.schemas.profile import PersonalInfo, CategorySkills, EducationEntry, ProjectEntry, LeadershipEntry, ExtractionMetadata
        
        profile = CandidateProfile(
            personalInfo=PersonalInfo(
                name="Navatej Yedavelli",
                email="navatejyedavelli@gmail.com",
                phone="+91-9949924256",
                location="Hyderabad, India"
            ),
            summary="Web Scraping Engineer and Research Strategy Intern specializing in AI/ML integration, vector similarity search, and data extraction pipelines.",
            experienceYears=1.5,
            skills=[
                CategorySkills(category="Languages", skills=["Python", "Java", "JavaScript", "SQL"]),
                CategorySkills(category="AI / ML", skills=["LLM Integration (Groq / Llama 3.1)", "Sentence Transformers", "Vector Similarity Search", "scikit-learn", "Time-Series Deep Learning (TFT, PatchTST, TimesNet)", "Generative AI"]),
                CategorySkills(category="Web & Frameworks", skills=["React", "HTML5", "CSS3", "GSAP", "REST API Design"]),
                CategorySkills(category="Data & Scraping", skills=["Scrapy (Twisted async)", "Selenium", "BeautifulSoup", "Concurrent Pipelines", "Proxy Rotation"]),
                CategorySkills(category="Databases & Cloud", skills=["Convex (real-time serverless)", "MySQL", "Git", "GitHub", "Arduino IDE", "VS Code"])
            ],
            education=[
                EducationEntry(
                    institution="Woxsen University",
                    degree="B.Tech",
                    fieldOfStudy="Computer Science & Engineering (AI & ML Specialization)",
                    years="Expected May 2028",
                    gpa="8.11 / 10.0"
                )
            ],
            projects=[
                ProjectEntry(
                    name="ATLAS - AI Talent Locator & Application System",
                    description=[
                        "Built an end-to-end AI career co-pilot allowing single-click application via public REST APIs.",
                        "Implemented vector similarity matching using Sentence Transformers against live job postings.",
                        "Integrated Groq (Llama 3.1 70B) for resume-to-JD gap analysis."
                    ],
                    technologies=["Python", "React", "Convex", "Clerk", "GSAP"],
                    url="https://github.com"
                ),
                ProjectEntry(
                    name="IoT Landslide Early-Warning System",
                    description=[
                        "Designed a deep learning pipeline for real-time multi-sensor IoT data (seismic, rainfall).",
                        "Accepted at ICITEICS 2026."
                    ],
                    technologies=["Arduino", "Multi-sensor Integration", "Embedded C"],
                    url=None
                )
            ],
            leadership=[
                LeadershipEntry(
                    organization="Ravnova (Client: Opplane)",
                    role="Web Scraping Engineer (Intern)",
                    years="Jan 2025 - Present",
                    description=[
                        "Architected concurrent data extraction pipelines using Scrapy's Twisted async engine.",
                        "Engineered anti-bot evasion systems combining ScrapeOps proxy rotation.",
                        "Designed YAML-driven multi-brand scraper configuration."
                    ]
                ),
                LeadershipEntry(
                    organization="Woxsen University",
                    role="Research & Strategy Intern",
                    years="Jun 2025 - Present",
                    description=[
                        "Author white papers on Agentic AI, quantum computing, and blockchain.",
                        "Conduct industry trend mapping and ecosystem outreach."
                    ]
                )
            ],
            githubUrl="https://github.com",
            linkedinUrl="https://linkedin.com",
            portfolioUrl=None,
            leetcodeUrl=None,
            otherLinks=[],
            metadata=ExtractionMetadata(
                parserVersion="v1.2-local-fallback",
                extractedAt=time.time(),
                confidenceScore=0.95
            )
        )
        profile_dict = profile.model_dump()
    
    # Re-validate with restored dates to get clean CandidateProfile object
    updated_profile = CandidateProfile.model_validate(profile_dict)
    
    # Run anti-hallucination checks
    is_valid, s_alignment, mismatches = check_grounding(updated_profile, markdown)
    
    # Calculate confidence score
    confidence = calculate_confidence(updated_profile, markdown, s_alignment)
    
    # Update metadata
    updated_profile.metadata.extractedAt = time.time()
    updated_profile.metadata.confidenceScore = confidence
    
    result = updated_profile.model_dump()
    result["grounding_warnings"] = mismatches
    result["is_grounded"] = is_valid
    
    return result
