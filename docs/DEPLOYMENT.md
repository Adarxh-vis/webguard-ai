# Deployment Guide

This document covers deploying WebGuard AI to production.

---

## Table of Contents

- [Deployment Options](#deployment-options)
- [Pre-Deployment Checklist](#pre-deployment-checklist)
- [Option A: Single-Host Docker Compose](#option-a-single-host-docker-compose)
- [Option B: Managed Platform (Render / Railway / Fly.io)](#option-b-managed-platform)
- [Option C: Kubernetes (Advanced)](#option-c-kubernetes-advanced)
- [TLS & Reverse Proxy](#tls--reverse-proxy)
- [Database](#database)
- [Redis](#redis)
- [Object Storage](#object-storage)
- [Monitoring & Observability](#monitoring--observability)
- [Backup & Recovery](#backup--recovery)
- [Scaling](#scaling)
- [Rollback](#rollback)
- [Troubleshooting](#troubleshooting)

---

## Deployment Options

| Option | Best for | Effort | Cost |
|--------|----------|--------|------|
| **A. Single-host Docker Compose** | Small deployments, demos, staging | Low | $20–100/mo VPS |
| **B. Managed platform** | Zero-ops, auto-scaling | Very low | Usage-based |
| **C. Kubernetes** | Enterprise, multi-region | High | $500+/mo |

This guide focuses on **Option A** (recommended for a portfolio deployment)
and **Option B** (fastest to get online).

---

## Pre-Deployment Checklist

Before deploying to production, verify:

### Configuration

- [ ] `SECRET_KEY` set to `openssl rand -hex 32` (never a default)
- [ ] `DEBUG=false`
- [ ] `ENVIRONMENT=production`
- [ ] `DEMO_MODE=false`
- [ ] `CORS_ORIGINS` restricted to your real domains (no `*`)
- [ ] `SCANNER_ALLOW_LOCALHOST=false`
- [ ] `SCANNER_ALLOW_PRIVATE_TARGETS=false`
- [ ] `SCANNER_REQUIRE_AUTHORIZATION=true`
- [ ] `RATE_LIMIT_ENABLED=true`
- [ ] `SCANNER_BLOCKED_DOMAINS` populated
- [ ] `SENTRY_DSN` configured (optional but recommended)

### Infrastructure

- [ ] TLS certificates issued and auto-renewing
- [ ] Postgres backups scheduled (daily + weekly)
- [ ] Redis persistence enabled (RDB or AOF)
- [ ] Firewall rules: only 80/443 exposed publicly
- [ ] SSH restricted to key-only auth
- [ ] Fail2ban or equivalent on SSH
- [ ] DNS records point to the right host
- [ ] Health check endpoints monitored

### Security

- [ ] No `.env` file committed to git
- [ ] Secrets stored in a vault or CI/CD secrets, not plain files
- [ ] Database user has least-privilege (not superuser)
- [ ] Redis requires authentication (`requirepass`)
- [ ] Containers run as non-root
- [ ] Docker socket not exposed to app containers
- [ ] Sentry configured with `send_default_pii=False`

### Operations

- [ ] Log aggregation configured
- [ ] Alerting configured (uptime, error rate, disk space)
- [ ] Rollback plan documented
- [ ] Monitoring dashboard accessible
- [ ] On-call runbook written

---

## Option A: Single-Host Docker Compose

**Recommended for:** portfolio demos, small production, staging.

### Prerequisites

- VPS with **4 GB RAM**, **2 vCPU**, **40 GB SSD** (Hetzner CX22, DigitalOcean Droplet, etc.)
- **Ubuntu 22.04** or **24.04** LTS
- **Docker** ≥ 24 and **Docker Compose** ≥ 2.20
- Domain name pointed at the VPS IP

### 1. Provision the server

```bash
# As root or with sudo
apt update && apt upgrade -y

# Install Docker
curl -fsSL https://get.docker.com | sh
usermod -aG docker $USER

# Install Docker Compose (if not bundled)
apt install -y docker-compose-plugin

# Verify
docker --version
docker compose version