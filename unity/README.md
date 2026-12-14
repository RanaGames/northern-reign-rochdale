# Northern Reign — Unity track

Owner order 2026-12-14: "Let's do the unity build if possible."
**Possible: yes.** See [FEASIBILITY.md](FEASIBILITY.md) for evidence,
[PORT-MAP.md](PORT-MAP.md) for the system-by-system port plan.

## What's here

- `NorthernReignUnity/` — Unity 6.3 LTS (6000.3.30f1) project scaffold +
  vertical slice code (Deeplish block, walk/drive, bird's-eye/chase,
  HUD, cast GLB, save migration). **Uncompiled** until editor + licence.
- `.github/workflows/` — Android (GameCI) + iOS TestFlight (GameCI →
  macOS sign/upload) pipelines, ready to move to a repo root.
- `sync-cast.sh` — copies cast LOD2 GLBs into StreamingAssets.
- Unity CLI 1.3.0 installed at `~/workspace/unity-tools/cli/bin/unity`.

## Gates

1. Owner Unity ID login (`unity auth login`, 5-min window) → free Personal
   licence → editor+modules download 8.33 GB.
2. Apple Developer $99/yr → iPhone TestFlight (shared with Capacitor).
3. Owner phone verdict per stage.

Web build remains the live game throughout. Nothing here publishes,
spends, or touches the test-build/regular links.
