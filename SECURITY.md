# Security Policy

## Supported Versions

WebGuard AI is pre-1.0 software. Security fixes are applied to the latest
release on the `main` branch. If you're running an older version, upgrade
before reporting.

| Version | Supported |
|---------|-----------|
| 0.1.x   | ✅ Active |
| < 0.1   | ❌ Not supported |

---

## Reporting a Vulnerability

**Do not open a public GitHub issue for security vulnerabilities.**

Instead, please report them privately to:

**📧 `security@webguard.ai`**

If you prefer encrypted communication, request our PGP key in your initial
message. Do not send sensitive details in the first email.

### What to include

Please provide as much of the following as you can:

- **Description** — a clear summary of the vulnerability
- **Impact** — what an attacker could achieve
- **Affected component** — e.g., `app/api/v1/auth.py`, `client/src/lib/api/client.ts`
- **Affected version(s)** — the git commit hash or release tag
- **Reproduction steps** — a minimal, reliable way to trigger it
- **Proof of concept** — a script, curl command, or video (if applicable)
- **Suggested fix** — if you have one (optional)
- **Your contact info** — so we can follow up (optional — anonymous reports are accepted)
- **Disclosure preference** — when you'd like public disclosure

### What we commit to

| Timeline | Commitment |
|----------|-----------|
| **48 hours** | Acknowledge receipt of your report |
| **5 business days** | Initial assessment + severity triage |
| **30 days** | Fix for HIGH/CRITICAL issues (or a documented reason for delay) |
| **90 days** | Fix for MEDIUM/LOW issues |
| **120 days** | Coordinated public disclosure (or earlier if agreed) |

We follow the [Google Project Zero 90-day disclosure policy](https://googleprojectzero.blogspot.com/p/vulnerability-disclosure-policy.html)
with a 30-day extension for complex issues at our discretion.

### Recognition

With your permission, we will:

- Credit you in the release notes
- Add you to the `SECURITY-CREDITS.md` file
- Publish a detailed post-mortem (if you want one)

We do not currently offer a paid bug bounty, but we deeply appreciate the
community's effort.

---

## Scope

### In scope

Vulnerabilities in this repository, including:

- **Backend** (`server/`) — FastAPI endpoints, auth, task queue, engine logic
- **Frontend** (`client/`) — SPA, XSS, CSRF, auth flows, WebSocket handling
- **ML pipeline** (`ml/`) — model poisoning, data leakage, feature engineering
- **Infrastructure** — Docker configs, CI/CD pipelines, secrets handling
- **Dependencies** — known-vulnerable third-party packages we ship

### Out of scope

- **Denial of service** via the scanning endpoint — this is expected behavior
  when scanning a target that's slow or unreachable. Rate limiting protects
  us from abuse. Report only if you can bypass the rate limiter or cause
  resource exhaustion on the API itself.
- **Social engineering** of project maintainers or contributors
- **Physical attacks** on infrastructure we don't control
- **Missing security headers on third-party subdomains** we don't operate
- **Reports from automated scanners** without a demonstrated exploit path
- **Self-XSS** requiring the victim to paste malicious code into their own console
- **Clickjacking on pages with no sensitive actions**
- **Vulnerabilities in dependencies** without a demonstrated exploit in our code — report those upstream first

### Third-party components

If the vulnerability is in a dependency (e.g., FastAPI, React, PostgreSQL),
please report it to the upstream project first. We will coordinate with them
for fixes.

---

## Our Security Posture

WebGuard AI is a security tool and we hold ourselves to a high standard.
Below is what we do to protect users.

### Authentication

- **JWT** with HMAC-SHA256 signing (asymmetric RS256 available via config)
- **bcrypt** password hashing with configurable cost factor (default 12)
- **Refresh tokens** with 30-day expiry, separate from 60-minute access tokens
- **JWT claims** include `iss`, `aud`, `exp`, `nbf`, `iat`, `jti`, `sub`, `type`
- **No token reuse** — refresh flow rotates refresh tokens
- **Generic error messages** on login to prevent user enumeration
- **Failed login logging** for anomaly detection

### Authorization

- **Per-user scan ownership** — no cross-user data leakage
- **404 (not 403)** on unauthorized access to owned resources (prevents enumeration)
- **Superuser role** for admin-only operations
- **API key scoping** — user-scoped, revocable, hashed at rest

### Data protection

- **Passwords** never stored plaintext (bcrypt)
- **API keys** stored as SHA-256 hashes; plaintext shown only once
- **JWT secret** from environment, never in code
- **Postgres** connections use SSL in production
- **Redis** requires auth in production
- **Secrets** excluded from git via `.gitignore` + gitleaks pre-commit hook
- **Sentry** configured with `send_default_pii=False`

### Input validation

- **Pydantic v2** validates all request bodies with strict schemas (`extra="forbid"`)
- **Target validation** on every scan request — blocks private/localhost/blocklisted domains
- **URL length cap** (2048 chars) to prevent resource exhaustion
- **SQL injection** prevented via SQLAlchemy parameterization
- **XSS** prevented via React's auto-escaping + output encoding in reports
- **Command injection** prevented via no shell execution in scanner engines

### Scanner safety

- **Non-destructive probes only** — no active SQLi/XSS/command injection payloads
- **Authorization acknowledgment** enforced server-side (not just client checkbox)
- **Private/localhost blocklist** unless explicitly enabled in dev
- **Domain allowlist/blocklist** configurable via env
- **Request timeout** (10s default) on every outbound request
- **Redirect cap** (5) to prevent redirect loops
- **Response size cap** (100 KB) to prevent OOM from huge pages
- **Concurrency cap** to prevent abuse of the scanning infrastructure
- **Structured audit logging** for every scan

### Rate limiting

- **SlowAPI** with Redis-backed storage (survives restarts, works across workers)
- **Per-user + per-IP keys** — authenticated users get user-scoped limits
- **Tuned limits:** default 60/min, auth 10/min, scan 20/min, phishing 30/min
- **Graceful degradation** — if Redis is down, the limiter fails open (protects availability)

### Infrastructure

- **Non-root container users** (UID/GID 1000)
- **Multi-stage Docker builds** to reduce attack surface
- **Read-only filesystem mounts** where possible
- **Health checks** on every service
- **TrustedHost middleware** in production (blocks Host header attacks)
- **CORS restricted** to configured origins in production
- **TLS termination** expected at the edge (Nginx/Traefik)
- **Structured logging** with request IDs for forensics

### Dependency hygiene

- **Renovate** (via GitHub Actions) opens PRs for dependency updates weekly
- **Dependabot alerts** enabled on the repository
- **`npm audit`** and **`pip-audit`** run in CI
- **Bandit** security linter runs in CI
- **Gitleaks** runs on every commit
- **Docker image scanning** with Trivy (optional CI job)

### Secrets management

- **Environment variables** for all secrets
- **No secrets in code, tests, or docs**
- **`.env.example`** committed, `.env` ignored
- **GitHub Actions secrets** for CI/CD credentials
- **Rotation policy:** JWT secret rotated quarterly, DB passwords on team changes

### Logging and monitoring

- **Structured JSON logs** in production
- **Request IDs** propagated through the whole request lifecycle
- **Sentry** for exception tracking with PII scrubbing
- **Audit logs** for auth, scans, and API key operations
- **No sensitive data in logs** (passwords, tokens, cookies redacted)

### Access control

- **Principle of least privilege** for DB roles
- **Separate DB users** for migrations vs. runtime (recommended)
- **Read-only filesystems** where possible
- **No SSH into containers** — exec only, via audited CI

---

## Known Security Considerations

These are documented limitations, not vulnerabilities. If you can demonstrate
that one of these leads to an exploit, please report it.

### Scanner limitations

- **WHOIS data is unreliable** for many TLDs due to GDPR redaction. We fall
  back to RDAP, but domain age is not always available.
- **Self-reported User-Agent** — the scanner identifies itself as
  `WebGuard-AI-Scanner/0.1`. Some servers block this. This is intentional
  (responsible disclosure).
- **Canary reflection probe** detects unencoded reflection but does not
  confirm exploitability. It is a signal, not a proof.
- **No authenticated scanning** — the scanner does not log in to targets.
  Behind-login vulnerabilities are out of scope.

### ML model limitations

- **Trained on public datasets** — may not catch novel attack patterns.
- **Feature drift** — model performance degrades over time as the URL
  landscape changes. Retraining is required quarterly.
- **Adversarial inputs** — an attacker can craft URLs that fool the model.
  Heuristics provide defense in depth.
- **False negatives** — a legitimate-looking URL may be classified as safe
  when it is not. Users should not treat a "LEGITIMATE" verdict as a
  guarantee.

### Deployment considerations

- **`DEMO_MODE`** must be disabled in production. It creates a default user
  with a known password.
- **`DEBUG=true`** must be disabled in production. It exposes OpenAPI docs
  and detailed errors.
- **`SECRET_KEY`** must be a strong random value (`openssl rand -hex 32`).
  Using a default or weak key compromises all tokens.
- **`CORS_ORIGINS`** must be restricted in production. Wildcard origins
  with credentials enabled is dangerous.
- **Rate limits** should be tuned for expected traffic. Too high enables
  abuse; too low breaks legitimate users.

---

## Security Audits

We have not yet undergone an external security audit. If you're interested
in sponsoring one, contact `security@webguard.ai`.

Internal activities:

- **Static analysis:** bandit, ruff (S rules), mypy
- **Dependency scanning:** npm audit, pip-audit, Dependabot
- **Secret scanning:** gitleaks pre-commit + CI
- **Container scanning:** Trivy (optional in CI)
- **Penetration testing:** the project's own tools are used against itself
  as a self-consistency check

---

## Compliance

WebGuard AI is a **scanner** and is subject to computer fraud laws in most
jurisdictions (e.g., CFAA in the US, Computer Misuse Act in the UK, §202c
StGB in Germany).

**Users are solely responsible** for ensuring they have explicit, written
authorization to scan any target. The project enforces this via:

- Authorization acknowledgment checkbox on every scan
- Blocking of private and localhost targets by default
- Domain allowlist and blocklist support
- Structured audit logging

**Deployers must enforce these rules server-side.** Client-side validation
alone is insufficient.

See the [Responsible Use section of the README](./README.md#security--responsible-use)
for the full policy.

---

## Thank You

Security researchers, hobbyist hackers, and the open-source community make
projects like this safer. Your time and expertise are genuinely appreciated.

— The WebGuard AI Team