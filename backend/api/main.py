from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import uvicorn
import logging
from datetime import datetime
import os

from .models import (
    PredictionRequest, PredictionResponse, BatchPredictionRequest, 
    BatchPredictionResponse, LightCurveData, ModelStats, ErrorResponse
)
from .routes import predict, explain, lightcurve, koi, chat
from .services.model_service import model_service

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="FalsePositiveHunter API",
    description="AI-Powered Exoplanet False Positive Classifier with Explainable AI",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],  # React dev servers
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(predict.router, prefix="/api", tags=["prediction"])
app.include_router(explain.router, prefix="/api", tags=["explanation"])
app.include_router(lightcurve.router, prefix="/api", tags=["lightcurve"])
app.include_router(koi.router, prefix="/api", tags=["koi"])
app.include_router(chat.router, prefix="/api", tags=["chat"])

@app.get("/")
async def root():
    """Root endpoint with API information"""
    return {
        "name": "FalsePositiveHunter API",
        "version": "1.0.0",
        "description": "AI-Powered Exoplanet False Positive Classifier",
        "endpoints": {
            "predict": "/api/predict",
            "batch": "/api/batch",
            "explain": "/api/explain/{koi_id}",
            "lightcurve": "/api/lightcurve/{koi_id}",
            "koi": "/api/koi/{koi_id}",
            "koi_search": "/api/kois/search",
            "koi_stats": "/api/kois/stats",
            "stats": "/api/stats",
            "chat": "/api/chat"
        },
        "documentation": "/docs"
    }

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "models_loaded": check_models_loaded()
    }

@app.get("/api/stats", response_model=ModelStats)
async def get_model_stats():
    """Get model performance statistics"""

    metadata = model_service.model_metadata or {}
    metrics = metadata.get("performance_metrics", {})

    confusion_matrix = metrics.get("confusion_matrix") or []
    if isinstance(confusion_matrix, list):
        total_predictions = sum(sum(row) for row in confusion_matrix if isinstance(row, list))
    else:
        total_predictions = 0

    return ModelStats(
        model_version=str(metadata.get("version", "unknown")),
        accuracy=float(metrics.get("accuracy", 0.0) or 0.0),
        precision=float(metrics.get("precision", 0.0) or 0.0),
        recall=float(metrics.get("recall", 0.0) or 0.0),
        total_predictions=int(total_predictions),
        last_trained=str(metadata.get("training_date", "unknown"))
    )

def check_models_loaded() -> bool:
    """Check if ML models are properly loaded"""
    model_path = os.getenv("MODEL_PATH", "/app/models")
    xgboost_exists = os.path.exists(f"{model_path}/xgboost_model.pkl")
    return xgboost_exists

@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    """Global exception handler"""
    logger.error(f"Unhandled exception: {exc}")
    return JSONResponse(
        status_code=500,
        content={"error": "Internal server error", "detail": str(exc)}
    )

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )
