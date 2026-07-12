"""
LLM extraction prompts.
Spec: backend/app/extraction/prompts.py (COMPANY DATA3, Section 4.3)
"""

EXTRACTION_SYSTEM_PROMPT = """
You are a structured job description parser.
Your only job is to extract information from job descriptions
and return it as valid JSON.

You must return ONLY a valid JSON object.
No explanation. No markdown code blocks. No preamble.
Just the raw JSON object.

If a field cannot be determined from the description,
set it to null.
Never invent information not present in the description.
"""

EXTRACTION_USER_PROMPT = """
Parse this job description and return a JSON object with
exactly these fields:

{
  "required_skills": [],
  "preferred_skills": [],
  "tech_stack": [],
  "seniority_level": null,
  "experience_years_min": null,
  "experience_years_max": null,
  "education_required": null,
  "domain": null,
  "remote_policy": null,
  "visa_sponsorship": null,
  "employment_type": null,
  "salary_min": null,
  "salary_max": null,
  "salary_currency": null
}

Field definitions:
- required_skills: Skills explicitly stated as required/must have
- preferred_skills: Skills stated as preferred/nice to have/bonus
- tech_stack: All specific technologies, frameworks, tools mentioned
- seniority_level: One of: "intern", "entry", "mid", "senior", "staff", "principal", "lead", "manager", "director" or null
- experience_years_min: Minimum years of experience (number or null)
- experience_years_max: Maximum years of experience (number or null)
- education_required: One of: "high_school", "bachelors", "masters", "phd", "any", null
- domain: Primary technical domain. One of: "backend", "frontend", "fullstack", "ml_ai", "data", "devops", "security", "mobile", "systems", "product", "research" or null
- remote_policy: One of: "remote", "hybrid", "onsite", "flexible" or null
- visa_sponsorship: true if company sponsors visas, false if they explicitly don't, null if not mentioned
- employment_type: One of: "full_time", "part_time", "internship", "contract" or null
- salary_min: Minimum salary as number (no currency symbol, no commas) or null
- salary_max: Maximum salary as number or null
- salary_currency: ISO 4217 code (USD, GBP, INR, EUR) or null

Job Title: {title}
Company: {company}

Job Description:
{description}
"""
