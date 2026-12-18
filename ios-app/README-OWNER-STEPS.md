# Northern Reign on your iPhone as a real app — owner steps

Plain words first, details after.

## The honest bit (read this before spending anything)

The white screen is your iPhone running out of memory for the web page and
killing it. An app built this way (Capacitor) is **the same WebKit engine as
Safari, wrapped in an app shell**. It is not a magic memory fix.

What the app shell *does* buy you:

- **No Safari tab** — fullscreen, home-screen icon, no browser bars, no tab
  to get evicted/reloaded by Safari's tab management.
- **Game files live on the phone** — no 25 MB download, no GitHub Pages
  cache weirdness, instant start, works offline.
- **Durable storage** — saves in app storage, not Safari website data that
  iOS can purge.
- **TestFlight updates** — new build lands on your phone like a real app.

What it does **not** do: raise the memory ceiling. If the game leaks or
spikes past the limit, the app version can still white-screen — it just
recovers as an app restart instead of a tab reload. **The crash/leak fixes
still have to happen either way.** The only true escape from the WebKit
ceiling is native rendering (the Unity route, parked — summary at the end).

So: this route is worth it for feel, saves and updates. It is not a
substitute for fixing the crash. Both tracks run in parallel.

## What it costs

| Route | Cost | What you get |
|---|---|---|
| PWA home-screen icon | **$0** | Test today, 2 minutes (below) |
| Free sideload (AltStore/SideStore) | $0 | Real app, expires every **7 days**, needs a computer to refresh |
| Apple Developer + TestFlight | **$99/year** | Proper app, builds last 90 days, no computer ever, shareable to testers |

GitHub build minutes: the game repo is public, so macOS runner minutes are
**free**. (If the repo ever goes private, macOS minutes bill at 10× — a
build is roughly 10–20 billed minutes ×10, still small, but not free.)

## Step 0 — free test today: home-screen PWA (2 minutes, your tap)

1. Open the test-build link in **Safari** on your phone.
2. Share button → **Add to Home Screen**.
3. Launch it from the icon: fullscreen, no Safari bars.

This tells us how much of the pain is Safari-the-browser vs the game itself,
before you spend $99. Same engine, so if it still white-screens at ~40s,
that's the memory ceiling talking, and the leak fix is the priority.

## Step 1 — enrol in Apple Developer ($99/year, your tap, ~15 min)

Only you can do this — it's your identity and your card.

1. On your iPhone, install the **Apple Developer** app from the App Store.
2. Sign in with your Apple ID → Account → **Enrol** → Individual.
3. Pay $99/year. Approval is usually same-day, sometimes 24–48h.
4. You get a **Team ID** (10 characters) — Neo needs that value.

No company needed. "Individual" is fine; your name shows as the seller if it
ever goes public, which is a later decision.

## Step 2 — create the app record (your tap, ~5 min, Neo can walk you through)

1. Go to **appstoreconnect.apple.com** → My Apps → **+** → New App.
2. Platform iOS, name **Northern Reign**, bundle ID
   **com.ranagames.northernreign** (register it when prompted — this ID is
   permanent once used, so shout if you want a different one *before* this
   step), SKU anything (e.g. `northern-reign`).
3. That's it — no store listing, screenshots or review needed for TestFlight
   internal testing.

## Step 3 — API key so GitHub can sign + upload (your tap, ~5 min)

1. App Store Connect → Users and Access → Integrations → **App Store
   Connect API** → generate a key with **App Manager** role.
2. Download the `.p8` file — **Apple only lets you download it once.**
   Send it to Neo / store it safely; it never goes in the repo.
3. Note the **Key ID** and **Issuer ID** shown on that page.

## Step 4 — secrets into GitHub (Neo does, from values you provide)

Repo → Settings → Secrets and variables → Actions:

| Secret | Value |
|---|---|
| `APPLE_TEAM_ID` | 10-char Team ID from Step 1 |
| `ASC_KEY_ID` | Key ID from Step 3 |
| `ASC_ISSUER_ID` | Issuer ID from Step 3 |
| `ASC_PRIVATE_KEY_BASE64` | the `.p8` file, base64-encoded (Neo prepares) |

## Step 5 — first builds (Neo does)

1. Neo copies `ios-app/` into the repo and the workflow file to the repo
   root `.github/workflows/` (GitHub only runs workflows from the root).
2. First run in **simulator mode** — free, no secrets, proves it compiles
   on Apple's toolchain.
3. Then **testflight mode** — signed build uploads automatically.
4. You install **TestFlight** from the App Store, accept the invite email,
   install Northern Reign. Every future build: Neo pushes, you tap Update.

## The free sideload alternative (no $99)

AltStore / SideStore sign the app with a free Apple ID. Catch, from last
time we looked: **first install needs a computer** (Mac or Windows) and the
app **expires every 7 days** unless refreshed from that computer. You parked
this before for exactly those reasons. It still exists if you want a
one-off proof on your phone before paying — but TestFlight is the route
that stays out of your way.

## What Neo does vs your taps

**Yours (only you can):** PWA test · enrol + pay · app record · API key
download · TestFlight install.
**Neo's:** everything in this folder, repo setup, secrets, builds, fixes,
icon/splash, version bumps, reading build failures.

## What's in this folder

- `capacitor.config.json` — app identity (`com.ranagames.northernreign`),
  fullscreen/splash/status-bar settings.
- `package.json` — Capacitor pinned at **8.7.1** (stable line: Node 22,
  Xcode 26, iOS 15+; your iPhone 13 is well inside). Capacitor 9 exists;
  deliberately not on the bleeding edge for the first build.
- `ios/` — the real generated Xcode project, icon + splash already swapped
  to Northern Reign art, status bar hidden, portrait menus + landscape
  gameplay preserved.
- `scripts/sync-game.sh` — copies the current test-build game + cast models
  into `www/` verbatim (never edits the game), writes `build-info.json`
  with md5s so we always know which build is in the app.
- `.github/workflows/ios-testflight.yml` — macOS runner build/sign/upload.
- `resources/` — 1024 icon + 2732 splash source art (from the existing
  installer icon).

## The Unity route (true browser escape, parked)

Native rendering has no WebKit ceiling — full memory budget, real GPU
pipeline. Cost: a port, not a wrapper — weeks of work, models/animation
pipeline, and your call from before was to do it right later rather than
half-done now, gated on traction/money for assets. Nothing in this folder
blocks it; Capacitor now, Unity if/when you say go.

## Risks / unknowns

- **Memory ceiling stays** until leak/spike fixes land — app may still
  crash, just more gracefully.
- First CI build is unproven until run (simulator mode first, free).
- Bundle ID is permanent once the app record exists — confirm before Step 2.
- Saves don't migrate automatically from Safari to the app (separate
  storage). Export/import or a fresh start is a decision for first install.
- Apple enrolment approval can take 24–48h; nothing else can start
  TestFlight-side until it lands (simulator compile check can).
