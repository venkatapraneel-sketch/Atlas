from fastapi import APIRouter

router = APIRouter(tags=["System health checks"])

@router.get("/health")
def read_health():
    return {"status": "healthy"}
