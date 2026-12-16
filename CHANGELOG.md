# Changelog

All notable changes to WebGuard AI are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Planned
- Chrome extension for one-click URL checks
- Team workspaces with shared reports
- Scheduled recurring scans
- Email and Slack notifications
- Public API with usage tiers

---

## [0.1.0] — 2025-01-15

Initial public release. Portfolio-grade full-stack cybersecurity platform.

### Added

#### Frontend
- React 18 SPA built with Vite 5 and TypeScript 5 (strict mode)
- Tailwind CSS 3.4 design system with light/dark themes
- Unified dashboard with metric tiles, threat distribution donut, and severity breakdown bar
- Phishing Inspector with risk gauge, feature grid, and heuristic flag list
- Vulnerability Auditor with real-time progress stepper and live log stream
- Scan History with filters, sorting, pagination, and detail drawer
- Settings page: profile, password, API keys, preferences
- JWT authentication with protected routes and refresh flow
- WebSocket integration for live scan progress with polling fallback
- TanStack Query v5 for server state with tuned caching
- Zustand for client-only state (auth session, theme)
- Zod schemas mirroring backend Pydantic for end-to-end type safety
- shadcn/ui primitives built on Radix
- Recharts visualizations with lazy loading
- MSW (Mock Service Worker) for backend-independent development
- Sonner toast notifications
- Responsive design (mobile → tablet → desktop)
- Accessibility: keyboard navigation, ARIA labels, focus rings, reduced-motion support
- Bundle splitting strategy targeting < 300 KB gzipped initial load

#### Backend
- FastAPI 0.115 application with async request handling
- SQLAlchemy 2.0 async ORM with Alembic migrations
- PostgreSQL 16 with UUID primary keys, JSONB columns, and extension support (uuid-ossp, pgcrypto, pg_trgm)
- Redis 7 for caching, pub/sub, and Celery broker/result backend
- Celery 5.4 task queue with dedicated queues (audit, phishing, reports)
- JWT auth (python-jose) with bcrypt password hashing (passlib)
- SlowAPI rate limiting with per-user and per-IP keys
- structlog for structured logging (JSON in prod, pretty in dev)
- Sentry integration for exceptions and performance tracing
- Pydantic v2 settings with fail-fast validation
- Custom exception hierarchy with consistent JSON error envelope
- WebSocket endpoint streaming scan progress via Redis pub/sub
- Non-blocking progress publishing from Celery workers
- Multi-stage Docker builds with non-root runtime users
- docker-compose stack: postgres, redis, api, worker, flower, minio, client
- Health check endpoints (liveness, readiness, full status)

#### Phishing Engine
- 21-feature vector: 15 lexical, 3 domain, 3 SSL
- WHOIS lookup with RDAP fallback for domain age
- MX record detection via dnspython
- SSL certificate inspection via `cryptography` + `ssl` socket
- RandomForestClassifier trained on PhishTank + Tranco datasets
- 20 heuristic rules layered on top of ML output
- Graceful degradation to heuristics-only when model missing
- Feature vector persisted to `phishing_features` table for auditability
- Target metrics: accuracy ≥ 0.95, precision ≥ 0.94, recall ≥ 0.96, ROC-AUC ≥ 0.98

#### Vulnerability Engine
- Non-destructive, OWASP-aligned audits
- Security header checks: HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy
- Cookie flag checks: Secure, HttpOnly, SameSite, wildcard Domain
- TLS inspection: validity window, self-signed, hostname match, weak signature, weak key, legacy TLS version
- Information disclosure: technology headers, HTML comments, source maps, directory listing, metadata endpoints
- Non-destructive canary reflection probe for XSS indicators
- CWE mappings for every finding
- Score computation with severity weights and grade thresholds (A+ through F)
- Report generation: PDF (ReportLab) and JSON
- Safety guardrails: authorization required, private/localhost blocked, domain allowlist/blocklist, timeouts, redirect caps

#### ML Pipeline
- Dataset preparation: download PhishTank + Tranco, balance classes, extract features, split train/val/test
- RandomForest training with configurable hyperparameters via YAML
- Comparison against Logistic Regression and XGBoost
- Evaluation with confusion matrix, ROC curve, precision-recall curve, feature importance
- HTML report generation with threshold gating (fails CI if metrics below target)
- Model exported as `phishing_rf_v1.joblib` and mounted into the backend container

#### Infrastructure
- Docker Compose with profiles for monitoring (Flower) and storage (MinIO)
- Multi-stage Dockerfiles for API, worker, and frontend
- Nginx configuration for SPA serving with security headers, gzip, and caching
- Health checks for every long-running service
- Non-root container users
- GitHub Actions CI: backend (lint + test + coverage), frontend (lint + typecheck + test + build), E2E (Playwright), security scan (bandit + npm audit), Docker build sanity, ML smoke test
- GitHub Actions CD: build & push images to GHCR, deploy to staging and production, smoke test, GitHub release
- Pre-commit hooks: ruff, mypy, bandit, gitleaks, markdownlint, hadolint
- EditorConfig, gitattributes, gitignore at repo and package levels
- Makefile with 40+ targets for install, dev, test, lint, format, docker, ml, db, cleanup
- py.typed markers for PEP 561 compliance

#### Documentation
- Root README with architecture diagram, quick start, tech stack, API overview, security notes, deployment checklist
- Client README with folder structure, scripts, environment variables, testing, deployment
- Server README with module breakdown, API overview, ML pipeline, security notes
- ML README with dataset sources, feature documentation, training workflow, evaluation targets
- Inline docstrings on every public function, class, and module
- Type hints throughout (`from __future__ import annotations`, strict mypy config)

### Security
- Authorization acknowledgment enforced on every scan request (server-side)
- Private and localhost targets blocked by default (configurable only in dev/test)
- Domain allowlist and blocklist via environment variables
- Rate limiting: default 60/min, auth 10/min, scan 20/min, phishing 30/min
- Request timeouts and concurrency caps to prevent scanner abuse
- Structured audit logs for every scan and authentication event
- Generic error messages on login to prevent user enumeration
- API keys stored as SHA-256 hashes; plaintext shown only once at creation
- JWT tokens include issuer, audience, and JTI claims for validation
- Non-destructive probes only — no active exploitation, no destructive payloads
- Gitleaks pre-commit hook to prevent secret commits
- Bandit security linting in CI

### Known Limitations
- WHOIS lookups are unreliable for some TLDs due to GDPR redaction; RDAP fallback mitigates but not universally
- The phishing model is trained on public datasets and may not capture novel attack patterns
- The canary reflection probe detects unencoded reflection but does not confirm exploitability
- No support yet for authenticated scans (behind-login vulnerabilities)
- Directory fuzzing and full OWASP Top 10 coverage are out of scope for v0.1

### Not Yet Implemented
- Chrome extension
- Team workspaces and sharing
- Scheduled scans
- Notification integrations (email, Slack)
- Public API tiers and billing
- Multi-tenant SaaS deployment

---

## Release Notes

### v0.1.0 — Initial Release

This is the first public release of WebGuard AI. It combines two traditionally
separate security domains — phishing detection and vulnerability scanning —
into a single unified platform with a shared dashboard, scan history, and
reporting layer.

The project demonstrates:
- Applied machine learning in cybersecurity (feature engineering, model training, evaluation, deployment)
- Distributed system design (async task queue, WebSocket streaming, pub/sub)
- Modern full-stack engineering (React 18, FastAPI, PostgreSQL, Redis, Docker)
- Security domain knowledge (OWASP, CWE, TLS, HTTP security headers)

Built as a portfolio-grade demonstration of end-to-end software engineering.

---

[Unreleased]: https://github.com/webguard-ai/webguard-ai/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/webguard-ai/webguard-ai/releases/tag/v0.1.0