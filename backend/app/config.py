from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional
from pydantic import model_validator

class Settings(BaseSettings):
    FRONTEND_URL: str = "http://localhost:3000"
    CLERK_JWKS_URL: str = "https://clerk.yourdomain.com/.well-known/jwks.json"
    CLERK_ISSUER: Optional[str] = None
    CLERK_JWT_ISSUER: Optional[str] = None
    CONVEX_URL: str = "http://localhost:8000"
    CONVEX_DEPLOY_KEY: str = ""
    CONVEX_AUTH_TOKEN: Optional[str] = None
    CONVEX_SITE_URL: Optional[str] = None

    # LLM & Embedding Settings
    GROQ_API_KEY: Optional[str] = None
    LITELLM_API_KEY: Optional[str] = None

    # Feature Flags
    ENABLE_LLM_EXTRACTION: bool = True
    ENABLE_TRANSLATION: bool = True
    ENABLE_DISCOVERY_ENGINE: bool = True
    FAST_INGEST_MODE: bool = False

    @model_validator(mode="after")
    def validate_clerk_settings(self) -> 'Settings':
        if self.CLERK_ISSUER and not self.CLERK_JWT_ISSUER:
            self.CLERK_JWT_ISSUER = self.CLERK_ISSUER
        elif self.CLERK_JWT_ISSUER and not self.CLERK_ISSUER:
            self.CLERK_ISSUER = self.CLERK_JWT_ISSUER
        
        if not self.CLERK_ISSUER:
            self.CLERK_ISSUER = "https://clerk.yourdomain.com"
            self.CLERK_JWT_ISSUER = "https://clerk.yourdomain.com"

        import os
        environment = os.getenv("ENVIRONMENT", "production").strip().lower()
        if environment != "development" and not self.CONVEX_DEPLOY_KEY:
            raise ValueError(
                "CONVEX_DEPLOY_KEY is not set. Refusing to fall back to a "
                "placeholder token — this must be configured explicitly, or "
                "requests will fail in confusing ways deep in the Convex client "
                "instead of failing clearly at startup."
            )

        if not self.CONVEX_AUTH_TOKEN:
            if environment != "development":
                raise ValueError("CONVEX_AUTH_TOKEN is not set — refusing to substitute a placeholder for a value this significant.")
            self.CONVEX_AUTH_TOKEN = self.CONVEX_DEPLOY_KEY if self.CONVEX_DEPLOY_KEY else "bypass-token"

        if not self.CONVEX_SITE_URL:
            if ".convex.cloud" in self.CONVEX_URL:
                self.CONVEX_SITE_URL = self.CONVEX_URL.replace(".convex.cloud", ".convex.site")
            else:
                self.CONVEX_SITE_URL = self.CONVEX_URL
            
        return self

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()

