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
    CONVEX_SITE_URL: Optional[str] = None

    @model_validator(mode="after")
    def validate_clerk_settings(self) -> 'Settings':
        if self.CLERK_ISSUER and not self.CLERK_JWT_ISSUER:
            self.CLERK_JWT_ISSUER = self.CLERK_ISSUER
        elif self.CLERK_JWT_ISSUER and not self.CLERK_ISSUER:
            self.CLERK_ISSUER = self.CLERK_JWT_ISSUER
        
        if not self.CLERK_ISSUER:
            self.CLERK_ISSUER = "https://clerk.yourdomain.com"
            self.CLERK_JWT_ISSUER = "https://clerk.yourdomain.com"

        if not self.CONVEX_SITE_URL:
            if ".convex.cloud" in self.CONVEX_URL:
                self.CONVEX_SITE_URL = self.CONVEX_URL.replace(".convex.cloud", ".convex.site")
            else:
                self.CONVEX_SITE_URL = self.CONVEX_URL
            
        return self

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
