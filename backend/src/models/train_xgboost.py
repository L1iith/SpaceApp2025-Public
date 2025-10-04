import numpy as np
import pandas as pd
import xgboost as xgb
from sklearn.metrics import accuracy_score, precision_score, recall_score, roc_auc_score, confusion_matrix
from sklearn.model_selection import cross_val_score, StratifiedKFold
import shap
import pickle
import json
import logging
import os
from pathlib import Path
from typing import Dict, Tuple
import matplotlib.pyplot as plt
import seaborn as sns

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class XGBoostTrainer:
    """
    XGBoost model trainer with SHAP integration for exoplanet classification
    """
    
    def __init__(self):
        self.model = None
        self.shap_explainer = None
        self.feature_names = []
        self.best_params = {
            'max_depth': 8,
            'learning_rate': 0.05,
            'n_estimators': 300,
            'subsample': 0.8,
            'colsample_bytree': 0.8,
            'min_child_weight': 3,
            'gamma': 0.1,
            'scale_pos_weight': 1.3,
            'objective': 'binary:logistic',
            'eval_metric': 'auc',
            'random_state': 42
        }
    
    def load_data(self, data_dir: str) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        """Load preprocessed training data"""
        logger.info(f"Loading data from {data_dir}")
        
        X_train = np.load(f"{data_dir}/X_train.npy")
        X_val = np.load(f"{data_dir}/X_val.npy")
        X_test = np.load(f"{data_dir}/X_test.npy")
        y_train = np.load(f"{data_dir}/y_train.npy")
        y_val = np.load(f"{data_dir}/y_val.npy")
        y_test = np.load(f"{data_dir}/y_test.npy")
        
        # Load feature names
        with open(f"{data_dir}/preprocessing_metadata.json", 'r') as f:
            metadata = json.load(f)
            self.feature_names = metadata['feature_names']
        
        logger.info(f"Loaded data - Train: {X_train.shape}, Val: {X_val.shape}, Test: {X_test.shape}")
        logger.info(f"Features: {len(self.feature_names)}")
        
        return X_train, X_val, X_test, y_train, y_val, y_test
    
    def train_model(self, X_train: np.ndarray, y_train: np.ndarray, 
                   X_val: np.ndarray, y_val: np.ndarray) -> xgb.XGBClassifier:
        """Train XGBoost model with early stopping"""
        logger.info("Training XGBoost model")
        
        # Initialize model
        self.model = xgb.XGBClassifier(**self.best_params)
        
        # Train model
        self.model.fit(X_train, y_train)
        
        logger.info(f"Training completed. Estimators: {self.model.n_estimators}")
        
        return self.model
    
    def evaluate_model(self, X_test: np.ndarray, y_test: np.ndarray) -> Dict:
        """Evaluate model performance"""
        logger.info("Evaluating model performance")
        
        # Predictions
        y_pred_proba = self.model.predict_proba(X_test)[:, 1]
        y_pred = (y_pred_proba > 0.5).astype(int)
        
        # Calculate metrics
        metrics = {
            'accuracy': accuracy_score(y_test, y_pred),
            'precision': precision_score(y_test, y_pred),
            'recall': recall_score(y_test, y_pred),
            'roc_auc': roc_auc_score(y_test, y_pred_proba),
            'n_estimators': self.model.n_estimators
        }
        
        # Confusion matrix
        cm = confusion_matrix(y_test, y_pred)
        metrics['confusion_matrix'] = cm.tolist()
        
        logger.info(f"Test Results:")
        logger.info(f"  Accuracy: {metrics['accuracy']:.4f}")
        logger.info(f"  Precision: {metrics['precision']:.4f}")
        logger.info(f"  Recall: {metrics['recall']:.4f}")
        logger.info(f"  ROC-AUC: {metrics['roc_auc']:.4f}")
        
        return metrics
    
    def cross_validate(self, X_train: np.ndarray, y_train: np.ndarray, cv_folds: int = 5) -> Dict:
        """Perform cross-validation"""
        logger.info(f"Performing {cv_folds}-fold cross-validation")
        
        cv_model = xgb.XGBClassifier(**self.best_params)
        
        # Stratified K-Fold to maintain class balance
        skf = StratifiedKFold(n_splits=cv_folds, shuffle=True, random_state=42)
        
        # Cross-validation scores
        cv_scores = {
            'accuracy': cross_val_score(cv_model, X_train, y_train, cv=skf, scoring='accuracy'),
            'precision': cross_val_score(cv_model, X_train, y_train, cv=skf, scoring='precision'),
            'recall': cross_val_score(cv_model, X_train, y_train, cv=skf, scoring='recall'),
            'roc_auc': cross_val_score(cv_model, X_train, y_train, cv=skf, scoring='roc_auc')
        }
        
        # Calculate means and standard deviations
        cv_results = {}
        for metric, scores in cv_scores.items():
            cv_results[f'{metric}_mean'] = scores.mean()
            cv_results[f'{metric}_std'] = scores.std()
            logger.info(f"CV {metric}: {scores.mean():.4f} (+/- {scores.std() * 2:.4f})")
        
        return cv_results
    
    def setup_shap_explainer(self, X_train: np.ndarray):
        """Initialize SHAP explainer"""
        logger.info("Setting up SHAP explainer")
        
        # Use TreeExplainer for XGBoost
        self.shap_explainer = shap.TreeExplainer(self.model)
        
        logger.info("SHAP explainer ready")
    
    def generate_shap_values(self, X_sample: np.ndarray) -> np.ndarray:
        """Generate SHAP values for given samples"""
        if self.shap_explainer is None:
            raise ValueError("SHAP explainer not initialized. Call setup_shap_explainer first.")
        
        shap_values = self.shap_explainer.shap_values(X_sample)
        return shap_values
    
    def create_shap_visualizations(self, X_test: np.ndarray, output_dir: str, n_samples: int = 100):
        """Create SHAP visualization plots"""
        logger.info("Creating SHAP visualizations")
        
        # Generate SHAP values for subset of test data
        X_sample = X_test[:n_samples]
        shap_values = self.generate_shap_values(X_sample)
        
        # Convert to DataFrame for better visualization
        X_sample_df = pd.DataFrame(X_sample, columns=self.feature_names)
        
        # 1. Summary plot
        plt.figure(figsize=(10, 6))
        shap.summary_plot(shap_values, X_sample_df, show=False)
        plt.tight_layout()
        plt.savefig(f"{output_dir}/shap_summary_plot.png", dpi=300, bbox_inches='tight')
        plt.close()
        
        # 2. Feature importance plot
        plt.figure(figsize=(10, 6))
        shap.summary_plot(shap_values, X_sample_df, plot_type="bar", show=False)
        plt.tight_layout()
        plt.savefig(f"{output_dir}/shap_feature_importance.png", dpi=300, bbox_inches='tight')
        plt.close()
        
        # 3. Dependence plots for top features
        feature_importance = np.abs(shap_values).mean(axis=0)
        top_features_idx = np.argsort(feature_importance)[-5:]  # Top 5 features
        
        for i, feature_idx in enumerate(top_features_idx):
            plt.figure(figsize=(8, 6))
            shap.dependence_plot(
                feature_idx, shap_values, X_sample_df, 
                feature_names=self.feature_names, 
                show=False
            )
            plt.tight_layout()
            plt.savefig(f"{output_dir}/shap_dependence_{self.feature_names[feature_idx]}.png", 
                       dpi=300, bbox_inches='tight')
            plt.close()
        
        logger.info(f"SHAP visualizations saved to {output_dir}")
    
    def save_model(self, output_dir: str, metrics: Dict, cv_results: Dict):
        """Save trained model and metadata"""
        os.makedirs(output_dir, exist_ok=True)
        
        # Save model
        model_path = f"{output_dir}/xgboost_model.pkl"
        with open(model_path, 'wb') as f:
            pickle.dump(self.model, f)
        
        # Save SHAP explainer
        shap_path = f"{output_dir}/shap_explainer.pkl"
        with open(shap_path, 'wb') as f:
            pickle.dump(self.shap_explainer, f)
        
        # Save metadata
        metadata = {
            'model_type': 'XGBoost',
            'version': '1.0.0',
            'feature_names': self.feature_names,
            'hyperparameters': self.best_params,
            'performance_metrics': metrics,
            'cross_validation_results': cv_results,
            'n_features': len(self.feature_names),
            'training_date': pd.Timestamp.now().isoformat()
        }
        
        with open(f"{output_dir}/model_metadata.json", 'w') as f:
            json.dump(metadata, f, indent=2)
        
        logger.info(f"Model and metadata saved to {output_dir}")
    
    def create_performance_report(self, metrics: Dict, cv_results: Dict, output_dir: str):
        """Create detailed performance report"""
        
        # Create confusion matrix heatmap
        plt.figure(figsize=(8, 6))
        cm = np.array(metrics['confusion_matrix'])
        sns.heatmap(cm, annot=True, fmt='d', cmap='Blues', 
                   xticklabels=['Confirmed', 'False Positive'],
                   yticklabels=['Confirmed', 'False Positive'])
        plt.title('Confusion Matrix')
        plt.ylabel('True Label')
        plt.xlabel('Predicted Label')
        plt.tight_layout()
        plt.savefig(f"{output_dir}/confusion_matrix.png", dpi=300, bbox_inches='tight')
        plt.close()
        
        # Feature importance from model
        feature_importance = self.model.feature_importances_
        feature_df = pd.DataFrame({
            'feature': self.feature_names,
            'importance': feature_importance
        }).sort_values('importance', ascending=True)
        
        plt.figure(figsize=(10, 8))
        plt.barh(feature_df['feature'], feature_df['importance'])
        plt.title('XGBoost Feature Importance')
        plt.xlabel('Importance')
        plt.tight_layout()
        plt.savefig(f"{output_dir}/feature_importance.png", dpi=300, bbox_inches='tight')
        plt.close()
        
        # Save feature importance data
        feature_df.to_csv(f"{output_dir}/feature_importance.csv", index=False)
        
        logger.info(f"Performance report saved to {output_dir}")
    
    def full_training_pipeline(self, data_dir: str, output_dir: str) -> Dict:
        """Run complete training pipeline"""
        logger.info("Starting XGBoost training pipeline")
        
        # Load data
        X_train, X_val, X_test, y_train, y_val, y_test = self.load_data(data_dir)
        
        # Cross-validation
        cv_results = self.cross_validate(X_train, y_train)
        
        # Train model
        self.train_model(X_train, y_train, X_val, y_val)
        
        # Evaluate
        metrics = self.evaluate_model(X_test, y_test)
        
        # Setup SHAP
        self.setup_shap_explainer(X_train)
        
        # Create output directory
        os.makedirs(output_dir, exist_ok=True)
        
        # Create visualizations
        self.create_shap_visualizations(X_test, output_dir)
        self.create_performance_report(metrics, cv_results, output_dir)
        
        # Save model
        self.save_model(output_dir, metrics, cv_results)
        
        logger.info("Training pipeline completed")
        
        # Return summary
        summary = {
            'model_type': 'XGBoost',
            'test_accuracy': metrics['accuracy'],
            'test_precision': metrics['precision'],
            'test_recall': metrics['recall'],
            'test_roc_auc': metrics['roc_auc'],
            'cv_accuracy_mean': cv_results['accuracy_mean'],
            'cv_accuracy_std': cv_results['accuracy_std'],
            'n_features': len(self.feature_names),
            'n_estimators': metrics['n_estimators']
        }
        
        return summary

def main():
    """Main function to run XGBoost training"""

    repo_root = Path(__file__).resolve().parents[2]
    data_dir = Path(os.getenv("DATA_PATH", repo_root / "data" / "processed"))
    output_dir = Path(os.getenv("MODEL_PATH", repo_root / "models"))

    if not (data_dir / "X_train.npy").exists():
        logger.error(f"Preprocessed data not found in {data_dir}")
        logger.error("Please run preprocessing.py first")
        return

    trainer = XGBoostTrainer()
    summary = trainer.full_training_pipeline(str(data_dir), str(output_dir))

    print("\nXGBoost Training Results:")
    print(f"Test Accuracy: {summary['test_accuracy']:.4f}")
    print(f"Test Precision: {summary['test_precision']:.4f}")
    print(f"Test Recall: {summary['test_recall']:.4f}")
    print(f"Test ROC-AUC: {summary['test_roc_auc']:.4f}")
    print(f"CV Accuracy: {summary['cv_accuracy_mean']:.4f} ± {summary['cv_accuracy_std']:.4f}")

if __name__ == "__main__":
    main()
