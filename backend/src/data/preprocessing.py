import pandas as pd
import numpy as np
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
from sklearn.impute import SimpleImputer
import pickle
import json
import logging
from typing import Tuple, Dict, List
import os
from pathlib import Path

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class KOIDataPreprocessor:
    """
    Preprocessor for KOI (Kepler Objects of Interest) data
    Handles cleaning, feature engineering, and train/test splits
    """
    
    def __init__(self):
        self.scaler = StandardScaler()
        self.imputer = SimpleImputer(strategy='median')
        self.feature_names = []
        self.target_mapping = {'CONFIRMED': 0, 'FALSE POSITIVE': 1}
        
    def load_data(self, filepath: str) -> pd.DataFrame:
        """Load KOI data from CSV file"""
        logger.info(f"Loading data from {filepath}")
        
        df = pd.read_csv(filepath, comment='#')
        logger.info(f"Loaded {len(df)} rows with {len(df.columns)} columns")
        
        return df
    
    def filter_data(self, df: pd.DataFrame) -> pd.DataFrame:
        """Filter data to include only CONFIRMED and FALSE POSITIVE dispositions"""
        logger.info("Filtering data for CONFIRMED and FALSE POSITIVE dispositions")
        
        # Filter for binary classification
        filtered_df = df[df['koi_disposition'].isin(['CONFIRMED', 'FALSE POSITIVE'])].copy()
        
        logger.info(f"Filtered to {len(filtered_df)} rows")
        logger.info(f"Distribution: {filtered_df['koi_disposition'].value_counts()}")
        
        return filtered_df
    
    def select_features(self, df: pd.DataFrame) -> pd.DataFrame:
        """Select relevant features for modeling"""
        
        # Define feature groups as per specification
        fp_flags = [
            'koi_fpflag_nt',    # Not transit-like
            'koi_fpflag_ss',    # Stellar eclipse
            'koi_fpflag_co',    # Centroid offset
            'koi_fpflag_ec'     # Ephemeris match
        ]
        
        transit_properties = [
            'koi_period',       # Period
            'koi_depth',        # Depth
            'koi_duration',     # Duration
            'koi_ingress',      # Ingress
            'koi_impact',       # Impact parameter
            'koi_epoch',        # Epoch
            'koi_eccen'         # Eccentricity
        ]
        
        signal_quality = [
            'koi_model_snr',    # Signal-to-noise ratio
            'koi_max_mult_ev',  # Max multiple event stat
            'koi_chisq'         # Chi-square
        ]
        
        stellar_parameters = [
            'koi_stemp',        # Temperature
            'koi_slogg',        # Surface gravity
            'koi_srad',         # Radius
            'koi_smass'         # Mass
        ]
        
        planet_properties = [
            'koi_prad',         # Planet radius
            'koi_sma',          # Semi-major axis
            'koi_teq',          # Equilibrium temperature
            'koi_insol'         # Insolation flux
        ]
        
        # Combine all feature groups
        selected_features = (fp_flags + transit_properties + signal_quality + 
                           stellar_parameters + planet_properties)
        
        # Add target variable
        selected_features.append('koi_disposition')
        
        # Filter to only include features that exist in the dataframe
        available_features = [f for f in selected_features if f in df.columns]
        missing_features = [f for f in selected_features if f not in df.columns]
        
        if missing_features:
            logger.warning(f"Missing features: {missing_features}")
        
        logger.info(f"Selected {len(available_features)-1} features for modeling")
        
        return df[available_features].copy()
    
    def engineer_features(self, df: pd.DataFrame) -> pd.DataFrame:
        """Create derived features"""
        logger.info("Engineering additional features")
        
        df_eng = df.copy()
        
        # Duration/period ratio
        if 'koi_duration' in df.columns and 'koi_period' in df.columns:
            df_eng['duration_period_ratio'] = df_eng['koi_duration'] / (df_eng['koi_period'] * 24)
        
        # Depth consistency checks
        if 'koi_depth' in df.columns:
            df_eng['log_depth'] = np.log10(df_eng['koi_depth'].clip(lower=1))
        
        # Stellar density (approximate)
        if all(col in df.columns for col in ['koi_smass', 'koi_srad']):
            df_eng['stellar_density'] = df_eng['koi_smass'] / (df_eng['koi_srad'] ** 3)
        
        # Planet-star radius ratio
        if 'koi_prad' in df.columns and 'koi_srad' in df.columns:
            df_eng['planet_star_radius_ratio'] = df_eng['koi_prad'] / df_eng['koi_srad']
        
        # Insolation relative to Earth
        if 'koi_insol' in df.columns:
            df_eng['insol_earth_ratio'] = df_eng['koi_insol'] / 1361  # Earth's insolation
        
        logger.info(f"Engineered features. New shape: {df_eng.shape}")
        
        return df_eng
    
    def handle_missing_values(self, df: pd.DataFrame) -> pd.DataFrame:
        """Handle missing values with imputation and indicator features"""
        logger.info("Handling missing values")
        
        df_imputed = df.copy()
        
        # Separate target from features
        target_col = 'koi_disposition'
        feature_cols = [col for col in df.columns if col != target_col]
        
        # Create missing indicators for features with >10% missing
        for col in feature_cols:
            missing_pct = df[col].isnull().mean()
            if missing_pct > 0.1:
                df_imputed[f'{col}_missing'] = df[col].isnull().astype(int)
                logger.info(f"Created missing indicator for {col} ({missing_pct:.1%} missing)")
        
        # Impute numeric features
        numeric_cols = df_imputed.select_dtypes(include=[np.number]).columns.tolist()
        if target_col in numeric_cols:
            numeric_cols.remove(target_col)
        
        # Remove columns that are completely missing
        numeric_cols_with_data = [col for col in numeric_cols if not df_imputed[col].isnull().all()]
        
        if numeric_cols_with_data:
            imputed_data = self.imputer.fit_transform(df_imputed[numeric_cols_with_data])
            df_imputed[numeric_cols_with_data] = imputed_data
        
        logger.info(f"Imputation complete. Final shape: {df_imputed.shape}")
        
        return df_imputed
    
    def prepare_target(self, df: pd.DataFrame) -> Tuple[pd.DataFrame, pd.Series]:
        """Prepare features and target variables"""
        
        # Encode target
        y = df['koi_disposition'].map(self.target_mapping)
        
        # Remove target from features
        X = df.drop('koi_disposition', axis=1)
        
        # Store feature names
        self.feature_names = X.columns.tolist()
        
        logger.info(f"Target distribution: {y.value_counts()}")
        logger.info(f"Features shape: {X.shape}")
        
        return X, y
    
    def split_data(self, X: pd.DataFrame, y: pd.Series, 
                   test_size: float = 0.15, val_size: float = 0.15, 
                   random_state: int = 42) -> Tuple:
        """Split data into train/validation/test sets"""
        
        # First split: train+val / test
        X_temp, X_test, y_temp, y_test = train_test_split(
            X, y, test_size=test_size, random_state=random_state, stratify=y
        )
        
        # Second split: train / val
        val_size_adjusted = val_size / (1 - test_size)
        X_train, X_val, y_train, y_val = train_test_split(
            X_temp, y_temp, test_size=val_size_adjusted, 
            random_state=random_state, stratify=y_temp
        )
        
        logger.info(f"Data split - Train: {len(X_train)}, Val: {len(X_val)}, Test: {len(X_test)}")
        
        return X_train, X_val, X_test, y_train, y_val, y_test
    
    def scale_features(self, X_train: pd.DataFrame, X_val: pd.DataFrame, 
                      X_test: pd.DataFrame) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        """Scale features using StandardScaler"""
        
        # Fit scaler on training data only
        X_train_scaled = self.scaler.fit_transform(X_train)
        X_val_scaled = self.scaler.transform(X_val)
        X_test_scaled = self.scaler.transform(X_test)
        
        logger.info("Feature scaling complete")
        
        return X_train_scaled, X_val_scaled, X_test_scaled
    
    def save_preprocessor(self, output_dir: str):
        """Save scaler and feature information"""
        os.makedirs(output_dir, exist_ok=True)
        
        # Save scaler
        with open(f"{output_dir}/scaler.pkl", 'wb') as f:
            pickle.dump(self.scaler, f)
        
        # Save imputer
        with open(f"{output_dir}/imputer.pkl", 'wb') as f:
            pickle.dump(self.imputer, f)
        
        # Save feature names and metadata
        metadata = {
            'feature_names': self.feature_names,
            'target_mapping': self.target_mapping,
            'n_features': len(self.feature_names)
        }
        
        with open(f"{output_dir}/preprocessing_metadata.json", 'w') as f:
            json.dump(metadata, f, indent=2)
        
        logger.info(f"Preprocessor saved to {output_dir}")
    
    def full_pipeline(self, input_file: str, output_dir: str) -> Dict:
        """Run the complete preprocessing pipeline"""
        logger.info("Starting full preprocessing pipeline")
        
        # Load and filter data
        df = self.load_data(input_file)
        df_filtered = self.filter_data(df)
        
        # Select features
        df_features = self.select_features(df_filtered)
        
        # Engineer features
        df_engineered = self.engineer_features(df_features)
        
        # Handle missing values
        df_clean = self.handle_missing_values(df_engineered)
        
        # Prepare features and target
        X, y = self.prepare_target(df_clean)
        
        # Split data
        X_train, X_val, X_test, y_train, y_val, y_test = self.split_data(X, y)
        
        # Scale features
        X_train_scaled, X_val_scaled, X_test_scaled = self.scale_features(X_train, X_val, X_test)
        
        # Create output directory
        os.makedirs(output_dir, exist_ok=True)
        
        # Save processed data
        np.save(f"{output_dir}/X_train.npy", X_train_scaled)
        np.save(f"{output_dir}/X_val.npy", X_val_scaled)
        np.save(f"{output_dir}/X_test.npy", X_test_scaled)
        np.save(f"{output_dir}/y_train.npy", y_train.values)
        np.save(f"{output_dir}/y_val.npy", y_val.values)
        np.save(f"{output_dir}/y_test.npy", y_test.values)
        
        # Save raw DataFrames for SHAP analysis
        X_train.to_csv(f"{output_dir}/X_train_raw.csv", index=False)
        X_val.to_csv(f"{output_dir}/X_val_raw.csv", index=False)
        X_test.to_csv(f"{output_dir}/X_test_raw.csv", index=False)
        
        # Save preprocessor
        self.save_preprocessor(output_dir)
        
        # Summary statistics
        summary = {
            'total_samples': len(df_clean),
            'n_features': len(self.feature_names),
            'train_samples': len(X_train),
            'val_samples': len(X_val),
            'test_samples': len(X_test),
            'class_distribution': {
                'confirmed': int((y == 0).sum()),
                'false_positive': int((y == 1).sum())
            },
            'feature_names': self.feature_names
        }
        
        # Save summary
        with open(f"{output_dir}/preprocessing_summary.json", 'w') as f:
            json.dump(summary, f, indent=2)
        
        logger.info("Preprocessing pipeline complete")
        logger.info(f"Summary: {summary}")
        
        return summary

def main():
    """Main function to run preprocessing"""

    repo_root = Path(__file__).resolve().parents[2]
    input_file = Path(os.getenv("KOI_DATA_PATH", repo_root / "cumulative_2025.10.03_04.35.46.csv"))
    output_dir = Path(os.getenv("DATA_PATH", repo_root / "data" / "processed"))

    if not input_file.exists():
        logger.error(f"Input file not found: {input_file}")
        return

    preprocessor = KOIDataPreprocessor()
    summary = preprocessor.full_pipeline(str(input_file), str(output_dir))

    print("Preprocessing completed successfully!")
    print(f"Processed {summary['total_samples']} samples with {summary['n_features']} features")
    print(f"Train/Val/Test split: {summary['train_samples']}/{summary['val_samples']}/{summary['test_samples']}")

if __name__ == "__main__":
    main()
