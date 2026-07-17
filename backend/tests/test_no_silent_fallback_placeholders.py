"""Prevents the exact class of bug found four times in this project:
silently substituting a fake value for a missing required credential or
trust-relevant field. New instances of this pattern should be caught here,
not discovered by accident three sessions later."""
import re
from pathlib import Path

# Custom patterns that target fallback patterns on credentials and score indicators
SUSPICIOUS_PATTERNS = [
    r"or\s+[\"']bypass",
    r"or\s+[\"']placeholder",
    r"or\s+[\"']test_placeholder",
    r"\.get\([\"'][a-zA-Z_]*(?:key|token|secret|confidence)[\"'],\s*[\"'0-9]",
]

def test_no_new_fallback_placeholders():
    violations = []
    # Scan backend/app directory
    app_dir = Path(__file__).parent.parent / "app"
    for py_file in app_dir.rglob("*.py"):
        if "test_" in py_file.name:
            continue
        # Read file ignoring encoding issues
        try:
            content = py_file.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            continue
        for pattern in SUSPICIOUS_PATTERNS:
            if re.search(pattern, content, re.IGNORECASE):
                violations.append(f"{py_file.relative_to(app_dir.parent)}: matches '{pattern}'")
    assert not violations, "Silent fallback placeholder pattern detected:\n" + "\n".join(violations)
