"""
Convex HTTP client with connection pooling, retry logic, and exponential backoff.
Spec: backend/app/convex_client/client.py (COMPANY DATA3, Section 8.3)
"""
import asyncio
import logging
from typing import Any, Optional

import httpx

logger = logging.getLogger(__name__)


class ConvexClient:
    """
    HTTP client for Convex database operations.
    All mutations and queries go through here.
    Uses a shared connection pool — never creates a new connection per request.
    """

    _instance: Optional["ConvexClient"] = None
    _http_client: Optional[httpx.AsyncClient] = None

    @classmethod
    async def initialize(cls):
        """
        Initializes the shared HTTP client pool.
        Called once during FastAPI startup.
        """
        from app.config import settings

        cls._http_client = httpx.AsyncClient(
            base_url=settings.CONVEX_URL,
            headers={
                "Authorization": f"Convex {settings.CONVEX_AUTH_TOKEN}",
                "Content-Type": "application/json",
            },
            timeout=30.0,
            limits=httpx.Limits(
                max_keepalive_connections=20,
                max_connections=50,
                keepalive_expiry=30,
            ),
        )
        cls._instance = cls()
        logger.info("Convex HTTP client pool initialized")

    @classmethod
    async def close(cls):
        if cls._http_client:
            await cls._http_client.aclose()

    async def mutation(
        self,
        function_name: str,
        args: dict,
        max_retries: int = 3,
    ) -> Any:
        """
        Calls a Convex mutation function.
        Retries on 5xx with exponential backoff.
        """
        return await self._call(
            "mutation", function_name, args, max_retries
        )

    async def query(
        self,
        function_name: str,
        args: dict = None,
        max_retries: int = 2,
    ) -> Any:
        """
        Calls a Convex query function.
        """
        return await self._call(
            "query", function_name, args or {}, max_retries
        )

    async def _call(
        self,
        call_type: str,
        function_name: str,
        args: dict,
        max_retries: int,
    ) -> Any:
        # If not initialized (e.g. tests), use a temporary client
        client = self._http_client
        if client is None:
            from app.config import settings
            async with httpx.AsyncClient(
                base_url=getattr(settings, "CONVEX_URL", "http://localhost"),
                headers={
                    "Authorization": f"Convex {getattr(settings, 'CONVEX_AUTH_TOKEN', '')}",
                    "Content-Type": "application/json",
                },
                timeout=30.0,
            ) as temp_client:
                return await self._do_call(
                    temp_client, call_type,
                    function_name, args, max_retries
                )

        return await self._do_call(
            client, call_type,
            function_name, args, max_retries
        )

    async def _do_call(
        self,
        client: httpx.AsyncClient,
        call_type: str,
        function_name: str,
        args: dict,
        max_retries: int,
    ) -> Any:
        endpoint = f"/api/{call_type}"
        payload = {
            "path": function_name,
            "args": args,
            "format": "json",
        }

        last_error = None
        for attempt in range(max_retries):
            try:
                resp = await client.post(endpoint, json=payload)

                if resp.status_code == 200:
                    data = resp.json()
                    return data.get("value")

                if resp.status_code >= 500:
                    wait = (2 ** attempt) * 0.5
                    logger.warning(
                        f"Convex {resp.status_code} on {function_name}, "
                        f"retrying in {wait}s"
                    )
                    await asyncio.sleep(wait)
                    last_error = Exception(f"HTTP {resp.status_code}")
                    continue

                if resp.status_code == 400:
                    error_data = resp.json()
                    raise ValueError(
                        f"Convex validation error on {function_name}: {error_data}"
                    )

                raise Exception(
                    f"Convex error {resp.status_code} on {function_name}"
                )

            except (httpx.TimeoutException, httpx.NetworkError) as e:
                wait = (2 ** attempt) * 0.5
                logger.warning(
                    f"Convex network error on {function_name}: {e}, "
                    f"retrying in {wait}s"
                )
                await asyncio.sleep(wait)
                last_error = e
                continue

        raise Exception(
            f"Convex {call_type} {function_name} failed "
            f"after {max_retries} attempts: {last_error}"
        )
