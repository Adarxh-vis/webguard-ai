"""
Dashboard endpoint tests — metrics, distribution, severity, trend, recent.
"""

from __future__ import annotations

from fastapi.testclient import TestClient


# ─────────────────────────────────────────────
# Auth guard
# ─────────────────────────────────────────────
def test_dashboard_requires_auth(client: TestClient) -> None:
    assert client.get("/api/v1/dashboard/metrics").status_code == 401
    assert client.get("/api/v1/dashboard/threat-distribution").status_code == 401
    assert client.get("/api/v1/dashboard/severity-breakdown").status_code == 401
    assert client.get("/api/v1/dashboard/trend").status_code == 401
    assert client.get("/api/v1/dashboard/recent-scans").status_code == 401


# ─────────────────────────────────────────────
# Metrics
# ─────────────────────────────────────────────
def test_metrics_returns_expected_shape(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get("/api/v1/dashboard/metrics", headers=auth_headers)
    assert response.status_code == 200

    data = response.json()
    assert "total_scans" in data
    assert "threats_detected" in data
    assert "average_grade" in data
    assert "average_score" in data
    assert "critical_findings" in data

    assert isinstance(data["total_scans"], int)
    assert isinstance(data["average_score"], (int, float))
    assert 0 <= data["average_score"] <= 100
    assert isinstance(data["average_grade"], str)


def test_metrics_with_no_scans_returns_zeroes(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get("/api/v1/dashboard/metrics", headers=auth_headers)
    assert response.status_code == 200

    data = response.json()
    assert data["total_scans"] == 0
    assert data["threats_detected"] == 0
    assert data["critical_findings"] == 0
    assert data["average_score"] == 0


# ─────────────────────────────────────────────
# Threat distribution
# ─────────────────────────────────────────────
def test_threat_distribution_shape(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get(
        "/api/v1/dashboard/threat-distribution", headers=auth_headers
    )
    assert response.status_code == 200

    data = response.json()
    assert set(data.keys()) == {"legitimate", "suspicious", "phishing"}
    for v in data.values():
        assert isinstance(v, int)
        assert v >= 0


def test_threat_distribution_all_zeroes(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get(
        "/api/v1/dashboard/threat-distribution", headers=auth_headers
    )
    data = response.json()
    assert data["legitimate"] == 0
    assert data["suspicious"] == 0
    assert data["phishing"] == 0


# ─────────────────────────────────────────────
# Severity breakdown
# ─────────────────────────────────────────────
def test_severity_breakdown_shape(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get(
        "/api/v1/dashboard/severity-breakdown", headers=auth_headers
    )
    assert response.status_code == 200

    data = response.json()
    for key in ("CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"):
        assert key in data
        assert isinstance(data[key], int)
        assert data[key] >= 0


# ─────────────────────────────────────────────
# Trend
# ─────────────────────────────────────────────
def test_trend_returns_dense_series(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get(
        "/api/v1/dashboard/trend?days=7", headers=auth_headers
    )
    assert response.status_code == 200

    data = response.json()
    assert "points" in data
    assert isinstance(data["points"], list)
    assert len(data["points"]) == 7

    for p in data["points"]:
        assert "date" in p
        assert "scans" in p
        assert "threats" in p
        assert isinstance(p["scans"], int)
        assert isinstance(p["threats"], int)


def test_trend_rejects_invalid_days(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    # Below minimum
    r1 = client.get("/api/v1/dashboard/trend?days=1", headers=auth_headers)
    assert r1.status_code == 422

    # Above maximum
    r2 = client.get("/api/v1/dashboard/trend?days=500", headers=auth_headers)
    assert r2.status_code == 422


# ─────────────────────────────────────────────
# Recent scans
# ─────────────────────────────────────────────
def test_recent_scans_returns_empty_list(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get(
        "/api/v1/dashboard/recent-scans", headers=auth_headers
    )
    assert response.status_code == 200

    data = response.json()
    assert "items" in data
    assert isinstance(data["items"], list)
    assert data["total"] == 0


def test_recent_scans_rejects_invalid_limit(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    r1 = client.get(
        "/api/v1/dashboard/recent-scans?limit=0", headers=auth_headers
    )
    assert r1.status_code == 422

    r2 = client.get(
        "/api/v1/dashboard/recent-scans?limit=1000", headers=auth_headers
    )
    assert r2.status_code == 422