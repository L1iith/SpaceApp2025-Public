from fastapi import APIRouter, HTTPException
from typing import Any, Dict, List
import logging
import base64
import io

import matplotlib.pyplot as plt
import numpy as np

from ..models import SHAPExplanation, SHAPFeature
from ..services.koi_service import koi_service
from ..services.model_service import model_service

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/explain/{koi_id}")
async def explain_prediction(koi_id: str) -> Dict[str, Any]:
    """Return SHAP-based explanation for a KOI prediction."""

    koi_data = koi_service.get_koi_by_id(koi_id)
    if koi_data is None:
        raise HTTPException(status_code=404, detail=f"KOI {koi_id} not found")

    prediction = model_service.predict_single(koi_data)
    shap_payload = model_service.generate_shap_explanation(
        koi_data, prediction_prob=prediction.get("ensemble_prob")
    )

    shap_features_raw = shap_payload.get("features", [])
    if not shap_features_raw:
        raise HTTPException(status_code=503, detail="SHAP explanation unavailable")

    shap_features: List[SHAPFeature] = [
        SHAPFeature(
            name=feature["name"],
            value=float(feature.get("value", 0.0)),
            shap_value=float(feature.get("shap_value", 0.0)),
            impact=feature.get("impact", "unknown"),
        )
        for feature in shap_features_raw[:10]
    ]

    explanation = SHAPExplanation(
        base_value=float(shap_payload.get("base_value", 0.0) or 0.0),
        features=shap_features,
        top_3_reasons=shap_payload.get("top_3_reasons", []),
    )

    force_plot = _generate_force_plot(koi_id, shap_features_raw)
    waterfall_plot = _generate_waterfall_plot(
        koi_id,
        shap_payload.get("base_value"),
        shap_features_raw,
        shap_payload.get("prediction_margin"),
    )

    interpretation_summary = (
        f"Ensemble confidence {prediction['confidence']:.2%} points to "
        f"{prediction['prediction']} for {koi_id}."
    )

    return {
        "koi_id": koi_id,
        "prediction": prediction,
        "shap_explanation": explanation,
        "force_plot_url": force_plot["image_url"],
        "waterfall_plot_url": waterfall_plot["image_url"],
        "feature_importance": shap_features,
        "interpretation": {
            "summary": interpretation_summary,
            "confidence_factors": shap_payload.get("top_3_reasons", []),
            "recommendations": [
                "Validate transit depth with follow-up photometry",
                "Cross-check centroid diagnostics for contamination",
                "Review additional KOI vetting flags where available",
            ],
        },
    }


def _generate_force_plot(koi_id: str, shap_features: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not shap_features:
        return {"image_url": None, "plot_type": "force_plot"}

    top_features = shap_features[:10]
    names = [entry["name"] for entry in top_features]
    values = [float(entry.get("shap_value", 0.0)) for entry in top_features]
    colors = ["#d62728" if val >= 0 else "#1f77b4" for val in values]

    fig, ax = plt.subplots(figsize=(10, 5))
    y_pos = np.arange(len(names))
    bars = ax.barh(y_pos, values, color=colors, alpha=0.75)
    ax.set_yticks(y_pos)
    ax.set_yticklabels(names)
    ax.set_xlabel("SHAP value (log-odds contribution)")
    ax.set_title(f"Top feature contributions for {koi_id}")
    ax.axvline(0, color="black", linewidth=0.8)

    for bar, value in zip(bars, values):
        ax.text(
            value + (0.01 if value >= 0 else -0.01),
            bar.get_y() + bar.get_height() / 2,
            f"{value:.3f}",
            va="center",
            ha="left" if value >= 0 else "right",
        )

    plt.tight_layout()
    buffer = io.BytesIO()
    plt.savefig(buffer, format="png", dpi=150, bbox_inches="tight")
    plt.close(fig)
    buffer.seek(0)
    image_base64 = base64.b64encode(buffer.read()).decode()
    return {"image_url": f"data:image/png;base64,{image_base64}", "plot_type": "force_plot"}


def _generate_waterfall_plot(
    koi_id: str,
    base_value: Any,
    shap_features: List[Dict[str, Any]],
    final_margin: Any,
) -> Dict[str, Any]:
    if base_value is None or final_margin is None or not shap_features:
        return {"image_url": None, "plot_type": "waterfall_plot"}

    top_features = shap_features[:6]
    contributions = [float(entry.get("shap_value", 0.0)) for entry in top_features]
    labels = [entry["name"] for entry in top_features]

    fig, ax = plt.subplots(figsize=(11, 5))
    current = float(base_value)
    ax.bar(0, current, color="#aaaaaa", label="Base value")

    for idx, (label, contrib) in enumerate(zip(labels, contributions), start=1):
        color = "#d62728" if contrib >= 0 else "#1f77b4"
        ax.bar(idx, contrib, bottom=current, color=color)
        ax.text(idx, current + contrib / 2, f"{contrib:.3f}", ha="center", va="center", color="white")
        current += contrib
        ax.text(idx, current, label, rotation=45, ha="right", va="bottom")

    ax.bar(len(labels) + 1, current, color="#2ca02c", label="Final margin")
    prob = 1.0 / (1.0 + np.exp(-current))
    ax.set_xticks([])
    ax.set_ylabel("Log-odds contribution")
    ax.set_title(
        f"Waterfall plot for {koi_id} (final probability {prob:.2%})"
    )
    ax.legend(loc="upper left")
    plt.tight_layout()

    buffer = io.BytesIO()
    plt.savefig(buffer, format="png", dpi=150, bbox_inches="tight")
    plt.close(fig)
    buffer.seek(0)
    image_base64 = base64.b64encode(buffer.read()).decode()
    return {"image_url": f"data:image/png;base64,{image_base64}", "plot_type": "waterfall_plot"}
