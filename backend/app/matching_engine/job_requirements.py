import re
import hashlib
import logging
import time
import asyncio
from collections import defaultdict
from typing import List, Optional, Dict, Tuple
from pydantic import BaseModel, Field
from .models import JobRequirements, RequirementItem, NecessityTier, ConfidenceScore, ConfidenceLevel
from app.schemas.matching import AlgorithmConfig
from .llm_client import run_llm_structured
from . import telemetry
from .pipeline_config import matching_config

logger = logging.getLogger(__name__)

# Boilerplate patterns to exclude from requirement extraction entirely
BOILERPLATE_SECTION_HEADERS = [
    r"equal opportunity employer",
    r"about (the company|us)\b",
    r"our benefits?( include)?",
    r"diversity,?\s*equity,?\s*(and\s*)?inclusion",
    r"compensation (range|disclosure)",
    r"visa sponsorship",
    r"how to apply",
]

BULLET_PATTERN = re.compile(r"^[\s]*[•●▪◦‣∙\-\*→>]+\s*", re.MULTILINE)
SENTENCE_SPLIT_PATTERN = re.compile(r"(?<=[.!?])\s+(?=[A-Z])")

# Necessity patterns
HARD_PATTERNS = [
    r"\brequired\b", r"\bmust\b", r"\bmust have\b", r"\bmust be able to\b",
    r"\b\d+\+?\s*years?\s+of\b(?!\s*(business|operation|founding))",
]
BONUS_PATTERNS = [
    r"\bnice to have\b", r"\bbonus\b", r"\ba plus\b", r"\bfamiliarity with\b",
    r"\bpreferred but not required\b", r"\boptional\b",
]
PREFERRED_PATTERNS = [
    r"\bpreferred\b", r"\bideally\b", r"\bstrong (?:plus|advantage)\b", r"\bdesirable\b"
]
NEGATION_PATTERNS = [
    r"\bno\s+\w+\s+required\b", r"\bnot required\b", r"\bnot necessary\b",
    r"\bdon'?t need\b", r"\bwithout\s+(?:a|any)\s+\w+\s+(?:degree|experience)\b",
]
SALARY_CONTEXT_PATTERN = re.compile(r"\$[\d,]+\s*[-–]\s*\$?[\d,]+")


class LLMRequirementResolve(BaseModel):
    original_text: str
    resolved_tier: str = Field(..., description="hard_requirement | preferred | bonus")
    canonical_skill_id: Optional[str] = Field(None, description="canonical skill name if matched")
    reason: str = Field(..., description="reasoning for this tier assignment")


class LLMResolveSchema(BaseModel):
    title: Optional[str] = Field(None, description="Resolved clean job title")
    seniority: Optional[str] = Field(None, description="Resolved seniority level: intern | entry | mid | senior | lead")
    requirements: List[LLMRequirementResolve] = Field(default_factory=list)


RESUME_REQUIREMENTS_SYSTEM = """You are a job description classification assistant.
For the provided ambiguous job requirements, classify each into one of the following necessity tiers:
- "hard_requirement" (mandatory, must-have, or strict experience threshold)
- "preferred" (strongly desired but not absolute dealbreaker)
- "bonus" (nice to have, optional, or plus)
Also determine the correct clean Job Title and Seniority ("intern" | "entry" | "mid" | "senior" | "lead") if requested.
Output a JSON object matching the requested schema.
"""

RESUME_REQUIREMENTS_USER = """Ambiguous Requirements:
{requirements_list}

Title Ambiguous? {title_ambiguous} (Current estimate: "{current_title}")
Seniority Ambiguous? {seniority_ambiguous} (Current estimate: "{current_seniority}")
"""


def _strip_boilerplate(raw_text: str) -> str:
    """Cuts the posting off at the first boilerplate section header found
    after any requirements-like content — conservative by design."""
    lower_text = raw_text.lower()
    cut_index = len(raw_text)
    for pattern in BOILERPLATE_SECTION_HEADERS:
        match = re.search(pattern, lower_text)
        if match and match.start() < cut_index:
            # Only treat as a cut point if it appears in the back half of the
            # posting — an "About the company" blurb at the very top is normal.
            if len(raw_text) < 300 or match.start() > len(raw_text) * 0.3:
                cut_index = min(cut_index, match.start())
    return raw_text[:cut_index]


def _split_into_requirement_candidates(text: str) -> list[str]:
    # Collapse repeated whitespace/tabs from scraped table artifacts first.
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)

    lines = [line.strip() for line in text.split("\n") if line.strip()]
    bulleted = [BULLET_PATTERN.sub("", line).strip() for line in lines if BULLET_PATTERN.match(line)]

    if bulleted:
        return [b for b in bulleted if len(b) > 3]

    # No bullets found at all — fall back to sentence splitting within paragraphs
    candidates: list[str] = []
    for paragraph in text.split("\n\n"):
        candidates.extend(SENTENCE_SPLIT_PATTERN.split(paragraph.strip()))
    return [c.strip() for c in candidates if len(c.strip()) > 3]


def _is_negated(text: str) -> bool:
    lower = text.lower()
    return any(re.search(p, lower) for p in NEGATION_PATTERNS)


def _looks_like_salary_not_experience(text: str) -> bool:
    """Guards against '$120,000-$150,000' or similar ranges being caught as experience."""
    return bool(SALARY_CONTEXT_PATTERN.search(text))


def _split_disjunctive_requirement(text: str) -> tuple[str, bool]:
    is_disjunctive = bool(re.search(r"\b\w+(?:\.\w+)?\s+or\s+\w+", text, re.IGNORECASE))
    return text, is_disjunctive


def _is_corporate_history(text: str) -> bool:
    """Detects corporate duration, age, scale, or history statements instead of candidate requirements."""
    lower = text.lower()
    company_indicators = [
        r"\bour\s+company\b", r"\bour\s+team\b", r"\bwe\s+have\s+been\b", r"\bwe've\s+been\b",
        r"\bcompany\s+has\s+been\b", r"\bserving\s+clients\b", r"\bserving\s+customers\b",
        r"\bhistory\s+of\b", r"\bactive\s+since\b", r"\bfounded\s+in\b", r"\bin\s+business\b",
        r"\btrack\s+record\s+of\b", r"\bdedicated\s+service\b"
    ]
    if any(re.search(p, lower) for p in company_indicators):
        if "year" in lower or "decade" in lower or "century" in lower:
            return True
    return False


def _classify_necessity_tier(text: str) -> tuple[NecessityTier, ConfidenceScore]:
    if _is_corporate_history(text):
        return NecessityTier.BONUS, ConfidenceScore(
            level=ConfidenceLevel.LOW, source="heuristic", reason="corporate history description rather than candidate requirement"
        )

    if _is_negated(text):
        return NecessityTier.BONUS, ConfidenceScore(
            level=ConfidenceLevel.HIGH, source="heuristic", reason="negation pattern matched — explicitly not required"
        )

    if _looks_like_salary_not_experience(text):
        return NecessityTier.BONUS, ConfidenceScore(
            level=ConfidenceLevel.LOW, source="heuristic", reason="matched salary pattern, not a real requirement — flagged for escalation"
        )

    lower = text.lower()
    if any(re.search(p, lower) for p in HARD_PATTERNS):
        return NecessityTier.HARD_REQUIREMENT, ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")
    if any(re.search(p, lower) for p in BONUS_PATTERNS):
        return NecessityTier.BONUS, ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")
    if any(re.search(p, lower) for p in PREFERRED_PATTERNS):
        return NecessityTier.PREFERRED, ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")

    # No pattern matched at all — default to PREFERRED but mark LOW confidence to force LLM verification
    return NecessityTier.PREFERRED, ConfidenceScore(
        level=ConfidenceLevel.LOW, source="heuristic", reason="no necessity language pattern matched"
    )


def _contains_any_other_canonical_skill(text: str, synonym_to_canonical: Dict[str, str], config: AlgorithmConfig, exclude_skill: str) -> bool:
    """Checks if the text contains any canonical skill other than the excluded one."""
    text_lower = text.lower()
    exclude_lower = exclude_skill.lower()
    
    for category, skills in config.taxonomy.items():
        for skill in skills:
            skill_lower = skill.lower()
            if skill_lower == exclude_lower:
                continue
            escaped = re.escape(skill)
            pattern = r'\b' + escaped + r'\b' if skill.replace('.', '').replace('+', '').replace('#', '').isalnum() else re.escape(skill)
            if re.search(pattern, text_lower):
                return True

    for alias, canonical in synonym_to_canonical.items():
        canonical_lower = canonical.lower()
        if canonical_lower == exclude_lower:
            continue
        pattern = r'\b' + re.escape(alias) + r'\b'
        if re.search(pattern, text_lower):
            return True
            
    return False


COMPANY_NARRATIVE_PATTERNS = [
    r"\bthis is what we do\b",
    r"\bhere at\b",
    r"\bday in the life\b",
    r"\bour mission\b",
    r"\bwe believe\b",
    r"\bjoin our team\b",
    r"\blife at\b",
    r"\bwho we are\b",
    r"\bheadquartered in\b",
    r"\bheadquarters in\b",
    r"\bwas founded\b",
    r"\bfounded by\b",
    r"\bcreators of\b",
    r"\boriginal creators\b",
    r"\baround the globe\b",
    r"\bwith offices\b",
    r"\bgo the extra mile\b",
    r"\bvery best at what they do\b",
    r"\blooking for owners\b",
    r"\bwho will go\b",
]


def _is_sentence_company_narrative(text: str, company_name: str) -> bool:
    """Detects if a sentence is purely company narrative prose based on
    matching the company name and any narrative patterns."""
    if not company_name:
        return False
    lower_text = text.lower()
    normalized_company = re.sub(r'[^a-z0-9]', '', company_name.lower())
    normalized_text = re.sub(r'[^a-z0-9]', '', lower_text)
    if normalized_company in normalized_text:
        if any(re.search(p, lower_text) for p in COMPANY_NARRATIVE_PATTERNS):
            return True
    return False


def _is_valid_short_skill(skill: str, original_line: str, line_lower: str, synonym_to_canonical: Dict[str, str], config: AlgorithmConfig) -> bool:
    """Validates that short, potentially ambiguous skill matches (like go, r, c)
    are indeed references to programming languages/skills rather than common words,
    by verifying capitalization case-sensitivity or surrounding technical context."""
    skill_lower = skill.lower()
    if skill_lower not in ("go", "r", "c"):
        return True
        
    # Check if there is other technical context in the same line/sentence.
    # If so, we are much more confident it's a technical skill.
    if _contains_any_other_canonical_skill(original_line, synonym_to_canonical, config, exclude_skill=skill_lower):
        return True
        
    # Check specific syntax rules per skill if there is no other context
    if skill_lower == "go":
        if "golang" in line_lower or "go lang" in line_lower:
            return True
        # Must be written case-sensitively as "Go"
        if re.search(r'\bGo\b', original_line):
            # Exclude common verb phrases
            if not any(re.search(p, line_lower) for p in [
                r"\bgo\s+above\s+and\s+beyond\b",
                r"\bgo\s+the\s+extra\s+mile\b",
                r"\bgo\s+to\b",
                r"\bgo\s+deep\b",
                r"\bwill\s+go\b",
                r"\bto\s+go\b",
            ]):
                return True
    elif skill_lower == "r":
        # Must be matched case-sensitively as "R" and not part of R&D
        if re.search(r'\bR\b(?!\s*&\s*d)', line_lower):
            if re.search(r'\bR\b', original_line):
                return True
    elif skill_lower == "c":
        # Must be matched case-sensitively as "C" and not part of C-level/C-suite
        if not re.search(r'\bc\s*-\s*(?:level|suite)\b', line_lower):
            if re.search(r'\bC\b', original_line):
                return True
                
    return False


def _is_company_narrative_not_requirement(text: str, company_name: str, matched_skill_id: str, synonym_to_canonical: Dict[str, str], config: AlgorithmConfig) -> bool:
    """Guards against narrative prose sentences matching a canonical skill purely
    because they contain the company's own name."""
    if not company_name:
        return False
        
    normalized_company = re.sub(r'[^a-z0-9]', '', company_name.lower())
    normalized_matched_skill = re.sub(r'[^a-z0-9]', '', matched_skill_id.lower())

    if normalized_matched_skill != normalized_company:
        return False  # Matched skill is not the company name

    lower_text = text.lower()
    has_narrative_pattern = any(re.search(p, lower_text) for p in COMPANY_NARRATIVE_PATTERNS)

    has_other_technical_context = _contains_any_other_canonical_skill(text, synonym_to_canonical, config, exclude_skill=matched_skill_id)

    return has_narrative_pattern or not has_other_technical_context


def _match_canonical_skill(line: str, synonym_to_canonical: Dict[str, str], config: AlgorithmConfig, company_name: str = "") -> Optional[str]:
    line_lower = line.lower()
    matched_skills = []
    
    # Primary: direct taxonomy match
    for category, skills in config.taxonomy.items():
        for skill in skills:
            escaped = re.escape(skill)
            pattern = r'\b' + escaped + r'\b' if skill.replace('.', '').replace('+', '').replace('#', '').isalnum() else re.escape(skill)
            if re.search(pattern, line_lower):
                if _is_valid_short_skill(skill, line, line_lower, synonym_to_canonical, config):
                    matched_skills.append(skill)

    # Secondary: synonym alias match (e.g. "postgres" -> "postgresql")
    for alias, canonical in synonym_to_canonical.items():
        pattern = r'\b' + re.escape(alias) + r'\b'
        if re.search(pattern, line_lower):
            if _is_valid_short_skill(canonical, line, line_lower, synonym_to_canonical, config):
                matched_skills.append(canonical)

    if not matched_skills:
        return None

    # Filter out skills that are company narrative
    valid_skills = []
    for skill in matched_skills:
        if not _is_company_narrative_not_requirement(line, company_name, skill, synonym_to_canonical, config):
            valid_skills.append(skill)

    if not valid_skills:
        return None

    # Prioritize matching the company name if it's one of the valid skills
    if company_name:
        normalized_company = re.sub(r'[^a-z0-9]', '', company_name.lower())
        for skill in valid_skills:
            if re.sub(r'[^a-z0-9]', '', skill.lower()) == normalized_company:
                return skill

    return valid_skills[0]


def _extract_title_heuristic(raw_text: str, title: str = "") -> tuple[str, ConfidenceScore]:
    if title and len(title) > 3:
        return title, ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")
    first_line = next((l.strip() for l in raw_text.split("\n") if l.strip()), "")
    generic_header_pattern = re.compile(r"^(careers?|job openings?|apply now|we'?re hiring)", re.IGNORECASE)
    if not first_line or generic_header_pattern.match(first_line) or len(first_line) > 120:
        return title or "Unknown Role", ConfidenceScore(level=ConfidenceLevel.LOW, source="heuristic", reason="no plausible title line found")
    return first_line, ConfidenceScore(level=ConfidenceLevel.LOW, source="heuristic", reason="guessed heuristically from first line of text")
def _extract_seniority_heuristic(raw_text: str, title: str) -> tuple[str | None, ConfidenceScore]:
    title_lower = title.lower()
    body_lower = raw_text.lower()

    title_signals = {
        "senior": "senior" in title_lower or "sr." in title_lower or "lead" in title_lower,
        "junior": "junior" in title_lower or "jr." in title_lower or "entry" in title_lower or "intern" in title_lower,
    }
    body_signals = {
        "senior": bool(re.search(r"\b\d+\+?\s*years?\s+of\s+(?:relevant\s+)?experience\b", body_lower)),
        "junior": bool(re.search(r"\bentry.level\b|\bno experience (?:necessary|required)\b|\bnew grad", body_lower)),
    }

    if title_signals["senior"] and body_signals["junior"]:
        return None, ConfidenceScore(
            level=ConfidenceLevel.LOW, source="heuristic",
            reason="conflicting seniority signals: title suggests senior, body suggests entry-level"
        )
    
    if "intern" in title_lower or "co-op" in title_lower or "intern" in body_lower:
        return "intern", ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")
    if "lead" in title_lower or "lead" in body_lower:
        return "lead", ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")
    if "senior" in title_lower or "senior" in body_lower:
        return "senior", ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")
    if "junior" in title_lower or "junior" in body_lower or "entry" in title_lower or "entry" in body_lower:
        return "entry", ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")
    if "mid" in title_lower:
        return "mid", ConfidenceScore(level=ConfidenceLevel.HIGH, source="heuristic")

    return None, ConfidenceScore(level=ConfidenceLevel.LOW, source="heuristic", reason="no seniority signal found")


def _extract_heuristic(raw_text: str, job_id: str, title: str = "", location: str = "", company_name: str = "") -> JobRequirements:
    cleaned_text = _strip_boilerplate(raw_text)
    candidates = _split_into_requirement_candidates(cleaned_text)

    config = AlgorithmConfig()
    synonym_to_canonical: Dict[str, str] = {}
    for alias, canonical in config.synonyms.items():
        canonical_lower = canonical.lower()
        for cat_skills in config.taxonomy.values():
            if canonical_lower in [s.lower() for s in cat_skills]:
                synonym_to_canonical[alias.lower()] = canonical_lower
                break

    requirements: list[RequirementItem] = []
    for candidate_text in candidates:
        if len(candidate_text) > 300:
            continue
        if _is_sentence_company_narrative(candidate_text, company_name):
            continue
        matched_skill = _match_canonical_skill(candidate_text, synonym_to_canonical, config, company_name)

        if matched_skill:
            tier, tier_confidence = _classify_necessity_tier(candidate_text)
            requirements.append(RequirementItem(
                text=candidate_text,
                tier=tier,
                tier_confidence=tier_confidence,
                canonical_skill_id=matched_skill
            ))

    title_val, title_confidence = _extract_title_heuristic(raw_text, title)
    seniority, seniority_confidence = _extract_seniority_heuristic(raw_text, title_val)

    return JobRequirements(
        job_id=job_id,
        title=title_val or "Unknown Role",
        title_confidence=title_confidence,
        seniority=seniority,
        seniority_confidence=seniority_confidence,
        requirements=requirements,
        location=location or "Unknown",
        raw_text_hash=hashlib.sha256(raw_text.encode()).hexdigest() if raw_text else ""
    )


def _should_escalate(result: JobRequirements, raw_text: str) -> tuple[bool, str]:
    if matching_config.HEURISTIC_ONLY_MODE:
        return False, "heuristic_only_mode enabled — escalation disabled by feature flag"

    if result.title_confidence.level == ConfidenceLevel.LOW:
        return True, "title extraction was low confidence"

    if result.seniority_confidence.level == ConfidenceLevel.LOW:
        return True, "seniority extraction was low confidence"

    low_conf_requirements = [r for r in result.requirements if r.tier_confidence.level == ConfidenceLevel.LOW]
    if matching_config.ESCALATION_FORCES_ON_ANY_REQUIRED_LOW:
        hard_low = [r for r in low_conf_requirements if r.tier == NecessityTier.HARD_REQUIREMENT]
        if hard_low:
            return True, f"{len(hard_low)} hard requirement(s) had low-confidence tiering"

    if not result.requirements:
        return True, "no requirements were extracted at all — likely a parse failure, not a requirement-free posting"

    ratio = len(low_conf_requirements) / len(result.requirements)
    if ratio >= matching_config.ESCALATION_LOW_CONF_RATIO:
        return True, f"low-confidence requirement ratio {ratio:.2f} exceeds threshold {matching_config.ESCALATION_LOW_CONF_RATIO}"

    return False, "all required fields sufficiently confident"


async def _extract_with_llm_assist(raw_text: str, job_id: str, heuristic_result: JobRequirements) -> JobRequirements:
    """
    Narrow LLM assist. Only send low-confidence fields for classification.
    """
    low_conf_reqs = [r for r in heuristic_result.requirements if r.tier_confidence.level == ConfidenceLevel.LOW]
    
    title_ambig = heuristic_result.title_confidence.level == ConfidenceLevel.LOW
    seniority_ambig = heuristic_result.seniority_confidence.level == ConfidenceLevel.LOW
    
    if not low_conf_reqs and not title_ambig and not seniority_ambig:
        return heuristic_result
        
    reqs_str_list = "\n".join([f"- {r.text}" for r in low_conf_reqs])
    
    prompt = RESUME_REQUIREMENTS_USER.format(
        requirements_list=reqs_str_list or "None",
        title_ambiguous=str(title_ambig),
        current_title=heuristic_result.title,
        seniority_ambiguous=str(seniority_ambig),
        current_seniority=heuristic_result.seniority
    )
    
    resolved = await run_llm_structured(
        prompt=prompt,
        system_instruction=RESUME_REQUIREMENTS_SYSTEM,
        response_schema=LLMResolveSchema,
        temperature=0.0,
        workload="job_extraction"
    )
    
    if title_ambig and resolved.title:
        heuristic_result.title = resolved.title
        heuristic_result.title_confidence = ConfidenceScore(
            level=ConfidenceLevel.MEDIUM,
            source="llm",
            reason="resolved title ambiguity"
        )
        
    if seniority_ambig and resolved.seniority:
        heuristic_result.seniority = resolved.seniority
        heuristic_result.seniority_confidence = ConfidenceScore(
            level=ConfidenceLevel.MEDIUM,
            source="llm",
            reason="resolved seniority ambiguity"
        )
        
    resolved_map = {r.original_text.strip(): r for r in resolved.requirements}
    
    for r in heuristic_result.requirements:
        if r.tier_confidence.level == ConfidenceLevel.LOW:
            match_res = resolved_map.get(r.text.strip())
            if match_res:
                tier_str = match_res.resolved_tier.lower()
                if "hard" in tier_str:
                    r.tier = NecessityTier.HARD_REQUIREMENT
                elif "bonus" in tier_str:
                    r.tier = NecessityTier.BONUS
                else:
                    r.tier = NecessityTier.PREFERRED
                    
                r.tier_confidence = ConfidenceScore(
                    level=ConfidenceLevel.MEDIUM,
                    source="llm",
                    reason=match_res.reason or "resolved via LLM necessity classifier"
                )
                if match_res.canonical_skill_id:
                    r.canonical_skill_id = match_res.canonical_skill_id

    return heuristic_result


_in_flight_locks: dict[str, asyncio.Lock] = defaultdict(asyncio.Lock)
_extraction_cache: dict[str, JobRequirements] = {}


async def _run_extract_job_requirements(raw_text: str, job_id: str, title: str = "", location: str = "", company_name: str = "") -> JobRequirements:
    t0 = time.monotonic()
    heuristic_result = _extract_heuristic(raw_text, job_id, title, location, company_name)
    escalated, reason = _should_escalate(heuristic_result, raw_text)
    llm_failed = False

    if escalated:
        try:
            heuristic_result = await _extract_with_llm_assist(raw_text, job_id, heuristic_result)
        except Exception as e:
            llm_failed = True
            logger.error(f"LLM requirement extraction assist failed: {e}. Falling back to degraded heuristic. Reason: {reason}")
            heuristic_result.title_confidence.level = ConfidenceLevel.ESTIMATED
            heuristic_result.seniority_confidence.level = ConfidenceLevel.ESTIMATED
            for r in heuristic_result.requirements:
                if r.tier_confidence.level == ConfidenceLevel.LOW:
                    r.tier_confidence.level = ConfidenceLevel.ESTIMATED
                    r.tier_confidence.source = "llm_fallback_heuristic"

    low_conf_fields = [
        r.text for r in heuristic_result.requirements
        if r.tier_confidence.level == ConfidenceLevel.LOW
    ]
    telemetry.record_job_extraction(
        job_id=job_id,
        escalated=escalated,
        llm_failed=llm_failed,
        low_conf_fields=low_conf_fields,
        duration_ms=(time.monotonic() - t0) * 1000,
    )
    return heuristic_result


async def extract_job_requirements(raw_text: str, job_id: str, title: str = "", location: str = "", company_name: str = "") -> JobRequirements:
    """
    Entry point. Runs heuristic extraction first;
    escalates to LLM only for low-confidence aggregate or ambiguous necessity tiering.
    Employs an in-flight cache deduplication lock based on description hash to save LLM calls.
    """
    text_hash = hashlib.sha256(raw_text.encode()).hexdigest() if raw_text else ""

    if text_hash in _extraction_cache:
        return _extraction_cache[text_hash].model_copy(update={"job_id": job_id})

    async with _in_flight_locks[text_hash]:
        # Re-check after acquiring the lock
        if text_hash in _extraction_cache:
            return _extraction_cache[text_hash].model_copy(update={"job_id": job_id})

        result = await _run_extract_job_requirements(raw_text, job_id, title, location, company_name)
        _extraction_cache[text_hash] = result
        return result.model_copy(update={"job_id": job_id})

