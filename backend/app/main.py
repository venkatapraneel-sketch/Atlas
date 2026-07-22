from contextlib import asynccontextmanager
import logging
import sys

from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.config import settings
from app.routers import health
from app.routers.admin import router as admin_router
from app.routers.extension import router as extension_router
from app.routers.pipeline import router as pipeline_router
from app.resume.router import router as resume_router
from app.jobs.router import router as jobs_router
from app.matching.router import router as matching_router
from app.career.router import router as career_router
from app.company.router import router as company_router
from app.routers.profiles import router as profiles_router
from app.routers.applications import router as applications_router
from app.routers.tailor import router as tailor_router
from app.utils.supabase import SUPABASE_URL, SUPABASE_KEY
import httpx

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    FastAPI lifespan context.
    Startup: initialize model singleton + start scheduler asynchronously.
    Shutdown: stop scheduler gracefully.
    """
    import asyncio

    # Initialize embedding model singleton
    logger.info("Loading embedding model...")
    try:
        from app.embeddings.model import EmbeddingModel
        await asyncio.wait_for(EmbeddingModel.initialize(), timeout=5.0)
        logger.info("Embedding model loaded")
    except Exception as e:
        logger.warning(f"Embedding model initialization skipped/timed out: {e}")

    # Initialize Convex connection pool safely
    logger.info("Initializing Convex connection pool...")
    try:
        from app.convex_client.client import ConvexClient
        await asyncio.wait_for(ConvexClient.initialize(), timeout=3.0)
        logger.info("Convex connection pool initialized")
    except Exception as e:
        logger.warning(f"Convex connection pool initialization fallback: {e}")

    # Start scheduler safely
    if not ("pytest" in sys.modules or "unittest" in sys.modules):
        logger.info("Starting scheduler...")
        try:
            from app.scheduler.main import start_scheduler
            await asyncio.wait_for(start_scheduler(), timeout=3.0)
        except Exception as e:
            logger.warning(f"Scheduler start skipped/timed out: {e}")

    yield
    # Application is running

    # Shutdown sequence
    if not ("pytest" in sys.modules or "unittest" in sys.modules):
        logger.info("Stopping scheduler...")
        try:
            from app.scheduler.main import stop_scheduler
            await stop_scheduler()
        except Exception as e:
            logger.error(f"Scheduler stop failed: {e}")

    try:
        from app.convex_client.client import ConvexClient
        await ConvexClient.close()
    except Exception as e:
        logger.error(f"Convex client close failed: {e}")

    logger.info("ATLAS shutdown complete")


import os
import sys

def _assert_no_bypass_in_production():
    environment = os.getenv("ENVIRONMENT", "production").strip().lower()
    bypass_token_set = bool(os.getenv("ATLAS_DEV_BYPASS_TOKEN", ""))
    if environment != "development" and bypass_token_set:
        logger.critical(
            "STARTUP ABORTED: ATLAS_DEV_BYPASS_TOKEN is set while ENVIRONMENT "
            f"is '{environment}', not 'development'. Refusing to start to "
            "prevent an authentication bypass from being live outside dev."
        )
        sys.exit(1)

_assert_no_bypass_in_production()


app = FastAPI(
    title="ATLAS Job Acquisition Engine",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api")
app.include_router(admin_router, prefix="/api")
app.include_router(extension_router, prefix="/api")
app.include_router(jobs_router, prefix="/api")
app.include_router(pipeline_router, prefix="/api")
app.include_router(resume_router, prefix="/api")
app.include_router(matching_router, prefix="/api")
app.include_router(career_router, prefix="/api")
app.include_router(company_router, prefix="/api")
app.include_router(profiles_router, prefix="/api")
app.include_router(applications_router, prefix="/api")
app.include_router(tailor_router, prefix="/api")


@app.api_route("/api/supabase/{path:path}", methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"])
async def supabase_proxy(path: str, request: Request):
    # Construct target url
    url = f"{SUPABASE_URL}/{path}"
    
    # Get request params
    params = dict(request.query_params)
    
    # Get request body
    body = await request.body()
    
    # Construct headers using the secure server-side SUPABASE_KEY
    content_type = request.headers.get("content-type") or "application/json"
    proxy_headers = {
        "apikey": SUPABASE_KEY or "",
        "Authorization": f"Bearer {SUPABASE_KEY}" if SUPABASE_KEY else "",
        "Content-Type": content_type
    }
    
    # Preserve important headers
    for key, val in request.headers.items():
        if key.lower() in ["prefer", "range", "prefer-applied"]:
            proxy_headers[key] = val
            
    # Forward the request to Supabase
    try:
        async with httpx.AsyncClient() as client:
            r = await client.request(
                method=request.method,
                url=url,
                headers=proxy_headers,
                params=params,
                content=body,
                timeout=20.0  # Generous timeout for Supabase
            )
            
            # Forward relevant headers back
            resp_headers = {}
            for key, val in r.headers.items():
                if key.lower() in ["content-range", "content-type", "preference-applied"]:
                    resp_headers[key] = val
                    
            if r.status_code < 500:
                return Response(content=r.content, status_code=r.status_code, headers=resp_headers)
            
            raise httpx.HTTPStatusError("Supabase Remote Error", request=r.request, response=r)

    except Exception as e:
        print(f"Supabase request failed: {e}. Raising HTTP error...")
        raise HTTPException(status_code=502, detail=f"Bad Gateway: Supabase connection failed: {str(e)}")





