# Northern Reign — FREE iOS sideload route (no $99 Apple Developer fee)

Owner decision 2026-12-14: can't pay the Apple Developer fee today, wants
the other way. This is that way. Nothing here spends, enrols, or publishes.
Web build stays live; Unity slice earns promotion on owner phone verdict.

## The short version

Neo builds an **unsigned `.ipa`** on GitHub's free macOS machines. The
owner's iPhone signs it **on-device with his own free Apple ID** via
SideStore / AltStore / AltLoad. Free signing = Apple's Personal Team rules:

- **7-day expiry** — provisioning profile dies 7 days after issue; app
  won't open until refreshed (re-signed). Refresh takes ~1 minute on Wi-Fi.
- **3 sideloaded apps max** on the phone at once (the store app itself
  counts as one, so Northern Reign + store + 1 spare).
- **10 App IDs / 3 devices** per rolling 7 days — irrelevant for one game,
  but don't install junk sideloads and burn slots.
- No TestFlight, no App Store, no sharing the build with friends' phones
  (each phone signs with its own Apple ID; a friend could sideload the
  same IPA themselves, that's their call).

Source: Apple, "Developer account overview / compare memberships" —
Personal Team: up to 10 App IDs expiring after 7 days, up to 3 devices
expiring after 7 days, up to 3 apps per device, provisioning profiles
expire 7 days from issuance.
https://developer.apple.com/support/compare-memberships/

## Ranked install routes (owner reality: iPhone 13, Kitchener, computer access unknown)

### 1. SideStore — recommended if a computer is available ONCE
- iOS 15.0+ (widest support of the three), passcode required, Wi-Fi required
  (cellular alone not enough for install/refresh).
- One-time setup on a computer: Windows 8+, macOS High Sierra+, recent
  Linux, or unenrolled Chromebook. Tool: **iloader** (official SideStore
  installer) over USB; phone trusts computer; sign in with Apple ID in
  iloader; "Install SideStore (Stable)".
- On phone: **LocalDevVPN** from the App Store (free, by jkcoxson) — a
  loopback VPN that lets SideStore talk to the phone's own developer
  services. Must be connected for every install/update/refresh. Normal
  traffic does not route through it.
- After setup: computer never needed again unless the pairing file expires
  (iOS update/reset can do that — then one more iloader session).
- Refresh: open SideStore on Wi-Fi with LocalDevVPN on, tap Refresh.
  Can be set to refresh in background opportunistically; manual weekly
  tap is the reliable habit.
- Official docs: https://docs.sidestore.io (prerequisites + installation).
  iloader: https://github.com/nab138/iloader

### 2. AltLoad — recommended ONLY if iOS 27+ and NO computer at all
- Newer, smaller project (Dec 2026). Installs AltStore/SideStore fully
  on-device, signed with own Apple ID, no shared certificate.
- **iOS 27+**: no computer, pairing on-device (code in Settings >
  Privacy & Security > Developer Mode > Pair with AltLoad).
- **iOS 17.4–26**: still needs a pairing file made once on a computer
  (iloader/idevice_pair) — so no advantage over SideStore there.
- **iOS 17.3 and earlier**: unsupported.
- Install route uses a DNS profile from their site + signed install tap.
  That is a bigger trust ask than SideStore. Official sources ONLY:
  https://altload.org and https://github.com/mirazbakis/AltLoad — the
  project itself warns copies elsewhere could steal Apple ID password /
  pairing data, because AltLoad handles both.
- Verdict: legitimate-looking, open source, but young. Use it if it's the
  only no-computer path; prefer SideStore when a computer exists once.

### 3. AltStore Classic — if a Mac/Windows PC stays on home Wi-Fi
- Current AltStore Classic 2.3.x requires **iOS 17.4+**; initial install
  via **AltServer** on Mac (macOS 11+) or Windows 10+ (iTunes+iCloud from
  Apple directly, not Microsoft Store versions).
- **Remote AltServer** (2.3+, Sep 2026): after one pairing setup with a
  computer + LocalDevVPN, install/refresh from anywhere with Wi-Fi,
  computer need not stay connected.
- Classic mode: AltServer running on same Wi-Fi refreshes in background —
  nicest refresh experience IF a computer lives at home awake.
- Official: https://altstore.io — release notes:
  https://faq.altstore.io/release-notes/altstore

### Not recommended
- "Free install" websites / shared-certificate services: apps signed with
  strangers' certs get revoked by Apple without notice, and credential
  phishing is common. Never.
- EU/Japan/Brazil alternative marketplaces (AltStore PAL etc.): owner is
  in Canada — not eligible.

## Developer Mode (all routes, iOS 16+)
Required to run development-signed apps. Apple: Settings > Privacy &
Security > Developer Mode > on > Restart > after reboot swipe up, tap
Enable, enter passcode. The toggle may only appear after a sideloaded app
is installed or the phone has paired with a computer once. Developer Mode
reduces device security slightly — that's the trade, stated plainly.
https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device
Also trust the developer profile: Settings > General > VPN & Device
Management > your Apple ID > Trust (first install only).

## Security rules (non-negotiable)
- Apple ID password goes ONLY into official SideStore/iloader, AltStore/
  AltServer, or AltLoad from official sources above. Never in chat, never
  to Neo, never on a lookalike site.
- Signing talks to Apple's servers; a modified tool could send the
  password elsewhere — hence official sources only.
- Consider a secondary Apple ID for sideloading if the main one is
  precious; trade-off: 2FA prompts and another account to manage. Owner's
  call, not required.
- Pairing file = keys to install apps on the phone. Don't share it.

## What Neo prepares vs owner taps

Neo (no owner needed):
1. Unity slice compile + scene (editor downloading; licence already active).
2. Unsigned IPA via CI: `.github/workflows/unity-ios-unsigned-ipa.yml`
   (Unity Xcode project → xcodebuild `CODE_SIGNING_ALLOWED=NO` →
   `Payload/*.app` zipped as `.ipa` artifact). Capacitor fallback:
   `.github/workflows/capacitor-ios-unsigned-ipa.yml` (same packaging;
   remember Capacitor = WKWebView, same memory ceiling — fallback only).
3. Android APK proof in parallel (no fee, no expiry) — aunt's phone /
   any Android. Workflow already scaffolded: `unity-android.yml`.
4. Deliver IPA file + exact tap sequence for the chosen route; reminder
   cadence for the 7-day refresh if owner wants it.

Owner taps (once):
1. Answer two questions: **iOS version** (Settings > General > About) and
   **computer access** (any Windows/Mac/Linux for 15 minutes, once?).
2. Install LocalDevVPN (App Store) + connect, allow VPN config.
3. Route setup: iloader session (SideStore) / AltServer install
   (AltStore) / altload.org flow (AltLoad iOS 27). Apple ID sign-in + 2FA
   done by owner on the device/computer, password never shared.
4. Developer Mode on + restart + Enable; trust profile.
5. Download IPA (Files), open in SideStore/AltStore (+ button), install.

Owner taps (weekly, ~1 minute):
- On Wi-Fi: LocalDevVPN on → SideStore/AltStore → Refresh All. Done
  before day 7. Set a phone reminder for day 6.

## What breaks, honestly
- **Expiry**: miss the refresh and the app won't open (icon stays).
  Refreshing after expiry revives it; no reinstall needed if the store
  app itself is still valid — refresh the store first if it also expired
  (worst case: redo the one-time computer setup).
- **3-app limit**: store + Northern Reign + 1. A fourth sideload refuses
  until one is deleted/deactivated.
- **Pairing file expiry** after iOS updates/resets: SideStore refresh
  stops working until iloader re-places the pairing file (computer once).
- **Certificate revocation**: if Apple/tooling revokes the dev cert (e.g.
  too many certs created), apps signed with it stop until re-signed.
  Refresh fixes it in the normal case.
- **Entitlements**: free signing strips paid entitlements (push, iCloud,
  app groups, increased-memory-limit may not survive). Slice needs none.
- **Updates**: new IPA installed over the old via the store = update in
  place. Same bundle ID is essential — Neo keeps it stable.

## Save data survival
- **Refresh (re-sign in place)**: app container untouched — saves survive.
- **Update install over existing app (same bundle ID, same store)**:
  container preserved — saves survive.
- **Delete + reinstall**: container destroyed — saves GONE. Never delete
  to fix expiry; refresh instead.
- **Switching store/signing identity** can change the effective bundle ID
  suffix some tools append — treat as reinstall risk. Pick one route and
  stay on it.
- Belt-and-braces for later: in-game export/import save code (web build
  already has `dale.*` migration path in SaveMigration.cs) before any
  route switch. iCloud device backup may include sideloaded app data but
  restore of sideloaded apps themselves is not guaranteed — don't rely
  on it.

## Interim while Unity slice compiles
- **PWA home-screen test** (free, tonight): Safari → test-build link →
  Share → Add to Home Screen → play from icon, time how long it survives
  vs the ~40s Safari-tab crash. Diagnostic + playable stopgap.
- **Android APK**: first Unity proof target, no Apple anything. If it
  runs smooth on Android, iOS sideload is packaging, not a new risk.

## When the $99 becomes worth it
TestFlight (90-day builds, friends/family installs, no weekly refresh,
no 3-app limit) and eventual App Store. Sideload route is a bridge, not
the destination — but it gets the Unity slice on the owner's iPhone 13
this week for $0.

## Sources
- Apple Personal Team limits: https://developer.apple.com/support/compare-memberships/
- Apple Developer Mode: https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device
- SideStore docs: https://docs.sidestore.io · iloader: https://github.com/nab138/iloader
- AltStore: https://altstore.io · release notes: https://faq.altstore.io/release-notes/altstore
- AltLoad (official only): https://altload.org · https://github.com/mirazbakis/AltLoad

---

# OWNER UPDATE 2026-12-14: latest iOS, NO computer, phone-only later today

## Does "latest iOS" qualify for phone-only?
AltLoad phone-only (no computer, on-device pairing) requires **iOS 27 or
later**. iOS 17.4–26 still needs a pairing file made once on a computer;
17.3 and earlier unsupported. Official source: https://altload.org and
https://github.com/mirazbakis/AltLoad (only official sources — project
warns copies elsewhere could steal Apple ID password/pairing data, since
AltLoad handles both).
- If Settings > General > About shows **27.x** → phone-only route below.
- If it shows 26.x or lower → phone-only AltLoad does NOT work; use
  fallback section. "Latest" for iPhone 13 in Dec 2026 should be 27.x,
  but verify the number before starting — 2 minutes, saves an hour.

## Phone-only step-by-step (AltLoad → SideStore → Northern Reign)
Do on Wi-Fi, phone charged/plugged in, ~20-30 min first time.
Password rule: Apple ID password only into AltLoad/SideStore from official
sources above, never in chat.

1. Check iOS version: Settings > General > About. Need 27.x.
2. Install **LocalDevVPN** from the App Store (free). Open it, allow the
   VPN configuration, enter passcode if asked. Leave it installed; connect
   it whenever installing/refreshing.
3. Install **WireGuard** from the App Store if AltLoad asks for its tunnel
   (AltLoad DNS/tunnel profile step). Only add profiles altload.org itself
   serves during its flow.
4. Safari → **https://altload.org** (type it yourself, don't follow ads/
   search-result lookalikes). Accept Terms, add the DNS profile when
   prompted (Settings will ask to install profile — approve), tap the
   signed install. AltLoad icon appears on Home Screen.
5. Open AltLoad. Sign in with Apple ID when asked (+2FA code from Apple).
   This signs apps with YOUR free account — 7-day expiry, 3-app limit.
6. Pair: AltLoad > Tools > Pair. Then Settings > Privacy & Security >
   Developer Mode — turn Developer Mode ON (restart, swipe up, Enable,
   passcode), and tap **Pair with AltLoad**, enter the code AltLoad shows.
7. In AltLoad, with LocalDevVPN connected, install **SideStore** (stable)
   from its Install tab. Trust profile if prompted: Settings > General >
   VPN & Device Management > your Apple ID > Trust.
8. Open SideStore, sign in with same Apple ID. Confirm it shows your apps
   list and days remaining. SideStore now owns refreshing.
9. Install Northern Reign: download the unsigned IPA Neo sends (Files >
   Downloads), SideStore > My Apps > + > pick the .ipa. Wait for install,
   icon appears. First launch may ask Trust again — same place as step 7.
10. Play. Set a reminder for day 6: Wi-Fi + LocalDevVPN on > SideStore >
    Refresh All. Never delete the app to fix expiry (saves die with it).

Slot maths: AltLoad + SideStore + Northern Reign = 3 = full. If a fourth
sideload is ever needed, one must go. (AltLoad may be removable after
SideStore works — only after confirming SideStore refresh succeeds once;
keep it until then.)

## If phone-only fails (fallback ladder)
1. **Retry once** on strong Wi-Fi, LocalDevVPN connected, after a phone
   restart. Most failures are pairing/VPN state, not account problems.
2. **Screenshot the exact error** to Neo — don't keep tapping sign-in
   (repeated attempts can lock the Apple ID / burn App ID slots).
3. **PWA interim**: Safari > test-build link > Share > Add to Home
   Screen > play from icon. Works today, no signing, memory ceiling
   still applies.
4. **Computer once, later**: any Windows/Mac/Linux for 15 min unlocks
   SideStore via iloader (route 1 above) on any iOS 15+ — the mature
   path. Library/friend/family computer counts; sign out of iloader and
   delete pairing file from that computer after.
5. **Android APK proof** proceeds regardless (no fee/expiry) — slice
   validated there while iOS route settles.
6. **$99 TestFlight** remains the later upgrade when money allows.

## Unsigned IPA readiness checklist (Neo side, so IPA waits for owner)
- [x] Unity Personal licence activated (owner login 2026-12-14)
- [~] Editor 6000.3.30f1 + Android/iOS modules downloading (10% at
      04:05 EST, background; RAM-light, Wave 7 parallel)
- [ ] First editor open: slice compiles, API fixes applied
- [ ] SceneSetup batchmode: DeeplishSlice scene + build settings
- [ ] Cast GLBs synced into StreamingAssets (sync-cast.sh)
- [ ] Android APK built + boot-tested (proof before iOS packaging)
- [ ] iOS Xcode project exported (VM licence or GameCI secrets)
- [ ] CI unsigned IPA workflow run: xcodebuild CODE_SIGNING_ALLOWED=NO
      → Payload/*.app → NorthernReign-unsigned.ipa artifact
      (unity-ios-unsigned-ipa.yml, YAML validated; first run unproven)
- [ ] IPA delivered to owner (file/link) + bundle ID frozen
      (com.ranagames.northernreign) so updates/refresh keep saves
- [ ] Capacitor unsigned IPA as fallback only (WKWebView ceiling warning)
Honest gate: IPA cannot exist until editor download + first compile pass.
Owner's AltLoad/SideStore setup today is NOT wasted if IPA lands after —
store stays installed, refresh keeps it alive, IPA installs when ready.
