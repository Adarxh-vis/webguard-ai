# ═════════════════════════════════════════════════════════════
# WebGuard AI — Monorepo Makefile
# ═════════════════════════════════════════════════════════════
# Usage:  make <target>
# Help:   make help
# ═════════════════════════════════════════════════════════════

SHELL := /bin/bash
.DEFAULT_GOAL := help

# ─────────────────────────────────────────────
# Paths
# ─────────────────────────────────────────────
ROOT_DIR     := $(shell pwd)
CLIENT_DIR   := $(ROOT_DIR)/client
SERVER_DIR   := $(ROOT_DIR)/server
ML_DIR       := $(ROOT_DIR)/ml

# ─────────────────────────────────────────────
# Colors
# ─────────────────────────────────────────────
BLUE   := \033[1;34m
GREEN  := \033[1;32m
YELLOW := \033[1;33m
RED    := \033[1;31m
RESET  := \033[0m

# ═════════════════════════════════════════════════════════════
# Help
# ═════════════════════════════════════════════════════════════
.PHONY: help
help: ## Show this help
	@echo "$(BLUE)WebGuard AI — available targets$(RESET)"
	@echo ""
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  $(GREEN)%-22s$(RESET) %s\n", $$1, $$2}'
	@echo ""

# ═════════════════════════════════════════════════════════════
# Install
# ═════════════════════════════════════════════════════════════
.PHONY: install
install: install-client install-server install-ml ## Install all dependencies

.PHONY: install-client
install-client: ## Install frontend dependencies
	@echo "$(BLUE)Installing client dependencies...$(RESET)"
	@cd $(CLIENT_DIR) && npm install

.PHONY: install-server
install-server: ## Install backend dependencies (creates venv)
	@echo "$(BLUE)Installing server dependencies...$(RESET)"
	@cd $(SERVER_DIR) && \
		python -m venv .venv && \
		. .venv/bin/activate && \
		pip install --upgrade pip && \
		pip install -r requirements-dev.txt

.PHONY: install-ml
install-ml: ## Install ML dependencies
	@echo "$(BLUE)Installing ML dependencies...$(RESET)"
	@cd $(ML_DIR) && pip install -r requirements.txt

.PHONY: env
env: ## Copy .env.example → .env for client + server
	@echo "$(BLUE)Setting up env files...$(RESET)"
	@[ -f $(CLIENT_DIR)/.env ] || cp $(CLIENT_DIR)/.env.example $(CLIENT_DIR)/.env
	@[ -f $(SERVER_DIR)/.env ] || cp $(SERVER_DIR)/.env.example $(SERVER_DIR)/.env
	@echo "$(GREEN)✓ Env files ready$(RESET)"

# ═════════════════════════════════════════════════════════════
# Dev servers
# ═════════════════════════════════════════════════════════════
.PHONY: dev
dev: ## Start client + server (requires 2 terminals; uses tmux if available)
	@echo "$(YELLOW)Run these in separate terminals:$(RESET)"
	@echo "  make dev-server    # FastAPI on :8000"
	@echo "  make dev-worker    # Celery worker"
	@echo "  make dev-client    # Vite on :5173"

.PHONY: dev-client
dev-client: ## Start frontend dev server
	@cd $(CLIENT_DIR) && npm run dev

.PHONY: dev-server
dev-server: ## Start FastAPI server (reload)
	@cd $(SERVER_DIR) && . .venv/bin/activate && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

.PHONY: dev-worker
dev-worker: ## Start Celery worker
	@cd $(SERVER_DIR) && . .venv/bin/activate && celery -A app.tasks.celery_app worker --loglevel=info --concurrency=4

.PHONY: dev-flower
dev-flower: ## Start Flower (Celery monitoring)
	@cd $(SERVER_DIR) && . .venv/bin/activate && celery -A app.tasks.celery_app flower --port=5555

# ═════════════════════════════════════════════════════════════
# Build
# ═════════════════════════════════════════════════════════════
.PHONY: build
build: build-client ## Build production artifacts

.PHONY: build-client
build-client: ## Build frontend for production
	@cd $(CLIENT_DIR) && npm run build

.PHONY: build-server
build-server: ## Build server wheel
	@cd $(SERVER_DIR) && python -m build

# ═════════════════════════════════════════════════════════════
# Tests
# ═════════════════════════════════════════════════════════════
.PHONY: test
test: test-server test-client ## Run all tests

.PHONY: test-server
test-server: ## Run backend pytest suite
	@cd $(SERVER_DIR) && . .venv/bin/activate && pytest

.PHONY: test-server-cov
test-server-cov: ## Run backend tests with coverage
	@cd $(SERVER_DIR) && . .venv/bin/activate && pytest --cov=app --cov-report=html --cov-report=term

.PHONY: test-client
test-client: ## Run frontend unit tests
	@cd $(CLIENT_DIR) && npm run test

.PHONY: test-e2e
test-e2e: ## Run Playwright E2E tests
	@cd $(CLIENT_DIR) && npm run test:e2e

.PHONY: test-ml
test-ml: ## Run ML evaluation (fails if thresholds not met)
	@cd $(ML_DIR) && python evaluate.py

# ═════════════════════════════════════════════════════════════
# Lint & format
# ═════════════════════════════════════════════════════════════
.PHONY: lint
lint: lint-server lint-client ## Lint everything

.PHONY: lint-server
lint-server: ## Ruff check backend
	@cd $(SERVER_DIR) && . .venv/bin/activate && ruff check .

.PHONY: lint-client
lint-client: ## ESLint frontend
	@cd $(CLIENT_DIR) && npm run lint

.PHONY: format
format: format-server format-client ## Format everything

.PHONY: format-server
format-server: ## Ruff format backend
	@cd $(SERVER_DIR) && . .venv/bin/activate && ruff format .

.PHONY: format-client
format-client: ## Prettier format frontend
	@cd $(CLIENT_DIR) && npm run format

.PHONY: typecheck
typecheck: typecheck-server typecheck-client ## Type-check everything

.PHONY: typecheck-server
typecheck-server: ## mypy backend
	@cd $(SERVER_DIR) && . .venv/bin/activate && mypy app

.PHONY: typecheck-client
typecheck-client: ## tsc frontend
	@cd $(CLIENT_DIR) && npm run typecheck

# ═════════════════════════════════════════════════════════════
# Database
# ═════════════════════════════════════════════════════════════
.PHONY: db-upgrade
db-upgrade: ## Apply all migrations
	@cd $(SERVER_DIR) && . .venv/bin/activate && alembic upgrade head

.PHONY: db-downgrade
db-downgrade: ## Roll back one migration
	@cd $(SERVER_DIR) && . .venv/bin/activate && alembic downgrade -1

.PHONY: db-migrate
db-migrate: ## Autogenerate a new migration (usage: make db-migrate m="message")
	@[ -n "$(m)" ] || (echo "$(RED)Usage: make db-migrate m='message'$(RESET)" && exit 1)
	@cd $(SERVER_DIR) && . .venv/bin/activate && alembic revision --autogenerate -m "$(m)"

.PHONY: db-reset
db-reset: ## Drop + recreate schema (DESTRUCTIVE)
	@echo "$(RED)This will DROP all data. Press Ctrl+C to abort.$(RESET)"
	@sleep 3
	@cd $(SERVER_DIR) && . .venv/bin/activate && alembic downgrade base && alembic upgrade head
	@echo "$(GREEN)✓ Database reset$(RESET)"

# ═════════════════════════════════════════════════════════════
# ML
# ═════════════════════════════════════════════════════════════
.PHONY: ml-prepare
ml-prepare: ## Download + process ML dataset
	@cd $(ML_DIR) && python prepare_dataset.py

.PHONY: ml-train
ml-train: ## Train the phishing model
	@cd $(ML_DIR) && python train.py

.PHONY: ml-evaluate
ml-evaluate: ## Generate evaluation report
	@cd $(ML_DIR) && python evaluate.py

.PHONY: ml-pipeline
ml-pipeline: ml-prepare ml-train ml-evaluate ## Full ML pipeline

# ═════════════════════════════════════════════════════════════
# Docker
# ═════════════════════════════════════════════════════════════
.PHONY: docker-up
docker-up: ## Start full stack with Docker Compose
	@docker compose up --build -d
	@echo "$(GREEN)✓ Stack started$(RESET)"
	@echo "  Frontend: http://localhost:5173"
	@echo "  API docs: http://localhost:8000/docs"

.PHONY: docker-down
docker-down: ## Stop and remove containers
	@docker compose down

.PHONY: docker-clean
docker-clean: ## Stop and remove containers + volumes (DESTRUCTIVE)
	@docker compose down -v --remove-orphans

.PHONY: docker-logs
docker-logs: ## Tail logs for all services
	@docker compose logs -f --tail=100

.PHONY: docker-logs-api
docker-logs-api: ## Tail API logs
	@docker compose logs -f --tail=100 api

.PHONY: docker-logs-worker
docker-logs-worker: ## Tail worker logs
	@docker compose logs -f --tail=100 worker

.PHONY: docker-shell-api
docker-shell-api: ## Open a shell inside the API container
	@docker compose exec api /bin/bash

.PHONY: docker-shell-worker
docker-shell-worker: ## Open a shell inside the worker container
	@docker compose exec worker /bin/bash

.PHONY: docker-shell-db
docker-shell-db: ## Open psql inside the Postgres container
	@docker compose exec postgres psql -U webguard -d webguard

.PHONY: docker-shell-redis
docker-shell-redis: ## Open redis-cli inside the Redis container
	@docker compose exec redis redis-cli

# ═════════════════════════════════════════════════════════════
# Cleanup
# ═════════════════════════════════════════════════════════════
.PHONY: clean
clean: clean-client clean-server ## Remove all caches + build artifacts

.PHONY: clean-client
clean-client: ## Remove client build + cache
	@rm -rf $(CLIENT_DIR)/dist $(CLIENT_DIR)/node_modules/.vite $(CLIENT_DIR)/coverage
	@rm -rf $(CLIENT_DIR)/playwright-report $(CLIENT_DIR)/test-results
	@echo "$(GREEN)✓ Client cleaned$(RESET)"

.PHONY: clean-server
clean-server: ## Remove server caches
	@find $(SERVER_DIR) -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
	@find $(SERVER_DIR) -type d -name .pytest_cache -exec rm -rf {} + 2>/dev/null || true
	@find $(SERVER_DIR) -type d -name .mypy_cache -exec rm -rf {} + 2>/dev/null || true
	@find $(SERVER_DIR) -type d -name .ruff_cache -exec rm -rf {} + 2>/dev/null || true
	@rm -rf $(SERVER_DIR)/htmlcov $(SERVER_DIR)/.coverage $(SERVER_DIR)/reports $(SERVER_DIR)/tmp
	@echo "$(GREEN)✓ Server cleaned$(RESET)"

# ═════════════════════════════════════════════════════════════
# Utilities
# ═════════════════════════════════════════════════════════════
.PHONY: secret
secret: ## Generate a strong SECRET_KEY for .env
	@python -c "import secrets; print(secrets.token_hex(32))"

.PHONY: pre-commit
pre-commit: ## Install git pre-commit hooks
	@cd $(SERVER_DIR) && . .venv/bin/activate && pre-commit install

.PHONY: ci
ci: lint typecheck test ## Run the full CI pipeline locally
	@echo "$(GREEN)✓ CI pipeline passed$(RESET)"
