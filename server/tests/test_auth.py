"""
Auth endpoint tests — register, login, refresh, me, logout.
"""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.security import create_refresh_token


# ─────────────────────────────────────────────
# Register
# ─────────────────────────────────────────────
def test_register_creates_user_and_returns_tokens(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "name": "New User",
            "email": "new@example.com",
            "password": "Password123",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["email"] == "new@example.com"
    assert data["token_type"] == "bearer"


def test_register_rejects_duplicate_email(client: TestClient) -> None:
    payload = {
        "name": "Dup User",
        "email": "dup@example.com",
        "password": "Password123",
    }
    first = client.post("/api/v1/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post("/api/v1/auth/register", json=payload)
    assert second.status_code == 409


def test_register_rejects_weak_password(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Weak User",
            "email": "weak@example.com",
            "password": "short",
        },
    )
    assert response.status_code == 422


def test_register_rejects_missing_uppercase(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Bad User",
            "email": "bad@example.com",
            "password": "password123",
        },
    )
    assert response.status_code == 422


# ─────────────────────────────────────────────
# Login
# ─────────────────────────────────────────────
def test_login_with_valid_credentials(
    client: TestClient, test_user, auth_token: str
) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": test_user.email, "password": "Password123"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["user"]["id"] == str(test_user.id)
    assert "access_token" in data


def test_login_with_invalid_password(client: TestClient, test_user) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": test_user.email, "password": "WrongPassword123"},
    )
    assert response.status_code == 401


def test_login_with_unknown_email(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "Password123"},
    )
    assert response.status_code == 401


# ─────────────────────────────────────────────
# Refresh
# ─────────────────────────────────────────────
def test_refresh_returns_new_tokens(client: TestClient, test_user) -> None:
    refresh_token = create_refresh_token(str(test_user.id))

    response = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh_token},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["user"]["id"] == str(test_user.id)


def test_refresh_rejects_access_token(client: TestClient, auth_token: str) -> None:
    response = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": auth_token},
    )
    assert response.status_code == 401


# ─────────────────────────────────────────────
# Me
# ─────────────────────────────────────────────
def test_me_returns_current_user(
    client: TestClient, auth_headers: dict[str, str], test_user
) -> None:
    response = client.get("/api/v1/auth/me", headers=auth_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == str(test_user.id)
    assert data["email"] == test_user.email


def test_me_requires_auth(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401


def test_me_rejects_malformed_token(client: TestClient) -> None:
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-real-token"},
    )
    assert response.status_code == 401


# ─────────────────────────────────────────────
# Logout
# ─────────────────────────────────────────────
def test_logout_returns_ok(client: TestClient, auth_headers: dict[str, str]) -> None:
    response = client.post("/api/v1/auth/logout", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["message"] == "Logged out"