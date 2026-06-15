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
    jwks = get_jwks()
    
    try:
        # Extract kid from token headers
        unverified_header = jwt.get_unverified_header(token)
        kid = unverified_header.get("kid")
        if not kid:
            raise HTTPException(status_code=401, detail="Missing key ID (kid) in token headers.")
            
        # Match public key in JWKS
        rsa_key = {}
        for key in jwks.get("keys", []):
            if key.get("kid") == kid:
                rsa_key = {
                    "kty": key.get("kty"),
                    "n": key.get("n"),
                    "e": key.get("e")
                }
                break
                
        if not rsa_key:
            raise HTTPException(status_code=401, detail="Invalid token signature key ID.")
            
        # Decode and verify token
        payload = jwt.decode(
            token,
            rsa_key,
            algorithms=["RS256"],
            issuer=settings.CLERK_JWT_ISSUER,
            options={"verify_aud": False}
        )
        return payload
    except JWTError as e:
        raise HTTPException(status_code=401, detail=f"JWT verification signature error: {str(e)}")
