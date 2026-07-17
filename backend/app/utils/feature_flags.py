"""
ATLAS Feature Flags & Incident Kill Switches
Resolves configuration flags dynamically with mandatory audit logging.
"""
import os
import logging
from typing import Dict, Any

logger = logging.getLogger("atlas.feature_flags")

class FeatureFlags:
    def __init__(self):
        # Default fallback values for safety, can be overridden by environment
        self._defaults = {
            "ENABLE_APPLY_FLOW_MIGRATION": "true",
            "ENABLE_ATS_AUTOFILL": "true",
            "ENABLE_EXTERNAL_SCRAPING": "true",
            "ENABLE_LLM_COVER_LETTERS": "true"
        }

    def is_enabled(self, flag_name: str) -> bool:
        """
        Resolves the boolean value of a feature flag with auditable log trails.
        """
        env_val = os.getenv(flag_name)
        if env_val is None:
            # Fall back to internal defaults
            val_str = self._defaults.get(flag_name, "false")
            source = "default"
        else:
            val_str = env_val
            source = "env"

        is_on = val_str.strip().lower() in ("true", "1", "yes", "on")
        
        # Mandatory audit trail logging
        logger.info(f"[FEATURE FLAG] check: {flag_name} -> {is_on} (resolved from {source})")
        return is_on

feature_flags = FeatureFlags()
