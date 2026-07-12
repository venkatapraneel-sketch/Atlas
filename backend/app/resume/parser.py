import logging
import re
import tempfile
from pathlib import Path
from typing import Any
from markitdown import MarkItDown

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
    """Convert PDF/DOCX to Markdown using markitdown.

    Args:
        content: Raw file bytes
        filename: Original filename for extension detection

    Returns:
        Markdown text content
    """
    # 1. Pure Python magic byte content detection
    if content.startswith(b'%PDF'):
        detected_format = "pdf"
    elif content.startswith(b'PK\x03\x04'):
        # Verify it's a valid zip and check for zip bomb
        import zipfile
        import io
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as zf:
                # Check uncompressed size
                total_uncompressed = sum(info.file_size for info in zf.infolist())
                if total_uncompressed > 50 * 1024 * 1024:  # 50MB uncompressed limit
                    raise ValueError("File failed safety validation: potential zip-bomb detected.")
                
                # Check for standard DOCX elements
                names = zf.namelist()
                if "[Content_Types].xml" in names:
                    detected_format = "docx"
                else:
                    raise ValueError("Zip file does not contain valid Word document structure.")
        except ValueError as ve:
            raise ve
        except Exception:
            raise ValueError("Invalid zip file archive.")
    else:
        raise ValueError("Unsupported file format or invalid file content.")

    # 2. Prevent path traversal / suffix spoofing by generating safe suffix
    suffix = ".pdf" if detected_format == "pdf" else ".docx"

    # Write to temp file for markitdown
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(content)
        tmp_path = Path(tmp.name)

    try:
        md = MarkItDown()
        result = md.convert(str(tmp_path))
        return result.text_content
    finally:
        tmp_path.unlink(missing_ok=True)
