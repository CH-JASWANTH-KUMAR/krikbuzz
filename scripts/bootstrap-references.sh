#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REF_DIR="$ROOT_DIR/tooling/reference-libraries"

if ! command -v git >/dev/null 2>&1; then
  echo "ERROR: git is required but not installed." >&2
  exit 1
fi

mkdir -p "$REF_DIR"

clone_repo() {
  local name="$1"
  local url="$2"
  local mode="${3:-shallow}"
  shift 3 || true
  local sparse_paths=("$@")

  local dest="$REF_DIR/$name"

  if [ -d "$dest/.git" ]; then
    echo "[SKIP] $name already cloned at $dest"
    if [ -z "$(git -C "$dest" status --porcelain 2>/dev/null || true)" ]; then
      echo "       Checking upstream status (safe fast-forward only)..."
      git -C "$dest" fetch --depth 1 origin >/dev/null 2>&1 || echo "       [WARN] fetch failed (offline or remote unavailable); keeping local copy."
    else
      echo "       [WARN] local modifications detected; skipping update."
    fi
    return 0
  fi

  if [ -d "$dest" ] && [ "$(ls -A "$dest" 2>/dev/null)" ]; then
    echo "[WARN] $dest exists and is non-empty without .git; skipping to avoid overwriting."
    return 0
  fi

  echo "[CLONE] $name from $url (mode: $mode)"
  if [ "$mode" = "sparse" ] && [ "${#sparse_paths[@]}" -gt 0 ]; then
    if git clone --depth 1 --filter=blob:none --sparse "$url" "$dest"; then
      git -C "$dest" sparse-checkout set --cone "${sparse_paths[@]}" || {
        echo "[WARN] sparse-checkout cone failed for $name; retrying non-cone"
        git -C "$dest" sparse-checkout set "${sparse_paths[@]}" || true
      }
    else
      echo "[FAIL] Failed to clone $name from $url" >&2
      return 1
    fi
  else
    if ! git clone --depth 1 --filter=blob:none "$url" "$dest"; then
      echo "[FAIL] Failed to clone $name from $url" >&2
      return 1
    fi
  fi
  echo "[OK] $name ready at $dest"
}

FAILED=0

clone_repo "ui-ux-pro-max-skill" "https://github.com/nextlevelbuilder/ui-ux-pro-max-skill.git" "shallow" || FAILED=1
clone_repo "anthropic-skills" "https://github.com/anthropics/skills.git" "sparse" "skills/frontend-design" || FAILED=1
clone_repo "gsap-skills" "https://github.com/greensock/gsap-skills.git" "shallow" || FAILED=1
# React Bits is NOT cloned (full repo contains large showcase assets).
# Install individual components selectively via the @react-bits registry in apps/web/components.json.
clone_repo "uiverse-galaxy" "https://github.com/uiverse-io/galaxy.git" "sparse" "Buttons" "Cards" "Inputs" "Loaders" "Toggle-switches" "Notifications" || FAILED=1
clone_repo "shadcn-ui" "https://github.com/shadcn-ui/ui.git" "sparse" "apps/v4/registry" "packages/shadcn" || FAILED=1
clone_repo "lucide" "https://github.com/lucide-icons/lucide.git" "sparse" "packages/lucide-react" "icons" || FAILED=1

echo ""
echo "Reference bootstrap summary:"
for d in "$REF_DIR"/*; do
  [ -d "$d" ] || continue
  name="$(basename "$d")"
  size="$(du -sh "$d" 2>/dev/null | cut -f1)"
  echo "  - $name ($size)"
done

if [ "$FAILED" -ne 0 ]; then
  echo ""
  echo "WARNING: One or more repositories failed to clone. Review output above." >&2
  exit 1
fi

echo ""
echo "All reference repositories are ready under tooling/reference-libraries/."
