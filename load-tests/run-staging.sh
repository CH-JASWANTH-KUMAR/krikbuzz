#!/usr/bin/env bash
set -euo pipefail

# Repeatable Grafana k6 stepped ramp runner for STAGING ONLY.
# Do NOT run high tiers against localhost.

WS_URL="${WS_URL:-ws://127.0.0.1:4000/ws}"
API_URL="${API_URL:-http://127.0.0.1:4000}"
MATCH_IDS="${MATCH_IDS:-demo}"
DURATION="${DURATION:-30s}"
TIERS="${TIERS:-1000 5000 10000 25000 50000 100000}"

if ! command -v k6 >/dev/null 2>&1; then
  echo "ERROR: k6 is not installed. See https://grafana.com/docs/k6/latest/set-up/install-k6/" >&2
  exit 1
fi

for vus in $TIERS; do
  echo "=== Tier: ${vus} VUs | matches=${MATCH_IDS} | duration=${DURATION} ==="
  k6 run \
    -e WS_URL="$WS_URL" \
    -e MATCH_IDS="$MATCH_IDS" \
    -e VUS="$vus" \
    -e DURATION="$DURATION" \
    load-tests/ws-fanout.js
done

echo "=== Reconnect recovery check ==="
k6 run -e WS_URL="$WS_URL" -e MATCH_ID="demo" -e SINCE_SEQ="0" load-tests/ws-reconnect.js

echo "=== REST API concurrent traffic check ==="
k6 run -e API_URL="$API_URL" -e VUS=50 -e DURATION="$DURATION" load-tests/api-load.js
