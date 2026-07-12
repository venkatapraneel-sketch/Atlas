from fastapi import HTTPException, Header
from app.config import settings

async def verify_admin_key(
    x_admin_key: str = Header(None, alias="X-Admin-Key")
):
    # Fallback to verify if ADMIN_API_KEY is configured
    admin_key = getattr(settings, "ADMIN_API_KEY", None) or "admin-secret-key"
    if not x_admin_key or x_admin_key != admin_key:
        raise HTTPException(
            status_code=401,
            detail="Invalid or missing admin key"
        )
    return x_admin_key
