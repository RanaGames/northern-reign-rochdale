# Northern Reign web → Unity port map

Principle: **port systems, not code.** The web build's content, tuned feel,
anchors, and owner decisions are the spec; JS implementation is reference.
Web stays live during transition; Unity earns each system by phone verdict.
Effort: S = days, M = 1–2 weeks, L = several weeks, XL = month-plus
(agent-work classes, not calendar promises).

## System map

| Web system (spec) | Unity equivalent | Reuse | Effort | Order |
|---|---|---|---|---|
| World/geography (01) | Scene per district + streaming (Addressables later); road graph as ScriptableObject data exported from web registry/anchors | Anchor IDs, street centrelines, district layout decisions | L | 2 |
| Building engine (02) | Procedural terrace/semi/shop/pub kit in C# (slice generator is seed), GPU instancing + static batching, LOD groups | RT93 kit parameters/palettes, typology list | M | 1 (slice) |
| Interiors (03) | Authored interior scenes additive-loaded, trigger doors, no loading screens | Hero interior list (Fareed's, takeaway, pub, garage, clothes), layouts as spec | M | 4 |
| Street assets (04) | Prefab kit + auto-placement from road graph, sign text via TextMeshPro | Sign destinations, furniture rules | S–M | 3 |
| Characters (05) | Descriptor-driven outfit/skin variation on rigged base meshes; named cast = existing GLBs | Cast GLBs (LOD2 35k-tri), descriptor families/palettes | M | 3 |
| NPC AI (06) | NavMesh + schedule/affordance system, sim tiers (near full, far abstract) | Schedules, place affordances, ped graph logic | L | 5 |
| Social (07) | Incident bus + ledger as C# services, bounded persistent records | 4-axis model, gossip rules, parley gate (never auto-pop) | M | 6 |
| Factions (08) | Consequence table service, presence spawners | Real-named crews, grip rules | M | 6 |
| Police (09) | Knowledge model (occurrence≠perception≠report≠memory) as services; pursuit drivers on traffic AI | Wanted tiers, ANPR, search ring, arrest sequence; pace/Heat owner-tuned, flagged | L | 5 |
| Events (10) | Arbiter + staged incident prefabs | Caps/cooldowns/variety rules | M | 7 |
| Vehicle physics (11) | Rigidbody + WheelCollider, per-class tuning assets; slice arcade car is placeholder | Vehicle class list; owner-tuned speeds flagged, re-tuned by phone | M–L | 2 |
| Vehicle camera/interior (12) | Camera rig (bird's-eye heart, chase, cockpit RHD) | Camera decisions, cockpit layout | S–M | 2 |
| Economy/business (13) | econTx-style single settlement service, business registry data | Prices/payouts (owner numbers), 36-business registry, fuel OUT | M | 4 |
| Jobs (14) | Job framework service + Line phone UI | Job types, anti-repetition, honest payout maths | M | 7 |
| Missions (15) | Data-driven mission registry, objective owner | Mission types/states, protection rules | L | 7 |
| Weather/time (16) | One clock owner, fog/rain particles, wet-road material swap, grade via post-processing (URP decision) | Clock honesty, forecast rules | S–M | 3 |
| Audio (17) | AudioMixer buses, positional sources; procedural WebAudio → rendered clips offline or synth plugin | Sound design spec; owner sound-pack verdicts | M | 6 |
| Animation (18) | Mecanim/Animator + IK, pose-bus arbitration as animation layers | Pose ladder, cast rigs (Humanoid avatar build may be needed — glTFast has no Humanoid import; AvatarBuilder in code) | L | 3–5 |
| UI/controls (19) | uGUI/UI Toolkit HUD, Edit HUD layout persistence, ≥44pt targets | HUD layout, tasks top-centre verdict, accessibility settings | M | 1–2 |
| Saves | JSON in persistentDataPath, section registry, additive migrations | dale.save.v1 envelope import (raw preserved), section list | S | 1 (slice) |
| Multiplayer (parked web) | Not in Unity scope until owner orders; Render relay concepts reusable | — | XL | — |

## Asset reuse

- **Cast GLBs**: you/Chiko/Sunny/roadman LOD2 (~1.1–1.3 MB, ~35k tri) load
  via glTFast today; hero parts (35–52 MB) stay out of mobile builds.
  Sunny remains labelled placeholder until owner supplies full-body.
  Ily/Zara/Salina rigged, integrate when owner says; Tinder banked;
  **Panda excluded** — invariants carry over unchanged.
- **Textures**: embedded GLB textures carry; procedural web textures
  re-render to PNG atlases at kit stage.
- **Audio**: procedural WebAudio beds/effects rendered to clips offline
  (same synthesis code, captured), positional mixing native.
- **Data**: anchors, areas, business registry, mission defs, schedules
  export from web registries to JSON → ScriptableObjects. IDs stable
  across engines so saves/missions never orphan.

## Save migration dale.* → Unity

- Web: localStorage `dale.save.v1` envelope `{version, savedAt, state}`,
  35+ `dale.*` keys (prefs, flags, circuit records) per CONTRACTS §2.
- Unity cannot read Safari localStorage. Bridge: web build exports
  envelope JSON (share sheet/file), Unity `SaveMigration.ImportWebEnvelope`
  maps cash/day/hour now, **preserves raw envelope verbatim** in
  `nr-unity-save.json` so later stages map their sections losslessly.
- Prefs (HUD layout etc.) migrate as their systems port; kill-switch flags
  become Unity feature flags with same defaults (EV91 stays off/dead —
  downloaded-model buildings do not come to Unity).
- Rule carried over: additive migrations, dual-write during transition,
  corrupt-save boot-safe, unknown sections preserved.

## What stays web-only during transition

Live game, regular + test links, Waves programme, community/Discord
links, Greek build, accounts/cloud sync experiments. Unity is a parallel
track proving itself district by district; promotion to "the game" is an
owner decision per stage, with web as fallback throughout.

## Port order rationale

Slice (block+walk+drive+HUD+save) → vehicle/camera feel → world data
export + district streaming → people (cast/descriptors/animation) →
systems (economy/interiors, then NPC/police, then social/factions) →
content (jobs/missions/events/audio depth). Feel first because owner's
thumbs are the gate; data export early because every later system reads it.
