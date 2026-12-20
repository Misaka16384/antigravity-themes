#!/usr/bin/env bash
set -euo pipefail

ONLY="all"
PLUGINS_DIR="${HOME}/.gemini/config/plugins"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --only)
      ONLY="${2:-}"
      shift 2
      ;;
    --dir)
      PLUGINS_DIR="${2:-}"
      shift 2
      ;;
    -h|--help)
      echo "Usage: ./install.sh [--only all|mortis|agy] [--dir <plugins-dir>]"
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      echo "Usage: ./install.sh [--only all|mortis|agy] [--dir <plugins-dir>]" >&2
      exit 1
      ;;
  esac
done

case "$ONLY" in
  all)    TARGETS=("mortis-avemujica" "agy-orbital") ;;
  mortis) TARGETS=("mortis-avemujica") ;;
  agy)    TARGETS=("agy-orbital") ;;
  *)
    echo "Invalid --only value: '$ONLY' (expected: all, mortis, agy)" >&2
    exit 1
    ;;
esac

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mkdir -p "$PLUGINS_DIR"

for NAME in "${TARGETS[@]}"; do
  SRC="${REPO_ROOT}/plugins/${NAME}"
  DST="${PLUGINS_DIR}/${NAME}"
  if [[ ! -d "$SRC" ]]; then
    echo "Plugin source folder not found: $SRC" >&2
    exit 1
  fi
  rm -rf "$DST"
  cp -R "$SRC" "$DST"
  rm -f "${DST}/assets/states/.current_state"
  echo "[OK] Installed ${NAME} -> ${DST}"
done

if ! command -v node >/dev/null 2>&1; then
  echo "[Note] 'node' was not found on PATH. Themes & seated idle pets work normally, but live working/failed pet transitions require Node.js on PATH."
else
  echo "[OK] Node.js detected ($(command -v node)) — live desk-pet state hooks enabled."
fi

echo ""
echo "Next step: Reload Antigravity, open Settings > Appearance > Preset (or Customizations > Plugins), and select 'Mortis' or 'Agy Orbital'."
