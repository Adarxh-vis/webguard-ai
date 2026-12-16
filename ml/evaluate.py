"""
Evaluation report for the trained phishing classifier.

Loads the exported model, runs it against the held-out test split, and
generates an HTML report with confusion matrix, ROC curve, and feature
importances.

Run:
    python evaluate.py
"""

from __future__ import annotations

import base64
import io
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import matplotlib
matplotlib.use("Agg")  # headless
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
import yaml
from rich.console import Console
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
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
# Plot helpers
# ─────────────────────────────────────────────
def fig_to_base64(fig: "plt.Figure") -> str:  # type: ignore[name-defined]
    buffer = io.BytesIO()
    fig.savefig(buffer, format="png", dpi=100, bbox_inches="tight")
    buffer.seek(0)
    encoded = base64.b64encode(buffer.read()).decode("ascii")
    plt.close(fig)
    return f"data:image/png;base64,{encoded}"


def plot_confusion_matrix(cm: np.ndarray) -> str:
    fig, ax = plt.subplots(figsize=(5, 4))
    sns.heatmap(
        cm,
        annot=True,
        fmt="d",
        cmap="Blues",
        xticklabels=["Legitimate", "Phishing"],
        yticklabels=["Legitimate", "Phishing"],
        cbar=False,
        ax=ax,
    )
    ax.set_xlabel("Predicted")
    ax.set_ylabel("Actual")
    ax.set_title("Confusion Matrix")
    return fig_to_base64(fig)


def plot_roc(y_true: np.ndarray, y_prob: np.ndarray, auc: float) -> str:
    fpr, tpr, _ = roc_curve(y_true, y_prob)
    fig, ax = plt.subplots(figsize=(5, 4))
    ax.plot(fpr, tpr, label=f"AUC = {auc:.4f}", color="#2563eb", lw=2)
    ax.plot([0, 1], [0, 1], "--", color="#94a3b8", lw=1)
    ax.set_xlabel("False Positive Rate")
    ax.set_ylabel("True Positive Rate")
    ax.set_title("ROC Curve")
    ax.legend(loc="lower right")
    ax.grid(alpha=0.3)
    return fig_to_base64(fig)


def plot_pr(y_true: np.ndarray, y_prob: np.ndarray) -> str:
    precision, recall, _ = precision_recall_curve(y_true, y_prob)
    fig, ax = plt.subplots(figsize=(5, 4))
    ax.plot(recall, precision, color="#16a34a", lw=2)
    ax.set_xlabel("Recall")
    ax.set_ylabel("Precision")
    ax.set_title("Precision-Recall Curve")
    ax.grid(alpha=0.3)
    return fig_to_base64(fig)


def plot_feature_importance(
    names: tuple[str, ...], importances: np.ndarray
) -> str:
    idx = np.argsort(importances)
    fig, ax = plt.subplots(figsize=(7, 6))
    ax.barh(
        [names[i] for i in idx],
        [importances[i] for i in idx],
        color="#2563eb",
    )
    ax.set_xlabel("Importance")
    ax.set_title("Feature Importance")
    ax.grid(axis="x", alpha=0.3)
    return fig_to_base64(fig)


# ─────────────────────────────────────────────
# HTML report
# ─────────────────────────────────────────────
def build_html_report(
    metrics: dict[str, Any],
    images: dict[str, str],
    classification: str,
) -> str:
    def img(src: str, alt: str) -> str:
        return f'<img src="{src}" alt="{alt}" style="max-width:100%;border-radius:8px;border:1px solid #e2e8f0" />'

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>WebGuard AI — Model Evaluation</title>
<style>
  :root {{
    --bg: #f8fafc;
    --fg: #0f172a;
    --muted: #64748b;
    --primary: #2563eb;
    --card: #ffffff;
    --border: #e2e8f0;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background: var(--bg);
    color: var(--fg);
    line-height: 1.5;
  }}
  .container {{
    max-width: 1100px;
    margin: 0 auto;
    padding: 2rem 1.5rem 4rem;
  }}
  h1 {{ font-size: 1.75rem; margin: 0 0 0.25rem; }}
  .meta {{ color: var(--muted); font-size: 0.875rem; margin-bottom: 2rem; }}
  h2 {{ font-size: 1.125rem; margin: 2rem 0 1rem; }}
  .grid {{
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 1rem;
  }}
  .card {{
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 1.25rem;
  }}
  .metric-label {{
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--muted);
    font-weight: 600;
  }}
  .metric-value {{
    font-size: 1.75rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }}
  .metric-value.ok {{ color: #16a34a; }}
  .metric-value.warn {{ color: #d97706; }}
  .metric-value.bad {{ color: #dc2626; }}
  pre {{
    background: #0f172a;
    color: #e2e8f0;
    padding: 1rem;
    border-radius: 8px;
    overflow-x: auto;
    font-size: 0.8125rem;
    line-height: 1.5;
  }}
  .flag {{
    display: inline-block;
    padding: 0.125rem 0.5rem;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 600;
  }}
  .flag.pass {{ background: #dcfce7; color: #15803d; }}
  .flag.fail {{ background: #fee2e2; color: #b91c1c; }}
</style>
</head>
<body>
<div class="container">
  <h1>Model Evaluation Report</h1>
  <p class="meta">
    WebGuard AI · Phishing Classifier · Generated {metrics["generated_at"]}
  </p>

  <h2>Summary Metrics</h2>
  <div class="grid">
    {metric_card("Accuracy", metrics["accuracy"], 0.95)}
    {metric_card("Precision", metrics["precision"], 0.94)}
    {metric_card("Recall", metrics["recall"], 0.96)}
    {metric_card("F1 Score", metrics["f1"], 0.95)}
    {metric_card("ROC AUC", metrics["roc_auc"], 0.98)}
  </div>

  <h2>Confusion Matrix</h2>
  <div class="card">{img(images["confusion"], "Confusion matrix")}</div>

  <h2>ROC Curve</h2>
  <div class="card">{img(images["roc"], "ROC curve")}</div>

  <h2>Precision-Recall Curve</h2>
  <div class="card">{img(images["pr"], "PR curve")}</div>

  <h2>Feature Importance</h2>
  <div class="card">{img(images["importance"], "Feature importance")}</div>

  <h2>Classification Report</h2>
  <pre>{classification}</pre>
</div>
</body>
</html>
"""


def metric_card(label: str, value: float, threshold: float) -> str:
    if value >= threshold:
        cls = "ok"
        flag = '<span class="flag pass">PASS</span>'
    else:
        cls = "bad"
        flag = '<span class="flag fail">FAIL</span>'

    return f"""
    <div class="card">
      <div class="metric-label">{label}</div>
      <div class="metric-value {cls}">{value:.4f}</div>
      <div style="margin-top:0.5rem">{flag} <span style="color:var(--muted);font-size:0.75rem">≥ {threshold}</span></div>
    </div>
    """


# ─────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────
def main() -> None:
    cfg = load_config()

    processed_dir = ROOT / cfg["paths"]["processed_dir"]
    model_dir = ROOT / cfg["paths"]["model_dir"]
    reports_dir = ROOT / cfg["paths"]["reports_dir"]
    reports_dir.mkdir(parents=True, exist_ok=True)

    model_path = model_dir / cfg["paths"]["model_filename"]
    if not model_path.exists():
        console.print(f"[bold red]Model not found: {model_path}[/bold red]")
        console.print("Run `python train.py` first.")
        sys.exit(1)

    console.print(f"[bold]Loading model → {model_path}[/bold]")
    model = joblib.load(model_path)

    test_path = processed_dir / "test.parquet"
    if not test_path.exists():
        console.print(f"[bold red]Missing test split: {test_path}[/bold red]")
        sys.exit(1)

    df = pd.read_parquet(test_path)
    X = df[list(FEATURE_ORDER)].to_numpy(dtype=float)
    y = df["label"].to_numpy(dtype=int)

    console.print(f"[green]Test set: {len(y)} samples[/green]")

    y_pred = model.predict(X)
    y_prob = model.predict_proba(X)[:, 1]

    metrics = {
        "generated_at": datetime.now(tz=timezone.utc).isoformat(),
        "accuracy": float(accuracy_score(y, y_pred)),
        "precision": float(precision_score(y, y_pred, zero_division=0)),
        "recall": float(recall_score(y, y_pred, zero_division=0)),
        "f1": float(f1_score(y, y_pred, zero_division=0)),
        "roc_auc": float(roc_auc_score(y, y_prob)),
    }

    images = {
        "confusion": plot_confusion_matrix(confusion_matrix(y, y_pred)),
        "roc": plot_roc(y, y_prob, metrics["roc_auc"]),
        "pr": plot_pr(y, y_prob),
        "importance": plot_feature_importance(
            FEATURE_ORDER, model.feature_importances_
        ),
    }

    classification = classification_report(
        y, y_pred, target_names=["legitimate", "phishing"]
    )

    html = build_html_report(metrics, images, classification)
    report_path = reports_dir / "evaluation.html"
    report_path.write_text(html, encoding="utf-8")

    console.print(f"\n[bold green]HTML report → {report_path}[/bold green]")

    # JSON snapshot for CI
    json_path = reports_dir / "evaluation.json"
    json_path.write_text(json.dumps(metrics, indent=2))
    console.print(f"[bold green]JSON metrics  → {json_path}[/bold green]")

    # Threshold gate
    thresholds = cfg["evaluation"]["thresholds"]
    fails = [k for k, v in thresholds.items() if metrics.get(k, 0) < v]
    if fails:
        console.print(f"[bold red]Threshold failures: {', '.join(fails)}[/bold red]")
        sys.exit(1)

    console.print("[bold green]✓ All evaluation thresholds met[/bold green]")


if __name__ == "__main__":
    main()