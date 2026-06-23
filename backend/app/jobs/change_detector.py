import hashlib
import json
from enum import Enum
from typing import Dict, Any, Optional

class ChangeAction(str, Enum):
    SKIP = "skip"
    INSERT = "insert"
    UPDATE_DESCRIPTION = "update_description"
    UPDATE_REQUIREMENTS = "update_requirements"
    UPDATE_SALARY = "update_salary"
    UPDATE_URL = "update_url"
    ARCHIVE = "archive"
    RESTORE = "restore"

def compute_job_hash(job: Dict[str, Any]) -> str:
    """
    Compute a deterministic hash of job content for change detection.
    Only include fields that, if changed, require re-processing.
    """
    content = {
        "title": job.get("title", ""),
        "description": job.get("description", ""),
        "location": job.get("location", ""),
        "salary_min": job.get("salary_min"),
        "salary_max": job.get("salary_max"),
        "employment_type": job.get("employment_type", ""),
        "experience_level": job.get("experience_level", ""),
        "requirements": job.get("requirements", []),
    }
    # Ensure keys are sorted deterministically and strings are encoded correctly
    serialized = json.dumps(content, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(serialized.encode('utf-8')).hexdigest()[:16]

def detect_change(
    incoming: Dict[str, Any],
    existing: Optional[Dict[str, Any]]
) -> ChangeAction:
    if existing is None:
        return ChangeAction.INSERT
    
    # If the existing job was archived/inactive, we might need to restore it
    if not existing.get("active", True) and incoming.get("active", True):
        return ChangeAction.RESTORE
        
    if incoming.get("url") != existing.get("url"):
        return ChangeAction.UPDATE_URL
    
    incoming_hash = compute_job_hash(incoming)
    if incoming_hash == existing.get("content_hash") or incoming_hash == existing.get("contentHash"):
        return ChangeAction.SKIP
    
    # Fine-grained change detection
    if incoming.get("description") != existing.get("description"):
        return ChangeAction.UPDATE_DESCRIPTION
    
    if (incoming.get("salary_min") != existing.get("salary_min") or
            incoming.get("salary_max") != existing.get("salary_max")):
        return ChangeAction.UPDATE_SALARY
    
    return ChangeAction.UPDATE_REQUIREMENTS
