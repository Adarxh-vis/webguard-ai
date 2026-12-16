"""
Dataset preparation for the phishing classifier.

Downloads PhishTank + Tranco lists, labels them, extracts features, and
writes balanced train/val/test splits as Parquet files.

Run:
    python prepare_dataset.py
"""

from __future__ import annotations

import io
import sys
import zipfile
from pathlib import Path
from typing import Any

import pandas as pd
import requests
import yaml
from rich.console import Console
from rich.progress import (
    BarColumn,
    MofNCompleteColumn,
    Progress,
    SpinnerColumn,
    TextColumn,
    TimeElapsedColumn,
)
from tqdm import tqdm

# ─────────────────────────────────────────────
# Import the shared feature extractor from the backend
# ─────────────────────────────────────────────
ROOT = Path(__file__).resolve().parent
SERVER_ROOT = ROOT.parent / "server"
sys.path.insert(0, str(SERVER_ROOT))

from app.engines.phishing.features import (  # noqa: E402
    FEATURE_ORDER,
    FeatureExtractor,
)

console = Console()

PHISHTANK_URL = "http://data.phishtank.com/data/online-valid.csv"
TRANCO_URL = "https://tranco-list.eu/top-1m.csv.zip"


# ─────────────────────────────────────────────
# Config
# ─────────────────────────────────────────────
def load_config() -> dict[str, Any]:
    with (ROOT / "config.yaml").open() as f:
        return yaml.safe_load(f)


# ─────────────────────────────────────────────
# Downloads
# ─────────────────────────────────────────────
def download_phishtank(dest: Path) -> Path:
    if dest.exists():
        console.print(f"[dim]PhishTank already cached at {dest}[/dim]")
        return dest

    dest.parent.mkdir(parents=True, exist_ok=True)
    console.print("[bold]Downloading PhishTank…[/bold]")

    response = requests.get(PHISHTANK_URL, timeout=120)
    response.raise_for_status()
    dest.write_bytes(response.content)

    console.print(f"[green]Saved {dest}[/green]")
    return dest


def download_tranco(dest: Path) -> Path:
    if dest.exists():
        console.print(f"[dim]Tranco already cached at {dest}[/dim]")
        return dest

    dest.parent.mkdir(parents=True, exist_ok=True)
    console.print("[bold]Downloading Tranco Top 1M…[/bold]")

    response = requests.get(TRANCO_URL, timeout=120)
    response.raise_for_status()

    with zipfile.ZipFile(io.BytesIO(response.content)) as zf:
        csv_name = next(n for n in zf.namelist() if n.endswith(".csv"))
        with zf.open(csv_name) as src:
            dest.write_bytes(src.read())

    console.print(f"[green]Saved {dest}[/green]")
    return dest


# ─────────────────────────────────────────────
# Dataset loaders
# ─────────────────────────────────────────────
def load_phishing_rows(csv_path: Path, limit: int) -> pd.DataFrame:
    df = pd.read_csv(csv_path, usecols=["url", "phish_detail_url"], low_memory=False)
    df = df.dropna(subset=["url"])
    df = df.drop_duplicates(subset=["url"])
    df = df.head(limit)
    df["label"] = 1
    return df[["url", "label"]]


def load_legitimate_rows(csv_path: Path, limit: int) -> pd.DataFrame:
    df = pd.read_csv(csv_path, header=None, names=["rank", "domain"])
    df = df.dropna(subset=["domain"]).head(limit)
    df["url"] = "https://" + df["domain"].astype(str)
    df["label"] = 0
    return df[["url", "label"]]


# ─────────────────────────────────────────────
# Feature extraction
# ─────────────────────────────────────────────
def extract_all_features(df: pd.DataFrame) -> pd.DataFrame:
    extractor = FeatureExtractor()

    rows: list[dict[str, Any]] = []
    with Progress(
        SpinnerColumn(),
        TextColumn("[progress.description]{task.description}"),
        BarColumn(),
        MofNCompleteColumn(),
        TimeElapsedColumn(),
        console=console,
    ) as progress:
        task = progress.add_task("Extracting features…", total=len(df))

        for url in df["url"].tolist():
            try:
                fv = extractor.extract(url)
                rows.append(fv.to_dict())
            except Exception:
                rows.append({k: -1 for k in FEATURE_ORDER})
            finally:
                progress.update(task, advance=1)

    features_df = pd.DataFrame(rows, columns=list(FEATURE_ORDER))
    return pd.concat([df.reset_index(drop=True), features_df], axis=1)


# ─────────────────────────────────────────────
# Split
# ─────────────────────────────────────────────
def split_dataset(
    df: pd.DataFrame, cfg: dict[str, Any]
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    from sklearn.model_selection import train_test_split

    seed = cfg["dataset"]["random_state"]
    test_size = cfg["dataset"]["test_size"]
    val_size = cfg["dataset"]["val_size"]

    train_val, test = train_test_split(
        df,
        test_size=test_size,
        stratify=df["label"],
        random_state=seed,
    )
    val_ratio = val_size / (1 - test_size)

    train, val = train_test_split(
        train_val,
        test_size=val_ratio,
        stratify=train_val["label"],
        random_state=seed,
    )
    return train, val, test


# ─────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────
def main() -> None:
    cfg = load_config()

    raw_dir = ROOT / cfg["paths"]["raw_dir"]
    processed_dir = ROOT / cfg["paths"]["processed_dir"]
    processed_dir.mkdir(parents=True, exist_ok=True)

    # 1. Download
    phishtank_path = download_phishtank(raw_dir / "phishtank.csv")
    tranco_path = download_tranco(raw_dir / "tranco.csv")

    # 2. Load + label
    balance = cfg["dataset"]["target_balance"]
    console.print(f"[bold]Loading {balance} per class…[/bold]")

    phishing = load_phishing_rows(phishtank_path, balance)
    legitimate = load_legitimate_rows(tranco_path, balance)

    combined = pd.concat([phishing, legitimate], ignore_index=True)
    combined = combined.sample(frac=1.0, random_state=cfg["dataset"]["random_state"])
    console.print(f"[green]Combined: {len(combined)} URLs[/green]")

    # 3. Extract features
    console.print("[bold]Extracting features…[/bold]")
    with_features = extract_all_features(combined)

    # 4. Split
    train, val, test = split_dataset(with_features, cfg)
    console.print(
        f"[green]Split → train={len(train)}, val={len(val)}, test={len(test)}[/green]"
    )

    # 5. Persist
    train.to_parquet(processed_dir / "train.parquet", index=False)
    val.to_parquet(processed_dir / "val.parquet", index=False)
    test.to_parquet(processed_dir / "test.parquet", index=False)

    console.print(f"[bold green]Saved processed splits to {processed_dir}[/bold green]")


if __name__ == "__main__":
    main()