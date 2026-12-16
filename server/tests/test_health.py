"""
Health endpoint tests — liveness, readiness, full status.
"""

from __future__ import annotations

from fastapi.testclient import TestClient


# ─────────────────────────────────────────────
# Liveness — never depends on external services
# ─────────────────────────────────────────────
def test_liveness_returns_ok(client: TestClient) -> None:
    response = client.get("/api/v1/health/live")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "version" in data


def test_liveness_does_not_require_auth(client: TestClient) -> None:
    response = client.get("/api/v1/health/live")
    assert response.status_code == 200


# ─────────────────────────────────────────────
# Readiness — depends on DB + Redis
# ─────────────────────────────────────────────
def test_readiness_returns_status(client: TestClient) -> None:
    response = client.get("/api/v1/health/ready")
    # Either ready (200) or not ready (503) — both are valid responses
    assert response.status_code in (200, 503)

    data = response.json()
    assert "status" in data
    assert data["status"] in ("ok", "not_ready")
    assert "database" in data
    assert "redis" in data
    assert data["database"] in ("ok", "down")
    assert data["redis"] in ("ok", "down")


def test_readiness_includes_environment(client: TestClient) -> None:
    response = client.get("/api/v1/health/ready")
    data = response.json()
    assert "environment" in data
    assert data["environment"] in ("development", "staging", "production", "test")


# ─────────────────────────────────────────────
# Full health
# ─────────────────────────────────────────────
def test_health_returns_full_shape(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    # 200 if all deps up, 500 if some down and the app treats it as fatal
    assert response.status_code in (200, 500, 503)

    if response.status_code == 200:
        data = response.json()
        assert "status" in data
        assert data["status"] in ("ok", "degraded", "down")
        assert "version" in data
        assert "uptime_seconds" in data
        assert "services" in data

        services = data["services"]
        assert "database" in services
        assert "redis" in services
        assert "worker" in services


def test_health_does_not_require_auth(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code != 401


# ─────────────────────────────────────────────
# Root
# ─────────────────────────────────────────────
def test_root_returns_app_info(client: TestClient) -> None:
    response = client.get("/")
    assert response.status_code == 200

    data = response.json()
    assert "name" in data
    assert "version" in data
    assert data["status"] == "ok"


# ─────────────────────────────────────────────
# OpenAPI / Docs
# ─────────────────────────────────────────────
def test_openapi_schema_available_in_test_env(client: TestClient) -> None:
    response = client.get("/openapi.json")
    assert response.status_code == 200

    schema = response.json()
    assert "openapi" in schema
    assert "paths" in schema
    assert "/api/v1/health" in schema["paths"]
    assert "/api/v1/auth/login" in schema["paths"]
    assert "/api/v1/phishing/analyze" in schema["paths"]
    assert "/api/v1/scans" in schema["paths"]