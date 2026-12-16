"""
Train the phishing classifier.

Trains a RandomForestClassifier on the processed dataset, evaluates on the
validation split, and exports the model + metrics to the server's models
directory.

Run:
    python train.py
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import yaml
from rich.console import Console
from rich.table import Table
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)

ROOT = Path(__file__).resolve().parent
SERVER_ROOT = ROOT.parent / "server"
sys.path.insert(0, str(SERVER_ROOT))

from app.engines.phishing.features import FEATURE_ORDER  # noqa: E402

console = Console()


# ─────────────────────────────────────────────
# Config
# ─────────────────────────────────────────────
def load_config() -> dict[str, Any]:
    with (ROOT / "config.yaml").open() as f:
        return yaml.safe_load(f)


# ─────────────────────────────────────────────
# Data loading
# ─────────────────────────────────────────────
def load_split(processed_dir: Path, name: str) -> tuple[np.ndarray, np.ndarray]:
    path = processed_dir / f"{name}.parquet"
    if not path.exists():
        raise FileNotFoundError(f"Missing split: {path}")

    df = pd.read_parquet(path)
    X = df[list(FEATURE_ORDER)].to_numpy(dtype=float)
    y = df["label"].to_numpy(dtype=int)
    return X, y


# ─────────────────────────────────────────────
# Training
# ─────────────────────────────────────────────
def train_model(
    X_train: np.ndarray,
    y_train: np.ndarray,
    cfg: dict[str, Any],
) -> RandomForestClassifier:
    params = cfg["random_forest"]
    console.print("[bold]Training RandomForest…[/bold]")

    model = RandomForestClassifier(
        n_estimators=params["n_estimators"],
        max_depth=params["max_depth"],
        min_samples_split=params["min_samples_split"],
        min_samples_leaf=params["min_samples_leaf"],
        max_features=params["max_features"],
        class_weight=params["class_weight"],
        n_jobs=params["n_jobs"],
        random_state=params["random_state"],
        verbose=params.get("verbose", 0),
    )
    model.fit(X_train, y_train)
    return model


# ─────────────────────────────────────────────
# Evaluation
# ─────────────────────────────────────────────
def evaluate(
    model: RandomForestClassifier,
    X: np.ndarray,
    y: np.ndarray,
    label: str,
) -> dict[str, Any]:
    y_pred = model.predict(X)
    y_prob = model.predict_proba(X)[:, 1]

    metrics = {
        "accuracy": float(accuracy_score(y, y_pred)),
        "precision": float(precision_score(y, y_pred, zero_division=0)),
        "recall": float(recall_score(y, y_pred, zero_division=0)),
        "f1": float(f1_score(y, y_pred, zero_division=0)),
        "roc_auc": float(roc_auc_score(y, y_prob)),
        "confusion_matrix": confusion_matrix(y, y_pred).tolist(),
    }

    console.print(f"\n[bold cyan]{label} metrics[/bold cyan]")
    table = Table(show_header=True, header_style="bold magenta")
    table.add_column("Metric")
    table.add_column("Value", justify="right")

    for key in ("accuracy", "precision", "recall", "f1", "roc_auc"):
        table.add_row(key, f"{metrics[key]:.4f}")

    console.print(table)
    console.print(
        classification_report(y, y_pred, target_names=["legitimate", "phishing"])
    )
    return metrics


# ─────────────────────────────────────────────
# Feature importance report
# ─────────────────────────────────────────────
def feature_importance(
    model: RandomForestClassifier,
) -> list[dict[str, Any]]:
    importances = model.feature_importances_
    pairs = sorted(
        zip(FEATURE_ORDER, importances),
        key=lambda x: x[1],
        reverse=True,
    )

    console.print("\n[bold cyan]Top 10 features[/bold cyan]")
    table = Table(show_header=True, header_style="bold magenta")
    table.add_column("Feature")
    table.add_column("Importance", justify="right")

    for name, score in pairs[:10]:
        table.add_row(name, f"{score:.4f}")

    console.print(table)

    return [{"feature": n, "importance": float(s)} for n, s in pairs]


# ─────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────
def main() -> None:
    cfg = load_config()

    processed_dir = ROOT / cfg["paths"]["processed_dir"]
    model_dir = ROOT / cfg["paths"]["model_dir"]
    reports_dir = ROOT / cfg["paths"]["reports_dir"]

    model_dir.mkdir(parents=True, exist_ok=True)
    reports_dir.mkdir(parents=True, exist_ok=True)

    console.print("[bold]Loading datasets…[/bold]")
    X_train, y_train = load_split(processed_dir, "train")
    X_val, y_val = load_split(processed_dir, "val")
    X_test, y_test = load_split(processed_dir, "test")

    console.print(
        f"[green]Loaded → train={len(y_train)}, val={len(y_val)}, test={len(y_test)}[/green]"
    )

    model = train_model(X_train, y_train, cfg)

    val_metrics = evaluate(model, X_val, y_val, "Validation")
    test_metrics = evaluate(model, X_test, y_test, "Test")

    importances = feature_importance(model)

    # ── Save model ───────────────────────────
    model_path = model_dir / cfg["paths"]["model_filename"]
    joblib.dump(model, model_path)
    console.print(f"\n[bold green]Model saved → {model_path}[/bold green]")

    # ── Save metrics ─────────────────────────
    metrics_payload = {
        "trained_at": datetime.now(tz=timezone.utc).isoformat(),
        "model_type": "RandomForestClassifier",
        "n_features": len(FEATURE_ORDER),
        "feature_order": list(FEATURE_ORDER),
        "hyperparameters": cfg["random_forest"],
        "validation": val_metrics,
        "test": test_metrics,
        "feature_importance": importances,
    }
    metrics_path = reports_dir / cfg["paths"]["metrics_filename"]
    metrics_path.write_text(json.dumps(metrics_payload, indent=2))
    console.print(f"[bold green]Metrics saved → {metrics_path}[/bold green]")

    # ── Threshold check ──────────────────────
    thresholds = cfg["evaluation"]["thresholds"]
    fails = [
        f"{k}={test_metrics[k]:.4f} < {v}"
        for k, v in thresholds.items()
        if test_metrics.get(k, 0) < v
    ]

    if fails:
        console.print("\n[bold red]Threshold failures:[/bold red]")
        for f in fails:
            console.print(f"  [red]✗ {f}[/red]")
        sys.exit(1)

    console.print("\n[bold green]✓ All thresholds met[/bold green]")


if __name__ == "__main__":
    main()