"""
Score computation and grade mapping for vulnerability scans.

The score starts at 100 and is reduced by the sum of severity weights of all
findings, capped at 0. Grades are derived from the score using the same
thresholds the frontend uses (`formatGrade` in `client/src/lib/utils/format.ts`).
"""

from __future__ import annotations

from dataclasses import dataclass

from app.engines.vuln.base import (
    Finding,
    FindingSeverity,
    SEVERITY_WEIGHTS,
)


# Grade thresholds — must match frontend
GRADE_THRESHOLDS: tuple[tuple[str, int, str], ...] = (
    ("A+", 95, "Excellent"),
    ("A", 90, "Very Good"),
    ("B", 80, "Good"),
    ("C", 70, "Fair"),
    ("D", 60, "Poor"),
    ("F", 0, "Critical"),
)


# Result
@dataclass(slots=True)
class ScoreBreakdown:
    total_score: int
    grade: str
    grade_label: str
    findings_count: int
    penalty_applied: int
    breakdown_by_severity: dict[str, int]

    def to_dict(self) -> dict[str, object]:
        return {
            "total_score": self.total_score,
            "grade": self.grade,
            "grade_label": self.grade_label,
            "findings_count": self.findings_count,
            "penalty_applied": self.penalty_applied,
            "breakdown_by_severity": self.breakdown_by_severity,
        }


# Compute
def compute_score(findings: list[Finding]) -> ScoreBreakdown:
    """
    Compute an overall security score from a list of findings.

    Score = max(0, 100 - Σ SEVERITY_WEIGHTS[severity])

    Duplicate severities do NOT stack beyond a cap — we want the score to be
    sensitive but not catastrophically broken by, say, 40 INFO findings.
    """
    counts = count_by_severity(findings)

    # Cap contributions per severity to avoid runaway penalty
    capped_counts = {
        FindingSeverity.CRITICAL: min(counts[FindingSeverity.CRITICAL], 4),
        FindingSeverity.HIGH: min(counts[FindingSeverity.HIGH], 5),
        FindingSeverity.MEDIUM: min(counts[FindingSeverity.MEDIUM], 6),
        FindingSeverity.LOW: min(counts[FindingSeverity.LOW], 8),
        FindingSeverity.INFO: min(counts[FindingSeverity.INFO], 10),
    }

    penalty = sum(
        SEVERITY_WEIGHTS[sev] * capped_counts[sev] for sev in capped_counts
    )
    score = max(0, 100 - penalty)

    grade, label = grade_for(score)

    return ScoreBreakdown(
        total_score=score,
        grade=grade,
        grade_label=label,
        findings_count=len(findings),
        penalty_applied=penalty,
        breakdown_by_severity={
            "CRITICAL": counts[FindingSeverity.CRITICAL],
            "HIGH": counts[FindingSeverity.HIGH],
            "MEDIUM": counts[FindingSeverity.MEDIUM],
            "LOW": counts[FindingSeverity.LOW],
            "INFO": counts[FindingSeverity.INFO],
        },
    )


def count_by_severity(findings: list[Finding]) -> dict[FindingSeverity, int]:
    """Return a count of findings per severity."""
    counts = {sev: 0 for sev in FindingSeverity}
    for f in findings:
        counts[f.severity] += 1
    return counts


def grade_for(score: int) -> tuple[str, str]:
    """Return (grade, label) for a score."""
    for grade, threshold, label in GRADE_THRESHOLDS:
        if score >= threshold:
            return grade, label
    return "F", "Critical"


def total_by_severity(findings: list[Finding]) -> dict[str, int]:
    """Convenience wrapper returning plain string keys for JSON serialization."""
    counts = count_by_severity(findings)
    return {sev.value: count for sev, count in counts.items()}


__all__ = [
    "ScoreBreakdown",
    "compute_score",
    "count_by_severity",
    "total_by_severity",
    "grade_for",
    "GRADE_THRESHOLDS",
]