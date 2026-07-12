import logging
import re
import tempfile
from pathlib import Path
from typing import Any
import fitz  # pymupdf
from docx import Document
import io

logger = logging.getLogger(__name__)

_MD_DATE_RE = re.compile(
    r"(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?"
    r"|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?"
    r"|Dec(?:ember)?)"
    r"\.?\s+\d{4})"
    r"(?:\s*[-–—]\s*"
    r"(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?"
    r"|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?"
    r"|Dec(?:ember)?)"
    r"\.?\s+\d{4}"
    r"|Present|Current|Now|Ongoing))?",
    re.IGNORECASE,
)

def _extract_markdown_dates(markdown: str) -> list[str]:
    """Extract all month-inclusive date ranges from markdown text."""
    return _MD_DATE_RE.findall(markdown)

def restore_dates_from_markdown(
    parsed_data: dict[str, Any],
    markdown: str,
) -> dict[str, Any]:
    """Patch year-only dates in parsed data with month-inclusive dates from markdown.

    The LLM sometimes drops months during parsing (e.g. "Jun 2020 - Aug 2021"
    becomes "2020 - 2021"). This function extracts all month-inclusive dates
    from the raw markdown and replaces year-only entries where a match exists.
    """
    md_dates = _extract_markdown_dates(markdown)
    if not md_dates:
        return parsed_data

    # Build a lookup: "2020 - 2024" → "Sep 2020 - May 2024"
    year_to_full: dict[str, str] = {}
    year_only_re = re.compile(r"\d{4}")
    for md_date in md_dates:
        years_in_date = year_only_re.findall(md_date)
        if years_in_date:
            year_key = " - ".join(years_in_date)
            if year_key not in year_to_full:
                normalized = re.sub(r"\s*[-–—]\s*", " - ", md_date.strip())
                year_to_full[year_key] = normalized

    if not year_to_full:
        return parsed_data

    patched = 0
    # education section
    for entry in (parsed_data.get("education") or []):
        if not isinstance(entry, dict):
            continue
        years = entry.get("years", "")
        if not isinstance(years, str) or not years:
            continue
        if re.search(r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)", years, re.IGNORECASE):
            continue
        if years in year_to_full:
            entry["years"] = year_to_full[years]
            patched += 1

    # leadership section
    for entry in (parsed_data.get("leadership") or []):
        if not isinstance(entry, dict):
            continue
        years = entry.get("years", "")
        if not isinstance(years, str) or not years:
            continue
        if re.search(r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)", years, re.IGNORECASE):
            continue
        if years in year_to_full:
            entry["years"] = year_to_full[years]
            patched += 1

    if patched:
        logger.info(f"Restored months in {patched} date fields from raw markdown")

    return parsed_data

async def parse_document(content: bytes, filename: str) -> str:
    """Parse resume from bytes, supports .pdf and .docx.
    Returns plain text content.
    """
    filename_lower = filename.lower()
    
    # Handle PDF
    if filename_lower.endswith('.pdf'):
        text = ""
        pdf = fitz.open(stream=content, filetype="pdf")
        for page in pdf:
            text += page.get_text()
        pdf.close()
        return text.strip()
    
    # Handle DOCX
    elif filename_lower.endswith('.docx'):
        doc = Document(io.BytesIO(content))
        text = ""
        for paragraph in doc.paragraphs:
            if paragraph.text.strip():
                text += paragraph.text + "\n"
        return text.strip()
    
    # Handle DOC (old format)
    elif filename_lower.endswith('.doc'):
        return "Please upload your resume as .pdf or .docx format"
    
    else:
        raise ValueError(f"Unsupported file format: {filename}")
