from fastapi import APIRouter, HTTPException
import logging

from ..models import ChatRequest, ChatResponse
from ..services.chat_service import chat_service

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Chat with AI assistant about exoplanet analysis

    The assistant can:
    - Answer questions about KOI data and predictions
    - Explain classification results and model predictions
    - Discuss habitability factors and planet properties
    - Provide insights on light curves and transit features
    """
    try:
        logger.info(f"Processing chat request: {request.message[:50]}...")

        # Convert conversation history to list of dicts
        history = [
            {"role": msg.role, "content": msg.content}
            for msg in (request.conversation_history or [])
        ]

        # Generate AI response
        response_text = chat_service.generate_response(
            message=request.message,
            koi_id=request.koi_id,
            context=request.context,
            conversation_history=history
        )

        # Extract sources if available (for now, generic sources)
        sources = []
        if request.koi_id:
            sources.append(f"KOI Data: {request.koi_id}")
        if request.context:
            if "classification" in request.context or "prediction" in request.context:
                sources.append("ML Prediction Models")
            if "koi_data" in request.context:
                sources.append("Kepler Mission Catalog")

        return ChatResponse(
            response=response_text,
            sources=sources if sources else None
        )

    except Exception as e:
        logger.error(f"Error processing chat request: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Chat request failed: {str(e)}"
        )
