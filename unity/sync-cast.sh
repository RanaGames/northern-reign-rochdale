#!/usr/bin/env bash
# Copy existing cast LOD2 GLBs into the Unity project StreamingAssets.
set -euo pipefail
SRC="$HOME/workspace/northern-reign/models/rigging"
DST="$HOME/workspace/northern-reign/unity/NorthernReignUnity/Assets/StreamingAssets/cast"
mkdir -p "$DST"
cp "$SRC/hooded-lod2-q.glb"  "$DST/you-lod.glb"
cp "$SRC/chiko-lod2-q.glb"   "$DST/chiko-lod.glb"
cp "$SRC/sunny-lod2-q.glb"   "$DST/sunny-lod.glb"
cp "$SRC/roadman-lod2-q.glb" "$DST/roadman-lod.glb"
ls -lh "$DST"
