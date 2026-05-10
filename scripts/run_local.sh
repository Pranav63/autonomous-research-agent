#!/bin/bash
# Runs API locally without Docker (fastest for dev)
echo "Starting local Redis..."
redis-server --daemonize yes 2>/dev/null || echo "Redis already running"

echo "Loading local env..."
export $(cat .env.local | grep -v '^#' | xargs)

echo "Starting API..."
uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
