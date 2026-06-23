import os
import json
import logging
import hashlib
import time
from typing import Tuple, Dict, Optional

logger = logging.getLogger(__name__)

# Try importing dependencies, provide mock fallback if missing (we'll install them)
try:
    from langdetect import detect, LangDetectException
except ImportError:
    LangDetectException = Exception
    def detect(text: str) -> str:
        # Simple default detector fallback
        return "en"

try:
    from deep_translator import GoogleTranslator
except ImportError:
    class GoogleTranslator:
        def __init__(self, source: str, target: str):
            self.source = source
            self.target = target
        def translate(self, text: str) -> str:
            return f"[Translated from {self.source} to {self.target}]: {text}"

SUPPORTED_TRANSLATION_LANGUAGES = {
    "de": "German",
    "ja": "Japanese",
    "fr": "French",
    "es": "Spanish",
    "pt": "Portuguese",
    "ko": "Korean",
    "nl": "Dutch",
    "sv": "Swedish",
    "da": "Danish",
    "fi": "Finnish",
    "pl": "Polish",
    "it": "Italian",
    "zh-cn": "Chinese (Simplified)",
    "zh-tw": "Chinese (Traditional)",
    "ar": "Arabic",
    "he": "Hebrew",
    "hi": "Hindi",
}

class TranslationQuotaTracker:
    FREE_TIER_CHARS_PER_MONTH = 500_000

    def __init__(self):
        self.quota_file = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
            "scratch",
            "translation_quota.json"
        )
        os.makedirs(os.path.dirname(self.quota_file), exist_ok=True)
        self._load_quota()

    def _load_quota(self):
        try:
            if os.path.exists(self.quota_file):
                with open(self.quota_file, "r") as f:
                    self.data = json.load(f)
            else:
                self.data = {"month": time.strftime("%Y-%m"), "used": 0}
        except Exception:
            self.data = {"month": time.strftime("%Y-%m"), "used": 0}

    def _save_quota(self):
        try:
            with open(self.quota_file, "w") as f:
                json.dump(self.data, f)
        except Exception as e:
            logger.error(f"Failed to save quota file: {e}")

    def _check_and_reset(self):
        current_month = time.strftime("%Y-%m")
        if self.data.get("month") != current_month:
            self.data = {"month": current_month, "used": 0}
            self._save_quota()

    def _get_monthly_usage(self) -> int:
        self._check_and_reset()
        return self.data.get("used", 0)

    def _increment_usage(self, char_count: int):
        self._check_and_reset()
        self.data["used"] = self.data.get("used", 0) + char_count
        self._save_quota()

    def has_quota(self) -> bool:
        used = self._get_monthly_usage()
        return used < self.FREE_TIER_CHARS_PER_MONTH * 0.95
        # Stop at 95% to leave buffer

    def record_chars(self, char_count: int):
        self._increment_usage(char_count)
        if not self.has_quota():
            logger.warning(
                "Translation quota at 95%. "
                "Non-English jobs will queue for next month."
            )

class LanguageProcessor:
    """
    Detects language of job description content
    and translates non-English content to English
    before LLM extraction pipeline.
    """

    def __init__(self, translation_cache: Optional[dict] = None):
        self.cache = {} if translation_cache is None else translation_cache
        self.quota_tracker = TranslationQuotaTracker()

    def detect_language(self, text: str) -> str:
        """
        Returns ISO 639-1 language code.
        Returns "en" if detection fails (safe default).
        """
        if not text or len(text) < 20:
            return "en"
        try:
            lang = detect(text)
            # Standardize language codes if necessary
            if lang.startswith("zh"):
                return "zh-cn"
            return lang.lower()
        except LangDetectException:
            return "en"
        except Exception:
            return "en"

    def needs_translation(self, lang_code: str) -> bool:
        """
        Returns True if content needs translation.
        English content never needs translation.
        """
        if lang_code == "en":
            return False
        if lang_code in SUPPORTED_TRANSLATION_LANGUAGES:
            return True
        # Unsupported language — skip translation
        if lang_code != "en" and lang_code:
            logger.warning(
                f"Unsupported language for translation: {lang_code}. Processing as-is."
            )
        return False

    def _split_text(self, text: str, max_chars: int) -> list:
        """Helper to split description text into chunks under translation API limit"""
        chunks = []
        words = text.split(" ")
        current_chunk = []
        current_len = 0
        for word in words:
            if current_len + len(word) + 1 > max_chars:
                chunks.append(" ".join(current_chunk))
                current_chunk = [word]
                current_len = len(word)
            else:
                current_chunk.append(word)
                current_len += len(word) + 1
        if current_chunk:
            chunks.append(" ".join(current_chunk))
        return chunks

    async def translate(
        self,
        text: str,
        source_lang: str
    ) -> Tuple[str, bool]:
        """
        Translates text to English (async wrapper).
        """
        # Run synchronous translate_sync in a thread pool to avoid blocking the event loop
        import asyncio
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, self.translate_sync, text, source_lang)

    def translate_sync(
        self,
        text: str,
        source_lang: str
    ) -> Tuple[str, bool]:
        """
        Translates text to English (synchronous).
        Uses cache to avoid re-translating identical content.
        """
        if not text:
            return "", True

        # Check cache first
        cache_key = hashlib.md5(
            f"{source_lang}:{text[:200]}".encode()
        ).hexdigest()

        if cache_key in self.cache:
            return self.cache[cache_key], True

        # Check quota
        if not self.quota_tracker.has_quota():
            logger.warning(
                "Translation quota exhausted. "
                "Processing non-English content as-is."
            )
            return text, False

        try:
            # Translate in chunks if text is long
            # GoogleTranslator limit: 5000 chars per call
            chunks = self._split_text(text, 4500)
            translated_chunks = []

            for chunk in chunks:
                translated = GoogleTranslator(
                    source=source_lang,
                    target="en"
                ).translate(chunk)
                translated_chunks.append(translated)
                self.quota_tracker.record_chars(len(chunk))

            result = " ".join(translated_chunks)

            # Cache successful translation
            self.cache[cache_key] = result

            return result, True

        except Exception as e:
            logger.error(
                f"Translation failed for {source_lang} content: {e}"
            )
            return text, False

    async def process_job_description(
        self,
        description: str,
        title: str,
    ) -> Tuple[str, str, bool]:
        """
        Full language processing for a job (async).
        """
        import asyncio
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, self.process_job_description_sync, description, title)

    def process_job_description_sync(
        self,
        description: str,
        title: str,
    ) -> Tuple[str, str, bool]:
        """
        Full language processing for a job (sync).
        """
        if not description:
            return "", "en", False
        # Combine title and description for better detection
        sample = f"{title} {description[:500]}"
        lang = self.detect_language(sample)

        if not self.needs_translation(lang):
            return description, lang, False

        translated, success = self.translate_sync(
            description, lang
        )
        return translated, lang, success
