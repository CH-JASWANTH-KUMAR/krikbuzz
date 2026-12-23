#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT_DIR/.env"

# Load .env into a subshell without echoing any values.
get_var_status() {
  local name="$1"
  local required="$2"
  local value=""

  if [ -n "${!name:-}" ]; then
    value="${!name}"
  elif [ -f "$ENV_FILE" ]; then
    value="$(grep -E "^${name}=" "$ENV_FILE" | tail -n 1 | cut -d '=' -f2- || true)"
  fi

  if [ -n "$value" ]; then
    echo "[SET]     $name"
  elif [ "$required" = "required" ]; then
    echo "[MISSING] $name  (required before implementing dependent features)"
    MISSING_REQUIRED=$((MISSING_REQUIRED + 1))
  else
    echo "[UNSET]   $name  (optional)"
  fi
}

MISSING_REQUIRED=0

echo "Checking environment variable presence (values are NEVER displayed)..."
if [ -f "$ENV_FILE" ]; then
  echo "Source: .env + current shell environment"
else
  echo "Source: current shell environment (.env not found — copy .env.example to .env)"
fi
echo ""

get_var_status "NODE_ENV" "optional"
get_var_status "WEB_URL" "optional"
get_var_status "API_PORT" "optional"
get_var_status "API_URL" "optional"
get_var_status "CORS_ORIGIN" "optional"
get_var_status "DATABASE_URL" "required"
get_var_status "JWT_SECRET" "required"
get_var_status "GEMINI_API_KEY" "required"
get_var_status "REDIS_URL" "optional"

echo ""
if [ "$MISSING_REQUIRED" -gt 0 ]; then
  echo "Summary: $MISSING_REQUIRED required variable(s) not yet set."
  echo "Action: copy .env.example to .env and populate values locally. Never commit .env."
  exit 1
fi

echo "Summary: All required environment variables are set."
