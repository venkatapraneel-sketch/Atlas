import re
import uuid
import logging
import hashlib
import time
from typing import List, Dict
from pydantic import BaseModel, Field
from .models import ParsedResume, ResumeBullet, ConfidenceScore, ConfidenceLevel
from app.schemas.matching import AlgorithmConfig
from .llm_client import run_llm_structured
from . import telemetry

logger = logging.getLogger(__name__)


class ExtractedBullet(BaseModel):
    text: str = Field(..., description="The parsed text of the bullet point")
    canonical_skills: List[str] = Field(default_factory=list, description="Technologies/skills mentioned in the bullet")
    confidence_reason: str = Field(default="", description="Brief reason for the confidence classification")


class SectionBulletsSchema(BaseModel):
    bullets: List[ExtractedBullet]


RESUME_SECTION_SYSTEM = """You are a precise resume parser. Extract the bullet points or achievements from the provided resume section text.
For each bullet/achievement:
1. Extract the raw text.
2. Identify any technology skills/tools mentioned in the text.
3. Formulate a clean, professional sentence.
Output valid JSON matching the schema.
"""

RESUME_SECTION_USER = """Section Name: {section_name}
Section Text:
---
{section_text}
---
"""


async def parse_resume(raw_text: str, user_id: str, version_id: str) -> ParsedResume:
    """
    Top-level entry point. Heuristic section-detection first (cheap, high-confidence
    for section boundaries), then per-section extraction. Skills/experience sections
    escalate to LLM by default.
    """
    t0 = time.monotonic()
    sections = _detect_sections_heuristic(raw_text)
    bullets: List[ResumeBullet] = []
    llm_sections = ("experience", "skills", "projects")
    llm_failed = False

    heuristic_only = False
    try:
        from .pipeline_config import matching_config
        heuristic_only = getattr(matching_config, "HEURISTIC_ONLY_MODE", False)
    except Exception:
        pass

    for section_name, section_text in sections.items():
        if section_name in llm_sections and not heuristic_only:
            section_bullets = await _extract_section_llm(section_name, section_text)
            # detect fallback: if confidence downgraded to heuristic_fallback, LLM failed
            if section_bullets and section_bullets[0].extraction_confidence.source == "heuristic_fallback":
                llm_failed = True
            bullets.extend(section_bullets)
        else:
            bullets.extend(_extract_section_heuristic(section_name, section_text))

    result = ParsedResume(
        user_id=user_id,
        version_id=version_id,
        bullets=bullets,
        skills_declared=_extract_declared_skills(sections.get("skills", "")),
        raw_text_hash=_hash(raw_text),
    )
    telemetry.record_resume_parse(
        user_id=user_id,
        version_id=version_id,
        escalated=any(s in sections for s in llm_sections),
        llm_failed=llm_failed,
        bullet_count=len(bullets),
        duration_ms=(time.monotonic() - t0) * 1000,
    )
    return result


def _detect_sections_heuristic(raw_text: str) -> Dict[str, str]:
    """
    Detect section boundaries via header pattern matching.
    """
    headers = {
        "experience": [r"\bexperience\b", r"\bwork history\b", r"\bemployment\b", r"\bprofessional background\b"],
        "skills": [r"\bskills\b", r"\btechnical skills\b", r"\bcore competencies\b", r"\btechnologies\b"],
        "projects": [r"\bprojects\b", r"\bacademic projects\b", r"\bpersonal projects\b"],
        "education": [r"\beducation\b", r"\bacademics\b", r"\buniversity\b"],
        "certifications": [r"\bcertifications\b", r"\bcertificates\b", r"\blicenses\b"]
    }
    
    sections = {}
    lines = raw_text.split("\n")
    current_section = "contact"
    current_lines = []
    
    for line in lines:
        line_stripped = line.strip()
        if not line_stripped:
            current_lines.append(line)
            continue
            
        words = line_stripped.split()
        is_header = False
        if len(words) <= 4:
            line_clean = re.sub(r'[^a-zA-Z\s]', '', line_stripped).lower().strip()
            for sec_name, patterns in headers.items():
                for pat in patterns:
                    if re.match(pat, line_clean):
                        sections[current_section] = "\n".join(current_lines).strip()
                        current_section = sec_name
                        current_lines = []
                        is_header = True
                        break
                if is_header:
                    break
        
        if not is_header:
            current_lines.append(line)
            
    sections[current_section] = "\n".join(current_lines).strip()
    return sections


def _extract_section_heuristic(section_name: str, section_text: str) -> List[ResumeBullet]:
    """
    Cheap extraction for low-ambiguity sections (education, certifications) or as a fallback.
    """
    if not section_text.strip():
        return []

    bullets = []
    raw_bullets = []
    for line in section_text.split("\n"):
        line_clean = line.strip()
        if not line_clean:
            continue
        line_clean = re.sub(r'^[•\-\*\s\d\.\)]+', '', line_clean).strip()
        if len(line_clean) > 5:
            raw_bullets.append(line_clean)

    for idx, rb in enumerate(raw_bullets):
        config = AlgorithmConfig()
        skills = []
        rb_lower = rb.lower()

        # Primary: direct taxonomy match (fix isalnum guard for multi-char skills like c++, node.js)
        for cat, skill_list in config.taxonomy.items():
            for s in skill_list:
                escaped = re.escape(s)
                pattern = r'\b' + escaped + r'\b' if s.replace('.', '').replace('+', '').replace('#', '').isalnum() else re.escape(s)
                if re.search(pattern, rb_lower):
                    skills.append(s)

        # Secondary: synonym alias match (e.g. "postgres" → "postgresql")
        for alias, canonical in config.synonyms.items():
            canonical_lower = canonical.lower()
            # Only add if canonical is in taxonomy and not already found
            in_taxonomy = any(
                canonical_lower in [sk.lower() for sk in cat_skills]
                for cat_skills in config.taxonomy.values()
            )
            if in_taxonomy and canonical_lower not in [sk.lower() for sk in skills]:
                alias_pat = r'\b' + re.escape(alias.lower()) + r'\b'
                if re.search(alias_pat, rb_lower):
                    skills.append(canonical_lower)

        bullets.append(ResumeBullet(
            id=f"{section_name}_h_{idx}_{uuid.uuid4().hex[:6]}",
            section=section_name,
            raw_text=rb,
            canonical_skills=list(set(skills)),
            extraction_confidence=ConfidenceScore(
                level=ConfidenceLevel.HIGH if section_name in ("education", "certifications") else ConfidenceLevel.ESTIMATED,
                source="heuristic",
                reason="extracted via line parsing heuristics"
            )
        ))
    return bullets


async def _extract_section_llm(section_name: str, section_text: str) -> List[ResumeBullet]:
    """
    Escalate to LLM for experience/skills/projects sections.
    """
    if not section_text.strip():
        return []
        
    try:
        res = await run_llm_structured(
            prompt=RESUME_SECTION_USER.format(section_name=section_name, section_text=section_text),
            system_instruction=RESUME_SECTION_SYSTEM,
            response_schema=SectionBulletsSchema,
            temperature=0.0,
            workload="resume_parsing"
        )
        
        bullets = []
        for idx, eb in enumerate(res.bullets):
            bullets.append(ResumeBullet(
                id=f"{section_name}_l_{idx}_{uuid.uuid4().hex[:6]}",
                section=section_name,
                raw_text=eb.text,
                canonical_skills=eb.canonical_skills,
                extraction_confidence=ConfidenceScore(
                    level=ConfidenceLevel.HIGH,
                    source="llm",
                    reason=eb.confidence_reason or "successfully parsed by LLM"
                )
            ))
        return bullets
    except Exception as e:
        logger.error(f"LLM extraction failed for section {section_name}: {e}. Falling back to heuristic.")
        fallback_bullets = _extract_section_heuristic(section_name, section_text)
        # Downgrade confidence score for fallback
        for fb in fallback_bullets:
            fb.extraction_confidence.level = ConfidenceLevel.ESTIMATED
            fb.extraction_confidence.source = "heuristic_fallback"
            fb.extraction_confidence.reason = "LLM failed/unavailable, fell back to heuristic parsing"
        return fallback_bullets


def _extract_declared_skills(skills_section_text: str) -> List[str]:
    """
    Extract declared skills from skills section using taxonomy mapping.
    Also expands synonym aliases so "postgres", "k8s", "nodejs" etc. are normalised.
    """
    if not skills_section_text.strip():
        return []
    config = AlgorithmConfig()
    skills = set()
    text_lower = skills_section_text.lower()

    # Primary: direct taxonomy match
    for cat, skill_list in config.taxonomy.items():
        for s in skill_list:
            escaped = re.escape(s)
            pattern = r'\b' + escaped + r'\b' if s.replace('.', '').replace('+', '').replace('#', '').isalnum() else re.escape(s)
            if re.search(pattern, text_lower):
                skills.add(s)

    # Secondary: synonym alias match
    for alias, canonical in config.synonyms.items():
        canonical_lower = canonical.lower()
        in_taxonomy = any(
            canonical_lower in [sk.lower() for sk in cat_skills]
            for cat_skills in config.taxonomy.values()
        )
        if in_taxonomy and canonical_lower not in [sk.lower() for sk in skills]:
            alias_pat = r'\b' + re.escape(alias.lower()) + r'\b'
            if re.search(alias_pat, text_lower):
                skills.add(canonical_lower)

    return list(skills)


def _hash(text: str) -> str:
    return hashlib.sha256(text.encode()).hexdigest()
