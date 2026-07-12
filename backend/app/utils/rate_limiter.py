import time
import logging
from collections import defaultdict
from fastapi import Request, HTTPException, Depends
from app.utils.security import verify_token

logger = logging.getLogger(__name__)

class RateLimiter:
    def __init__(self, limit: int, window: int, endpoint_name: str = "endpoint"):
        self.limit = limit
        self.window = window
        self.endpoint_name = endpoint_name
        self.history = defaultdict(list)

    async def __call__(self, request: Request, payload: dict = Depends(verify_token)):
        # Identify key: clerk_id or fallback to client host IP
        key = payload.get("sub") if isinstance(payload, dict) else None
        if not key:
            key = request.client.host or "unknown_ip"
        
        now = time.time()
        # Clean old timestamps
        self.history[key] = [t for t in self.history[key] if now - t < self.window]
        
        if len(self.history[key]) >= self.limit:
            logger.warning(
                f"Rate limit exceeded for {key} on {self.endpoint_name}. "
                f"Limit: {self.limit}/{self.window}s"
            )
            raise HTTPException(
                status_code=429,
                detail=f"Too many requests to {self.endpoint_name}. Please try again later."
            )
        
        self.history[key].append(now)
