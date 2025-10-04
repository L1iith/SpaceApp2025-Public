from pydantic import BaseModel, Field
from typing import Dict, List, Optional, Any
from enum import Enum

class DispositionType(str, Enum):
    CONFIRMED = "CONFIRMED"
    FALSE_POSITIVE = "FALSE POSITIVE"

class ConfidenceLevel(str, Enum):
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"

class RiskLevel(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"

class HabitabilityType(str, Enum):
    HABITABLE = "HABITABLE"
    NOT_HABITABLE = "NOT_HABITABLE"

class PipelineStage(str, Enum):
    CLASSIFICATION_ONLY = "classification_only"
    RADIUS_PREDICTED = "radius_predicted"
    FULL_PIPELINE = "full_pipeline"
    ERROR = "error"

class KOIFeatures(BaseModel):
    koi_period: Optional[float] = Field(None, description="Orbital period in days")
    koi_depth: Optional[float] = Field(None, description="Transit depth in ppm")
    koi_duration: Optional[float] = Field(None, description="Transit duration in hours")
    koi_ingress: Optional[float] = Field(None, description="Ingress duration in hours")
    koi_impact: Optional[float] = Field(None, description="Impact parameter")
    koi_epoch: Optional[float] = Field(None, description="Transit epoch")
    koi_eccen: Optional[float] = Field(None, description="Eccentricity")
    koi_model_snr: Optional[float] = Field(None, description="Signal-to-noise ratio")
    koi_fpflag_nt: Optional[int] = Field(None, description="Not transit-like flag")
    koi_fpflag_ss: Optional[int] = Field(None, description="Stellar eclipse flag")
    koi_fpflag_co: Optional[int] = Field(None, description="Centroid offset flag")
    koi_fpflag_ec: Optional[int] = Field(None, description="Ephemeris match flag")
    koi_max_mult_ev: Optional[float] = Field(None, description="Max multiple event statistic")
    koi_chisq: Optional[float] = Field(None, description="Chi-square statistic")
    koi_slogg: Optional[float] = Field(None, description="Stellar surface gravity")
    koi_srad: Optional[float] = Field(None, description="Stellar radius")
    koi_smass: Optional[float] = Field(None, description="Stellar mass")
    koi_stemp: Optional[float] = Field(None, description="Stellar temperature")
    koi_prad: Optional[float] = Field(None, description="Planet radius")
    koi_sma: Optional[float] = Field(None, description="Semi-major axis")
    koi_teq: Optional[float] = Field(None, description="Equilibrium temperature")
    koi_insol: Optional[float] = Field(None, description="Insolation flux")

class PredictionRequest(BaseModel):
    koi_id: str = Field(..., description="KOI identifier")
    features: KOIFeatures
    include_lightcurve: bool = Field(False, description="Whether to include light curve analysis")
    explain: bool = Field(True, description="Whether to include SHAP explanations")

class BatchPredictionRequest(BaseModel):
    koi_ids: List[str] = Field(..., description="List of KOI identifiers")
    explain: bool = Field(False, description="Whether to include explanations")

class SHAPFeature(BaseModel):
    name: str
    value: float
    shap_value: float
    impact: str

class SHAPExplanation(BaseModel):
    base_value: float
    features: List[SHAPFeature]
    top_3_reasons: List[str]

class ModelScores(BaseModel):
    xgboost: float
    cnn: Optional[float] = None
    ensemble: float

class PlanetProperties(BaseModel):
    radius_earth: Optional[float] = None
    period_days: Optional[float] = None
    temperature_k: Optional[float] = None
    orbital_distance_au: Optional[float] = None

class RadiusPrediction(BaseModel):
    predicted_radius_earth_radii: float = Field(..., description="Predicted planetary radius in Earth radii")
    confidence: str = Field(..., description="Confidence source (model_based, catalog_based)")
    is_rocky: bool = Field(..., description="Whether planet is likely rocky (radius ≤ 2.0 Earth radii)")
    error: Optional[str] = None

class HabitabilityFactors(BaseModel):
    temperature_k: float = Field(..., description="Equilibrium temperature in Kelvin")
    in_habitable_zone: bool = Field(..., description="Whether temperature is in habitable range (200-350K)")
    radius_earth_radii: float = Field(..., description="Planetary radius in Earth radii")
    is_rocky: bool = Field(..., description="Whether planet is rocky-sized")
    habitability_score: float = Field(..., description="ML habitability probability score")

class HabitabilityPrediction(BaseModel):
    prediction: HabitabilityType = Field(..., description="Habitability classification")
    confidence: float = Field(..., description="Prediction confidence (0-1)")
    factors: HabitabilityFactors = Field(..., description="Contributing habitability factors")
    error: Optional[str] = None

class PredictionResponse(BaseModel):
    prediction: DispositionType
    confidence: float
    confidence_level: ConfidenceLevel
    models: ModelScores
    planet_properties: Optional[PlanetProperties] = None
    shap_explanation: Optional[SHAPExplanation] = None
    risk_assessment: RiskLevel

class MultiTaskPredictionResponse(BaseModel):
    classification: PredictionResponse = Field(..., description="Exoplanet classification result")
    radius_prediction: Optional[RadiusPrediction] = Field(None, description="Planetary radius prediction")
    habitability_prediction: Optional[HabitabilityPrediction] = Field(None, description="Habitability assessment")
    pipeline_stage: PipelineStage = Field(..., description="How far the pipeline progressed")
    error: Optional[str] = None

class BatchPredictionResponse(BaseModel):
    results: List[PredictionResponse]
    processing_time_ms: float

class LightCurveData(BaseModel):
    time: List[float]
    flux: List[float]
    phase_folded: bool
    period: Optional[float] = None

class ModelStats(BaseModel):
    model_version: str
    accuracy: float
    precision: float
    recall: float
    total_predictions: int
    last_trained: str

class ErrorResponse(BaseModel):
    error: str
    detail: Optional[str] = None

class ChatMessage(BaseModel):
    role: str = Field(..., description="Message role: 'user' or 'assistant'")
    content: str = Field(..., description="Message content")

class ChatRequest(BaseModel):
    message: str = Field(..., description="User's message/question")
    koi_id: Optional[str] = Field(None, description="Current KOI being analyzed")
    context: Optional[Dict[str, Any]] = Field(None, description="Additional context (prediction results, KOI data)")
    conversation_history: Optional[List[ChatMessage]] = Field(default_factory=list, description="Previous conversation messages")

class ChatResponse(BaseModel):
    response: str = Field(..., description="AI assistant's response")
    sources: Optional[List[str]] = Field(None, description="Data sources used in response")