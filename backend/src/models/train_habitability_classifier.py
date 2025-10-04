import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.metrics import accuracy_score, precision_score, recall_score, roc_auc_score, confusion_matrix
import pickle
import json
import logging
import os
from pathlib import Path
from typing import Dict, Tuple

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class HabitabilityClassifier:
    """
    XGBoost classifier for predicting planetary habitability based on derived criteria
    """
    
    def __init__(self):
        self.model = None
        self.feature_names = []
        self.best_params = {
            'max_depth': 6,
            'learning_rate': 0.08,
            'n_estimators': 250,
            'subsample': 0.85,
            'colsample_bytree': 0.8,
            'min_child_weight': 2,
            'gamma': 0.1,
            'scale_pos_weight': 2.0,  # Adjust for habitable zone rarity
            'objective': 'binary:logistic',
            'eval_metric': 'auc',
            'random_state': 42
        }
        
        # Habitability criteria thresholds
        self.habitable_temp_range = (200, 350)  # Kelvin
        self.habitable_insolation_range = (0.25, 2.0)  # Earth flux units
        self.max_rocky_radius = 2.0  # Earth radii
    
        self.feature_indices: Dict[int, str] = {}

    def derive_habitability_labels(self, df: pd.DataFrame) -> np.ndarray:
        """
        Derive binary habitability labels from KOI data
        
        Habitable = 1 if:
        - Equilibrium temperature in 200-350K range
        - Insolation flux in 0.25-2.0 Earth flux range  
        - Planetary radius ≤ 2.0 Earth radii (rocky/terrestrial)
        """
        logger.info("Deriving habitability labels from KOI data")
        
        # Temperature criterion
        temp_habitable = (
            (df['koi_teq'] >= self.habitable_temp_range[0]) &
            (df['koi_teq'] <= self.habitable_temp_range[1])
        )
        
        # Insolation criterion (if available)
        insolation_habitable = True  # Default if not available
        if 'koi_insol' in df.columns:
            insolation_habitable = (
                (df['koi_insol'] >= self.habitable_insolation_range[0]) &
                (df['koi_insol'] <= self.habitable_insolation_range[1])
            )
        else:
            # Derive from stellar flux and orbital distance if needed
            logger.warning("koi_insol not available, using temperature only")
        
        # Radius criterion (rocky planets)
        radius_habitable = df['koi_prad'] <= self.max_rocky_radius
        
        # Combined habitability
        if isinstance(insolation_habitable, bool):
            habitable = temp_habitable & radius_habitable
        else:
            habitable = temp_habitable & insolation_habitable & radius_habitable
        
        # Only consider confirmed planets for habitability
        confirmed_mask = df.get('koi_disposition', 'CONFIRMED') == 'CONFIRMED'
        final_habitable = habitable & confirmed_mask
        
        labels = final_habitable.astype(int)
        
        logger.info(f"Habitability distribution: {np.bincount(labels)}")
        logger.info(f"Habitable percentage: {np.mean(labels) * 100:.2f}%")

        return labels

    def load_data(self, data_dir: Path) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """Load preprocessed data for habitability classification"""
        if not (data_dir / "X_train.npy").exists() and (data_dir / "processed").exists():
            data_dir = data_dir / "processed"
        logger.info(f"Loading data from {data_dir}")

        X_train = np.load(data_dir / "X_train.npy")
        X_val = np.load(data_dir / "X_val.npy")
        X_test = np.load(data_dir / "X_test.npy")

        # Load raw data to derive habitability labels
        train_df = pd.read_csv(data_dir / "X_train_raw.csv")
        val_df = pd.read_csv(data_dir / "X_val_raw.csv")
        test_df = pd.read_csv(data_dir / "X_test_raw.csv")
        
        # Derive habitability labels
        y_train = self.derive_habitability_labels(train_df)
        y_val = self.derive_habitability_labels(val_df)
        y_test = self.derive_habitability_labels(test_df)
        
        # Filter out rows with missing critical data
        def valid_mask(df: pd.DataFrame) -> pd.Series:
            return (
                df['koi_teq'].notna() &
                df['koi_prad'].notna() &
                (df['koi_prad'] > 0) &
                (df['koi_prad'] <= self.max_rocky_radius * 2)
            )

        train_mask = valid_mask(train_df)
        val_mask = valid_mask(val_df)
        test_mask = valid_mask(test_df)
        
        X_train = X_train[train_mask.values]
        X_val = X_val[val_mask.values]
        X_test = X_test[test_mask.values]
        y_train = y_train[train_mask.values]
        y_val = y_val[val_mask.values]
        y_test = y_test[test_mask.values]

        if self.feature_indices:
            cols = list(self.feature_indices.keys())
            X_train = X_train[:, cols]
            X_val = X_val[:, cols]
            X_test = X_test[:, cols]

        logger.info(f"Habitability data: Train {len(y_train)}, Val {len(y_val)}, Test {len(y_test)}")

        return X_train, X_val, X_test, y_train, y_val, y_test

    def load_feature_names(self, metadata_path: Path):
        """Load feature names optimized for habitability prediction"""
        with open(metadata_path, 'r') as f:
            metadata = json.load(f)
        
        # Features relevant for habitability assessment
        habitability_features = [
            'koi_stemp',           # Stellar effective temperature [K]
            'koi_srad',            # Stellar radius [Solar radii]
            'koi_smass',           # Stellar mass [Solar mass]
            'koi_period',          # Orbital period [days]
            'koi_depth',           # Transit depth [ppm]
            'koi_duration',        # Transit duration [hrs]
            'koi_prad',            # Planetary radius [Earth radii]
            'koi_teq',             # Equilibrium temperature [K]
            'koi_impact',          # Impact parameter
            'planet_star_radius_ratio',  # Derived ratio
            'stellar_density',     # Derived stellar density
            'duration_period_ratio', # Derived ratio
            'koi_model_snr'        # Signal quality
        ]
        
        # Filter to available features
        available = metadata.get('feature_names', [])
        self.feature_names = [f for f in habitability_features if f in available]
        self.feature_indices = {available.index(f): f for f in self.feature_names}
        logger.info(f"Using {len(self.feature_names)} features for habitability prediction")
    
    def train(self, X_train: np.ndarray, X_val: np.ndarray, y_train: np.ndarray, y_val: np.ndarray):
        """Train the habitability classifier"""
        logger.info("Training habitability classifier")
        
        # Handle class imbalance
        positives = np.sum(y_train == 1)
        pos_weight = np.sum(y_train == 0) / positives if positives > 0 else 1.0
        self.best_params['scale_pos_weight'] = pos_weight
        
        # Combine train and validation for final training
        X_combined = np.vstack([X_train, X_val])
        y_combined = np.hstack([y_train, y_val])
        
        # Train model
        self.model = xgb.XGBClassifier(**self.best_params)
        self.model.fit(X_combined, y_combined)
        
        logger.info("Habitability classifier training completed")
    
    def evaluate(self, X_test: np.ndarray, y_test: np.ndarray) -> Dict:
        """Evaluate the habitability classifier"""
        logger.info("Evaluating habitability classifier")
        
        predictions = self.model.predict(X_test)
        probabilities = self.model.predict_proba(X_test)[:, 1]
        
        metrics = {
            'accuracy': float(accuracy_score(y_test, predictions)),
            'precision': float(precision_score(y_test, predictions, zero_division=0)),
            'recall': float(recall_score(y_test, predictions, zero_division=0)),
            'roc_auc': float(roc_auc_score(y_test, probabilities)),
            'confusion_matrix': confusion_matrix(y_test, predictions).tolist(),
            'class_distribution': np.bincount(y_test).tolist(),
            'habitable_percentage': float(np.mean(y_test) * 100)
        }
        
        logger.info(f"Habitability Classification Metrics:")
        logger.info(f"Accuracy: {metrics['accuracy']:.4f}")
        logger.info(f"Precision: {metrics['precision']:.4f}")
        logger.info(f"Recall: {metrics['recall']:.4f}")
        logger.info(f"ROC-AUC: {metrics['roc_auc']:.4f}")
        logger.info(f"Habitable planets in test: {metrics['habitable_percentage']:.2f}%")
        
        return metrics
    
    def save_model(self, model_dir: Path):
        """Save the trained habitability classifier"""
        model_dir.mkdir(parents=True, exist_ok=True)
        
        # Save model
        model_path = model_dir / 'habitability_classifier.pkl'
        with open(model_path, 'wb') as f:
            pickle.dump(self.model, f)

        logger.info(f"Habitability classifier saved to {model_path}")


def main():
    """Main training pipeline for habitability classification"""
    
    # Paths
    repo_root = Path(__file__).resolve().parents[2]
    data_dir = Path(os.getenv("DATA_PATH", repo_root / 'data' / 'processed'))
    models_dir = Path(os.getenv("MODEL_PATH", repo_root / 'models'))
    metadata_path = models_dir / 'model_metadata.json'
    
    # Initialize trainer
    trainer = HabitabilityClassifier()
    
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
    habitability_metadata = {
        'model_type': 'XGBoostClassifier',
        'target': 'habitability_binary',
        'version': '1.0.0',
        'feature_names': trainer.feature_names,
        'hyperparameters': trainer.best_params,
        'performance_metrics': metrics,
        'habitability_criteria': {
            'temperature_range_k': trainer.habitable_temp_range,
            'insolation_range_earth_flux': trainer.habitable_insolation_range,
            'max_rocky_radius_earth_radii': trainer.max_rocky_radius
        },
        'n_features': len(trainer.feature_names),
        'training_date': pd.Timestamp.now().isoformat()
    }
    
    metadata_path = models_dir / 'habitability_classifier_metadata.json'
    with open(metadata_path, 'w') as f:
        json.dump(habitability_metadata, f, indent=2)
    
    logger.info(f"Habitability classifier metadata saved to {metadata_path}")
    print("Habitability classification training completed!")


if __name__ == "__main__":
    main()
