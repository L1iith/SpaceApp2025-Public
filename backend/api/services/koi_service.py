import pandas as pd
import numpy as np
from typing import Dict, Optional, List
import logging
import os
from pathlib import Path

logger = logging.getLogger(__name__)

class KOIDataService:
    """
    Service for loading and querying real KOI data from CSV files
    """
    
    def __init__(self, data_file_path: str = None):
        dataset_name = os.getenv("KOI_DATA_FILENAME", "cumulative_2025.10.03_04.35.46.csv")

        if data_file_path is not None:
            self.data_file_path = Path(data_file_path)
        else:
            env_path = os.getenv("KOI_DATA_PATH")
            candidates: List[Path] = []

            if env_path:
                candidates.append(Path(env_path))

            repo_root = Path(__file__).resolve().parents[2]
            candidates.extend(
                [
                    repo_root / dataset_name,
                    repo_root.parent / dataset_name,
                    Path.cwd() / dataset_name,
                    repo_root / "data" / dataset_name,
                    Path(os.getenv("DATA_PATH", repo_root / "data")) / dataset_name,
                    Path("/app/data") / dataset_name,
                ]
            )

            resolved_path = next((path for path in candidates if path.exists()), None)

            if resolved_path is None:
                logger.warning("No KOI data file found; checked: %s", ", ".join(str(c) for c in candidates))
                resolved_path = candidates[0]

            self.data_file_path = resolved_path

        self._data = None
        self._load_data()
    
    def _load_data(self):
        """Load KOI data from CSV file"""
        try:
            logger.info(f"Loading KOI data from {self.data_file_path}")

            if not self.data_file_path.exists():
                logger.warning(f"Data file not found: {self.data_file_path}")
                logger.info("Creating empty data structure - KOI service will return None for all queries")
                self._data = pd.DataFrame()
                return

            # Load CSV with comment lines
            self._data = pd.read_csv(self.data_file_path, comment='#')
            logger.info(f"Loaded {len(self._data)} KOI records")
            
            # Create KOI ID mapping for faster lookups
            self._data['koi_id'] = self._data['kepoi_name'].str.replace('K', 'K').str.replace('OI', 'OI')
            
        except Exception as e:
            logger.error(f"Error loading KOI data: {e}")
            logger.info("Creating empty data structure - KOI service will return None for all queries")
            self._data = pd.DataFrame()
    
    def get_koi_by_id(self, koi_id: str) -> Optional[Dict]:
        """
        Get KOI data by ID
        """
        try:
            if self._data is None:
                self._load_data()
            
            # Check if data is empty
            if self._data.empty:
                logger.warning("KOI database is empty - no data file loaded")
                return None
            
            # Search for the KOI ID
            koi_record = self._data[self._data['kepoi_name'] == koi_id]
            
            if koi_record.empty:
                logger.warning(f"KOI {koi_id} not found in database")
                return None
            
            # Get the first match
            record = koi_record.iloc[0]
            
            # Convert to dictionary with proper feature mapping
            koi_data = {
                'koi_id': str(record['kepoi_name']),
                'koi_period': float(record.get('koi_period', 0)) if pd.notna(record.get('koi_period')) else None,
                'koi_depth': float(record.get('koi_depth', 0)) if pd.notna(record.get('koi_depth')) else None,
                'koi_duration': float(record.get('koi_duration', 0)) if pd.notna(record.get('koi_duration')) else None,
                'koi_ingress': float(record.get('koi_ingress', 0)) if pd.notna(record.get('koi_ingress')) else None,
                'koi_impact': float(record.get('koi_impact', 0)) if pd.notna(record.get('koi_impact')) else None,
                'koi_epoch': float(record.get('koi_epoch', 0)) if pd.notna(record.get('koi_epoch')) else None,
                'koi_eccen': float(record.get('koi_eccen', 0)) if pd.notna(record.get('koi_eccen')) else None,
                'koi_model_snr': float(record.get('koi_model_snr', 0)) if pd.notna(record.get('koi_model_snr')) else None,
                'koi_fpflag_nt': int(record.get('koi_fpflag_nt', 0)) if pd.notna(record.get('koi_fpflag_nt')) else None,
                'koi_fpflag_ss': int(record.get('koi_fpflag_ss', 0)) if pd.notna(record.get('koi_fpflag_ss')) else None,
                'koi_fpflag_co': int(record.get('koi_fpflag_co', 0)) if pd.notna(record.get('koi_fpflag_co')) else None,
                'koi_fpflag_ec': int(record.get('koi_fpflag_ec', 0)) if pd.notna(record.get('koi_fpflag_ec')) else None,
                'koi_max_mult_ev': float(record.get('koi_max_mult_ev', 0)) if pd.notna(record.get('koi_max_mult_ev')) else None,
                'koi_chisq': float(record.get('koi_chisq', 0)) if pd.notna(record.get('koi_chisq')) else None,
                'koi_slogg': float(record.get('koi_slogg', 0)) if pd.notna(record.get('koi_slogg')) else None,
                'koi_srad': float(record.get('koi_srad', 0)) if pd.notna(record.get('koi_srad')) else None,
                'koi_smass': float(record.get('koi_smass', 0)) if pd.notna(record.get('koi_smass')) else None,
                'koi_stemp': float(record.get('koi_stemp', 0)) if pd.notna(record.get('koi_stemp')) else None,
                'koi_prad': float(record.get('koi_prad', 0)) if pd.notna(record.get('koi_prad')) else None,
                'koi_sma': float(record.get('koi_sma', 0)) if pd.notna(record.get('koi_sma')) else None,
                'koi_teq': float(record.get('koi_teq', 0)) if pd.notna(record.get('koi_teq')) else None,
                'koi_insol': float(record.get('koi_insol', 0)) if pd.notna(record.get('koi_insol')) else None,
                'koi_disposition': str(record.get('koi_disposition', '')) if pd.notna(record.get('koi_disposition')) else None,
                'kepid': int(record.get('kepid', 0)) if pd.notna(record.get('kepid')) else None
            }
            
            # Remove None values
            koi_data = {k: v for k, v in koi_data.items() if v is not None}
            
            logger.info(f"Found KOI {koi_id} with {len(koi_data)} features")
            return koi_data
            
        except Exception as e:
            logger.error(f"Error retrieving KOI {koi_id}: {e}")
            return None
    
    def search_kois(self, limit: int = 10, disposition: str = None) -> List[Dict]:
        """
        Search for KOIs with optional filters
        """
        try:
            if self._data is None:
                self._load_data()
            
            # Apply filters
            filtered_data = self._data.copy()
            
            if disposition:
                filtered_data = filtered_data[filtered_data['koi_disposition'] == disposition]
            
            # Limit results
            filtered_data = filtered_data.head(limit)
            
            results = []
            for _, record in filtered_data.iterrows():
                koi_data = {
                    'koi_id': str(record['kepoi_name']),
                    'koi_period': float(record.get('koi_period', 0)) if pd.notna(record.get('koi_period')) else None,
                    'koi_depth': float(record.get('koi_depth', 0)) if pd.notna(record.get('koi_depth')) else None,
                    'koi_disposition': str(record.get('koi_disposition', '')) if pd.notna(record.get('koi_disposition')) else None,
                    'kepid': int(record.get('kepid', 0)) if pd.notna(record.get('kepid')) else None
                }
                # Remove None values
                koi_data = {k: v for k, v in koi_data.items() if v is not None}
                results.append(koi_data)
            
            return results
            
        except Exception as e:
            logger.error(f"Error searching KOIs: {e}")
            return []
    
    def get_statistics(self) -> Dict:
        """
        Get database statistics
        """
        try:
            if self._data is None:
                self._load_data()
            
            stats = {
                'total_kois': len(self._data),
                'confirmed_planets': len(self._data[self._data['koi_disposition'] == 'CONFIRMED']),
                'false_positives': len(self._data[self._data['koi_disposition'] == 'FALSE POSITIVE']),
                'candidate_planets': len(self._data[self._data['koi_disposition'] == 'CANDIDATE']),
                'columns': list(self._data.columns)
            }
            
            return stats
            
        except Exception as e:
            logger.error(f"Error getting statistics: {e}")
            return {}

# Global instance
koi_service = KOIDataService()
