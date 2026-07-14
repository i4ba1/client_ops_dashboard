SHELL := /bin/bash

# Loads .env from the repo root if present (for host-side dev).
ifneq (,$(wildcard ./.env))
include .env
export
endif

STACK := docker compose -f docker-compose.yml
TEST  := docker compose -f docker-compose.test.yml

.PHONY: help
help: ## Show this help.
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_\.\-]+:.*?## / {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)

# ----- Stack ------------------------------------------------------------------
.PHONY: stack-up
stack-up: ## Start the full dev stack (postgres + mongo + backend + frontend).
	$(STACK) up -d --build
	@echo "Waiting for backend health..."
	@until curl -sf http://localhost:4000/api/v1/health > /dev/null; do sleep 1; done
	@echo "Stack is up. Frontend: http://localhost:3000  Backend: http://localhost:4000"

.PHONY: stack-down
stack-down: ## Stop and remove the dev stack.
	$(STACK) down

.PHONY: stack-reset
stack-reset: ## Stop, remove, and DELETE all volumes (full reset).
	$(STACK) down -v

.PHONY: stack-logs
stack-logs: ## Tail logs for the full stack.
	$(STACK) logs -f --tail=200

.PHONY: stack-ps
stack-ps: ## List running services.
	$(STACK) ps

# ----- Database (host-side) ---------------------------------------------------
.PHONY: db-migrate
db-migrate: ## Apply Prisma migrations (host-side, requires DATABASE_URL).
	cd apps/backend && npx prisma migrate dev

.PHONY: db-migrate-deploy
db-migrate-deploy: ## Apply Prisma migrations in CI/prod-safe mode.
	cd apps/backend && npx prisma migrate deploy

.PHONY: db-studio
db-studio: ## Open Prisma Studio.
	cd apps/backend && npx prisma studio

.PHONY: seed
seed: ## Run the seed script (safe in DEV/UAT; guard before running in prod).
	cd apps/backend && npx prisma db seed

# ----- Keys -------------------------------------------------------------------
.PHONY: keys-generate
keys-generate: ## Generate a fresh Ed25519 PASETO keypair and print to stdout.
	cd apps/backend && node scripts/generate-paseto-keys.js

# ----- Backend ----------------------------------------------------------------
.PHONY: be-install
be-install:
	cd apps/backend && npm install

.PHONY: be-dev
be-dev: ## Run backend in dev mode (host-side, uses host DBs from .env).
	cd apps/backend && npm run start:dev

.PHONY: be-build
be-build:
	cd apps/backend && npm run build

.PHONY: be-test
be-test: ## Run backend unit tests.
	cd apps/backend && npm test

.PHONY: be-test-cov
be-test-cov:
	cd apps/backend && npm run test:cov

.PHONY: be-test-e2e
be-test-e2e: ## Run backend integration tests against the test stack.
	$(TEST) up -d postgres-test mongo-test
	cd apps/backend && npm run prisma:migrate:deploy
	cd apps/backend && npm run test:e2e
	$(TEST) down

.PHONY: be-lint
be-lint:
	cd apps/backend && npm run lint

.PHONY: be-typecheck
be-typecheck:
	cd apps/backend && npx tsc --noEmit

# ----- Frontend ---------------------------------------------------------------
.PHONY: fe-install
fe-install:
	cd apps/frontend && npm install

.PHONY: fe-dev
fe-dev: ## Run frontend in dev mode.
	cd apps/frontend && npm run dev

.PHONY: fe-build
fe-build:
	cd apps/frontend && npm run build

.PHONY: fe-lint
fe-lint:
	cd apps/frontend && npm run lint

.PHONY: fe-typecheck
fe-typecheck:
	cd apps/frontend && npx tsc --noEmit

.PHONY: fe-e2e
fe-e2e: ## Run Playwright E2E.
	cd apps/frontend && npm run e2e

# ----- Quality gate (run before commit) ---------------------------------------
.PHONY: verify
verify: be-lint be-typecheck be-test be-test-e2e fe-lint fe-typecheck fe-build ## Run the full local quality gate.
	@echo "All gates passed."

.DEFAULT_GOAL := help
