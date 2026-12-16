# Contributing to WebGuard AI

Thanks for your interest in contributing. This document covers everything you
need to know to submit high-quality changes.

---

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Commit Convention](#commit-convention)
- [Branch Strategy](#branch-strategy)
- [Pull Request Process](#pull-request-process)
- [Coding Standards](#coding-standards)
- [Testing Requirements](#testing-requirements)
- [Security Guidelines](#security-guidelines)
- [Responsible Use](#responsible-use)

---

## Code of Conduct

This project follows the [Contributor Covenant v2.1](https://www.contributor-covenant.org/version/2/1/code_of_conduct/).
By participating, you agree to uphold a welcoming, harassment-free environment.

Report unacceptable behavior to `conduct@webguard.ai`.

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 20 ([nvm](https://github.com/nvm-sh/nvm) recommended)
- **Python** ≥ 3.11
- **Docker** ≥ 24 and **Docker Compose** ≥ 2.20 (for the full stack)
- **PostgreSQL** ≥ 14 (or use Docker)
- **Redis** ≥ 6 (or use Docker)
- **Git** ≥ 2.40

### Fork and clone



```bash
git clone https://github.com/<your-username>/webguard-ai.git
cd webguard-ai
git remote add upstream https://github.com/webguard-ai/webguard-ai.gitS