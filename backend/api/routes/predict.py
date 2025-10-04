from fastapi import APIRouter, HTTPException, BackgroundTasks
from typing import List
import logging
import time
import numpy as np
import pandas as pd
from datetime import datetime

from ..models import (
    PredictionRequest, PredictionResponse, BatchPredictionRequest,
    BatchPredictionResponse, DispositionType, ConfidenceLevel, RiskLevel,
    ModelScores, PlanetProperties, SHAPExplanation, SHAPFeature,
    MultiTaskPredictionResponse, RadiusPrediction, HabitabilityPrediction,
    HabitabilityFactors, HabitabilityType, PipelineStage
)
from ..services.koi_service import koi_service
from ..services.model_service import model_service

router = APIRouter()
logger = logging.getLogger(__name__)

# Real data and model services are now imported and will be used

@router.post("/predict", response_model=PredictionResponse)
async def predict_koi(request: PredictionRequest):
    """
    Make a prediction for a single KOI using real data and models
    """
    try:
        logger.info(f"Processing prediction request for KOI: {request.koi_id}")
        
        # Get real KOI data from database
        koi_data = koi_service.get_koi_by_id(request.koi_id)
        if koi_data is None:
            raise HTTPException(status_code=404, detail=f"KOI {request.koi_id} not found in database")
        
        # Merge request features with real KOI data
        features_dict = request.features.dict(exclude_none=True)
        # Update with real data where available
        for key, value in koi_data.items():
            if key not in features_dict or features_dict[key] is None:
                features_dict[key] = value
        
        # Make prediction using real model
        result = model_service.predict_single(features_dict, request.include_lightcurve)
        
        # Build model scores
        model_scores = ModelScores(
            xgboost=result["xgb_prob"],
            cnn=result["cnn_prob"],
            ensemble=result["ensemble_prob"]
        )
        
        # Extract planet properties from real KOI data
        planet_props = None
        if koi_data.get("koi_prad") or koi_data.get("koi_period"):
            planet_props = PlanetProperties(
                radius_earth=koi_data.get("koi_prad"),
                period_days=koi_data.get("koi_period"),
                temperature_k=koi_data.get("koi_teq"),
                orbital_distance_au=koi_data.get("koi_sma")
            )
        
        # Generate SHAP explanation if requested
        shap_explanation = None
        if request.explain:
            shap_data = model_service.generate_shap_explanation(
                features_dict, result["ensemble_prob"]
            )
            shap_features = [
                SHAPFeature(
                    name=f["name"],
                    value=f["value"],
                    shap_value=f["shap_value"],
                    impact=f["impact"]
                ) for f in shap_data["features"]
            ]
            shap_explanation = SHAPExplanation(
                base_value=shap_data["base_value"],
                features=shap_features,
                top_3_reasons=shap_data["top_3_reasons"]
            )
        
        response = PredictionResponse(
            prediction=result["prediction"],
            confidence=result["confidence"],
            confidence_level=result["confidence_level"],
            models=model_scores,
            planet_properties=planet_props,
            shap_explanation=shap_explanation,
            risk_assessment=result["risk_assessment"]
        )
        
        logger.info(f"Prediction completed for {request.koi_id}: {result['prediction']}")
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error processing prediction for {request.koi_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")

@router.post("/batch", response_model=BatchPredictionResponse)
async def predict_batch(request: BatchPredictionRequest):
    """
    Make predictions for multiple KOIs using real data
    """
    try:
        start_time = time.time()
        logger.info(f"Processing batch prediction for {len(request.koi_ids)} KOIs")
        
        results = []
        for koi_id in request.koi_ids:
            try:
                # Get real KOI data
                koi_data = koi_service.get_koi_by_id(koi_id)
                if koi_data is None:
                    logger.warning(f"KOI {koi_id} not found, skipping")
                    continue
                
                # Make prediction using real model
                result = model_service.predict_single(koi_data, False)
                
                model_scores = ModelScores(
                    xgboost=result["xgb_prob"],
                    cnn=result["cnn_prob"],
                    ensemble=result["ensemble_prob"]
                )
                
                # Extract planet properties from real KOI data
                planet_props = None
                if koi_data.get("koi_prad") or koi_data.get("koi_period"):
                    planet_props = PlanetProperties(
                        radius_earth=koi_data.get("koi_prad"),
                        period_days=koi_data.get("koi_period"),
                        temperature_k=koi_data.get("koi_teq"),
                        orbital_distance_au=koi_data.get("koi_sma")
                    )
                
                # Generate explanation if requested
                shap_explanation = None
                if request.explain:
                    shap_data = model_service.generate_shap_explanation(
                        koi_data, result["ensemble_prob"]
                    )
                    shap_features = [
                        SHAPFeature(
                            name=f["name"],
                            value=f["value"],
                            shap_value=f["shap_value"],
                            impact=f["impact"]
                        ) for f in shap_data["features"]
                    ]
                    shap_explanation = SHAPExplanation(
                        base_value=shap_data["base_value"],
                        features=shap_features,
                        top_3_reasons=shap_data["top_3_reasons"]
                    )
                
                prediction_response = PredictionResponse(
                    prediction=result["prediction"],
                    confidence=result["confidence"],
                    confidence_level=result["confidence_level"],
                    models=model_scores,
                    planet_properties=planet_props,
                    shap_explanation=shap_explanation,
                    risk_assessment=result["risk_assessment"]
                )
                
                results.append(prediction_response)
                
            except Exception as e:
                logger.error(f"Error processing KOI {koi_id}: {e}")
                continue
        
        processing_time = (time.time() - start_time) * 1000  # Convert to milliseconds
        
        logger.info(f"Batch prediction completed in {processing_time:.2f}ms")
        
        return BatchPredictionResponse(
            results=results,
            processing_time_ms=processing_time
        )
        
    except Exception as e:
        logger.error(f"Error processing batch prediction: {e}")
        raise HTTPException(status_code=500, detail=f"Batch prediction failed: {str(e)}")

@router.post("/predict/multi-task", response_model=MultiTaskPredictionResponse)
async def predict_multi_task(request: PredictionRequest):
    """
    Multi-task prediction pipeline: Classification → Radius Regression → Habitability
    
    Step 1: Run classification → filter Confirmed planets
    Step 2: Run regression → predict radius for those planets  
    Step 3: Run habitability classifier → mark candidates in habitable zone
    """
    try:
        logger.info(f"Processing multi-task prediction for KOI: {request.koi_id}")
        
        # Get real KOI data from database
        koi_data = koi_service.get_koi_by_id(request.koi_id)
        if koi_data is None:
            raise HTTPException(status_code=404, detail=f"KOI {request.koi_id} not found in database")
        
        # Merge request features with real KOI data
        features_dict = request.features.dict(exclude_none=True)
        
        # Safely merge KOI data
        if isinstance(koi_data, dict):
            for key, value in koi_data.items():
                if key not in features_dict or features_dict[key] is None:
                    features_dict[key] = value
        else:
            logger.warning(f"KOI data is not a dictionary: {type(koi_data)}")
            # Use only request features if KOI data is invalid
            pass
        
        # Run multi-task pipeline
        result = model_service.predict_multi_task(features_dict, request.include_lightcurve)
        
        # Validate result structure
        if not result or "classification" not in result:
            raise HTTPException(status_code=500, detail="Multi-task pipeline returned invalid result")
        
        # Build classification response (same as existing predict endpoint)
        classification_result = result["classification"]
        if not classification_result:
            raise HTTPException(status_code=500, detail="Classification result is empty")
        model_scores = ModelScores(
            xgboost=classification_result.get("xgb_prob", 0.5),
            cnn=classification_result.get("cnn_prob"),
            ensemble=classification_result.get("ensemble_prob", 0.5)
        )
        
        # Extract planet properties from real KOI data
        planet_props = None
        if isinstance(koi_data, dict) and (koi_data.get("koi_prad") or koi_data.get("koi_period")):
            planet_props = PlanetProperties(
                radius_earth=koi_data.get("koi_prad"),
                period_days=koi_data.get("koi_period"),
                temperature_k=koi_data.get("koi_teq"),
                orbital_distance_au=koi_data.get("koi_sma")
            )
        
        # Generate SHAP explanation if requested
        shap_explanation = None
        if request.explain:
            shap_data = model_service.generate_shap_explanation(
                features_dict, classification_result["ensemble_prob"]
            )
            shap_features = [
                SHAPFeature(
                    name=f["name"],
                    value=f["value"],
                    shap_value=f["shap_value"],
                    impact=f["impact"]
                ) for f in shap_data["features"]
            ]
            shap_explanation = SHAPExplanation(
                base_value=shap_data["base_value"],
                features=shap_features,
                top_3_reasons=shap_data["top_3_reasons"]
            )
        
        classification_response = PredictionResponse(
            prediction=classification_result.get("prediction", "FALSE POSITIVE"),
            confidence=classification_result.get("confidence", 0.5),
            confidence_level=classification_result.get("confidence_level", "LOW"),
            models=model_scores,
            planet_properties=planet_props,
            shap_explanation=shap_explanation,
            risk_assessment=classification_result.get("risk_assessment", "HIGH")
        )
        
        # Build radius prediction response
        radius_prediction = None
        if result.get("radius_prediction") and not result["radius_prediction"].get("error"):
            radius_data = result["radius_prediction"]
            radius_prediction = RadiusPrediction(
                predicted_radius_earth_radii=radius_data["predicted_radius_earth_radii"],
                confidence=radius_data["confidence"],
                is_rocky=radius_data["is_rocky"]
            )
            if planet_props is None:
                planet_props = PlanetProperties(
                    radius_earth=radius_data["predicted_radius_earth_radii"],
                    period_days=koi_data.get("koi_period") if isinstance(koi_data, dict) else None,
                    temperature_k=koi_data.get("koi_teq") if isinstance(koi_data, dict) else None,
                    orbital_distance_au=koi_data.get("koi_sma") if isinstance(koi_data, dict) else None,
                )
            else:
                planet_props.radius_earth = radius_data["predicted_radius_earth_radii"]
        elif result.get("radius_prediction", {}).get("error"):
            radius_prediction = RadiusPrediction(
                predicted_radius_earth_radii=0.0,
                confidence="error",
                is_rocky=False,
                error=result["radius_prediction"]["error"]
            )
        
        # Build habitability prediction response
        habitability_prediction = None
        if result.get("habitability_prediction") and not result["habitability_prediction"].get("error"):
            hab_data = result["habitability_prediction"]
            habitability_factors = HabitabilityFactors(
                temperature_k=hab_data["factors"]["temperature_k"],
                in_habitable_zone=hab_data["factors"]["in_habitable_zone"],
                radius_earth_radii=hab_data["factors"]["radius_earth_radii"],
                is_rocky=hab_data["factors"]["is_rocky"],
                habitability_score=hab_data["factors"]["habitability_score"]
            )
            habitability_prediction = HabitabilityPrediction(
                prediction=HabitabilityType(hab_data["prediction"]),
                confidence=hab_data["confidence"],
                factors=habitability_factors
            )
        elif result.get("habitability_prediction", {}).get("error"):
            # Create minimal factors for error case
            habitability_factors = HabitabilityFactors(
                temperature_k=0.0,
                in_habitable_zone=False,
                radius_earth_radii=0.0,
                is_rocky=False,
                habitability_score=0.0
            )
            habitability_prediction = HabitabilityPrediction(
                prediction=HabitabilityType.NOT_HABITABLE,
                confidence=0.0,
                factors=habitability_factors,
                error=result["habitability_prediction"]["error"]
            )
        
        response = MultiTaskPredictionResponse(
            classification=classification_response,
            radius_prediction=radius_prediction,
            habitability_prediction=habitability_prediction,
            pipeline_stage=PipelineStage(result["pipeline_stage"]),
            error=result.get("error")
        )
        
        logger.info(f"Multi-task prediction completed for {request.koi_id}: {result['pipeline_stage']}")
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error processing multi-task prediction for {request.koi_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Multi-task prediction failed: {str(e)}")
