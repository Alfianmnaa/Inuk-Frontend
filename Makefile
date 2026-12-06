# ===============================
# 📱 CLIENT MAKEFILE
# For: Node.js, Nginx, Vite
# Compatible with Global Makefile
# ===============================

SERVICE_NAME := CLIENT

# Compose files
COMPOSE_DEV := compose.dev.yaml
COMPOSE_STAGING := compose.staging.yaml
COMPOSE_PROD := compose.prod.yaml

# Environment files
ENV_DEV := .env.dev
ENV_STAGING := .env.staging
ENV_PROD := .env.prod

# Image names per environment (must match image: field in each compose file)
APP_IMAGE_DEV     := inuk-client-dev
APP_IMAGE_STAGING := inuk-client-staging
APP_IMAGE_PROD    := inuk-client-prod

# Git SHA for rollback tagging (falls back to 'no-git' if not in a repo)
GIT_SHA := $(shell git rev-parse --short HEAD 2>/dev/null || echo "no-git")

# How many builds to keep for rollback (oldest beyond this are removed)
KEEP_BUILDS := 4

# Get Domain
ifeq ($(OS),Windows_NT)
    SHELL := cmd.exe
    .SHELLFLAGS := /C

    DEV_DOMAIN := $(shell for /f "tokens=2 delims==" %%A in ('findstr "^CLIENT_DOMAIN=" $(ENV_DEV)') do @echo %%A)
    DEV_DOMAIN := $(if $(DEV_DOMAIN),$(DEV_DOMAIN),localhost)

    STAGING_DOMAIN := $(shell for /f "tokens=2 delims==" %%A in ('findstr "^CLIENT_DOMAIN=" $(ENV_STAGING)') do @echo %%A)
    STAGING_DOMAIN := $(if $(STAGING_DOMAIN),$(STAGING_DOMAIN),localhost)

	PROD_DOMAIN := $(shell for /f "tokens=2 delims==" %%A in ('findstr "^CLIENT_DOMAIN=" $(ENV_PROD)') do @echo %%A)
    PROD_DOMAIN := $(if $(PROD_DOMAIN),$(PROD_DOMAIN),localhost)
else
    # Unix version
	DEV_DOMAIN := $(shell grep '^CLIENT_DOMAIN=' $(ENV_DEV) 2>/dev/null | cut -d '=' -f2)
    DEV_DOMAIN := $(if $(DEV_DOMAIN),$(DEV_DOMAIN),localhost)

    STAGING_DOMAIN := $(shell grep '^CLIENT_DOMAIN=' $(ENV_STAGING) 2>/dev/null | cut -d '=' -f2)
    STAGING_DOMAIN := $(if $(STAGING_DOMAIN),$(STAGING_DOMAIN),localhost)

	PROD_DOMAIN := $(shell grep '^CLIENT_DOMAIN=' $(ENV_PROD) 2>/dev/null | cut -d '=' -f2)
    PROD_DOMAIN := $(if $(PROD_DOMAIN),$(PROD_DOMAIN),localhost)
endif

# URLs (Backend APIs)
DEV_URL := http://$(DEV_DOMAIN):5173
STAGING_URL := https://$(STAGING_DOMAIN):8101
PROD_URL := https://$(PROD_DOMAIN)

# ===============================
# 🧩 DEV
# ===============================

up-dev:
	@echo "🚀 Starting $(SERVICE_NAME) (DEV)..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) up -d
	@echo "✅ $(SERVICE_NAME) (DEV) started successfully!"
	@echo "🌐 Available at (DEV): $(DEV_URL)"

restart-dev:
	@echo "♻️  Restarting $(SERVICE_NAME) (DEV) (re-checks package-lock.json)..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) restart
	@echo "✅ $(SERVICE_NAME) (DEV) restarted!"

up-build-dev:
	@echo "🔄 Building & starting $(SERVICE_NAME) (DEV) (with cache)..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) up -d --build
	@echo "✅ $(SERVICE_NAME) (DEV) built & started!"
	@echo "🌐 Available at (DEV): $(DEV_URL)"

rebuild-dev:
	@echo "🧱 Rebuilding $(SERVICE_NAME) (DEV) from scratch (no cache)..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) build --no-cache
	@echo "🏷️  Tagging new image as $(APP_IMAGE_DEV):$(GIT_SHA)..."
	@docker tag $(APP_IMAGE_DEV):latest $(APP_IMAGE_DEV):$(GIT_SHA)
	@echo "🚀 Starting $(SERVICE_NAME) (DEV)..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) up -d --force-recreate
	@echo "🧹 Cleaning up old builds (keeping newest $(KEEP_BUILDS))..."
	@./scripts/cleanup.sh $(APP_IMAGE_DEV) $(KEEP_BUILDS)
	@echo "✅ $(SERVICE_NAME) (DEV) rebuilt & started!"
	@echo "🌐 Available at (DEV): $(DEV_URL)"

reset-dev-deps:
	@echo "🧹 Removing dev node_modules volume..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) down -v
	@echo "🚀 Starting $(SERVICE_NAME) (DEV) (dependencies will be reinstalled)..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) up -d
	@echo "✅ $(SERVICE_NAME) (DEV) dependencies reset!"

down-dev:
	@echo "🛑 Stopping $(SERVICE_NAME) (DEV)..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) down
	@echo "✅ $(SERVICE_NAME) (DEV) stopped."

reset-dev:
	@echo "🧹 Resetting $(SERVICE_NAME) (DEV)..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) down -v
	@echo "✅ $(SERVICE_NAME) (DEV) reset complete."

clean-dev:
	@echo "🔥 Cleaning $(SERVICE_NAME) (DEV) completely..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) down --rmi all -v --remove-orphans
	@echo "✅ $(SERVICE_NAME) (DEV) cleaned completely."

cleanup-dev:
	@echo "🧹 Cleaning up old $(APP_IMAGE_DEV) builds (keeping newest $(KEEP_BUILDS))..."
	@./scripts/cleanup.sh $(APP_IMAGE_DEV) $(KEEP_BUILDS)

logs-dev:
	@echo "📜 Logs for $(SERVICE_NAME) (DEV)..."
	docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) logs -f
	@echo "🌐 Available at (DEV): $(DEV_URL)"

# ===============================
# 🧩 STAGING
# ===============================

up-staging:
	@echo "🚀 Starting $(SERVICE_NAME) (STAGING)..."
	docker compose -f $(COMPOSE_STAGING) --env-file $(ENV_STAGING) up -d --wait --wait-timeout 60
	@echo "✅ $(SERVICE_NAME) (STAGING) started successfully!"
	@echo "🌐 Available at (STAGING): $(STAGING_URL)"

up-build-staging:
	@echo "🔄 Building & starting $(SERVICE_NAME) (STAGING) (with cache)..."
	docker compose -f $(COMPOSE_STAGING) --env-file $(ENV_STAGING) up -d --build --wait --wait-timeout 60
	@echo "✅ $(SERVICE_NAME) (STAGING) built & started!"
	@echo "🌐 Available at (STAGING): $(STAGING_URL)"

rebuild-staging:
	@echo "🧱 Rebuilding $(SERVICE_NAME) (STAGING) from scratch (no cache)..."
	docker compose -f $(COMPOSE_STAGING) --env-file $(ENV_STAGING) build --no-cache
	@echo "🏷️  Tagging new image as $(APP_IMAGE_STAGING):$(GIT_SHA)..."
	@docker tag $(APP_IMAGE_STAGING):latest $(APP_IMAGE_STAGING):$(GIT_SHA)
	@echo "🚀 Starting $(SERVICE_NAME) (STAGING)..."
	docker compose -f $(COMPOSE_STAGING) --env-file $(ENV_STAGING) up -d --force-recreate --wait --wait-timeout 60
	@echo "🧹 Cleaning up old builds (keeping newest $(KEEP_BUILDS))..."
	@./scripts/cleanup.sh $(APP_IMAGE_STAGING) $(KEEP_BUILDS)
	@echo "✅ $(SERVICE_NAME) (STAGING) rebuilt & started!"
	@echo "🌐 Available at (STAGING): $(STAGING_URL)"

# Usage:
#   make rollback-staging          -> list available builds
#   make rollback-staging SHA=abc1234  -> rollback to specific build
rollback-staging:
	@if [ -z "$(SHA)" ]; then \
		echo "📋 Available builds for $(APP_IMAGE_STAGING):"; \
		docker images $(APP_IMAGE_STAGING) --format "  Tag: {{.Tag}}  |  Created: {{.CreatedAt}}  |  ID: {{.ID}}" | grep -v "latest" || true; \
		echo ""; \
		echo "Usage: make rollback-staging SHA=<tag>"; \
	else \
		echo "🔁 Rolling back $(APP_IMAGE_STAGING) to $(SHA)..."; \
		docker tag $(APP_IMAGE_STAGING):$(SHA) $(APP_IMAGE_STAGING):latest; \
		docker compose -f $(COMPOSE_STAGING) --env-file $(ENV_STAGING) up -d --no-build --force-recreate --wait --wait-timeout 60; \
		echo "✅ $(SERVICE_NAME) (STAGING) rolled back to $(SHA)."; \
	fi

down-staging:
	@echo "🛑 Stopping $(SERVICE_NAME) (STAGING)..."
	docker compose -f $(COMPOSE_STAGING) --env-file $(ENV_STAGING) down
	@echo "✅ $(SERVICE_NAME) (STAGING) stopped."

reset-staging:
	@echo "🧹 Resetting $(SERVICE_NAME) (STAGING)..."
	docker compose -f $(COMPOSE_STAGING) --env-file $(ENV_STAGING) down -v
	@echo "✅ $(SERVICE_NAME) (STAGING) reset complete."

clean-staging:
	@echo "🔥 Cleaning $(SERVICE_NAME) (STAGING) completely..."
	docker compose -f $(COMPOSE_STAGING) --env-file $(ENV_STAGING) down --rmi all -v --remove-orphans
	@echo "✅ $(SERVICE_NAME) (STAGING) cleaned completely."

cleanup-staging:
	@echo "🧹 Cleaning up old $(APP_IMAGE_STAGING) builds (keeping newest $(KEEP_BUILDS))..."
	@./scripts/cleanup.sh $(APP_IMAGE_STAGING) $(KEEP_BUILDS)

logs-staging:
	@echo "📜 Logs for $(SERVICE_NAME) (STAGING)..."
	docker compose -f $(COMPOSE_STAGING) --env-file $(ENV_STAGING) logs -f
	@echo "🌐 Available at (STAGING): $(STAGING_URL)"

# ===============================
# 🧩 PROD
# ===============================

up-prod:
	@echo "🚀 Starting $(SERVICE_NAME) (PROD)..."
	docker compose -f $(COMPOSE_PROD) --env-file $(ENV_PROD) up -d --wait --wait-timeout 60
	@echo "✅ $(SERVICE_NAME) (PROD) started successfully!"
	@echo "🌐 Available at (PROD): $(PROD_URL)"

up-build-prod:
	@echo "🔄 Building & starting $(SERVICE_NAME) (PROD) (with cache)..."
	docker compose -f $(COMPOSE_PROD) --env-file $(ENV_PROD) up -d --build --wait --wait-timeout 60
	@echo "✅ $(SERVICE_NAME) (PROD) built & started!"
	@echo "🌐 Available at (PROD): $(PROD_URL)"

rebuild-prod:
	@echo "🧱 Rebuilding $(SERVICE_NAME) (PROD) from scratch (no cache)..."
	docker compose -f $(COMPOSE_PROD) --env-file $(ENV_PROD) build --no-cache
	@echo "🏷️  Tagging new image as $(APP_IMAGE_PROD):$(GIT_SHA)..."
	@docker tag $(APP_IMAGE_PROD):latest $(APP_IMAGE_PROD):$(GIT_SHA)
	@echo "🚀 Starting $(SERVICE_NAME) (PROD)..."
	docker compose -f $(COMPOSE_PROD) --env-file $(ENV_PROD) up -d --force-recreate --wait --wait-timeout 60
	@echo "🧹 Cleaning up old builds (keeping newest $(KEEP_BUILDS))..."
	@./scripts/cleanup.sh $(APP_IMAGE_PROD) $(KEEP_BUILDS)
	@echo "✅ $(SERVICE_NAME) (PROD) rebuilt & started!"
	@echo "🌐 Available at (PROD): $(PROD_URL)"

# Usage:
#   make rollback-prod          -> list available builds
#   make rollback-prod SHA=abc1234  -> rollback to specific build
rollback-prod:
	@if [ -z "$(SHA)" ]; then \
		echo "📋 Available builds for $(APP_IMAGE_PROD):"; \
		docker images $(APP_IMAGE_PROD) --format "  Tag: {{.Tag}}  |  Created: {{.CreatedAt}}  |  ID: {{.ID}}" | grep -v "latest" || true; \
		echo ""; \
		echo "Usage: make rollback-prod SHA=<tag>"; \
	else \
		echo "🔁 Rolling back $(APP_IMAGE_PROD) to $(SHA)..."; \
		docker tag $(APP_IMAGE_PROD):$(SHA) $(APP_IMAGE_PROD):latest; \
		docker compose -f $(COMPOSE_PROD) --env-file $(ENV_PROD) up -d --no-build --force-recreate --wait --wait-timeout 60; \
		echo "✅ $(SERVICE_NAME) (PROD) rolled back to $(SHA)."; \
	fi

down-prod:
	@echo "🛑 Stopping $(SERVICE_NAME) (PROD)..."
	docker compose -f $(COMPOSE_PROD) --env-file $(ENV_PROD) down
	@echo "✅ $(SERVICE_NAME) (PROD) stopped."

reset-prod:
	@echo "🧹 Resetting $(SERVICE_NAME) (PROD)..."
	docker compose -f $(COMPOSE_PROD) --env-file $(ENV_PROD) down -v
	@echo "✅ $(SERVICE_NAME) (PROD) reset complete."

clean-prod:
	@echo "🔥 Cleaning $(SERVICE_NAME) (PROD) completely..."
	docker compose -f $(COMPOSE_PROD) --env-file $(ENV_PROD) down --rmi all -v --remove-orphans
	@echo "✅ $(SERVICE_NAME) (PROD) cleaned completely."

cleanup-prod:
	@echo "🧹 Cleaning up old $(APP_IMAGE_PROD) builds (keeping newest $(KEEP_BUILDS))..."
	@./scripts/cleanup.sh $(APP_IMAGE_PROD) $(KEEP_BUILDS)

logs-prod:
	@echo "📜 Logs for $(SERVICE_NAME) (PROD)..."
	docker compose -f $(COMPOSE_PROD) --env-file $(ENV_PROD) logs -f
	@echo "🌐 Available at (PROD): $(PROD_URL)"

# ===============================
# 📦 DEPENDENCIES (NEW)
# ===============================

install:
		@echo "📦 Installing npm dependencies..."
		npm install
		@echo "✅ Dependencies installed"

update:
		@echo "🔄 Updating dependencies..."
		npm update
		@echo "✅ Dependencies updated"

# ===============================
# 🚀 LOCAL DEV (NEW - with Nix)
# ===============================

run-local:
		@echo "🚀 Starting Vite dev server locally..."
		@echo "React app: http://localhost:5173"
		@echo ""
		@echo "⚠️  Note: Storage files (/uploads, /exports) need nginx:"
		@echo "    In another terminal: make up-storage"
		@echo ""
		npm run dev

up-storage:
		@echo "🗄️ Starting storage nginx container..."
		docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) up -d client-storage-dev
		@echo "✅ Storage nginx running"
		@echo "   Test: curl http://localhost/nginx-health"

down-storage:
		@echo "🛑 Stopping storage nginx..."
		docker compose -f $(COMPOSE_DEV) --env-file $(ENV_DEV) stop client-storage-dev
		@echo "✅ Storage nginx stopped"

# ===============================
# 🧹 CLEANUP (NEW)
# ===============================

clean-local:
		@echo "🧹 Cleaning build artifacts..."
		rm -rf dist dev-dist node_modules/.vite
		@echo "✅ Cleaned"

# ===============================
# 📖 HELP
# ===============================

help:
	@echo "📖 Available $(SERVICE_NAME) commands:"
	@echo "  make up-dev / up-build-dev / up-staging / up-prod  -> Start $(SERVICE_NAME)"
	@echo "  make rebuild-dev / rebuild-staging / rebuild-prod  -> Rebuild images (no cache)"
	@echo "  make down-dev / down-staging / down-prod           -> Stop containers"
	@echo "  make reset-dev / reset-staging / reset-prod        -> Down + remove volumes"
	@echo "  make clean-dev / clean-staging / clean-prod        -> Remove images + volumes"
	@echo "  make cleanup-dev / cleanup-staging / cleanup-prod  -> Keep newest $(KEEP_BUILDS) builds"
	@echo "  make logs-dev / logs-staging / logs-prod           -> Follow logs"
	@echo ""
	@echo "🔁 Rollback (STAGING & PROD only):"
	@echo "  make rollback-staging                       -> List available builds"
	@echo "  make rollback-staging SHA=<sha>             -> Rollback to specific build"
	@echo "  make rollback-prod                          -> List available builds"
	@echo "  make rollback-prod SHA=<sha>                -> Rollback to specific build"
	@echo ""
	@echo "Local Dev Mode:"
	@echo "  make install             Install npm dependencies"
	@echo "  make run-local           Vite dev server (instant hot reload)"
	@echo "  make up-storage          Start storage nginx only"
	@echo "  make down-storage        Stop storage nginx"
	@echo "  make clean-local         Clean build artifacts"
	@echo ""
	@echo "🌍 URLs:"
	@echo "  DEV: $(DEV_URL)"
	@echo "  STAGING: $(STAGING_URL)"
	@echo "  PROD: $(PROD_URL)"
	@echo ""
	@echo "ℹ️ Notes:"
	@echo "  - 🔄 up-build-dev -> Builds containers with cache before starting (only for DEV)"
	@echo "  - rebuild-* tags the new image with git SHA after building it"
	@echo "  - cleanup-* keeps newest $(KEEP_BUILDS) builds (change KEEP_BUILDS variable to adjust)"
	@echo "  - DRY_RUN=1 make cleanup-prod previews removals without deleting anything"
	@echo "  - PRUNE_DANGLING=1 make cleanup-prod also runs 'docker image prune -f'"
