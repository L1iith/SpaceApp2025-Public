from fastapi import APIRouter, HTTPException, Query
from typing import List, Optional
import logging

from ..services.koi_service import koi_service

router = APIRouter()
logger = logging.getLogger(__name__)

@router.get("/koi/{koi_id}")
async def get_koi_data(koi_id: str):
    """
    Get real KOI data by ID
    """
    try:
        logger.info(f"Fetching KOI data for: {koi_id}")
        
        koi_data = koi_service.get_koi_by_id(koi_id)
        if koi_data is None:
            raise HTTPException(status_code=404, detail=f"KOI {koi_id} not found")
        
        return koi_data
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching KOI {koi_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to fetch KOI data: {str(e)}")

@router.get("/kois/search")
async def search_kois(
    limit: int = Query(10, ge=1, le=100),
    disposition: Optional[str] = Query(None, description="Filter by disposition (CONFIRMED, FALSE POSITIVE, CANDIDATE)")
):
    """
    Search for KOIs with optional filters
    """
    try:
        logger.info(f"Searching KOIs with limit={limit}, disposition={disposition}")
        
        results = koi_service.search_kois(limit=limit, disposition=disposition)
        
        return {
            "results": results,
            "count": len(results),
            "limit": limit,
            "disposition": disposition
        }
        
    except Exception as e:
        logger.error(f"Error searching KOIs: {e}")
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")

@router.get("/kois/stats")
async def get_koi_statistics():
    """
    Get database statistics
    """
    try:
        logger.info("Fetching KOI statistics")
        
        stats = koi_service.get_statistics()
        
        return stats
        
    except Exception as e:
        logger.error(f"Error fetching statistics: {e}")
        raise HTTPException(status_code=500, detail=f"Statistics fetch failed: {str(e)}")
