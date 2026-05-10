#!/bin/bash
# Deploy to Fly.io with secrets from .env.fly
echo "Setting Fly secrets from .env.fly..."

while IFS='=' read -r key value; do
  # skip comments and empty lines
  [[ "$key" =~ ^#.*$ ]] && continue
  [[ -z "$key" ]] && continue
  echo "Setting $key..."
  fly secrets set "$key=$value" --stage
done < .env.fly

echo "Deploying to Fly..."
fly deploy

echo "✅ Deployed. Check: fly logs"
