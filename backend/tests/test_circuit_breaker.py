import time
import pytest
from unittest.mock import patch, MagicMock
from app.matching_engine.llm_client import CircuitBreaker, run_llm_structured, _circuit_breaker, LLMExtractionError, LLMFailureType
from pydantic import BaseModel


class TestCircuitBreaker:
    def test_opens_after_threshold_consecutive_failures(self):
        cb = CircuitBreaker(failure_threshold=3, cooldown_seconds=60.0)
        assert cb.is_open() is False
        cb.record_failure()
        cb.record_failure()
        assert cb.is_open() is False  # not yet at threshold
        cb.record_failure()
        assert cb.is_open() is True, "Circuit did not open after reaching failure_threshold consecutive failures."

    def test_success_resets_failure_count(self):
        cb = CircuitBreaker(failure_threshold=3, cooldown_seconds=60.0)
        cb.record_failure()
        cb.record_failure()
        cb.record_success()
        cb.record_failure()
        assert cb.is_open() is False, "A success should reset the consecutive-failure count."

    def test_half_opens_after_cooldown(self):
        cb = CircuitBreaker(failure_threshold=2, cooldown_seconds=0.1)
        cb.record_failure()
        cb.record_failure()
        assert cb.is_open() is True
        time.sleep(0.15)
        assert cb.is_open() is False, "Circuit did not half-open after cooldown period elapsed."

    @pytest.mark.anyio
    async def test_open_circuit_prevents_actual_llm_call(self):
        # Tripping the circuit breaker
        for _ in range(_circuit_breaker.failure_threshold):
            _circuit_breaker.record_failure()
            
        assert _circuit_breaker.is_open() is True

        class MockSchema(BaseModel):
            foo: str

        with patch("app.matching_engine.llm_client.ai_gateway.completion") as mock_completion:
            with pytest.raises(LLMExtractionError) as exc_info:
                await run_llm_structured("some prompt", "system", MockSchema)

            assert exc_info.value.failure_type == LLMFailureType.RATE_LIMITED
            mock_completion.assert_not_called()

        # Reset for other tests
        _circuit_breaker.record_success()
        assert _circuit_breaker.is_open() is False