#!/usr/bin/env bash
# Copy the current Northern Reign Director 36 SPLIT test build into www/.
# Source layout (repo test-build/ or local director36-split/):
#   index.html  game/{engine,world,menu,models,systems}/*.js  game/manifest.json
#   cast-preview/{you,chiko,sunny,roadman}-lod.glb
#   test-build/models/{ily,zara,salina,tinder,local-woman}-lod.glb + cars
# www/ mirrors that layout exactly, so every relative path resolves as on
# GitHub Pages: game/... , cast-preview/... , test-build/models/... and
# ../test-build/models/... (from /index.html -> /test-build/models/).
# Kobe/Master Self permanently removed: kobe.glb deliberately NOT copied.
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
WWW="${NR_WWW_DIR:-$APP_DIR/www}"
SRC="${NR_SOURCE_DIR:-}"
if [ -z "$SRC" ]; then
  if [ -f "$APP_DIR/../test-build/index.html" ]; then SRC="$APP_DIR/../test-build";
  elif [ -f "$APP_DIR/../director36-split/index.html" ]; then SRC="$APP_DIR/../director36-split";
  else echo "ERROR: split source not found" >&2; exit 1; fi
fi
[ "${1:-}" = "--source-dir" ] && SRC="$2"
for p in index.html game/manifest.json game/engine/00.js game/world/09.js game/menu/10.js \
  cast-preview/you-lod.glb cast-preview/chiko-lod.glb cast-preview/sunny-lod.glb cast-preview/roadman-lod.glb \
  test-build/models/zara-lod.glb test-build/models/salina-lod.glb test-build/models/tinder-lod.glb \
  test-build/models/local-woman-lod.glb test-build/models/micra-reduced.glb test-build/models/focus-police-reduced.glb; do
  [ -f "$SRC/$p" ] || { echo "ERROR: missing $SRC/$p" >&2; exit 1; }
done
grep -q "Northern Reign" "$SRC/index.html" || { echo "ERROR: not Northern Reign" >&2; exit 1; }
md5_of() { if command -v md5sum >/dev/null 2>&1; then md5sum "$1" | cut -d' ' -f1; else md5 -q "$1"; fi; }
echo "source: $SRC index md5 $(md5_of "$SRC/index.html")"
rm -rf "$WWW/game" "$WWW/cast-preview" "$WWW/test-build"
mkdir -p "$WWW"
cp "$SRC/index.html" "$WWW/index.html"
cp -R "$SRC/game" "$WWW/game"
cp -R "$SRC/cast-preview" "$WWW/cast-preview"
mkdir -p "$WWW/test-build"
cp -R "$SRC/test-build/models" "$WWW/test-build/models"
rm -f "$WWW/cast-preview/kobe.glb" "$WWW/test-build/models/kobe.glb"
# build-info: every bundled file with bytes+md5
python3 - "$WWW" "$SRC" <<'PY'
import os,sys,hashlib,json,datetime
www,src=sys.argv[1],sys.argv[2]
files=[]
for d,_,fs in os.walk(www):
    for f in sorted(fs):
        p=os.path.join(d,f); rel=os.path.relpath(p,www)
        if rel=="build-info.json": continue
        data=open(p,'rb').read()
        files.append({"path":rel,"bytes":len(data),"md5":hashlib.md5(data).hexdigest()})
info={"syncedAt":datetime.datetime.utcnow().isoformat()+"Z","build":"Director 36 split",
 "source":src,"indexMd5":hashlib.md5(open(os.path.join(www,'index.html'),'rb').read()).hexdigest(),
 "fileCount":len(files),"totalBytes":sum(f["bytes"] for f in files),"files":files}
open(os.path.join(www,"build-info.json"),"w").write(json.dumps(info,indent=1))
print("www files",len(files),"bytes",info["totalBytes"],"indexMd5",info["indexMd5"])
PY
echo "OK: www synced (split Director 36). Next: npx cap sync ios"
