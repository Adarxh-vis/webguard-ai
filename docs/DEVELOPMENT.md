# Development Guide

This guide covers setting up your local environment, developing features, running tests, and contributing to **WebGuard AI**.

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [Quick Start with Docker](#quick-start-with-docker)
- [Manual Development Setup](#manual-development-setup)
  - [1. Backend Setup](#1-backend-setup)
  - [2. Frontend Setup](#2-frontend-setup)
  - [3. ML Pipeline Setup](#3-ml-pipeline-setup)
- [Repository Architecture](#repository-architecture)
- [Testing](#testing)
  - [Backend Tests (Pytest)](#backend-tests-pytest)
  - [Frontend Tests (Vitest & Playwright)](#frontend-tests-vitest--playwright)
  - [ML Evaluation](#ml-evaluation)
- [Linting and Formatting](#linting-and-formatting)
- [Database Migrations (Alembic)](#database-migrations-alembic)
- [Git Workflow & Code Quality](#git-workflow--code-quality)

---

## Prerequisites

Ensure you have the following installed on your system:

- **Node.js**: `v20.x` or higher
- **npm**: `v10.x` or higher
- **Python**: `v3.11`
- **Docker** & **Docker Compose**: `v24+` / `v2.20+` (optional for non-containerized dev)
- **PostgreSQL**: `v16` (if running backend bare-metal)
- **Redis**: `v7` (if running backend bare-metal)
- **Make**: (optional, for convenient shortcut commands)

---

## Quick Start with Docker

The fastest way to spin up the full stack (API, Worker, Postgres, Redis, Frontend) is with Docker Compose:

```bash
# Copy env files
cp client/.env.example client/.env
cp server/.env.example server/.env

# Build and start services
docker compose up --build
```

- **Frontend**: [http://localhost:5173](http://localhost:5173)
- **FastAPI Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **Flower (Celery Monitor)**: [http://localhost:5555](http://localhost:5555)

---

## Manual Development Setup

### 1. Backend Setup

```bash
cd server

# Create and activate Python virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install --upgrade pip
pip install -r requirements-dev.txt

# Set environment variables
cp .env.example .env

# Run database migrations
alembic upgrade head

# Seed demo data (optional)
python -m scripts.seed_demo

# Start API server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# In a separate terminal, start Celery worker
celery -A app.tasks.celery_app worker --loglevel=info
```

### 2. Frontend Setup

```bash
cd client

# Install Node dependencies
npm install

# Copy environment template
cp .env.example .env

# Initialize MSW (Mock Service Worker) for API mocking in dev/test
npx msw init public/ --save

# Start Vite development server
npm run dev
```

### 3. ML Pipeline Setup

```bash
cd ml

# Install ML dependencies
pip install -r requirements.txt

# Run dataset preparation, training, and evaluation
python prepare_dataset.py
python train.py
python evaluate.py
```

---

## Repository Architecture

```
webguard-ai/
├── client/           # React 18 + Vite + Tailwind CSS + TypeScript
├── server/           # FastAPI + Async SQLAlchemy + Celery + PostgreSQL
├── ml/               # Phishing detection ML model training & evaluation
├── docs/             # Technical specifications & guides
└── .github/          # CI/CD GitHub Actions workflows
```

---

## Testing

### Backend Tests (Pytest)

```bash
cd server
pytest -v --cov=app
```

### Frontend Tests (Vitest & Playwright)

```bash
cd client

# Run Vitest unit & component tests
npm run test

# Run Playwright E2E tests
npx playwright test
```

### ML Evaluation

```bash
cd ml
python evaluate.py
```

---

## Linting and Formatting

We enforce clean code standards using `ruff`, `mypy`, `eslint`, and `prettier`.

```bash
# Backend lint & typecheck
cd server
ruff check .
ruff format --check .
mypy app

# Frontend lint & typecheck
cd client
npm run lint
npm run format:check
npm run typecheck
```

Alternatively, run everything via `make`:

```bash
make lint
make typecheck
make test
```

---

## Database Migrations (Alembic)

When modifying SQLAlchemy models in `server/app/models/`:

```bash
cd server

# Generate automatic migration script
alembic revision --autogenerate -m "describe_changes"

# Apply migration
alembic upgrade head
```

---

## Git Workflow & Code Quality

1. Always create a feature branch (`feature/my-feature` or `fix/issue-description`).
2. Verify all CI checks pass locally (`make ci`).
3. Submit a Pull Request targeting `develop` or `main`.
