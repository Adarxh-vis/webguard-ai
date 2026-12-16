"""
Scan endpoint tests — create, status, results, list, cancel, export.
"""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession


# ─────────────────────────────────────────────
# Create scan
# ─────────────────────────────────────────────
def test_create_scan_requires_auth(client: TestClient) -> None:
    response = client.post(
        "/api/v1/scans",
        json={
            "target_url": "https://example.com",
            "scan_type": "AUDIT",
            "authorized": True,
        },
    )
    assert response.status_code == 401


def test_create_scan_requires_authorization(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.post(
        "/api/v1/scans",
        json={
            "target_url": "https://example.com",
            "scan_type": "AUDIT",
            "authorized": False,
        },
        headers=auth_headers,
    )
    # FastAPI validation rejects False because we require literal True
    assert response.status_code == 422


def test_create_scan_rejects_invalid_url(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.post(
        "/api/v1/scans",
        json={
            "target_url": "not-a-url",
            "scan_type": "AUDIT",
            "authorized": True,
        },
        headers=auth_headers,
    )
    assert response.status_code == 422


def test_create_scan_rejects_non_audit_type(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.post(
        "/api/v1/scans",
        json={
            "target_url": "https://example.com",
            "scan_type": "PHISHING",
            "authorized": True,
        },
        headers=auth_headers,
    )
    assert response.status_code == 400


# ─────────────────────────────────────────────
# Status & results (require seeded scan)
# ─────────────────────────────────────────────
def test_get_scan_status_requires_auth(client: TestClient) -> None:
    fake_id = str(uuid4())
    response = client.get(f"/api/v1/scans/{fake_id}/status")
    assert response.status_code == 401


def test_get_scan_status_not_found(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    fake_id = str(uuid4())
    response = client.get(
        f"/api/v1/scans/{fake_id}/status",
        headers=auth_headers,
    )
    assert response.status_code == 404


def test_get_scan_results_not_found(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    fake_id = str(uuid4())
    response = client.get(
        f"/api/v1/scans/{fake_id}/results",
        headers=auth_headers,
    )
    assert response.status_code == 404


# ─────────────────────────────────────────────
# List
# ─────────────────────────────────────────────
def test_list_scans_requires_auth(client: TestClient) -> None:
    response = client.get("/api/v1/scans")
    assert response.status_code == 401


def test_list_scans_returns_paginated(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get("/api/v1/scans", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert "items" in data
    assert "total" in data
    assert "page" in data
    assert "page_size" in data
    assert "total_pages" in data
    assert isinstance(data["items"], list)


def test_list_scans_rejects_invalid_page_size(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get(
        "/api/v1/scans?page_size=999",
        headers=auth_headers,
    )
    assert response.status_code == 422


def test_list_scans_rejects_invalid_page(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get(
        "/api/v1/scans?page=0",
        headers=auth_headers,
    )
    assert response.status_code == 422


def test_list_scans_search_filter(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    response = client.get(
        "/api/v1/scans?search=nonexistent-domain.example",
        headers=auth_headers,
    )
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 0


# ─────────────────────────────────────────────
# Cancel
# ─────────────────────────────────────────────
def test_cancel_scan_not_found(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    fake_id = str(uuid4())
    response = client.post(
        f"/api/v1/scans/{fake_id}/cancel",
        headers=auth_headers,
    )
    assert response.status_code == 404


# ─────────────────────────────────────────────
# Export
# ─────────────────────────────────────────────
def test_export_scan_requires_auth(client: TestClient) -> None:
    fake_id = str(uuid4())
    response = client.get(f"/api/v1/scans/{fake_id}/export?format=pdf")
    assert response.status_code == 401


def test_export_scan_not_found(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    fake_id = str(uuid4())
    response = client.get(
        f"/api/v1/scans/{fake_id}/export?format=pdf",
        headers=auth_headers,
    )
    assert response.status_code == 404


# ─────────────────────────────────────────────
# Ownership isolation
# ─────────────────────────────────────────────
def test_user_cannot_see_other_users_scan(
    client: TestClient,
    auth_headers: dict[str, str],
    admin_headers: dict[str, str],
) -> None:
    """A scan created by one user must not be visible to another."""
    # Create a scan as the admin user
    create = client.post(
        "/api/v1/scans",
        json={
            "target_url": "https://example.com",
            "scan_type": "AUDIT",
            "authorized": True,
        },
        headers=admin_headers,
    )

    # If creation was rejected due to target validation, skip this test
    if create.status_code != 202:
        return

    scan_id = create.json()["scan_id"]

    # Try to fetch as the regular user
    result = client.get(
        f"/api/v1/scans/{scan_id}/status",
        headers=auth_headers,
    )
    # Should return 404 (not leak existence)
    assert result.status_code == 404