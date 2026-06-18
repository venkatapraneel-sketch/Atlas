import pytest
from unittest.mock import MagicMock, patch
from app.utils.ai_gateway import AIGateway, ProviderHealth

class MockChoice:
    def __init__(self, content):
        self.message = MagicMock(content=content)

class MockResponse:
    def __init__(self, content):
        self.choices = [MockChoice(content)]
        self.usage = MagicMock(total_tokens=150)

@pytest.fixture
def clean_gateway():
    # Construct a fresh AIGateway instance with forced local config overrides
    gateway = AIGateway()
    # Force mock keys and enable status for testing
    for name, p in gateway._providers.items():
        p.config["enabled"] = True
        p.config["api_key"] = "test-mock-key"
        p.is_healthy = True
        p.consecutive_failures = 0
        p.success_count = 0
        p.failure_count = 0
        p.rate_limit_count = 0
        p.timeout_count = 0
        p.circuit_breaker_trips = 0
    return gateway

def test_gateway_config_loading(clean_gateway):
    """Verify that providers are correctly initialized and configured."""
    assert "groq" in clean_gateway._providers
    assert "gemini" in clean_gateway._providers
    assert "cerebras" in clean_gateway._providers
    
    providers = clean_gateway.get_provider_list("default")
    # Priority order sort validation
    priorities = [p.config["priority"] for p in providers]
    assert priorities == sorted(priorities)

@patch("app.utils.ai_gateway.litellm_completion")
def test_gateway_success_first_try(mock_complete, clean_gateway):
    """Verify that a successful completion call returns immediately on preferred provider."""
    mock_complete.return_value = MockResponse("Extracted Resume Details")

    response = clean_gateway.completion(
        model="groq/llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": "hello"}],
        workload="resume_parsing"
    )

    assert response.choices[0].message.content == "Extracted Resume Details"
    
    # Check that groq was attempted and recorded success
    groq_health = clean_gateway._providers["groq"]
    assert groq_health.success_count == 1
    assert groq_health.failure_count == 0

@patch("app.utils.ai_gateway.litellm_completion")
def test_gateway_failover_flow(mock_complete, clean_gateway):
    """Verify that when a preferred provider is rate limited, the gateway falls back to next provider."""
    # First call to groq fails with Rate Limit. Next call (fallback) to gemini/cerebras succeeds
    call_count = 0
    def side_effect(*args, **kwargs):
        nonlocal call_count
        call_count += 1
        if kwargs.get("model", "").startswith("groq/"):
            # Using generic exception with rate limit string to decouple from litellm constructor differences
            raise Exception("Rate limit reached: GroqException")
        return MockResponse("Success from fallback provider")

    mock_complete.side_effect = side_effect

    # Set retries to 0 for groq to speed up testing
    clean_gateway._providers["groq"].config["retries"] = 0

    response = clean_gateway.completion(
        model="groq/llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": "parse resume"}],
        workload="default"
    )

    assert response.choices[0].message.content == "Success from fallback provider"
    
    # Groq should record 1 failure (rate limit)
    assert clean_gateway._providers["groq"].failure_count == 1
    assert clean_gateway._providers["groq"].rate_limit_count == 1
    
    # Gemini (next in default list) should record 1 success
    assert clean_gateway._providers["gemini"].success_count == 1

@patch("app.utils.ai_gateway.litellm_completion")
def test_gateway_circuit_breaker_trips(mock_complete, clean_gateway):
    """Verify that circuit breaker trips after consecutive failures, blocking routing."""
    # Mock continuous connection timeout failures on groq
    mock_complete.side_effect = Exception("Timeout connection error")
    
    groq = clean_gateway._providers["groq"]
    groq.config["retries"] = 0
    
    # Disable fallback providers to isolate groq
    for name in ["gemini", "cerebras", "openrouter", "together"]:
        clean_gateway._providers[name].config["enabled"] = False

    # Execute 3 calls, each should fail
    for _ in range(3):
        try:
            clean_gateway.completion(
                model="groq/llama-3.3-70b-versatile",
                messages=[{"role": "user", "content": "hi"}],
                workload="default"
            )
        except Exception:
            pass

    # Circuit breaker should now be tripped
    assert groq.is_healthy is False
    assert groq.consecutive_failures == 3
    assert groq.circuit_breaker_trips == 1

    # Verify that a subsequent call skips groq and complains no providers are available
    with pytest.raises(RuntimeError, match="Temporary AI service unavailable"):
        clean_gateway.completion(
            model="groq/llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": "hi"}],
            workload="default"
        )

@patch("app.utils.ai_gateway.litellm_completion")
def test_gateway_non_transient_error_no_failover(mock_complete, clean_gateway):
    """Verify that non-transient errors (like invalid requests) raise immediately without failover."""
    # Use standard Exception containing "invalid request" text to test non-transient classification
    mock_complete.side_effect = Exception("invalid request: check your parameters")

    with pytest.raises(Exception, match="invalid request"):
        clean_gateway.completion(
            model="groq/llama-3.3-70b-versatile",
            messages=[{"role": "user", "content": "hi"}],
            workload="default"
        )

    # Preferred provider should NOT trigger failover, and metrics should not count it as a transient failure
    assert clean_gateway._providers["groq"].failure_count == 0  # InvalidRequest doesn't trigger retry failure metrics
    assert clean_gateway._providers["gemini"].success_count == 0
