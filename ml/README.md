# WebGuard AI — ML Pipeline

> Training pipeline for the phishing URL classifier used by the WebGuard AI backend.

---

## Overview

The phishing engine uses a **supervised RandomForestClassifier** trained on
lexical, domain, and SSL features extracted from URLs. The trained model is
exported to `server/models/phishing_rf_v1.joblib` and loaded at backend startup.

---

## Dataset

We train on a balanced mix of:

| Source | Purpose | Rows |
|--------|---------|------|
| [PhishTank](https://phishtank.org/) | Verified phishing URLs | ~50k |
| [Kaggle Phishing Dataset](https://www.kaggle.com/datasets/shubhamkumarsingh/phishing-website-dataset) | Labelled phishing + legitimate | ~10k |
| [Tranco Top 1M](https://tranco-list.eu/) | Legitimate popular domains | ~50k |
| Internal curated list | Edge cases | ~5k |

**Target class balance: 50 / 50.**

Raw data is not committed. To reproduce:

```bash
mkdir -p data/raw
# Download PhishTank
wget -O data/raw/phishtank.csv "http://data.phishtank.com/data/online-valid.csv"
# Download Tranco
wget -O data/raw/tranco.csv "https://tranco-list.eu/top-1m.csv.zip"
unzip data/raw/tranco.csv.zip -d data/raw/