#!/usr/bin/env bash
# Copy the current Northern Reign test-build game into www/ for Capacitor.
#
# Runtime asset layout (verified against centre-fix 39df3f05 source):
#   Page at www/index.html -> Capacitor serves it at /index.html, so
#   location.pathname has no "test-build" segment and the game resolves:
#     cast base  = "cast-preview/"        (you/chiko/sunny/roadman -lod.glb)
#     cast place = "cast-preview/" + "../test-build/models/<id>-lod.glb"
#                  -> /test-build/models/ (ily/zara/salina/tinder/local-woman)
#     car base   = "test-build/models/"   (micra-reduced/focus-police-reduced)
#   www/index.html                              verbatim game HTML
#   www/cast-preview/{you,chiko,sunny,roadman}-lod.glb
#   www/test-build/models/{ily,zara,salina,tinder,local-woman}-lod.glb
#   www/test-build/models/{micra,focus-police}-reduced.glb
#   www/build-info.json                         source paths, sizes, md5s
# Kobe/Master Self are permanently removed: kobe.glb is deliberately NOT copied.
#
# Usage:
#   bash scripts/sync-game.sh [--dry-run] [--source PATH] [--cast-dir PATH]
#                             [--models-dir PATH] [--www PATH]
# Env overrides: NR_GAME_HTML, NR_CAST_DIR, NR_MODELS_DIR, NR_WWW_DIR
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
DRY_RUN=0
SOURCE="${NR_GAME_HTML:-$APP_DIR/../test-build/index.html}"
CAST_DIR="${NR_CAST_DIR:-$APP_DIR/../cast-preview}"
MODELS_DIR="${NR_MODELS_DIR:-$APP_DIR/../test-build/models}"
WWW="${NR_WWW_DIR:-$APP_DIR/www}"

while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=1; shift ;;
    --source) SOURCE="$2"; shift 2 ;;
    --cast-dir) CAST_DIR="$2"; shift 2 ;;
    --models-dir) MODELS_DIR="$2"; shift 2 ;;
    --www) WWW="$2"; shift 2 ;;
    *) echo "unknown arg: $1" >&2; exit 2 ;;
  esac
done

[ -f "$SOURCE" ] || { echo "ERROR: game HTML not found: $SOURCE" >&2; exit 1; }
[ -d "$CAST_DIR" ] || { echo "ERROR: cast dir not found: $CAST_DIR" >&2; exit 1; }
[ -d "$MODELS_DIR" ] || { echo "ERROR: models dir not found: $MODELS_DIR" >&2; exit 1; }
grep -q "Northern Reign" "$SOURCE" || { echo "ERROR: $SOURCE is not Northern Reign" >&2; exit 1; }

CAST_FILES="you-lod.glb chiko-lod.glb sunny-lod.glb roadman-lod.glb"
MODEL_FILES="ily-lod.glb zara-lod.glb salina-lod.glb tinder-lod.glb micra-reduced.glb focus-police-reduced.glb"
# local-woman lives in cast-preview/ in the repo, test-build/models/ locally.
LOCAL_WOMAN="${NR_LOCAL_WOMAN:-}"
for cand in "$MODELS_DIR/local-woman-lod.glb" "$CAST_DIR/local-woman-lod.glb" "$CAST_DIR/local-woman-lod2-q.glb"; do
  [ -f "$cand" ] && { LOCAL_WOMAN="$cand"; break; }
done
[ -n "$LOCAL_WOMAN" ] && [ -f "$LOCAL_WOMAN" ] || { echo "ERROR: local-woman-lod.glb not found" >&2; exit 1; }
for f in $CAST_FILES; do [ -f "$CAST_DIR/$f" ] || { echo "ERROR: missing $CAST_DIR/$f" >&2; exit 1; }; done
for f in $MODEL_FILES; do [ -f "$MODELS_DIR/$f" ] || { echo "ERROR: missing $MODELS_DIR/$f" >&2; exit 1; }; done

md5_of() { if command -v md5sum >/dev/null 2>&1; then md5sum "$1" | cut -d' ' -f1; else md5 -q "$1"; fi; }
size_of() { wc -c < "$1" | tr -d ' '; }

echo "source : $SOURCE ($(size_of "$SOURCE") bytes, md5 $(md5_of "$SOURCE"))"
echo "cast   : $CAST_DIR"
echo "models : $MODELS_DIR"
echo "www    : $WWW"
if [ "$DRY_RUN" = "1" ]; then echo "DRY RUN — nothing written."; exit 0; fi

rm -rf "$WWW/cast-preview" "$WWW/test-build"
mkdir -p "$WWW/cast-preview" "$WWW/test-build/models"
cp "$SOURCE" "$WWW/index.html"
for f in $CAST_FILES; do cp "$CAST_DIR/$f" "$WWW/cast-preview/$f"; done
for f in $MODEL_FILES; do cp "$MODELS_DIR/$f" "$WWW/test-build/models/$f"; done
cp "$LOCAL_WOMAN" "$WWW/test-build/models/local-woman-lod.glb"

{
  echo "{"
  echo "  \"syncedAt\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\","
  echo "  \"source\": \"$SOURCE\","
  echo "  \"indexBytes\": $(size_of "$WWW/index.html"),"
  echo "  \"indexMd5\": \"$(md5_of "$WWW/index.html")\","
  echo "  \"assets\": ["
  first=1
  for g in "$WWW"/cast-preview/*.glb "$WWW"/test-build/models/*.glb; do
    [ "$first" = "1" ] || echo ","
    first=0
    rel="${g#$WWW/}"
    printf '    {"path": "%s", "bytes": %s, "md5": "%s"}' "$rel" "$(size_of "$g")" "$(md5_of "$g")"
  done
  echo ""
  echo "  ]"
  echo "}"
} > "$WWW/build-info.json"
cat "$WWW/build-info.json"
echo "OK: www synced. Next: npx cap sync ios"
