# WebGuard AI

> **Unified Phishing Detection & Vulnerability Audit Platform**

A full-stack cybersecurity suite that combines **ML-powered phishing classification** with a **non-destructive OWASP-aligned vulnerability scanner** — all in one dashboard.

[![Frontend](https://img.shields.io/badge/frontend-React%2018-61dafb?logo=react&logoColor=white)](./client)
[![Backend](https://img.shields.io/badge/backend-FastAPI-009688?logo=fastapi&logoColor=white)](./server)
[![ML](https://img.shields.io/badge/ML-scikit--learn-f7931e?logo=scikitlearn&logoColor=white)](./ml)
[![Database](https://img.shields.io/badge/database-PostgreSQL-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Queue](https://img.shields.io/badge/queue-Celery-37814a?logo=celery&logoColor=white)](https://docs.celeryq.dev/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

---

## What is WebGuard AI?

WebGuard AI is a **portfolio-grade cybersecurity platform** that demonstrates applied machine learning, distributed system design, and web application security engineering — end to end.

**Two engines, one unified dashboard:**

### 🎣 Phishing Inspector
Classify any URL as **Legitimate**, **Suspicious**, or **Phishing** using a RandomForest model trained on lexical, domain, SSL, and reputation features — combined with 20+ heuristic rules.

### 🔍 Vulnerability Auditor
Run a **non-destructive** OWASP-aligned audit of any web application. Detects missing security headers, insecure cookies, weak TLS, CORS misconfigurations, information disclosure, and reflection-based XSS indicators.

### 📊 Unified Dashboard
Aggregate metrics, threat distributions, severity breakdowns, live scan progress via WebSocket, and exportable PDF/JSON reports.

---

## Architecture
