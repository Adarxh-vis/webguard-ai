"""
Phishing detection engine.

Combines:
    1. ML model inference (RandomForest) → base probability
    2. Heuristic rules                  → score deltas + flags
    3. Final verdict                    → LEGITIMATE | SUSPICIOUS | PHISHING

The engine is loaded once at startup (see lifespan.py) and reused across
requests. It's thread-safe — model inference is read-only.
"""

from __future__ import annotations

import time
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np

from urllib.parse import urlparse

from app.config import settings
from app.engines.phishing.features import (
    FEATURE_ORDER,
    FeatureExtractor,
    FeatureVector,
)
from app.engines.phishing.heuristics import (
    HeuristicFlag,
    evaluate_heuristics,
    has_critical_flag,
    total_heuristic_delta,
)
from app.logging import get_logger

log = get_logger(__name__)


# Result
@dataclass(slots=True)
class PhishingResult:
    url: str
    score: float  # 0–100
    verdict: str  # LEGITIMATE | SUSPICIOUS | PHISHING
    confidence: float  # 0–1
    features: dict[str, Any]
    flags: list[dict[str, Any]]
    model_version: str
    analyzed_at: datetime = field(default_factory=lambda: datetime.now(tz=timezone.utc))
    impersonated_brand: str | None = None
    dns_intel: dict[str, Any] = field(default_factory=dict)
    url_anatomy: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return {
            "url": self.url,
            "score": round(self.score, 2),
            "verdict": self.verdict,
            "confidence": round(self.confidence, 4),
            "features": self.features,
            "flags": self.flags,
            "model_version": self.model_version,
            "analyzed_at": self.analyzed_at.isoformat(),
            "impersonated_brand": self.impersonated_brand,
            "dns_intel": self.dns_intel,
            "url_anatomy": self.url_anatomy,
        }


# Engine
class PhishingEngine:
    """
    Orchestrates feature extraction, ML inference, and heuristics.

    If the model artifact cannot be loaded, the engine degrades gracefully:
    heuristics alone determine the verdict.
    """

    def __init__(
        self,
        model_path: Path | str,
        *,
        extractor: FeatureExtractor | None = None,
    ) -> None:
        self.model_path = Path(model_path)
        self.model_version = settings.ML_MODEL_VERSION
        self.extractor = extractor or FeatureExtractor()
        self._model: Any = None
        self._load_model()

    # Model loading
    def _load_model(self) -> None:
        if not self.model_path.exists():
            log.warning(
                "phishing_model_not_found",
                path=str(self.model_path),
                fallback="heuristics_only",
            )
            self._model = None
            return

        try:
            self._model = joblib.load(self.model_path)
            log.info(
                "phishing_model_loaded",
                path=str(self.model_path),
                version=self.model_version,
            )
        except Exception as exc:
            log.error("phishing_model_load_failed", error=str(exc))
            self._model = None

    # Public API
    def analyze(self, url: str) -> PhishingResult:
        start = time.perf_counter()

        features = self.extractor.extract(url)
        ml_prob = self._predict(features)
        flags = evaluate_heuristics(features)

        # Advanced Brand Impersonation Check
        brand, brand_reason = self.extractor.detect_brand_impersonation(url)
        if brand and brand_reason:
            flags.append(
                HeuristicFlag(
                    code="brand_impersonation",
                    label=f"Impersonating {brand}",
                    description=brand_reason,
                    severity="critical",
                    score_delta=35.0,
                )
            )

        score = self._compute_score(ml_prob, flags)
        verdict = self._verdict(score, flags)
        confidence = self._confidence(ml_prob, flags)

        parsed = urlparse(url)
        hostname = parsed.hostname or ""
        dns_intel = self.extractor.get_dns_intel(hostname)
        url_anatomy = self.extractor.parse_url_anatomy(url)

        result = PhishingResult(
            url=url,
            score=score,
            verdict=verdict,
            confidence=confidence,
            features=features.to_dict(),
            flags=[f.to_dict() for f in flags],
            model_version=self.model_version,
            impersonated_brand=brand,
            dns_intel=dns_intel,
            url_anatomy=url_anatomy,
        )

        log.info(
            "phishing_analyzed",
            url_length=len(url),
            verdict=verdict,
            score=round(score, 2),
            flag_count=len(flags),
            model_used=self._model is not None,
            duration_ms=round((time.perf_counter() - start) * 1000, 2),
        )

        return result

    # Inference
    def _predict(self, features: FeatureVector) -> float:
        if self._model is None:
            return 0.5  # neutral when model is missing

        try:
            vector = np.array([features.to_list()], dtype=float)
            proba = self._model.predict_proba(vector)
            return float(proba[0][1])  # probability of class 1 (phishing)
        except Exception as exc:
            log.error("phishing_inference_failed", error=str(exc))
            return 0.5

    # Scoring
    def _compute_score(self, ml_prob: float, flags: list[HeuristicFlag]) -> float:
        base = ml_prob * 100.0
        delta = total_heuristic_delta(flags)
        score = base + delta
        return max(0.0, min(100.0, score))

    def _verdict(self, score: float, flags: list[HeuristicFlag]) -> str:
        # Hard overrides: critical flags always mean PHISHING
        if has_critical_flag(flags):
            return "PHISHING"

        phishing_threshold = settings.ML_PHISHING_THRESHOLD * 100  # 75
        suspicious_threshold = settings.ML_SUSPICIOUS_THRESHOLD * 100  # 45

        if score >= phishing_threshold:
            return "PHISHING"
        if score >= suspicious_threshold:
            return "SUSPICIOUS"
        return "LEGITIMATE"

    def _confidence(self, ml_prob: float, flags: list[HeuristicFlag]) -> float:
        """Confidence = distance from decision boundary, adjusted for flags."""
        base = abs(ml_prob - 0.5) * 2  # 0 at 50%, 1 at 0 or 100
        boost = min(0.2, len(flags) * 0.02)
        return min(1.0, base + boost)


# Feature order validation
def validate_feature_order(model: Any) -> bool:
    """
    Validate that the loaded model expects the same number of features as
    FEATURE_ORDER produces. Called at load time in strict mode.
    """
    try:
        n_features = getattr(model, "n_features_in_", None)
        if n_features is None:
            return True  # cannot validate
        return int(n_features) == len(FEATURE_ORDER)
    except Exception:
        return True


__all__ = ["PhishingEngine", "PhishingResult", "validate_feature_order"]