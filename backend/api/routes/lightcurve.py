from fastapi import APIRouter, HTTPException
from typing import List, Optional
import logging
import numpy as np
import asyncio
import base64
import io

from ..models import LightCurveData
from ..services.koi_service import koi_service

router = APIRouter()
logger = logging.getLogger(__name__)

@router.get("/lightcurve/{koi_id}", response_model=LightCurveData)
async def get_lightcurve(koi_id: str, phase_folded: bool = True):
    """
    Get light curve data for a specific KOI
    """
    try:
        logger.info(f"Fetching light curve for KOI: {koi_id}")
        
        lightcurve_data = await generate_synthetic_lightcurve(koi_id, phase_folded)
        
        return lightcurve_data
        
    except Exception as e:
        logger.error(f"Error fetching light curve for {koi_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Light curve fetch failed: {str(e)}")

async def generate_synthetic_lightcurve(koi_id: str, phase_folded: bool = True) -> LightCurveData:
    """Generate a deterministic light curve using KOI catalog parameters."""

    await asyncio.sleep(0)  # yield control for consistency with async view

    koi_data = koi_service.get_koi_by_id(koi_id) or {}

    period_days = float(koi_data.get("koi_period", 3.52))
    depth_ppm = float(koi_data.get("koi_depth", 200.0))
    duration_hours = float(koi_data.get("koi_duration", 3.5))
    impact = float(koi_data.get("koi_impact", 0.0))

    depth = max(depth_ppm, 20.0) / 1_000_000  # convert ppm to relative depth
    duration_fraction = max(duration_hours / (period_days * 24.0), 0.01)

    if phase_folded:
        phase = np.linspace(-0.5, 0.5, 2001)
        time = phase * period_days
        flux = _phase_folded_profile(phase, depth, duration_fraction, impact)
        return LightCurveData(
            time=time.tolist(),
            flux=flux.tolist(),
            phase_folded=True,
            period=period_days,
        )

    span_days = max(period_days * 6, 30.0)
    cadence_minutes = 30.0
    sample_count = int((span_days * 24 * 60) / cadence_minutes)
    time = np.linspace(0, span_days, sample_count)
    flux = _raw_profile(time, period_days, depth, duration_fraction, impact)

    return LightCurveData(
        time=time.tolist(),
        flux=flux.tolist(),
        phase_folded=False,
        period=None,
    )

@router.get("/lightcurve/{koi_id}/raw")
async def get_raw_lightcurve(koi_id: str):
    """
    Get raw (non-phase-folded) light curve data
    """
    try:
        logger.info(f"Fetching raw light curve for KOI: {koi_id}")
        
        lightcurve_data = await generate_synthetic_lightcurve(koi_id, phase_folded=False)
        
        return lightcurve_data
        
    except Exception as e:
        logger.error(f"Error fetching raw light curve for {koi_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Raw light curve fetch failed: {str(e)}")

@router.get("/lightcurve/{koi_id}/download")
async def download_lightcurve_from_mast(koi_id: str):
    """
    Download light curve from MAST archive using lightkurve
    This endpoint would be used to fetch real data in production
    """
    try:
        lightcurve = await generate_synthetic_lightcurve(koi_id, phase_folded=False)
        csv_buffer = io.StringIO()
        csv_buffer.write("time_days,relative_flux\n")
        csv_buffer.writelines(f"{t},{f}\n" for t, f in zip(lightcurve.time, lightcurve.flux))
        csv_bytes = csv_buffer.getvalue().encode()

        encoded = base64.b64encode(csv_bytes).decode()
        return {
            "status": "success",
            "message": f"Generated synthetic light curve for {koi_id}",
            "content_type": "text/csv",
            "filename": f"{koi_id}_synthetic_lightcurve.csv",
            "data_base64": encoded,
        }
        
    except Exception as e:
        logger.error(f"Error downloading light curve for {koi_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Light curve download failed: {str(e)}")

# Helper functions -----------------------------------------------------------

def _phase_folded_profile(phase: np.ndarray, depth: float, duration_fraction: float, impact: float) -> np.ndarray:
    """Create a smooth, symmetric transit profile."""

    ingress = duration_fraction / 2.0
    profile = np.ones_like(phase)

    center = np.abs(phase) <= (duration_fraction / 2.0)
    slope_region = (np.abs(phase) > (duration_fraction / 2.0)) & (np.abs(phase) <= (duration_fraction / 2.0 + ingress))

    profile[center] -= depth * (1.0 - 0.2 * impact)

    edge_distance = np.abs(phase[slope_region]) - duration_fraction / 2.0
    profile[slope_region] -= depth * (1.0 - edge_distance / ingress) * (1.0 - 0.2 * impact)

    baseline_modulation = 1.0 + 5e-4 * np.sin(2 * np.pi * phase * 5.0)
    return profile * baseline_modulation


def _raw_profile(time: np.ndarray, period: float, depth: float, duration_fraction: float, impact: float) -> np.ndarray:
    """Generate a raw time-series by tiling the transit profile across the baseline."""

    flux = np.ones_like(time)
    transit_duration_days = period * duration_fraction
    ingress = transit_duration_days / 2.0

    for transit_center in np.arange(period / 2.0, time[-1] + period, period):
        delta = np.abs(time - transit_center)
        inner = delta <= (transit_duration_days / 2.0)
        slope = (delta > (transit_duration_days / 2.0)) & (delta <= (transit_duration_days / 2.0 + ingress))
        flux[inner] -= depth * (1.0 - 0.2 * impact)
        flux[slope] -= depth * (1.0 - (delta[slope] - transit_duration_days / 2.0) / ingress) * (1.0 - 0.2 * impact)

    orbital_modulation = 1.0 + 1e-3 * np.sin(2 * np.pi * time / max(period, 1.0))
    long_trend = 1.0 + 5e-4 * np.cos(2 * np.pi * time / max(0.5 * period, 1.0))
    return flux * orbital_modulation * long_trend


# Future implementation for real lightkurve integration:
"""
import lightkurve as lk

async def fetch_real_lightcurve(koi_id: str) -> LightCurveData:
    try:
        # Extract KIC ID from KOI ID
        kic_id = extract_kic_from_koi(koi_id)
        
        # Search for light curve
        search_result = lk.search_lightcurve(
            f'KIC {kic_id}',
            mission='Kepler',
            author='Kepler'
        )
        
        if len(search_result) == 0:
            raise HTTPException(404, f"No light curve found for {koi_id}")
        
        # Download light curve
        lc_collection = search_result.download()
        lc = lc_collection.stitch()
        
        # Clean the light curve
        lc_clean = lc.remove_outliers(sigma=5)
        lc_flat = lc_clean.flatten(window_length=401)
        
        # Get period from KOI catalog
        period = get_koi_period(koi_id)
        epoch = get_koi_epoch(koi_id)
        
        # Phase fold
        lc_folded = lc_flat.fold(period=period, epoch_time=epoch)
        
        # Bin the data
        lc_binned = lc_folded.bin(time_bin_size=0.001)
        
        return LightCurveData(
            time=lc_binned.time.value.tolist(),
            flux=lc_binned.flux.value.tolist(),
            phase_folded=True,
            period=period
        )
        
    except Exception as e:
        logger.error(f"Error fetching real light curve: {e}")
        raise HTTPException(500, f"Light curve fetch failed: {str(e)}")
"""
