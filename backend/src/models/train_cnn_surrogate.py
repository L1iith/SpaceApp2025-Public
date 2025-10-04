"""Utility to train the lightweight CNN surrogate on processed tabular features.

The surrogate is a logistic model trained with numpy-based gradient descent. It
produces weights compatible with ``backend/models/cnn_model.json`` so the API can
serve ``cnn`` probabilities without depending on heavy ML frameworks.
"""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Tuple

import numpy as np
import os


@dataclass
class TrainingConfig:
    learning_rate: float = 1e-3
    regularization: float = 5e-4
    epochs: int = 5000


def load_processed_data(data_dir: Path) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Load scaled train/val/test arrays and labels from preprocessing output."""
    X_train = np.load(data_dir / "X_train.npy")
    X_val = np.load(data_dir / "X_val.npy")
    X_test = np.load(data_dir / "X_test.npy")
    y_train = np.load(data_dir / "y_train.npy")
    y_val = np.load(data_dir / "y_val.npy")
    y_test = np.load(data_dir / "y_test.npy")
    return X_train, X_val, X_test, y_train, y_val, y_test


def sigmoid(z: np.ndarray) -> np.ndarray:
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500.0, 500.0)))


def train_surrogate(X: np.ndarray, y: np.ndarray, config: TrainingConfig) -> Tuple[np.ndarray, float]:
    """Train logistic regression with L2 regularisation using gradient descent."""
    w = np.zeros(X.shape[1], dtype=float)
    b = 0.0

    for _ in range(config.epochs):
        z = X @ w + b
        preds = sigmoid(z)
        error = preds - y
        grad_w = (X.T @ error) / X.shape[0] + config.regularization * w
        grad_b = float(error.mean())
        w -= config.learning_rate * grad_w
        b -= config.learning_rate * grad_b

    return w, b


def evaluate_model(w: np.ndarray, b: float, X: np.ndarray, y: np.ndarray) -> dict:
    z = X @ w + b
    probs = sigmoid(z)
    preds = (probs > 0.5).astype(int)
    true_pos = ((preds == 1) & (y == 1)).sum()
    pred_pos = (preds == 1).sum()
    actual_pos = (y == 1).sum()

    accuracy = float((preds == y).mean())
    precision = float(true_pos / pred_pos) if pred_pos else 0.0
    recall = float(true_pos / actual_pos) if actual_pos else 0.0

    return {
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
    }


def main() -> None:
    repo_root = Path(__file__).resolve().parents[2]
    data_dir = Path(os.getenv("DATA_PATH", repo_root / "data" / "processed"))
    models_dir = Path(os.getenv("MODEL_PATH", repo_root / "models"))

    X_train, X_val, X_test, y_train, y_val, y_test = load_processed_data(data_dir)

    # Replace NaNs introduced by scaling missing indicators
    for array in (X_train, X_val, X_test):
        np.nan_to_num(array, copy=False)

    X_combined = np.concatenate([X_train, X_val])
    y_combined = np.concatenate([y_train, y_val])

    config = TrainingConfig()
    weights, bias = train_surrogate(X_combined, y_combined, config)
    metrics = evaluate_model(weights, bias, X_test, y_test)

    payload = {
        "weights": weights.tolist(),
        "bias": float(bias),
        "feature_count": int(weights.size),
        "training": {
            "epochs": config.epochs,
            "learning_rate": config.learning_rate,
            "regularization": config.regularization,
        },
        "metrics": metrics,
    }

    models_dir.mkdir(parents=True, exist_ok=True)
    output_path = models_dir / "cnn_model.json"
    with open(output_path, "w") as handle:
        json.dump(payload, handle, indent=2)

    print(f"Saved surrogate weights to {output_path}")
    print("Test metrics:", metrics)


if __name__ == "__main__":
    main()
