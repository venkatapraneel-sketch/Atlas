import pytest
from fastapi import Request, HTTPException
from app.utils.rate_limiter import RateLimiter

class DummyRequest:
    def __init__(self, host="127.0.0.1"):
        self.client = type('Client', (), {'host': host})()

@pytest.mark.anyio
async def test_rate_limiter_allowed():
    limiter = RateLimiter(limit=3, window=10, endpoint_name="test_endpoint")
    req = DummyRequest()
    payload = {"sub": "user_123"}
    
    # 3 requests allowed
    await limiter(req, payload)
    await limiter(req, payload)
    await limiter(req, payload)

    # 4th request should raise 429 HTTPException
    with pytest.raises(HTTPException) as exc_info:
        await limiter(req, payload)
    assert exc_info.value.status_code == 429
    assert "test_endpoint" in exc_info.value.detail

@pytest.mark.anyio
async def test_rate_limiter_host_fallback():
    limiter = RateLimiter(limit=1, window=10, endpoint_name="test_endpoint")
    req = DummyRequest(host="192.168.1.1")
    
    # Authenticated payload is None (simulating unauthenticated fallback)
    await limiter(req, None)
    
    with pytest.raises(HTTPException) as exc_info:
        await limiter(req, None)
    assert exc_info.value.status_code == 429
