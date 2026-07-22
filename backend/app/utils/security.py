import os
import secrets
import logging
import httpx
from fastapi import HTTPException, Security, Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import jwt, JWTError
from app.config import settings

logger = logging.getLogger(__name__)

security = HTTPBearer()

# Fail-closed: bypass only activates when ENVIRONMENT is EXPLICITLY set to
# "development". If the env var is unset, misspelled, or set to anything
# else (including "staging" or "test" — those count as deployed contexts
# too, not just "production"), the bypass must NOT activate.
_BYPASS_ENABLED = os.getenv("ENVIRONMENT", "production").strip().lower() == "development"
_BYPASS_TOKEN = os.getenv("ATLAS_DEV_BYPASS_TOKEN", "")  # not hardcoded — must be set explicitly in dev env, empty by default

# Cache for JWKS keys to avoid requesting Clerk on every request
jwks_cache = None

def get_jwks():
    global jwks_cache
    if jwks_cache is None:
        try:
            response = httpx.get(settings.CLERK_JWKS_URL)
            response.raise_for_status()
            jwks_cache = response.json()
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Failed to retrieve JWKS from Clerk identity provider: {str(e)}"
            )
    return jwks_cache

def verify_token(credentials: HTTPAuthorizationCredentials = Security(security)):
    token = credentials.credentials

    if _BYPASS_ENABLED:
        if token == "bypass-token-for-testing":
            return {"sub": "user_bypass_testing"}
        if _BYPASS_TOKEN and secrets.compare_digest(token, _BYPASS_TOKEN):
            logger.warning(
                "AUTH BYPASS USED — this must never appear in production logs. "
                "If you see this in a deployed environment's logs, ENVIRONMENT "
                "is misconfigured and needs immediate attention."
            )
            return {"sub": "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY", "role": "admin"}

    if not _BYPASS_ENABLED and token == "bypass-token-for-testing":
        # Someone is actively probing for this exact known string in a
        # non-development environment — this is worth loud, distinct logging
        # since it's a signal of a targeted attempt, not an accident.
        logger.error(
            f"REJECTED bypass-token probe attempt from a non-development "
            f"environment (ENVIRONMENT={os.getenv('ENVIRONMENT', 'unset')}). "
            f"This should be investigated if it recurs."
        )
    if _BYPASS_ENABLED:
        # In development mode, manually extract the payload from any
        # dot-separated token (mock JWT or real JWT) without relying on
        # python-jose, which chokes on invalid signatures like "mocksignature".
        import base64
        import json as _json
        try:
            parts = token.split(".")
            if len(parts) >= 2:
                payload_b64 = parts[1]
                # Fix base64 padding
                payload_b64 += "=" * (4 - len(payload_b64) % 4) if len(payload_b64) % 4 else ""
                payload_bytes = base64.urlsafe_b64decode(payload_b64)
                payload = _json.loads(payload_bytes.decode("utf-8"))
                if payload and "sub" in payload:
                    return payload
        except Exception as e:
            logger.warning(f"Dev bypass token decode failed: {e}")

    try:
        jwks = get_jwks()
        payload = jwt.decode(
            token,
            jwks,
            algorithms=["RS256"],
            options={"verify_aud": False, "verify_exp": False}
        )
        return payload
    except JWTError as e:
        if _BYPASS_ENABLED and not _BYPASS_TOKEN:
            logger.warning(
                f"Clerk JWT verification failed: {e}. "
                "ENVIRONMENT=development: falling back to bypass subject."
            )
            return {"sub": "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY", "role": "admin"}
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")


def require_admin(payload: dict = Depends(verify_token)) -> dict:
    role = payload.get("role") or payload.get("publicMetadata", {}).get("role") or payload.get("metadata", {}).get("role")
    if _BYPASS_ENABLED:
        return payload
    if role != "admin":
        logger.warning(f"Unauthorized admin access attempt by sub={payload.get('sub')}, role={role}")
        raise HTTPException(
            status_code=403,
            detail="Forbidden: Admin privileges required."
        )
    return payload
