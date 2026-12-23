#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASS=0
WARN=0
FAIL=0

ok()   { echo "[PASS] $1"; PASS=$((PASS + 1)); }
warn() { echo "[WARN] $1"; WARN=$((WARN + 1)); }
fail() { echo "[FAIL] $1"; FAIL=$((FAIL + 1)); }

check_file() {
  if [ -f "$ROOT_DIR/$1" ]; then ok "File exists: $1"; else fail "Missing file: $1"; fi
}

check_dir() {
  if [ -d "$ROOT_DIR/$1" ]; then ok "Dir exists: $1"; else fail "Missing dir: $1"; fi
}

echo "=== Krikbuzz Live Setup Verification ==="
echo "Root: $ROOT_DIR"
echo ""

# 1. Runtimes
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed 's/^v//' | cut -d. -f1)"
  if [ "$NODE_MAJOR" -ge 24 ]; then ok "Node.js $(node -v) (>= 24)"; else fail "Node.js $(node -v) (< 24 required)"; fi
else
  fail "Node.js not found"
fi

if command -v pnpm >/dev/null 2>&1; then ok "pnpm $(pnpm -v)"; else fail "pnpm not found"; fi
if command -v git >/dev/null 2>&1; then ok "$(git --version)"; else fail "git not found"; fi

# 2. Workspace files
echo ""
echo "--- Workspace Configuration ---"
for f in package.json pnpm-workspace.yaml tsconfig.base.json prettier.config.mjs .gitignore .env.example AGENTS.md README.md; do
  check_file "$f"
done

# 3. Antigravity Skills
echo ""
echo "--- Active Antigravity Skills (.agents/skills/) ---"
for s in ui-ux-pro-max frontend-design gsap-core gsap-timeline gsap-react gsap-utils gsap-performance; do
  if [ -f "$ROOT_DIR/.agents/skills/$s/SKILL.md" ]; then
    ok "Skill ready: $s"
  else
    fail "Missing skill SKILL.md: .agents/skills/$s/SKILL.md"
  fi
done
[ -f "$ROOT_DIR/.agents/skills/frontend-design/LICENSE.txt" ] && ok "frontend-design LICENSE.txt preserved" || warn "frontend-design LICENSE.txt missing"
[ -d "$ROOT_DIR/.agents/skills/ui-ux-pro-max/scripts" ] && ok "ui-ux-pro-max scripts/ present" || warn "ui-ux-pro-max scripts/ missing"
[ -d "$ROOT_DIR/.agents/skills/ui-ux-pro-max/data" ] && ok "ui-ux-pro-max data/ present" || warn "ui-ux-pro-max data/ missing"

# 4. Reference Repositories
echo ""
echo "--- Reference Repositories (tooling/reference-libraries/) ---"
for r in ui-ux-pro-max-skill anthropic-skills gsap-skills uiverse-galaxy shadcn-ui lucide; do
  if [ -d "$ROOT_DIR/tooling/reference-libraries/$r" ]; then
    ok "Reference repo present: $r"
  else
    warn "Reference repo missing: $r (run bash scripts/bootstrap-references.sh)"
  fi
done
if [ -d "$ROOT_DIR/tooling/reference-libraries/react-bits" ]; then
  warn "Full react-bits clone still present (should use @react-bits registry instead)"
else
  ok "No oversized react-bits clone present"
fi

# 5. Frontend, Backend, Database, Shared
echo ""
echo "--- Workspace Packages ---"
check_file "apps/web/package.json"
check_file "apps/web/next.config.ts"
check_file "apps/web/components.json"
check_file "apps/web/src/app/globals.css"
if [ -f "$ROOT_DIR/apps/web/src/app/globals.css" ] && grep -q '@import "tailwindcss";' "$ROOT_DIR/apps/web/src/app/globals.css"; then
  ok "Tailwind v4 @import \"tailwindcss\" configured in apps/web"
else
  fail "Tailwind v4 import missing in apps/web/src/app/globals.css"
fi
if [ -f "$ROOT_DIR/apps/web/components.json" ] && grep -q '@react-bits' "$ROOT_DIR/apps/web/components.json"; then
  ok "@react-bits registry configured in apps/web/components.json"
else
  warn "@react-bits registry not configured in apps/web/components.json"
fi
check_file "apps/api/package.json"
check_file "apps/api/src/server.ts"
check_file "apps/api/src/app.ts"
check_file "apps/api/src/config/env.ts"
check_file "packages/shared/package.json"
check_file "packages/shared/src/index.ts"
check_file "packages/database/package.json"
check_file "packages/database/drizzle.config.ts"
check_file "packages/database/src/index.ts"

# 6. Documentation
echo ""
echo "--- Documentation ---"
for d in \
  docs/product/PRODUCT-BRIEF.md \
  docs/product/USER-PERSONAS.md \
  docs/product/USER-JOURNEYS.md \
  docs/product/ROUND-2-CHALLENGE.md \
  docs/design/DESIGN-REFERENCES.md \
  docs/design/DESIGN-PHILOSOPHY.md \
  docs/design/INFORMATION-ARCHITECTURE.md \
  docs/design/DESIGN-SYSTEM.md \
  docs/design/DESIGN-TOKENS.md \
  docs/design/REACT-BITS-COMPONENT-STRATEGY.md \
  docs/design/COMPONENT-INVENTORY.md \
  docs/design/SCREEN-SPECIFICATIONS.md \
  docs/design/INTERACTION-GUIDELINES.md \
  docs/design/ANIMATION-GUIDELINES.md \
  docs/design/ACCESSIBILITY-GUIDELINES.md \
  docs/design/ASSET-LICENSES.md \
  docs/architecture/SYSTEM-ARCHITECTURE.md \
  docs/architecture/DATABASE-SCHEMA.md \
  docs/architecture/API-CONTRACT.md \
  docs/architecture/WEBSOCKET-PROTOCOL.md \
  docs/architecture/AI-ARCHITECTURE.md \
  docs/development/DEVELOPMENT-SETUP.md \
  docs/development/RESOURCE-INVENTORY.md \
  docs/development/PROJECT-STRUCTURE.md \
  docs/testing/TEST-PLAN.md \
  docs/testing/CONTRACT-ACCEPTANCE-CRITERIA.md; do
  check_file "$d"
done

# 7. Assets & Secrets Hygiene
echo ""
echo "--- Design Assets & Secret Hygiene ---"
if [ -d "$ROOT_DIR/tooling/design-assets/3dicons/selected" ]; then
  COUNT="$(find "$ROOT_DIR/tooling/design-assets/3dicons/selected" -name '*.png' | wc -l)"
  ok "3dicons selected PNG count: $COUNT"
else
  warn "3dicons selected directory missing"
fi
if [ -d "$ROOT_DIR/.git" ]; then
  TRACKED_ENV="$(git -C "$ROOT_DIR" ls-files | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$' || true)"
  if [ -z "$TRACKED_ENV" ]; then
    ok "No secret .env files tracked by Git"
  else
    fail "Tracked secret env file(s) detected: $TRACKED_ENV"
  fi
else
  warn "Git repository not initialized yet"
fi

echo ""
echo "=== Summary: $PASS passed, $WARN warning(s), $FAIL failed ==="
if [ "$FAIL" -gt 0 ]; then exit 1; fi
