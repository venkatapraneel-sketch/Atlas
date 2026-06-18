from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.routers import health
from app.resume.router import router as resume_router
from app.jobs.router import router as jobs_router
from app.matching.router import router as matching_router
from app.career.router import router as career_router
from app.company.router import router as company_router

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
app.include_router(resume_router, prefix="/api")
app.include_router(jobs_router, prefix="/api")
app.include_router(matching_router, prefix="/api")
app.include_router(career_router, prefix="/api")
app.include_router(company_router, prefix="/api")


@app.on_event("startup")
async def startup_event():
    import asyncio
    from app.jobs.scheduler import start_scheduler
    asyncio.create_task(start_scheduler())


