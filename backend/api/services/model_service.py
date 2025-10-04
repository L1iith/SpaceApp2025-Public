import json
import logging
import os
import pickle
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

try:  # xgboost is required for true model inference
    import xgboost as xgb  # type: ignore
except ImportError:  # pragma: no cover - handled at runtime
    xgb = None  # type: ignore

logger = logging.getLogger(__name__)


@dataclass
class LogisticSurrogate:
    """Minimal logistic model used as a lightweight CNN surrogate."""

    weights: np.ndarray
    bias: float

    def predict_probability(self, vector: np.ndarray) -> float:
        margin = float(np.dot(vector, self.weights) + self.bias)
        margin = float(np.clip(margin, -500.0, 500.0))
        return 1.0 / (1.0 + np.exp(-margin))


class ModelService:
    """Service for loading trained models and serving predictions."""

    def __init__(self, models_dir: Optional[str] = None) -> None:
        self.models_dir = self._resolve_models_dir(models_dir)
        self.data_dir = self._resolve_data_dir()
        self.xgboost_model = None
        self.cnn_model: Optional[LogisticSurrogate] = None
        self.radius_regressor = None
        self.habitability_classifier = None
        self.scaler = None
        self.imputer = None
        self.feature_names: List[str] = []
        self.model_metadata: Dict = {}
        self._feature_medians: Dict[str, float] = {}
        self._feature_means: Dict[str, float] = {}
        self._feature_stds: Dict[str, float] = {}
        self.radius_feature_indices: List[int] = []
        self.habitability_feature_indices: List[int] = []
        self.radius_feature_names: List[str] = []
        self.habitability_feature_names: List[str] = []
        self._load_models()

    # ------------------------------------------------------------------
    # Loading utilities
    # ------------------------------------------------------------------
    def _resolve_models_dir(self, override: Optional[str]) -> Path:
        if override:
            return Path(override)
        env_dir = os.getenv("MODEL_PATH")
        if env_dir:
            return Path(env_dir)
        # Default to backend/models relative to this file
        return Path(__file__).resolve().parents[2] / "models"

    def _resolve_data_dir(self) -> Path:
        env_dir = os.getenv("DATA_PATH")
        if env_dir:
            return Path(env_dir)
        return Path(__file__).resolve().parents[2] / "data" / "processed"

    def _candidate_paths(self, filename: str) -> List[Path]:
        base = Path(self.models_dir)
        candidates = [
            base / filename,
            self.data_dir / filename,
            self.data_dir / "processed" / filename,
        ]
        # Remove duplicates while respecting order
        seen = set()
        unique_candidates: List[Path] = []
        for candidate in candidates:
            if candidate not in seen:
                unique_candidates.append(candidate)
                seen.add(candidate)
        return unique_candidates

    def _load_json(self, filename: str) -> Optional[Dict]:
        for path in self._candidate_paths(filename):
            if path.exists():
                with open(path, "r") as handle:
                    logger.info("Loaded %s", path)
                    return json.load(handle)
        logger.warning("%s not found in any candidate locations", filename)
        return None

    def _load_pickle(self, filename: str):
        for path in self._candidate_paths(filename):
            if path.exists():
                with open(path, "rb") as handle:
                    try:
                        logger.info("Loaded %s", path)
                        return pickle.load(handle)  # type: ignore[name-defined]
                    except ModuleNotFoundError as exc:
                        logger.warning("Missing dependency while loading %s: %s", path, exc)
                        return None
                    except Exception as exc:  # pragma: no cover - defensive
                        logger.error("Failed to load %s: %s", path, exc)
                        return None
        logger.warning("%s not found in any candidate locations", filename)
        return None

    def _load_models(self) -> None:
        try:
            logger.info("Loading model artifacts from %s", self.models_dir)

            # Load metadata first to obtain feature ordering
            metadata = self._load_json("model_metadata.json")
            if metadata:
                self.model_metadata = metadata
                self.feature_names = metadata.get("feature_names", [])
                logger.info("Loaded %d feature names", len(self.feature_names))

            # XGBoost model
            if xgb is None:
                logger.warning("xgboost package not available; predictions will use surrogate models or fallbacks")
            else:
                xgb_path = self._candidate_paths("xgboost_model.pkl")
                for path in xgb_path:
                    if path.exists():
                        try:
                            with open(path, "rb") as handle:
                                self.xgboost_model = pickle.load(handle)  # type: ignore[name-defined]
                            logger.info("XGBoost model loaded from %s", path)
                        except Exception as exc:
                            logger.error("Unable to load XGBoost model from %s: %s", path, exc)
                            self.xgboost_model = None
                        break
                else:
                    logger.warning("XGBoost model artifact not found")

            # Preprocessors
            self.scaler = self._load_pickle("scaler.pkl")
            self.imputer = self._load_pickle("imputer.pkl")

            if self.scaler is not None and hasattr(self.scaler, "feature_names_in_"):
                self.feature_names = list(self.scaler.feature_names_in_)
                logger.info(
                    "Feature names aligned from scaler (%d columns)",
                    len(self.feature_names),
                )
            elif self.imputer is not None and hasattr(self.imputer, "feature_names_in_"):
                self.feature_names = list(self.imputer.feature_names_in_)
                logger.info(
                    "Feature names aligned from imputer (%d columns)",
                    len(self.feature_names),
                )

            if self.scaler is None or self.imputer is None:
                self._load_fallback_preprocessing()

            # CNN surrogate weights
            cnn_payload = self._load_json("cnn_model.json")
            if cnn_payload:
                weights = np.asarray(cnn_payload.get("weights", []), dtype=float)
                bias = float(cnn_payload.get("bias", 0.0))
                if weights.size:
                    self.cnn_model = LogisticSurrogate(weights=weights, bias=bias)
                    logger.info("CNN surrogate loaded with %d features", weights.size)
                else:
                    logger.warning("CNN payload did not contain weights")

            # Radius regressor
            self.radius_regressor = self._load_pickle("radius_regressor.pkl")
            if self.radius_regressor:
                logger.info("Radius regressor loaded successfully")
            else:
                logger.warning("Radius regressor not found")

            # Habitability classifier
            self.habitability_classifier = self._load_pickle("habitability_classifier.pkl")
            if self.habitability_classifier:
                logger.info("Habitability classifier loaded successfully")
            else:
                logger.warning("Habitability classifier not found")

            self._load_auxiliary_metadata()

        except Exception as exc:  # pragma: no cover - defensive logging
            logger.exception("Unexpected error while loading models: %s", exc)

    # ------------------------------------------------------------------
    # Prediction helpers
    # ------------------------------------------------------------------
    def predict_single(self, features: Dict, include_lightcurve: bool = False) -> Dict:
        """Run a single prediction using the available models."""

        try:
            vector, _ = self._prepare_features(features, return_imputed=True)

            xgb_prob: Optional[float] = None
            if self.xgboost_model is not None:
                xgb_prob = float(self.xgboost_model.predict_proba(vector.reshape(1, -1))[0][1])
                xgb_prob = self._sanitize_float(xgb_prob)

            # CNN surrogate does not require light curve data but respects feature alignment
            cnn_prob: Optional[float] = None
            if self.cnn_model is not None:
                cnn_prob = float(self.cnn_model.predict_probability(vector))
                cnn_prob = self._sanitize_float(cnn_prob)

            available_probs = [p for p in [xgb_prob, cnn_prob] if p is not None]
            if not available_probs:
                logger.warning("No predictive models available; reverting to heuristic fallback")
                return self._fallback_prediction(features)

            ensemble_prob = float(np.clip(np.mean(available_probs), 0.0, 1.0))
            ensemble_prob = self._sanitize_float(ensemble_prob)

            prediction = "FALSE POSITIVE" if ensemble_prob >= 0.5 else "CONFIRMED"
            confidence_level = self._confidence_level(ensemble_prob)
            risk = self._risk_level(ensemble_prob)

            return {
                "prediction": prediction,
                "confidence": ensemble_prob,
                "confidence_level": confidence_level,
                "xgb_prob": xgb_prob,
                "cnn_prob": cnn_prob,
                "ensemble_prob": ensemble_prob,
                "risk_assessment": risk,
            }
        except Exception as exc:  # pragma: no cover - defensive logging
            logger.exception("Prediction failed, returning fallback: %s", exc)
            return self._fallback_prediction(features)

    def predict_multi_task(self, features: Dict, include_lightcurve: bool = False) -> Dict:
        """
        Multi-task pipeline: Classification → Radius Regression → Habitability
        
        Step 1: Run classification → filter Confirmed planets
        Step 2: Run regression → predict radius for those planets  
        Step 3: Run habitability classifier → mark candidates in habitable zone
        """
        try:
            # Validate input features
            if not features or not isinstance(features, dict):
                logger.error(f"Invalid features provided: {features}")
                return {
                    "classification": self._fallback_prediction({}),
                    "radius_prediction": None,
                    "habitability_prediction": None,
                    "pipeline_stage": "error",
                    "error": "Invalid or empty features provided"
                }
            
            # Step 1: Classification (existing)
            classification_result = self.predict_single(features, include_lightcurve)
            
            result = {
                "classification": classification_result,
                "radius_prediction": None,
                "habitability_prediction": None,
                "pipeline_stage": "classification_only"
            }
            
            # Only proceed with radius and habitability if classified as CONFIRMED
            if classification_result.get("prediction") == "CONFIRMED":
                
                # Step 2: Radius Regression
                if self.radius_regressor is not None:
                    try:
                        vector, _ = self._prepare_features(features, return_imputed=True)
                        if self.radius_feature_indices:
                            subset = vector[self.radius_feature_indices]
                        elif self.radius_feature_names:
                            df = pd.DataFrame([vector], columns=self.feature_names)
                            subset = df[self.radius_feature_names].to_numpy().flatten()
                        else:
                            subset = vector
                        predicted_radius = float(
                            self.radius_regressor.predict(subset.reshape(1, -1))[0]
                        )
                        predicted_radius = self._sanitize_float(predicted_radius, is_probability=False)

                        result["radius_prediction"] = {
                            "predicted_radius_earth_radii": predicted_radius,
                            "confidence": "model_based",
                            "is_rocky": predicted_radius <= 2.0  # Rocky planet threshold
                        }
                        result["pipeline_stage"] = "radius_predicted"
                        
                        # Update features with predicted radius for habitability assessment
                        features_with_radius = features.copy() if features else {}
                        features_with_radius["koi_prad"] = predicted_radius
                        
                    except Exception as e:
                        logger.warning(f"Radius prediction failed: {e}")
                        features_with_radius = features if features else {}
                        result["radius_prediction"] = {"error": str(e)}
                else:
                    features_with_radius = features if features else {}
                    logger.warning("Radius regressor not available")
                
                # Step 3: Habitability Classification
                if self.habitability_classifier is not None:
                    try:
                        vector, _ = self._prepare_features(features_with_radius, return_imputed=True)
                        if self.habitability_feature_indices:
                            subset = vector[self.habitability_feature_indices]
                        elif self.habitability_feature_names:
                            df = pd.DataFrame([vector], columns=self.feature_names)
                            subset = df[self.habitability_feature_names].to_numpy().flatten()
                        else:
                            subset = vector
                        habitability_prob = float(
                            self.habitability_classifier.predict_proba(subset.reshape(1, -1))[0][1]
                        )
                        habitability_prob = self._sanitize_float(habitability_prob)
                        
                        habitability_prediction = "HABITABLE" if habitability_prob >= 0.5 else "NOT_HABITABLE"
                        
                        # Calculate habitability factors (with safe defaults)
                        temp = features_with_radius.get("koi_teq", 0) if features_with_radius else 0
                        radius = features_with_radius.get("koi_prad", 0) if features_with_radius else 0
                        
                        habitability_factors = {
                            "temperature_k": temp,
                            "in_habitable_zone": 200 <= temp <= 350 if temp > 0 else False,
                            "radius_earth_radii": radius,
                            "is_rocky": radius <= 2.0 if radius > 0 else False,
                            "habitability_score": habitability_prob
                        }
                        
                        result["habitability_prediction"] = {
                            "prediction": habitability_prediction,
                            "confidence": habitability_prob,
                            "factors": habitability_factors
                        }
                        result["pipeline_stage"] = "full_pipeline"
                        
                    except Exception as e:
                        logger.warning(f"Habitability prediction failed: {e}")
                        result["habitability_prediction"] = {"error": str(e)}
                else:
                    logger.warning("Habitability classifier not available")
            
            return result
            
        except Exception as exc:
            logger.exception("Multi-task prediction failed: %s", exc)
            return {
                "classification": self._fallback_prediction(features),
                "radius_prediction": None,
                "habitability_prediction": None,
                "pipeline_stage": "error",
                "error": str(exc)
            }

    def _prepare_features(
        self, features: Dict, return_imputed: bool = False
    ) -> Tuple[np.ndarray, Optional[Dict]]:
        """Clean, align, and scale incoming feature dictionary."""

        if not features:
            raise ValueError("No features supplied for prediction")

        feature_df = pd.DataFrame([features])
        feature_df = feature_df.apply(pd.to_numeric, errors="coerce")

        # Ensure expected feature ordering
        if self.feature_names:
            for name in self.feature_names:
                if name not in feature_df.columns:
                    feature_df[name] = np.nan
            feature_df = feature_df[self.feature_names]
        else:
            self.feature_names = feature_df.columns.tolist()

        # Impute missing values column-wise
        imputed_df = feature_df.copy()
        if self.imputer is not None and hasattr(self.imputer, "feature_names_in_"):
            imputer_cols = list(self.imputer.feature_names_in_)
            imputed_section = self.imputer.transform(feature_df[imputer_cols])
            imputed_df[imputer_cols] = imputed_section
            for column in feature_df.columns:
                if column not in imputer_cols:
                    fill_value = self._feature_medians.get(column, 0.0)
                    imputed_df[column] = pd.to_numeric(imputed_df[column], errors="coerce").fillna(fill_value)
        elif self.imputer is not None:
            imputed_values = self.imputer.transform(feature_df)
            imputed_df = pd.DataFrame(imputed_values, columns=feature_df.columns)
        else:
            for column in imputed_df.columns:
                fill_value = self._feature_medians.get(column, 0.0)
                imputed_df[column] = pd.to_numeric(imputed_df[column], errors="coerce").fillna(fill_value)

        # Scale features column-wise
        scaled_df = imputed_df.copy()
        if self.scaler is not None and hasattr(self.scaler, "feature_names_in_"):
            scaler_cols = list(self.scaler.feature_names_in_)
            scaled_section = self.scaler.transform(imputed_df[scaler_cols])
            scaled_df = pd.DataFrame(scaled_section, columns=scaler_cols)
        elif self.scaler is not None:
            scaled_values = self.scaler.transform(imputed_df)
            scaled_df = pd.DataFrame(scaled_values, columns=imputed_df.columns)
        elif self._feature_means:
            for column in scaled_df.columns:
                mean = self._feature_means.get(column, 0.0)
                std = self._feature_stds.get(column, 1.0) or 1.0
                scaled_df[column] = (pd.to_numeric(scaled_df[column], errors="coerce") - mean) / std

        # Final vector for inference (replace residual NaNs with zeros)
        vector = scaled_df.reindex(columns=self.feature_names, fill_value=0.0).iloc[0].to_numpy(dtype=float)
        np.nan_to_num(vector, copy=False)

        imputed_dict = imputed_df.iloc[0].to_dict() if return_imputed else None
        return vector, imputed_dict

    # ------------------------------------------------------------------
    # Preprocessing fallbacks
    # ------------------------------------------------------------------
    def _load_auxiliary_metadata(self) -> None:
        """Load metadata for auxiliary heads (radius regressor, habitability classifier)."""

        if not self.feature_names:
            logger.warning("Cannot align auxiliary models without base feature names")
            return

        radius_meta = self._load_json("radius_regressor_metadata.json")
        if radius_meta:
            requested = radius_meta.get("feature_names", [])
            self.radius_feature_names = [name for name in requested if name in self.feature_names]
            self.radius_feature_indices = [
                self.feature_names.index(name)
                for name in requested
                if name in self.feature_names
            ]
            logger.info(
                "Radius regressor feature alignment ready (%d columns)",
                len(self.radius_feature_indices),
            )

        habitability_meta = self._load_json("habitability_classifier_metadata.json")
        if habitability_meta:
            requested = habitability_meta.get("feature_names", [])
            self.habitability_feature_names = [name for name in requested if name in self.feature_names]
            self.habitability_feature_indices = [
                self.feature_names.index(name)
                for name in requested
                if name in self.feature_names
            ]
            logger.info(
                "Habitability classifier feature alignment ready (%d columns)",
                len(self.habitability_feature_indices),
            )

    def _load_fallback_preprocessing(self) -> None:
        """Derive simple imputation and scaling statistics from raw training data."""

        raw_candidates = [
            self.data_dir / "X_train_raw.csv",
            self.data_dir / "processed" / "X_train_raw.csv",
            Path(__file__).resolve().parents[2] / "backend" / "data" / "processed" / "X_train_raw.csv",
        ]

        raw_path = next((path for path in raw_candidates if path.exists()), None)
        if raw_path is None:
            logger.warning("Fallback preprocessing unavailable; %s not found", raw_candidates[0])
            return

        try:
            df = pd.read_csv(raw_path)
            numeric_df = df.select_dtypes(include=[np.number])
            if numeric_df.empty:
                logger.warning("Raw training data at %s does not contain numeric features", raw_path)
                return

            medians = numeric_df.median().fillna(0.0)
            means = numeric_df.mean().fillna(0.0)
            stds = numeric_df.std().replace({0.0: 1.0}).fillna(1.0)

            self._feature_medians = medians.to_dict()
            self._feature_means = means.to_dict()
            self._feature_stds = stds.to_dict()

            logger.info("Initialized fallback preprocessing statistics from %s", raw_path)
        except Exception as exc:
            logger.error("Failed to derive preprocessing fallback from %s: %s", raw_path, exc)

    # ------------------------------------------------------------------
    # Explanations
    # ------------------------------------------------------------------
    def generate_shap_explanation(self, features: Dict, prediction_prob: Optional[float] = None) -> Dict:
        """Generate SHAP-style feature attributions using XGBoost contribs."""

        if self.xgboost_model is None or xgb is None:
            logger.warning("Cannot compute SHAP explanation: model or xgboost missing")
            return {
                "base_value": None,
                "features": [],
                "top_3_reasons": ["Explanation unavailable"],
            }

        vector, imputed = self._prepare_features(features, return_imputed=True)
        if self.feature_names and len(vector) != len(self.feature_names):
            raise ValueError("Feature vector length mismatch for explanation")

        booster = self.xgboost_model.get_booster()
        dmatrix = xgb.DMatrix(vector.reshape(1, -1), feature_names=self.feature_names)
        contribs = booster.predict(dmatrix, pred_contribs=True)[0]

        base_value = float(contribs[-1])
        shap_values = contribs[:-1]
        prediction_margin = float(base_value + np.sum(shap_values))
        xgb_probability = 1.0 / (1.0 + np.exp(-prediction_margin))

        # Sort features by absolute contribution magnitude
        ordered_indices = np.argsort(np.abs(shap_values))[::-1]
        shap_features = []
        for idx in ordered_indices:
            name = self.feature_names[idx] if self.feature_names else f"feature_{idx}"
            shap_value = self._sanitize_float(float(shap_values[idx]), is_probability=False)
            impact = "pushes_false_positive" if shap_value >= 0 else "pushes_confirmed"
            raw_value = self._sanitize_float(float(imputed.get(name, 0.0)), is_probability=False) if imputed else 0.0
            shap_features.append(
                {
                    "name": name,
                    "value": raw_value,
                    "shap_value": shap_value,
                    "impact": impact,
                    "abs_shap": abs(shap_value),
                }
            )

        top_reasons = []
        for entry in shap_features[:3]:
            direction = "increases" if entry["shap_value"] >= 0 else "reduces"
            top_reasons.append(
                f"{entry['name']} ({entry['value']:.3f}) {direction} false-positive odds by "
                f"{abs(entry['shap_value']):.3f}"
            )

        return {
            "base_value": self._sanitize_float(base_value, is_probability=False),
            "prediction_margin": self._sanitize_float(prediction_margin, is_probability=False),
            "prediction_probability": self._sanitize_float(xgb_probability),
            "features": shap_features,
            "top_3_reasons": top_reasons,
        }

    # ------------------------------------------------------------------
    # Fallbacks & helpers
    # ------------------------------------------------------------------
    def _sanitize_float(self, value: float, is_probability: bool = True) -> float:
        """Sanitize float values to ensure JSON compliance."""
        if np.isnan(value) or np.isinf(value):
            logger.warning(f"Sanitizing invalid float value: {value}")
            return 0.5 if is_probability else 0.0
        if is_probability:
            return float(np.clip(value, 0.0, 1.0))
        return float(value)

    def _fallback_prediction(self, features: Dict) -> Dict:
        logger.warning("Using heuristic fallback – model artifacts missing")
        score = 0.5
        if features.get("koi_fpflag_ss", 0) == 1:
            score += 0.3
        if features.get("koi_fpflag_nt", 0) == 1:
            score += 0.2
        if features.get("koi_model_snr", 0) and features.get("koi_model_snr", 0) > 10:
            score -= 0.1
        score = float(np.clip(score, 0.05, 0.95))

        prediction = "FALSE POSITIVE" if score >= 0.5 else "CONFIRMED"
        confidence_level = self._confidence_level(score)
        risk = self._risk_level(score)

        return {
            "prediction": prediction,
            "confidence": self._sanitize_float(score),
            "confidence_level": confidence_level,
            "xgb_prob": self._sanitize_float(score),
            "cnn_prob": None,
            "ensemble_prob": self._sanitize_float(score),
            "risk_assessment": risk,
        }

    @staticmethod
    def _confidence_level(probability: float) -> str:
        if probability >= 0.85 or probability <= 0.15:
            return "HIGH"
        if probability >= 0.65 or probability <= 0.35:
            return "MEDIUM"
        return "LOW"

    @staticmethod
    def _risk_level(probability: float) -> str:
        if probability >= 0.8:
            return "HIGH"
        if probability >= 0.6:
            return "MEDIUM"
        return "LOW"


# Global singleton instance
model_service = ModelService()
