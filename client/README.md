# WebGuard AI — Frontend

> Unified Phishing Detection & Vulnerability Audit Suite — React 18 + Vite + TypeScript + Tailwind

[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18.3-61dafb?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646cff?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind](https://img.shields.io/badge/Tailwind-3.4-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

---

## What is this?

WebGuard AI is a unified web security platform that combines:

- **Phishing Inspector** — ML-powered URL classification using lexical, domain, SSL, and reputation features.
- **Vulnerability Auditor** — OWASP-aligned scanner for security headers, cookies, CORS, SSL/TLS, and reflection probes.
- **Security Dashboard** — Aggregated metrics, threat distribution, and severity breakdowns.
- **Scan History** — Filterable, exportable list of every past scan.
- **Settings** — Profile, preferences, and API key management.

This repository contains the **React frontend**. It talks to a Python backend (FastAPI) over REST and WebSocket.

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Build | Vite 5 + SWC |
| Framework | React 18 |
| Language | TypeScript 5 (strict) |
| Routing | React Router v6 |
| Styling | Tailwind CSS 3.4 + shadcn/ui primitives |
| Icons | Lucide React |
| Charts | Recharts |
| Server State | TanStack Query v5 |
| Client State | Zustand |
| Forms | React Hook Form + Zod |
| HTTP | Axios |
| WebSocket | Native `WebSocket` + custom hook |
| Notifications | Sonner |
| Testing | Vitest + React Testing Library + Playwright |
| Mocking | MSW (Mock Service Worker) |

---

## Quick Start

### Prerequisites

- **Node.js** ≥ 20.x ([install via nvm](https://github.com/nvm-sh/nvm))
- **npm** ≥ 10.x

### Install

```bash
git clone <repo-url>
cd client
npm install