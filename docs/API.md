# API Reference

WebGuard AI exposes a versioned REST API and one WebSocket endpoint.

- **Base URL (dev):** `http://localhost:8000`
- **Base URL (prod):** `https://api.webguard.ai`
- **API prefix:** `/api/v1`
- **Auth:** JWT bearer tokens **or** `X-API-Key` header
- **Content type:** `application/json` (except exports)
- **Interactive docs:** `/docs` (non-production environments only)

---

## Table of Contents

- [Authentication](#authentication)
- [Error Format](#error-format)
- [Rate Limiting](#rate-limiting)
- [Health](#health)
- [Auth Endpoints](#auth-endpoints)
- [Phishing Endpoints](#phishing-endpoints)
- [Scan Endpoints](#scan-endpoints)
- [Dashboard Endpoints](#dashboard-endpoints)
- [Settings Endpoints](#settings-endpoints)
- [WebSocket](#websocket)
- [Schemas](#schemas)

---

## Authentication

All endpoints except `/health/*` and the auth register/login/refresh endpoints
require authentication.

### Bearer token (primary)

```http
Authorization: Bearer <access_token>