"""
LLM extraction service — Groq-powered job intelligence extraction with deterministic fallback.
Spec: backend/app/extraction/extractor.py (COMPANY DATA3, Section 4.4)
"""
import asyncio
import json
import logging
import re
import time
from typing import Optional

from pydantic import BaseModel, field_validator, model_validator

logger = logging.getLogger(__name__)

# Rate limiting between Groq calls — 2 calls/sec max
GROQ_RATE_LIMIT_DELAY = 0.5

# llama3-8b-8192: fast, cheap, good enough for extraction
# Do NOT use larger models — latency matters here
GROQ_MODEL = "llama3-8b-8192"
GROQ_MAX_TOKENS = 800


class JobIntelligence(BaseModel):
    """
    Pydantic schema for extracted job intelligence.
    Validates every LLM response before database write.
    """
    required_skills: list[str] = []
    preferred_skills: list[str] = []
    tech_stack: list[str] = []
    seniority_level: Optional[str] = None
    experience_years_min: Optional[float] = None
    experience_years_max: Optional[float] = None
    education_required: Optional[str] = None
    domain: Optional[str] = None
    remote_policy: Optional[str] = None
    visa_sponsorship: Optional[bool] = None
    employment_type: Optional[str] = None
    salary_min: Optional[float] = None
    salary_max: Optional[float] = None
    salary_currency: Optional[str] = None

    @field_validator("seniority_level")
    @classmethod
    def validate_seniority(cls, v):
        valid = {
            "intern", "entry", "mid", "senior",
            "staff", "principal", "lead",
            "manager", "director", None
        }
        return v if v in valid else None

    @field_validator("education_required")
    @classmethod
    def validate_education(cls, v):
        valid = {
            "high_school", "bachelors", "masters",
            "phd", "any", None
        }
        return v if v in valid else None

    @field_validator("domain")
    @classmethod
    def validate_domain(cls, v):
        valid = {
            "backend", "frontend", "fullstack",
            "ml_ai", "data", "devops", "security",
            "mobile", "systems", "product",
            "research", None
        }
        return v if v in valid else None

    @field_validator("remote_policy")
    @classmethod
    def validate_remote(cls, v):
        valid = {"remote", "hybrid", "onsite", "flexible", None}
        return v if v in valid else None

    @field_validator("required_skills", "preferred_skills", "tech_stack", mode="before")
    @classmethod
    def clean_and_deduplicate_skills(cls, v):
        if not isinstance(v, list):
            return []
        seen = set()
        result = []
        for item in v:
            if not item or not isinstance(item, str):
                continue
            item = item.strip()[:100]
            if item and item.lower() not in seen:
                seen.add(item.lower())
                result.append(item)
        return result[:50]  # Cap at 50 per list

    @field_validator("salary_min", "salary_max")
    @classmethod
    def validate_salary(cls, v):
        if v is None:
            return v
        if v > 10_000_000:
            return None
        if v < 1000:
            return None
        return v


class LLMExtractionService:

    def __init__(self, groq_api_key: str):
        from groq import AsyncGroq
        from app.extraction.deterministic import DeterministicExtractor
        self.groq = AsyncGroq(api_key=groq_api_key)
        self.deterministic = DeterministicExtractor()

    async def extract_job(
        self,
        job_id: str,
        title: str,
        company: str,
        description: str,
    ) -> Optional[JobIntelligence]:
        """
        Extracts structured intelligence from job description.
        Tries LLM first, falls back to deterministic.
        Returns None if both fail.
        """
        # Truncate description — first 3000 words is enough for extraction
        words = description.split()
        truncated = " ".join(words[:3000])

        llm_result = await self._try_llm_extraction(title, company, truncated)

        if llm_result:
            return llm_result

        # LLM failed — fall back to deterministic
        logger.info(f"Using deterministic extraction for {job_id}")
        return self.deterministic.extract(title, description)

    async def _try_llm_extraction(
        self,
        title: str,
        company: str,
        description: str,
    ) -> Optional[JobIntelligence]:
        """
        Attempts LLM extraction via Groq.
        Returns validated JobIntelligence or None.
        """
        from app.extraction.prompts import (
            EXTRACTION_SYSTEM_PROMPT,
            EXTRACTION_USER_PROMPT,
        )

        prompt = EXTRACTION_USER_PROMPT.format(
            title=title,
            company=company,
            description=description,
        )

        try:
            response = await self.groq.chat.completions.create(
                model=GROQ_MODEL,
                max_tokens=GROQ_MAX_TOKENS,
                temperature=0.0,  # Zero temperature for consistent extraction
                messages=[
                    {
                        "role": "system",
                        "content": EXTRACTION_SYSTEM_PROMPT,
                    },
                    {
                        "role": "user",
                        "content": prompt,
                    },
                ],
            )

            raw_content = (
                response.choices[0].message.content or ""
            ).strip()

            # Strip markdown fences if LLM wraps in ```json
            raw_content = re.sub(
                r'^```json\s*|\s*```$',
                '',
                raw_content,
                flags=re.MULTILINE
            ).strip()

            # Parse JSON
            try:
                data = json.loads(raw_content)
            except json.JSONDecodeError:
                logger.warning(
                    f"LLM returned invalid JSON: {raw_content[:200]}"
                )
                return None

            # Validate with Pydantic
            try:
                return JobIntelligence(**data)
            except Exception as e:
                logger.warning(f"LLM response failed validation: {e}")
                # Try partial validation
                try:
                    valid_fields = {
                        k: v for k, v in data.items()
                        if k in JobIntelligence.model_fields
                    }
                    return JobIntelligence(**valid_fields)
                except Exception:
                    return None

        except Exception as e:
            logger.error(f"Groq API error: {e}")
            return None
