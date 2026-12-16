# WebGuard AI — Backend

> FastAPI + Celery + PostgreSQL + Redis backend for the WebGuard AI security platform.

[![Python](https://img.shields.io/badge/Python-3.11+-3776ab?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7-dc382d?logo=redis&logoColor=white)](https://redis.io/)
[![Celery](https://img.shields.io/badge/Celery-5.4-37814a?logo=celery&logoColor=white)](https://docs.celeryq.dev/)

---

## Overview

This service powers the WebGuard AI frontend with:

- **Phishing detection** — ML-based URL classification (RandomForest) + heuristic rules
- **Vulnerability auditing** — OWASP-aligned scanner for headers, cookies, SSL, CORS, and reflection probes
- **Async scan jobs** — Celery workers with Redis broker + WebSocket progress updates
- **Report generation** — PDF (ReportLab) and JSON exports
- **Auth** — JWT-based authentication with refresh tokens

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Web framework | FastAPI 0.115 (async) |
| Server | Uvicorn (standard) |
| ORM | SQLAlchemy 2.0 (async) |
| Migrations | Alembic |
| Database | PostgreSQL 16 |
| Cache / Broker | Redis 7 |
| Task queue | Celery 5.4 |
| ML | scikit-learn, XGBoost, pandas, NumPy |
| Auth | python-jose (JWT), passlib + bcrypt |
| HTTP client | httpx (async) |
| Parsing | BeautifulSoup4 + lxml |
| Domain info | python-whois + RDAP + dnspython |
| Reports | ReportLab |
| Rate limiting | slowapi |
| Logging | structlog |
| Monitoring | Sentry |

---

## Project Structure
