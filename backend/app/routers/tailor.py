import logging
import math
from typing import Dict, Any
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.ats_engine import ATSEngine

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/ats", tags=["ats_tailor"])

class ATSAnalyzeRequest(BaseModel):
    cvData: Dict[str, Any] = Field(..., description="Structured resume data")
    jobDescription: str = Field(..., description="Target Job Description text")

@router.post("/analyze")
async def analyze_ats(req: ATSAnalyzeRequest):
    """
    High-accuracy ATS match analysis endpoint.
    Computes exact skill overlap, semantic vector similarity, and structural parseability.
    """
    if not req.jobDescription or len(req.jobDescription.strip().split()) < 15:
        raise HTTPException(status_code=400, detail="Target Job Description must contain at least 15 words.")

    try:
        # Calculate semantic similarity using vector embeddings if available
        semantic_sim = 0.80
        try:
            from app.embeddings.model import EmbeddingModel
            model = await EmbeddingModel.get_instance()
            if model:
                cv_text = f"{req.cvData.get('jobTitle', '')} {req.cvData.get('summary', '')} {' '.join([s.get('name', '') if isinstance(s, dict) else str(s) for s in req.cvData.get('skills', [])])}"
                emb_cv = await model.encode(cv_text)
                emb_jd = await model.encode(req.jobDescription[:1000])

                dot = sum(a * b for a, b in zip(emb_cv, emb_jd))
                norm_a = math.sqrt(sum(a * a for a in emb_cv))
                norm_b = math.sqrt(sum(b * b for b in emb_jd))
                if norm_a > 0 and norm_b > 0:
                    semantic_sim = max(0.2, min(0.99, dot / (norm_a * norm_b)))
        except Exception as e:
            logger.warning(f"Vector embedding calculation fallback: {e}")

        analysis = ATSEngine.calculate_ats_score(
            cv_data=req.cvData,
            jd_text=req.jobDescription,
            semantic_similarity=semantic_sim
        )
        return analysis

    except Exception as e:
        logger.error(f"ATS analysis error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"ATS analysis failed: {str(e)}")
