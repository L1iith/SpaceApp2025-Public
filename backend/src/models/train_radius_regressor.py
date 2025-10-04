import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.metrics import mean_squared_error, mean_absolute_error, r2_score
import pickle
import json
import logging
import os
from pathlib import Path
from typing import Dict, Tuple

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class PlanetaryRadiusRegressor:
    """
    XGBoost regressor for predicting planetary radius from transit and stellar parameters
    """
    
    def __init__(self):
        self.model = None
        self.feature_names = []
        self.best_params = {
            'max_depth': 6,
            'learning_rate': 0.1,
            'n_estimators': 200,
            'subsample': 0.8,
            'colsample_bytree': 0.9,
            'min_child_weight': 1,
            'gamma': 0.1,
            'objective': 'reg:squarederror',
            'eval_metric': 'rmse',
            'random_state': 42
        }
    
        self.feature_indices: Dict[int, str] = {}

    def load_data(self, data_dir: Path) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """Load preprocessed data for radius regression"""
        if not (data_dir / "X_train.npy").exists() and (data_dir / "processed").exists():
            data_dir = data_dir / "processed"
        logger.info(f"Loading data from {data_dir}")

        X_train = np.load(data_dir / "X_train.npy")
        X_val = np.load(data_dir / "X_val.npy")
        X_test = np.load(data_dir / "X_test.npy")

        # For radius regression, we need to load the raw data to get koi_prad values
        train_df = pd.read_csv(data_dir / "X_train_raw.csv")
        val_df = pd.read_csv(data_dir / "X_val_raw.csv")
        test_df = pd.read_csv(data_dir / "X_test_raw.csv")
        
        # Extract planetary radius targets (remove rows with missing radius)
        train_mask = train_df['koi_prad'].notna()
        val_mask = val_df['koi_prad'].notna()
        test_mask = test_df['koi_prad'].notna()
        
        y_train = train_df.loc[train_mask, 'koi_prad'].values
        y_val = val_df.loc[val_mask, 'koi_prad'].values
        y_test = test_df.loc[test_mask, 'koi_prad'].values

        # Filter X arrays to match
        X_train = X_train[train_mask.values]
        X_val = X_val[val_mask.values]
        X_test = X_test[test_mask.values]

        # Restrict to selected feature indices if defined
        if self.feature_indices:
            columns = list(self.feature_indices.keys())
            X_train = X_train[:, columns]
            X_val = X_val[:, columns]
            X_test = X_test[:, columns]

        # Remove extreme radius outliers and non-positive values
        def filter_arrays(X: np.ndarray, y: np.ndarray):
            mask = (y > 0) & (y <= 30)
            return X[mask], y[mask]

        X_train, y_train = filter_arrays(X_train, y_train)
        X_val, y_val = filter_arrays(X_val, y_val)
        X_test, y_test = filter_arrays(X_test, y_test)

        logger.info(f"Radius regression data: Train {len(y_train)}, Val {len(y_val)}, Test {len(y_test)}")

        return X_train, X_val, X_test, y_train, y_val, y_test

    def load_feature_names(self, metadata_path: Path):
        """Load feature names from model metadata"""
        with open(metadata_path, 'r') as f:
            metadata = json.load(f)

        # Use features relevant for radius prediction
        radius_features = [
            'koi_depth',           # Transit depth [ppm]
            'planet_star_radius_ratio',  # Planet-star radius ratio
            'koi_period',          # Orbital period [days]  
            'koi_duration',        # Transit duration [hrs]
            'koi_ingress',         # Ingress duration [hrs]
            'koi_impact',          # Impact parameter
            'koi_srad',            # Stellar radius [Solar radii]
            'koi_smass',           # Stellar mass [Solar mass] 
            'koi_stemp',           # Stellar effective temperature [K]
            'koi_slogg',           # Stellar surface gravity
            'koi_model_snr',       # Signal quality
            'duration_period_ratio', # Engineered ratio
            'log_depth',           # Log of transit depth
            'stellar_density'      # Engineered stellar density
        ]

        # Filter to available features
        available = metadata.get('feature_names', [])
        self.feature_names = [f for f in radius_features if f in available]
        self.feature_indices = {available.index(f): f for f in self.feature_names}
        logger.info(f"Using {len(self.feature_names)} features for radius prediction")
    
    def train(self, X_train: np.ndarray, X_val: np.ndarray, y_train: np.ndarray, y_val: np.ndarray):
        """Train the radius regression model"""
        logger.info("Training planetary radius regressor")
        
        # Combine train and validation for final training
        X_combined = np.vstack([X_train, X_val])
        y_combined = np.hstack([y_train, y_val])
        
        # Train model
        self.model = xgb.XGBRegressor(**self.best_params)
        self.model.fit(X_combined, y_combined)
        
        logger.info("Radius regressor training completed")
    
    def evaluate(self, X_test: np.ndarray, y_test: np.ndarray) -> Dict:
        """Evaluate the radius regression model"""
        logger.info("Evaluating radius regressor")
        
        predictions = self.model.predict(X_test)
        
        metrics = {
            'rmse': np.sqrt(mean_squared_error(y_test, predictions)),
            'mae': mean_absolute_error(y_test, predictions),
            'r2_score': r2_score(y_test, predictions),
            'mean_actual': float(np.mean(y_test)),
            'mean_predicted': float(np.mean(predictions)),
            'std_actual': float(np.std(y_test)),
            'std_predicted': float(np.std(predictions))
        }
        
        logger.info(f"Radius Regression Metrics:")
        logger.info(f"RMSE: {metrics['rmse']:.4f} Earth radii")
        logger.info(f"MAE: {metrics['mae']:.4f} Earth radii") 
        logger.info(f"R²: {metrics['r2_score']:.4f}")
        
        return metrics
    
    def save_model(self, model_dir: Path):
        """Save the trained radius regressor"""
        model_dir.mkdir(parents=True, exist_ok=True)

        # Save model
        model_path = model_dir / 'radius_regressor.pkl'
        with open(model_path, 'wb') as f:
            pickle.dump(self.model, f)

        logger.info(f"Radius regressor saved to {model_path}")


def main():
    """Main training pipeline for planetary radius regression"""
    
    # Paths
    repo_root = Path(__file__).resolve().parents[2]
    data_dir = Path(os.getenv("DATA_PATH", repo_root / 'data' / 'processed'))
    models_dir = Path(os.getenv("MODEL_PATH", repo_root / 'models'))
    metadata_path = models_dir / 'model_metadata.json'

    # Initialize trainer
    trainer = PlanetaryRadiusRegressor()

    # Load feature names
    trainer.load_feature_names(metadata_path)

    # Load data
    X_train, X_val, X_test, y_train, y_val, y_test = trainer.load_data(data_dir)

    # Train model
    trainer.train(X_train, X_val, y_train, y_val)
    
    # Evaluate
    metrics = trainer.evaluate(X_test, y_test)
    
    # Save model and metadata
    trainer.save_model(models_dir)

    # Save metadata
    radius_metadata = {
        'model_type': 'XGBoostRegressor',
        'target': 'planetary_radius_earth_radii',
        'version': '1.0.0',
        'feature_names': trainer.feature_names,
        'hyperparameters': trainer.best_params,
        'performance_metrics': metrics,
        'n_features': len(trainer.feature_names),
        'training_date': pd.Timestamp.now().isoformat()
    }
    
    metadata_path = models_dir / 'radius_regressor_metadata.json'
    with open(metadata_path, 'w') as f:
        json.dump(radius_metadata, f, indent=2)
    
    logger.info(f"Radius regressor metadata saved to {metadata_path}")
    print("Planetary radius regression training completed!")


if __name__ == "__main__":
    main()
