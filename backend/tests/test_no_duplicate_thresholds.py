import re
from pathlib import Path

FORBIDDEN_PATTERNS = [
    r"SIMILARITY_THRESHOLD_MET\s*=\s*0\.\d+",
    r"SIMILARITY_THRESHOLD_PARTIAL\s*=\s*0\.\d+",
    r"WEIGHT_HARD_REQUIREMENT\s*=\s*[\d.]+",
    r"WEIGHT_PREFERRED\s*=\s*[\d.]+",
    r"WEIGHT_BONUS\s*=\s*[\d.]+",
    r"PARTIAL_CREDIT_FRACTION\s*=\s*[\d.]+",
    r"ESCALATION_LOW_CONF_RATIO\s*=\s*0\.\d+",
]
ALLOWED_FILE = "pipeline_config.py"


def test_no_hardcoded_threshold_outside_config():
    # Target the matching_engine package inside app
    engine_dir = Path(__file__).parent.parent / "app" / "matching_engine"
    violations = []
    for py_file in engine_dir.rglob("*.py"):
        if py_file.name == ALLOWED_FILE:
            continue
        content = py_file.read_text(encoding="utf-8")
        for pattern in FORBIDDEN_PATTERNS:
            if re.search(pattern, content):
                violations.append(f"{py_file.relative_to(engine_dir)}: matches '{pattern}'")
    assert not violations, "Config drift detected:\n" + "\n".join(violations)
