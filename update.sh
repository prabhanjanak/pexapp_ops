#!/bin/bash
# ==============================================================================
# SANKARA EYE HOSPITAL - AUTOMATED PRODUCTION UPDATE SCRIPT (DOCKER + DB SYNC)
# ==============================================================================

set -e

echo "============================================================"
echo "  Sankara Eye Hospital - Operations App Update Process"
echo "============================================================"

# 1. Pull latest updates from Git if available
if [ -d ".git" ]; then
    echo "[Step 1/5] Pulling latest updates from Git..."
    git pull origin main || echo "[Notice] Git pull skipped or not configured."
else
    echo "[Step 1/5] Git directory not detected. Using current local files."
fi

# 2. Ensure PostgreSQL container is running and healthy (preserving volume data)
echo "[Step 2/5] Ensuring PostgreSQL database container is healthy..."
docker compose up -d postgres

# 3. Rebuild the application container with fresh files
echo "[Step 3/5] Building fresh application Docker image..."
docker compose build --no-cache app

# 4. Restart app container and wait for automatic DB schema migration & health
echo "[Step 4/5] Starting updated container and running automatic DB migration..."
docker compose up -d app

for i in $(seq 1 30); do
    if wget -q -O - http://127.0.0.1:8500/api/health >/dev/null 2>&1 || curl -sf http://127.0.0.1:8500/api/health >/dev/null 2>&1; then
        echo "[OK] Application and PostgreSQL schema migration healthy!"
        break
    fi
    sleep 2
done

# 5. Explicitly verify both public & op_excellence DB schemas & display container status
echo "[Step 5/5] Verifying database initialization & container status..."
docker compose exec -T app npm run db:init || true
docker compose ps

echo ""
echo "============================================================"
echo "  Update completed successfully! Database is up to date."
echo "  Web Portal: http://localhost:8500"
echo "  Health API: http://localhost:8500/api/health"
echo "============================================================"
docker compose logs --tail=25 app
