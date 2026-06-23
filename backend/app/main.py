from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.routers import health
from app.routers.admin import router as admin_router
from app.resume.router import router as resume_router
from app.jobs.router import router as jobs_router
from app.matching.router import router as matching_router
from app.career.router import router as career_router
from app.company.router import router as company_router

from fastapi.responses import Response
from app.utils.supabase import SUPABASE_URL, SUPABASE_KEY
import httpx

app = FastAPI(
    title="ATLAS Foundation Backend",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json"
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
app.include_router(resume_router, prefix="/api")
app.include_router(jobs_router, prefix="/api")
app.include_router(matching_router, prefix="/api")
app.include_router(career_router, prefix="/api")
app.include_router(company_router, prefix="/api")


@app.api_route("/api/supabase/{path:path}", methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"])
async def supabase_proxy(path: str, request: Request):
    # Construct target url
    url = f"{SUPABASE_URL}/{path}"
    
    # Get request params
    params = dict(request.query_params)
    
    # Get request body
    body = await request.body()
    
    # Construct headers using the secure server-side SUPABASE_KEY
    proxy_headers = {
        "apikey": SUPABASE_KEY or "",
        "Authorization": f"Bearer {SUPABASE_KEY}" if SUPABASE_KEY else "",
        "Content-Type": "application/json"
    }
    
    # Preserve important headers
    for key, val in request.headers.items():
        if key.lower() in ["prefer", "range", "prefer-applied"]:
            proxy_headers[key] = val
            
    # Forward the request to Supabase
    async with httpx.AsyncClient() as client:
        r = await client.request(
            method=request.method,
            url=url,
            headers=proxy_headers,
            params=params,
            content=body,
            timeout=30.0
        )
        
        # Forward relevant headers back
        resp_headers = {}
        for key, val in r.headers.items():
            if key.lower() in ["content-range", "content-type", "preference-applied"]:
                resp_headers[key] = val
                
        return Response(content=r.content, status_code=r.status_code, headers=resp_headers)


@app.on_event("startup")
async def startup_event():
    import asyncio
    from app.jobs.scheduler import start_scheduler
    asyncio.create_task(start_scheduler())



