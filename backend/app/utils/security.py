import httpx
from fastapi import HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import jwt, JWTError
from app.config import settings

security = HTTPBearer()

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
    # Bypass: accept the testing token without JWT validation
    if token == "bypass-token-for-testing":
        return {"sub": "user_3FAJEgv1vvfNsOKQGC8DgDNeMtY"}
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
        raise HTTPException(status_code=401, detail=f"Invalid token: {str(e)}")
