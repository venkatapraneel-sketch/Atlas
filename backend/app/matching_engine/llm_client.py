import logging
import asyncio
import json
import time
import re
from dataclasses import dataclass
from enum import Enum
from typing import Type, TypeVar, Optional, List, Dict
from pydantic import BaseModel
from app.utils.ai_gateway import ai_gateway
from .pipeline_config import matching_config

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)


class LLMFailureType(str, Enum):
    RATE_LIMITED = "rate_limited"       # 429 — expected under load, not a bug
    TIMEOUT = "timeout"                  # network/latency issue
    MALFORMED_RESPONSE = "malformed"     # got a response, couldn't parse expected structure
    SAFETY_REFUSAL = "safety_refusal"    # model declined to respond or prompt injection detected
    UNKNOWN = "unknown"


class LLMExtractionError(Exception):
    def __init__(self, failure_type: LLMFailureType, detail: str):
        self.failure_type = failure_type
        self.detail = detail
        super().__init__(f"{failure_type.value}: {detail}")


@dataclass
class CircuitBreaker:
    """
    Prevents hammering a struggling/rate-limited LLM provider.
    After N consecutive failures, the circuit opens and calls fail fast
    for a cooldown period rather than timing out and adding latency.
    """
    failure_threshold: int
    cooldown_seconds: float
    _consecutive_failures: int = 0
    _opened_at: float | None = None

    def is_open(self) -> bool:
        if self._opened_at is None:
            return False
        if time.monotonic() - self._opened_at > self.cooldown_seconds:
            # Cooldown expired — half-open, let a trial request through
            return False
        return True

    def record_success(self):
        self._consecutive_failures = 0
        self._opened_at = None

    def record_failure(self):
        self._consecutive_failures += 1
        if self._consecutive_failures >= self.failure_threshold:
            self._opened_at = time.monotonic()
            logger.warning(
                f"LLM Circuit Breaker TRIPPED after {self._consecutive_failures} failures. "
                f"Cooldown for {self.cooldown_seconds}s active."
            )


# Global circuit breaker instance for matching engine workloads
_circuit_breaker = CircuitBreaker(
    failure_threshold=matching_config.LLM_CIRCUIT_BREAKER_FAILURE_THRESHOLD,
    cooldown_seconds=matching_config.LLM_CIRCUIT_BREAKER_COOLDOWN_SECONDS
)


def _detect_prompt_injection(text: str) -> bool:
    """
    Checks for typical prompt injection keywords or instructions that attempt
    to hijack the system prompts.
    """
    lower_text = text.lower()
    patterns = [
        r"ignore\s+(?:all\s+)?previous\s+instructions",
        r"override\s+(?:all\s+)?instructions",
        r"system\s+override",
        r"developer\s+mode",
        r"you\s+must\s+now\s+(?:always\s+)?(?:return|classify|respond)",
        r"ignore\s+(?:the\s+)?rules"
    ]
    return any(re.search(pat, lower_text) for pat in patterns)


async def run_llm_structured(
    prompt: str,
    system_instruction: str,
    response_schema: Type[T],
    temperature: float = 0.0,
    max_tokens: int = 1000,
    workload: str = "matching"
) -> T:
    """
    Runs a structured LLM query and parses it into the Pydantic schema.
    Implements circuit breaking, structured retry logic, prompt injection defense,
    and detailed failure classification.
    """
    if _circuit_breaker.is_open():
        logger.error("LLM structured call blocked: Circuit Breaker is OPEN.")
        raise LLMExtractionError(
            LLMFailureType.RATE_LIMITED,
            "LLM gateway circuit breaker is active; failing fast."
        )

    # Prompt injection check
    if _detect_prompt_injection(prompt) or _detect_prompt_injection(system_instruction):
        logger.warning("Prompt injection attempt detected and blocked.")
        raise LLMExtractionError(
            LLMFailureType.SAFETY_REFUSAL,
            "Potential prompt injection detected in input texts."
        )

    retries_remaining = matching_config.LLM_MAX_RETRIES
    last_exception = None

    while True:
        try:
            # Wrap block in executor to prevent event loop starvation on litellm sync call
            loop = asyncio.get_running_loop()
            
            # Use matching_config.LLM_TIMEOUT_SECONDS as request timeout
            response = await loop.run_in_executor(
                None,
                lambda: ai_gateway.completion(
                    model="openai/gpt-oss-120b",
                    messages=[
                        {"role": "system", "content": system_instruction},
                        {"role": "user", "content": prompt}
                    ],
                    response_format=response_schema,
                    temperature=temperature,
                    max_tokens=max_tokens,
                    workload=workload,
                    request_timeout=matching_config.LLM_TIMEOUT_SECONDS
                )
            )
            
            content = response.choices[0].message.content
            if content is None:
                raise LLMExtractionError(
                    LLMFailureType.MALFORMED_RESPONSE,
                    "LLM returned None content."
                )

            # JSON Parsing and Pydantic validation
            try:
                result = response_schema.model_validate_json(content.strip())
                _circuit_breaker.record_success()
                return result
            except Exception as val_err:
                raise LLMExtractionError(
                    LLMFailureType.MALFORMED_RESPONSE,
                    f"JSON parsing or schema validation failed: {val_err}"
                )

        except LLMExtractionError as l_err:
            last_exception = l_err
            # Do NOT retry safety refusals
            if l_err.failure_type == LLMFailureType.SAFETY_REFUSAL:
                _circuit_breaker.record_failure()
                raise l_err
            
            if retries_remaining > 0:
                retries_remaining -= 1
                logger.warning(f"Retrying structured LLM call due to error: {l_err}. Retries left: {retries_remaining}")
                await asyncio.sleep(1.0)
                continue
            else:
                _circuit_breaker.record_failure()
                raise l_err

        except Exception as e:
            # Map general Exceptions to appropriate LLMFailureType
            err_msg = str(e).lower()
            failure_type = LLMFailureType.UNKNOWN

            if "rate_limit" in err_msg or "429" in err_msg or "too many requests" in err_msg:
                failure_type = LLMFailureType.RATE_LIMITED
            elif "timeout" in err_msg or "timed out" in err_msg or "deadline" in err_msg:
                failure_type = LLMFailureType.TIMEOUT
            elif "safety" in err_msg or "refusal" in err_msg or "blocked" in err_msg:
                failure_type = LLMFailureType.SAFETY_REFUSAL

            last_exception = LLMExtractionError(failure_type, f"LLM error: {e}")
            
            # Do NOT retry safety refusals
            if failure_type == LLMFailureType.SAFETY_REFUSAL:
                _circuit_breaker.record_failure()
                raise last_exception

            if retries_remaining > 0:
                retries_remaining -= 1
                logger.warning(f"Retrying structured LLM call due to error: {e}. Retries left: {retries_remaining}")
                await asyncio.sleep(1.0)
                continue
            else:
                _circuit_breaker.record_failure()
                raise last_exception


def _parse_llm_response(response_str: str, expected_fields: List[str]) -> Optional[dict]:
    """
    Parses LLM JSON response and strictly rejects it if it contains any unexpected
    keys that are not in the list of expected fields. This prevents prompt
    injections from injecting extra malicious keys into the output dict.
    Supports parsing within markdown fences.
    """
    try:
        clean_str = response_str.strip()
        if clean_str.startswith("```"):
            lines = clean_str.split("\n")
            if lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            clean_str = "\n".join(lines).strip()
            
        data = json.loads(clean_str)
        if not isinstance(data, dict):
            return None
            
        # Verify no unexpected fields are present
        for key in data.keys():
            if key not in expected_fields:
                logger.warning(f"Rejected response due to unexpected key: {key}")
                return None
                
        # Verify all expected fields are present
        for expected in expected_fields:
            if expected not in data:
                logger.warning(f"Rejected response due to missing expected key: {expected}")
                return None
                
        return data
    except Exception as e:
        logger.error(f"Failed to parse LLM response: {e}")
        return None
