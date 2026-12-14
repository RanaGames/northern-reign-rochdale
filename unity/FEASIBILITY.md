# Northern Reign Unity — feasibility (verified 2026-12-14)

Owner order: "Let's do the unity build if possible." Short answer: **yes,
possible** — with two owner taps (Unity ID licence, Apple $99 for iPhone
install) and one honest caveat (CI licence activation for Personal is the
weak link; three workarounds below). Nothing here was spent, enrolled, or
published. Web test build untouched.

## 1. Editor on this VM — YES, deferred download on purpose

- VM: Ubuntu 24.04.5 LTS x86_64 (Unity-supported Linux), 4 cores, 123 GB
  disk free, 7.8 GB RAM **shared with parallel lanes (~0.7 GB available at
  check time)**. Unity recommends ≥8 GB RAM for the Editor alone.
- **Unity CLI 1.3.0 installed** to `~/workspace/unity-tools/cli/bin/unity`
  (official installer, checksum-verified by the installer itself).
  State: signed out, no licence, no editors.
- Current LTS: **Unity 6.3 LTS, newest patch 6000.3.30f1** (CLI
  `editors -r` live listing; supported to Dec 2027). 6.6 is the newest
  Update release, 6.7 LTS in beta, 7.0 alpha — new production work belongs
  on 6.3 LTS.
- Dry-run sizes (CLI `--dry-run`, exact):
  - Editor alone: **4.56 GB** download (~8 GB installed per field reports)
  - Editor + Android module (SDK/NDK r27c/OpenJDK 17/CMake) + iOS module:
    **8.33 GB** total download
- **Decision: editor download deferred** until (a) owner Unity ID login —
  the editor won't run unlicensed anyway, so downloading now buys nothing —
  and (b) RAM frees up from parallel lanes. Download is resumable
  (`--resume`) and RAM-light; extraction + first import is the heavy part.
  Exact command when green-lit:
  `unity install 6000.3.30f1 -m android ios -y --accept-eula`
  (headless variant exists: `--headless`).
- Headless batchmode on Linux is proven in the wild for 6000.3
  (`Unity -batchmode -nographics -executeMethod ...` assembling scenes and
  producing builds in an Ubuntu 24.04 container, Oct 2026 field report).

## 2. Licence — owner tap #1 (free)

- **Unity Personal is free** under US$200K revenue+funding in trailing
  12 months; no royalty, no runtime fee (cancelled Sep 2024), splash
  optional in Unity 6. Owner qualifies trivially.
- Activation route on this VM: `unity auth login` (browser OAuth, ~5 min
  window) then `unity license activate --personal --accept-eula`.
  **Owner must do the login** — his Unity ID, his password, never in chat.
  If he has no Unity ID, creating one is a 2-minute signup.
- Manual `.alf` → `.ulf` offline activation is reported broken/closed for
  Personal (redirect loop, Oct 2026; offline activation is
  Enterprise/Industry territory now). New Personal activations write a
  machine-bound entitlement (`UnityEntitlementLicense.xml`, ~30-day
  refresh), **not** a portable `.ulf`.
- Consequence for CI: GameCI's documented Personal route needs
  `UNITY_LICENSE` = `.ulf` contents + email + password. If no `.ulf` is
  produced, options in order of preference:
  1. **Self-hosted GitHub Actions runner on this VM** — licence already
     activated here, machine-bound entitlement works, builds Android/Linux
     locally; iOS Xcode step still goes to a macOS runner. Cost: VM RAM/CPU
     during builds. This is the cleanest free route.
  2. Check after activation whether a legacy `.ulf` exists at
     `~/.local/share/unity3d/Unity/Unity_lic.ulf` — if yes, GameCI hosted
     runners work as documented.
  3. Unity Build Automation (Unity's cloud) — pricing changed Mar 2026,
     verify before committing; free tier historically included macOS
     minutes for iOS.
  4. Unity Pro serial (US$2,310/seat/yr) — only if revenue ever justifies;
     not needed now.

## 3. Platform modules / IL2CPP

- Android module on Linux: full APK/AAB builds on this VM or CI.
  IL2CPP + NDK r27c included in the module set above; 64-bit ARM required
  by Play. Signing key: reuse RanaGames keystore discipline from APK work.
- iOS module on Linux: produces the **Xcode project only**. Final
  compile/sign/TestFlight upload needs macOS + Xcode regardless of engine —
  GitHub Actions `macos-15` runner (free on public repos, ~$0.062/min
  private) does that step; workflow scaffolded.
- IL2CPP mandatory on iOS, required for 64-bit Android — set in
  `SceneSetup.cs`. First IL2CPP build is slow (C++ compile); cache Library.

## 4. Project scaffold — DONE (licence-independent)

`NorthernReignUnity/` — Unity 6000.3.30f1 project:
- `Packages/manifest.json`: glTFast 6.20.0 (Unity's own GLB importer,
  editor + runtime), Input System 1.14.2, uGUI 2.0.0, core modules.
  **Cinemachine deliberately not included** in the slice — custom rig is
  lighter and bird's-eye/chase are simple; revisit at chase-polish stage.
  **Built-in render pipeline** for the slice (hand-authoring URP assets
  without an editor is fragile); URP decision at playable-Deeplish stage.
- `Assets/Scripts/`: Bootstrap, DeeplishBlockGenerator (procedural terrace
  rows, Milkstone×Tweedale junction, corner shop, lamps — deterministic
  seed, RT93-kit parameters), PlayerController (joystick+WASD,
  camera-relative), CameraRig (bird's-eye heart + chase toggle, occlusion
  pull-in), CarController (enter/drive/exit, arcade kinematic, placeholder
  speeds flagged owner-tune), TouchJoystick, HudController (cash/clock,
  tasks top-centre per owner verdict, minimap placeholder), GameState,
  SaveMigration (dale.save.v1 envelope import, raw preserved verbatim),
  CastModelLoader (glTFast runtime GLB, fallback capsule, height
  normalise).
- `Assets/Editor/`: SceneSetup (creates DeeplishSlice scene + build
  settings + bundle IDs + IL2CPP), BuildScript (Android/iOS-Xcode/Linux
  batchmode builds).
- `sync-cast.sh` copies existing cast LOD2 GLBs (you/Chiko/Sunny/roadman,
  1.1–1.3 MB each) into StreamingAssets.
- **Compile status: UNCOMPILED.** No editor, no dotnet/mono on VM.
  Structural checks only (manifest JSON parses, brace/paren balance).
  First editor open is the real compile gate; expect small API fixes.

## 5. Build pipeline — scaffolded

`.github/workflows/unity-android.yml` (GameCI unity-builder v4, Android)
and `unity-ios-testflight.yml` (GameCI iOS Xcode project on Ubuntu →
macOS sign + altool TestFlight upload). Secrets needed:
Unity: `UNITY_LICENSE`/`UNITY_EMAIL`/`UNITY_PASSWORD` (or self-hosted
runner, no Unity secrets). Apple: `APPLE_CERTIFICATE` (.p12 b64),
`APPLE_CERTIFICATE_PASSWORD`, `APPLE_PROVISIONING_PROFILE`,
`APPLE_TEAM_ID`, `APP_STORE_CONNECT_API_KEY` (.p8 b64),
`APP_STORE_CONNECT_KEY_ID`, `APP_STORE_CONNECT_ISSUER_ID`.
**Apple Developer $99/yr is owner tap #2** — same enrolment as the
Capacitor route, shared signing assets. Android needs no store fee to
sideload; Play Console is $25 one-time if ever wanted.

## 6. Cost table

| Item | Cost |
|---|---|
| Unity Personal | £0 (under $200K threshold) |
| Editor/modules download | £0, 8.33 GB |
| GitHub Actions public repo | £0 (incl. macOS minutes) |
| GitHub Actions private | macOS ~$0.062/min, Linux ~$0.006/min |
| Apple Developer Program | $99/yr (iPhone install gate) |
| Google Play Console | $25 one-time (optional, sideload free) |
| Asset Store / models / animations | £0 planned — existing GLBs + procedural; owner previously parked Unity over model/animation money, this plan spends none |

## 7. Timeline classes (ranges, swing factors named)

- **Vertical slice on owner's iPhone** (Deeplish block, walk, drive, HUD,
  cast model): days of agent work once licence + Apple taps land.
  Swing: first-compile API fixes, IL2CPP first build, TestFlight review
  processing (15–30 min typical), licence CI route chosen.
- **Playable Deeplish** (district streets, interiors hero set, NPC
  presence, dealing loop, police Stage 1, saves): weeks. Swing: how much
  web data (anchors/registry) exports cleanly vs re-authoring; animation
  quality bar for cast; phone perf tuning.
- **Full parity** with web Waves 0–10 systems: months, staged district by
  district. Swing: mission/social/faction depth, traffic, audio rebuild,
  owner's feel verdicts per system. Web build stays the live game during
  transition; Unity earns promotion system by system, never big-bang.

## 8. Owner taps (exact)

1. **Unity ID**: create/sign in when Neo runs `unity auth login` and sends
   the link (5-minute window — coordinate live). Then Personal licence
   activates free.
2. **Apple Developer $99/yr** enrolment (shared with Capacitor route) —
   only needed for iPhone install/TestFlight; Android slice needs neither
   tap beyond Unity ID.
3. Phone verdicts per stage, as always — his thumbs are the gate.

## Next step

Owner Unity ID login → editor+modules download (8.33 GB, resumable) →
first compile of slice → scene setup batchmode → Android APK proof →
iOS TestFlight once Apple enrolment lands.
