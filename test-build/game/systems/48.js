
/* NR CONTRACTS registry (header restored by MD2 integrator: the
   edithud splice had eaten this script opening, leaving the whole
   contracts block as dead text and __NRContracts absent at runtime).
   Append as its own script block immediately before body close
     (unique in baseline, L48593). It needs no game scope, so it must
     NOT go inside the main IIFE: keeping it outside is what makes it
     removable by deleting one block. Idempotent: a second splice is
     a no-op (guard below).

   IDENTIFIER CENSUS (house rule, AGENTS.md 2026-12-10)
     This file contains no figure variable at all — the words for a
     figure parameter appear nowhere in it — so the one-name rule is
     satisfied vacuously. Golden tests assert that.

   PROBE
     window.__NRContracts.state()    -> {version, enabled, counts...}
     window.__NRContracts.selfTest() -> {ok, checks:[{name,ok,detail}]}
   ===================================================================== */
(function () {
  'use strict';
  if (typeof window === 'undefined') return;
  if (window.__NRContracts) return; /* idempotent splice */

  var VERSION = 'md9-contracts-34';
  var KILL_KEY = 'dale.contractsEnabled.v1';
  var enabled = true;
  try { enabled = window.localStorage.getItem(KILL_KEY) !== '0'; } catch (e) { enabled = true; }

  function freezeList(a) { return Object.freeze(a.slice()); }
  function freezeMap(o) {
    var out = {};
    Object.keys(o).forEach(function (k) {
      out[k] = Array.isArray(o[k]) ? freezeList(o[k]) : o[k];
    });
    return Object.freeze(out);
  }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function isStr(v) { return typeof v === 'string' && v.length > 0; }

  /* ---- C2: save-key registry (baseline census, CONTRACTS.md §2) ----
     kind: save | circuit | flag-on | flag-off | flag-removed |
           pref | staging | session | dev.  "flag-on" = default ON,
     '0' disables (the house !== '0' / ==='0'-is-off pattern).
     "flag-off" = default OFF, '1' enables. "flag-removed" =
     person removed by default, '0' restores (Ily/BT, MD2
     removals; NOT a kill switch, golden must not treat as one). Every dale.* key is account-scoped
     by the NR65 head interceptor when signed in (baseline L9-L14):
     the physical key becomes 'nr65.user.<id>.' + key. Code must
     always use the logical key below and never build the prefix. */
  var SAVE_KEYS = freezeMap({
    'dale.save.v1': 'save',
    'dale.save.v1.backup': 'save',
    'dale.streetCircuit.profile.v3': 'circuit',
    'dale.streetCircuit.records.v1': 'circuit',
    'dale.streetCircuit.options.v1': 'pref',
    'dale.hudPrefs.v1': 'pref',
    'dale.homeChoice.v1': 'staging',
    'dale.homePicker.v1': 'session',
    'dale.mpTest.v1': 'pref',
    'dale.dev': 'dev',
    'dale.cheatGarage': 'flag-off',
    'dale.rt93.v1': 'flag-on',
    'dale.v2.haptics': 'flag-on',
    'dale.graphicsPassEnabled.v1': 'flag-on',
    'dale.roadmanEnabled.v1': 'flag-on',
    'dale.perfPass.v1': 'flag-on',
    'dale.homeChoiceEnabled.v1': 'flag-on',
    'dale.mercStarterEnabled.v1': 'flag-on',
    'dale.golfR67Enabled.v1': 'flag-on',
    'dale.ilyToursEnabled.v1': 'flag-on',
    'dale.carRadioEnabled.v1': 'flag-on',
    'dale.crewLinkUpEnabled.v1': 'flag-on',
    'dale.roadEndingsEnabled.v1': 'flag-on',
    'dale.localStandingEnabled.v1': 'flag-on',
    'dale.territoryEnabled.v1': 'flag-on',
    'dale.relationshipsEnabled.v1': 'flag-on',
    'dale.underworldEventsEnabled.v1': 'flag-on',
    'dale.underworldIntegrationEnabled.v1': 'flag-on',
    'dale.heroModelEnabled.v1': 'flag-on',
    'dale.panamera83Enabled.v1': 'flag-on',
    'dale.targetLock85Enabled.v1': 'flag-on',
    'dale.fightAnimEnabled.v1': 'flag-on',
    'dale.fightingKick.v1': 'flag-on',
    'dale.missions.v1': 'flag-on',
    'dale.contractsEnabled.v1': 'flag-on',
    'dale.jobsTrust.v1': 'flag-on',
    'dale.wave1DistrictEnabled.v1': 'flag-on',
    'dale.wave1FadeEnabled.v1': 'flag-on',
    'dale.wave1InteriorEnabled.v1': 'flag-on',
    'dale.wave2RegistryEnabled.v1': 'flag-on',
    'dale.wave2KitEnabled.v1': 'flag-on',
    'dale.wave2StreetEnabled.v1': 'flag-on',
    'dale.wave2AtmosEnabled.v1': 'flag-on',
    'dale.wave3RegistryEnabled.v1': 'flag-on',
    'dale.wave3PedNavEnabled.v1': 'flag-on',
    'dale.wave3PoseBusEnabled.v1': 'flag-on',
    'dale.wave3DescriptorEnabled.v1': 'flag-on',
    'dale.wave3SocialEnabled.v1': 'flag-on',
    'dale.wave3PoliceKnowEnabled.v1': 'flag-on',
    'dale.missionEngineEnabled.v1': 'flag-on',
    'dale.econTxEnabled.v1': 'flag-on',
    'dale.trafficEnabled.v1': 'flag-on',
    'dale.factionTeethEnabled.v1': 'flag-on',
    'dale.eventsArbiterEnabled.v1': 'flag-on',
    'dale.schedulesEnabled.v1': 'flag-on',
    'dale.gossipEnabled.v1': 'flag-on',
    'dale.heroInteriorsEnabled.v1': 'flag-on',
    'dale.placeAudioEnabled.v1': 'flag-on',
    'dale.uiShellEnabled.v1': 'flag-on',
    'dale.cockpitEnabled.v1': 'flag-on',
    'dale.wave5HotfixEnabled.v1': 'flag-on',
    'dale.wave6BughuntEnabled.v1': 'flag-on',
    'dale.wave6PerfTelemetryEnabled.v1': 'flag-on',
    'dale.wave7DistrictEnabled.v1': 'flag-on',
    'dale.wave7KitEnabled.v1': 'flag-on',
    'dale.wave7StreetEnabled.v1': 'flag-on',
    'dale.crashfixSizingEnabled.v1': 'flag-on',
    'dale.crashfixBurstsEnabled.v1': 'flag-on',
    'dale.crashfixResidencyEnabled.v1': 'flag-on',
    'dale.crashfixHudEnabled.v1': 'flag-on',
    'dale.crashfixGroundTier.v1': 'flag-on',
    'dale.crashfixAtlasTier.v1': 'flag-on',
    'dale.crashfixPrewarm.v1': 'flag-on',
    'dale.crashfixPartition.v1': 'flag-on',
    'dale.crashfixDomPayload.v1': 'flag-on',
    'dale.crashfixSizing.bootState.v1': 'session',
    'dale.crashfixSizing.crashCount.v1': 'session',
    'dale.crashfixSizing.lastCrashAt.v1': 'session',
    'dale.u0.off': 'flag-off',
    'dale.wave3Social.v1': 'mirror',
    'dale.econTxLedger.v1': 'mirror',
    'dale.gossip.v1': 'mirror',
    'dale.wave8NamedEnabled.v1': 'flag-on',
    'dale.wave8GossipEnabled.v1': 'flag-on',
    'dale.wave8NpcAiEnabled.v1': 'flag-on',
    'dale.wave8CharAnimEnabled.v1': 'flag-on',
    'dale.wave8Gossip.v1': 'mirror',
    'dale.wave9MissionsEnabled.v1': 'flag-on',
    'dale.wave9EconEnabled.v1': 'flag-on',
    'dale.wave9TrafficEnabled.v1': 'flag-on',
    'dale.wave9CockpitEnabled.v1': 'flag-on',
    'dale.wave10PerfEnabled.v1': 'flag-on',
    'dale.wave11DistrictEnabled.v1': 'flag-on',
    'dale.wave11KitStreetEnabled.v1': 'flag-on',
    'dale.wave12VehicleEnabled.v1': 'flag-on',
    'dale.wave12CockpitEnabled.v1': 'flag-on',
    'dale.wave12CombatEnabled.v1': 'flag-on',
    'dale.wave12RaceEnabled.v1': 'flag-on',
    'dale.wave13BusinessEnabled.v1': 'flag-on',
    'dale.wave13MissionsEnabled.v1': 'flag-on',
    'dale.wave13RaceEnabled.v1': 'flag-on',
    'dale.wave14WeatherEnabled.v1': 'flag-on',
    'dale.wave14AudioEnabled.v1': 'flag-on',
    'dale.wave14UIEnabled.v1': 'flag-on',
    'dale.wave14PerfEnabled.v1': 'flag-on',
    'dale.wave16CastLodEnabled.v1': 'flag-on',
    'dale.wave16GeoEnabled.v1': 'flag-on',
    'dale.wave16RaceEnabled.v1': 'flag-on',
    'dale.wave17PeopleEnabled.v1': 'flag-on',
    'dale.wave17RaceHudEnabled.v1': 'flag-on',
    'dale.wave18TownCentreEnabled.v1': 'flag-on',
    'dale.wave18GeoEnabled.v1': 'flag-on',
    'dale.wave18VehicleEnabled.v1': 'flag-on',
    'dale.wave19ArrestEnabled.v1': 'flag-on',
    'dale.wave19PoliceEnabled.v1': 'flag-on',
    'dale.wave19EventsEnabled.v1': 'flag-on',
    'dale.wave19TrafficEnabled.v1': 'flag-on',
    'dale.wave19FactionEnabled.v1': 'flag-on',
    'dale.wave20SaveEnabled.v1': 'flag-on',
    'dale.loadingArtEnabled.v1': 'flag-on',
    'dale.mapfixTownHallEnabled.v1': 'flag-on',
    'dale.mapfixCentreStreetsEnabled.v1': 'flag-on',
    'dale.mapfixInterchangeEnabled.v1': 'flag-on',
    'dale.mapfixTweedaleEnabled.v1': 'flag-on',
    'dale.mapfixNwCorridorEnabled.v1': 'flag-on',
    'dale.mapfixStadiumFalingeEnabled.v1': 'flag-on',
    'dale.mapfixNordenBamfordEnabled.v1': 'flag-on',
    'dale.directorBundleEnabled.v1': 'flag-on',
    'dale.newRaceEnabled.v1': 'flag-on',
    'dale.castIntegrationEnabled.v1': 'flag-on',
    'dale.carModelsEnabled.v1': 'flag-on',
    'dale.mapcopyStage1Enabled.v1': 'flag-on',
    'dale.mapcopyCentreEnabled.v1': 'flag-on',
    'dale.mapcopyDeeplishEnabled.v1': 'flag-on',
    'dale.mapcopyDrivableEnabled.v1': 'flag-on',
    'dale.mapcopyDrivableCentreEnabled.v1': 'flag-on',
    'dale.mapcopyDrivableDeeplishEnabled.v1': 'flag-on',
    'dale.allModelsStage2Enabled.v1': 'flag-on',
    'dale.castAnimEnabled.v1': 'flag-on',
    'dale.perfStageEnabled.v1': 'flag-on',
    'dale.businessOwnEnabled.v1': 'flag-on',
    'dale.coopEnabled.v1': 'flag-on',
    'dale.events2Enabled.v1': 'flag-on',
    'dale.hangoutsEnabled.v1': 'flag-on',
    'dale.phone2Enabled.v1': 'flag-on',
    'dale.photoEnabled.v1': 'flag-on',
    'dale.repHeatEnabled.v1': 'flag-on',
    'dale.safehouse.v1': 'flag-on',
    'dale.safehouseEnabled.v1': 'flag-on',
    'dale.storyWeek.v1': 'flag-on',
    'dale.storyWeekEnabled.v1': 'flag-on',
    'dale.accessEnabled.v1': 'flag-on',
    'dale.mdAudioPosEnabled.v1': 'flag-on',
    'dale.mdCastEnabled.v1': 'flag-on',
    'dale.mdCastVerdictTags.v1': 'flag-off',
    'dale.mdCombatEnabled.v1': 'flag-on',
    'dale.mdCombatSimpleEnabled.v1': 'flag-on',
    'dale.mdEnvEnabled.v1': 'flag-on',
    'dale.gameplayMoveCamEnabled.v1': 'flag-on',
    'dale.mdInteriorsEnabled.v1': 'flag-on',
    'dale.mdMapEnabled.v1': 'flag-on',
    'dale.mdMapDistrictsEnabled.v1': 'flag-on',
    'dale.missionsStageEnabled.v1': 'flag-on',
    'dale.missionsStage.v1': 'flag-on',
    'dale.masterNpcTrafficEnabled.v1': 'flag-on',
    'dale.masterPerfEnabled.v1': 'flag-on',
    'dale.uiAudioEnabled.v1': 'flag-on',
    'dale.masterVehiclesEnabled.v1': 'flag-on',
    'dale.md2CastEnabled.v1': 'flag-on',
    'dale.md2CoopEnabled.v1': 'flag-on',
    'dale.md2EditHudEnabled.v1': 'flag-on',
    'dale.md2EditHudLayout.v1': 'flag-on',
    'dale.md2InteriorsEnabled.v1': 'flag-on',
    'dale.md2LifeEnabled.v1': 'flag-on',
    'dale.md2MapEnabled.v1': 'flag-on',
    'dale.md2MissionsEnabled.v1': 'flag-on',
    'dale.md2Missions.v1': 'flag-on',
    'dale.md2PerfEnabled.v1': 'flag-on',
    'dale.md2PhotoEnabled.v1': 'flag-on',
    'dale.md2QaEnabled.v1': 'flag-on',
    'dale.md2UiEnabled.v1': 'flag-on',
    'dale.md2PopulationEnabled.v1': 'flag-on',
    'dale.md2IlyRemoved.v1': 'flag-removed',
    'dale.md2BtRemoved.v1': 'flag-removed',
    'dale.md3CastEnabled.v1': 'flag-on',
    'dale.md3EditHudEnabled.v1': 'flag-on',
    'dale.md3EditHudLayout.v1': 'flag-on',
    'dale.md3InteriorsEnabled.v1': 'flag-on',
    'dale.md3MapEnabled.v1': 'flag-on',
    'dale.md3MissionsCoopEnabled.v1': 'flag-on',
    'dale.md3MissionsCoop.v1': 'flag-on',
    'dale.md3PopulationPerfEnabled.v1': 'flag-on',
    'dale.md3SystemsEnabled.v1': 'flag-on'
,
    'dale.md4CastEnabled.v1': 'flag-on',
    'dale.md4EditHudEnabled.v1': 'flag-on',
    'dale.md4EditHudLayout.v1': 'flag-on',
    'dale.md4InteriorsEnabled.v1': 'flag-on',
    'dale.md4MapEnabled.v1': 'flag-on',
    'dale.md4MissionsCoopEnabled.v1': 'flag-on',
    'dale.md4MissionsCoop.v1': 'flag-on',
    'dale.md4PerfEnabled.v1': 'flag-on',
    'dale.md4PopulationPerfEnabled.v1': 'flag-on',
    'dale.md4SystemsEnabled.v1': 'flag-on',
    'dale.md4UiAudioEnabled.v1': 'flag-on',
    'dale.md5CastEnabled.v1': 'flag-on',
    'dale.md5CombatEnabled.v1': 'flag-on',
    'dale.md5EditHudEnabled.v1': 'flag-on',
    'dale.md5EditHudLayout.v1': 'flag-on',
    'dale.md5InteriorsEnabled.v1': 'flag-on',
    'dale.md5MapEnabled.v1': 'flag-on',
    'dale.md5MissionsCoopEnabled.v1': 'flag-on',
    'dale.md5MissionsCoop.v1': 'flag-on',
    'dale.md5PerfEnabled.v1': 'flag-on',
    'dale.md5ProbeDensityEnabled.v1': 'flag-on',
    'dale.md5SystemsEnabled.v1': 'flag-on',
    'dale.md5UiAudioEnabled.v1': 'flag-on',
    'dale.md5ButtonsEnabled.v1': 'flag-on',
    'dale.md5HealthEnabled.v1': 'flag-on',
    'dale.md5HudLayoutEnabled.v1': 'flag-on',
    'dale.md5PinchEnabled.v1': 'flag-on',
    'dale.md5VehicleDamageEnabled.v1': 'flag-on',
    'dale.md5PhotoRemoved.v1': 'flag-removed',
    'dale.md5RaceRemoved.v1': 'flag-removed',
    'dale.md6ButtonsHudEnabled.v1': 'flag-on',
    'dale.md6CastEnabled.v1': 'flag-on',
    'dale.md6DensityEnabled.v1': 'flag-on',
    'dale.md6InteriorsEnabled.v1': 'flag-on',
    'dale.md6MapEnabled.v1': 'flag-on',
    'dale.md6MissionsCoopEnabled.v1': 'flag-on',
    'dale.md6MissionsCoop.v1': 'flag-on',
    'dale.md6PerfEnabled.v1': 'flag-on',
    'dale.md6ProbeBootEnabled.v1': 'flag-on',
    'dale.md6ProofEnabled.v1': 'flag-on',
    'dale.md6QaEnabled.v1': 'flag-on',
    'dale.md6SystemsEnabled.v1': 'flag-on',
    'dale.md6UiAudioEnabled.v1': 'flag-on',
    'dale.md7ButtonsHudEnabled.v1': 'flag-on',
    'dale.md7CastEnabled.v1': 'flag-on',
    'dale.md7DensityEnabled.v1': 'flag-on',
    'dale.md7InteriorsEnabled.v1': 'flag-on',
    'dale.md7MapEnabled.v1': 'flag-on',
    'dale.md7MissionsCoopEnabled.v1': 'flag-on',
    'dale.md7MissionsCoop.v1': 'flag-on',
    'dale.md7PerfEnabled.v1': 'flag-on',
    'dale.md7ProbeCensusEnabled.v1': 'flag-on',
    'dale.md7ProofEnabled.v1': 'flag-on',
    'dale.md7QaEnabled.v1': 'flag-on',
    'dale.md7SystemsEnabled.v1': 'flag-on',
    'dale.md7UiAudioEnabled.v1': 'flag-on',
    'dale.md8DensityEnabled.v1': 'flag-on',
    'dale.md8HudEnabled.v1': 'flag-on',
    'dale.md8InteriorsEnabled.v1': 'flag-on',
    'dale.md8MapEnabled.v1': 'flag-on',
    'dale.md8CastEnabled.v1': 'flag-on',
    'dale.md8SystemsEnabled.v1': 'flag-on',
    'dale.md8MissionsCoopEnabled.v1': 'flag-on',
    'dale.md8MissionsCoop.v1': 'flag-on',
    'dale.md8PerfEnabled.v1': 'flag-on',
    'dale.md8ProbeCensusEnabled.v1': 'flag-on',
    'dale.md8OneLoopEnabled.v1': 'flag-on',
    'dale.md8RenderEnabled.v1': 'flag-on',
    'dale.md8AssetsEnabled.v1': 'flag-on',
    'dale.md8BootEnabled.v1': 'flag-on',
    'dale.md8DirectorEnabled.v1': 'flag-on',
    'dale.md9ConsolidationEnabled.v1': 'flag-on',
    'dale.md9InstancingEnabled.v1': 'flag-on',
    'dale.md9PartitionEnabled.v1': 'flag-on',
    'dale.md9AssetsEnabled.v1': 'flag-on',
    'dale.md9BootEnabled.v1': 'flag-on',
    'dale.md9CensusEnabled.v1': 'flag-on',
    'dale.md9RendererEnabled.v1': 'flag-on',
    'dale.md9InteriorsMapEnabled.v1': 'flag-on',
    'dale.md9CastSystemsEnabled.v1': 'flag-on',
    'dale.md9MissionsCoopEnabled.v1': 'flag-on',
    'dale.md9CockpitEnabled.v1': 'flag-on',
    'dale.md9MissionsCoop.v1': 'flag-on'
  });
  /* Non-dale storage keys that exist in baseline and are frozen too. */
  var OTHER_KEYS = freezeMap({
    'nr65.character': 'save',
    'nr65.session': 'session',
    'nr65.lastServer': 'pref',
    'nr64.name': 'pref',
    'nr64.server': 'pref',
    'nrSaves.freshConfirm.v1': 'session'
  });

  /* ---- C2: save sections inside dale.save.v1 state.sections ----
     Each is {version:1, data:...}. "collect" = written by svCollect
     (baseline L17556-L17580) except npcMemory, which rides a
     localStorage.setItem interceptor (L19649-L19664) — Wave 3 retires
     that into a proper collect line (07-social Stage 1); until then
     nobody may add a second interceptor. Unknown sections are
     carried verbatim on re-save (L17581-L17588): that is the
     forward-compatibility contract, never break it. */
  var SAVE_SECTIONS = freezeList([
    'mates', 'houseKnown', 'underworldFactions', 'livingStreets',
    'homeBase', 'charRaces', 'mercStarter', 'golfR67', 'panamera83',
    'mandem', 'localStanding', 'territory', 'relationships',
    'missions', 'npcMemory', 'police', 'missionEngine'
  ]);
  /* Top-level state fields collected by svCollect (L17511-L17555).
     Additive only; renaming/removing one is a save migration. */
  var SAVE_STATE_FIELDS = freezeList([
    'mapVer', 'day', 'cash', 'rep', 'pendingHeat', 'stock', 'goods',
    'tension', 'weapon', 'ownedWeapons', 'outfit', 'ownedClothes',
    'tracksuitCW', 'car', 'ownedCars', 'carMods', 'carDamage',
    'carDamageBy', 'carRecords', 'impounded', 'record', 'fines',
    'banDays', 'postTickets', 'leaderMem', 'raceRec', 'snakeHi',
    'ringtone', 'phoneOn', 'muted', 'tokens', 'seenCams',
    'complaints', 'dodgyTxt', 'homeCash', 'missedTotal', 'camMode',
    'camVer', 'ui', 'sections'
  ]);

  /* ---- C1: anchor / area / home / leader IDs (CONTRACTS.md §1) ---- */
  var AREA_IDS = freezeList([
    'norden', 'bamford', 'spotland', 'heywood', 'centre', 'deeplish',
    'newbold', 'castleton', 'kingsway', 'middleton', 'manchester'
  ]);
  /* R1_ANCHORS (L1916) = AREA_IDS + 'collegebank' (anchor, not a turf). */
  var ANCHOR_IDS = freezeList([
    'centre', 'collegebank', 'spotland', 'norden', 'bamford',
    'heywood', 'deeplish', 'newbold', 'castleton', 'kingsway',
    'middleton', 'manchester'
  ]);
  var HOME_SITE_IDS = freezeList([
    'deeplish', 'newbold', 'spotland', 'norden', 'bamford',
    'castleton', 'heywood', 'middleton'
  ]);
  /* Code spelling is 'chico' (LEADER_DEFS L7537); display name CHIKO.
     Never "fix" the id — saves and dialogue pools key off it. */
  var LEADER_IDS = freezeList(['chico', 'sunny', 'immy', 'kuzzo']);
  var DENY_PERSON_IDS = freezeList(['panda']); /* owner exclusion, PLAN §2 */

  /* ---- C6: police FSM (POLICE_TRANSITIONS, baseline L11695) ---- */
  var POLICE_STATES = freezeList([
    'PATROL', 'SUSPICIOUS', 'INVESTIGATE', 'PURSUE', 'SEARCH',
    'ARREST', 'CUSTODY', 'RETURN'
  ]);
  var POLICE_TRANSITIONS = freezeMap({
    PATROL: ['SUSPICIOUS', 'INVESTIGATE', 'PURSUE', 'ARREST', 'CUSTODY', 'RETURN'],
    SUSPICIOUS: ['INVESTIGATE', 'PURSUE', 'PATROL', 'RETURN', 'CUSTODY', 'ARREST'],
    INVESTIGATE: ['PURSUE', 'SUSPICIOUS', 'RETURN', 'PATROL', 'CUSTODY', 'ARREST'],
    PURSUE: ['SEARCH', 'ARREST', 'RETURN', 'CUSTODY', 'PATROL', 'SUSPICIOUS', 'INVESTIGATE'],
    SEARCH: ['PURSUE', 'ARREST', 'RETURN', 'CUSTODY', 'PATROL'],
    ARREST: ['CUSTODY', 'PURSUE', 'RETURN'],
    CUSTODY: ['RETURN'],
    RETURN: ['PATROL', 'PURSUE', 'SUSPICIOUS', 'INVESTIGATE', 'CUSTODY', 'ARREST']
  });
  var POLICE_LEGACY_MODES = freezeList(['wander', 'pullover', 'chase']);

  /* ---- C8: wrap order, base first -> outermost last (splice order).
     Line evidence in CONTRACTS.md §8 / GOLDEN-TESTS.md. A new wrap
     on any of these seams must be appended here AND in the golden
     test in the same change, or the golden test fails on purpose. */
  var WRAP_ORDER = freezeMap({
    animateFigure: ['base L5385', 'heroModel L33347', 'nr49-chico-head L37415',
      'cast-motion L38708', 'combat-feel L39391', 'foot-placement L39778',
      'nr-motion L41013', 'nr-npcs L42349', 'fix-art L45606', 'wave3-pose-bus-setter', 'wave8-named-dwell', 'wave8-named-restore', 'wave12-combat', 'md-combat-simple', 'md-combat'],
    camPlace: ['base L2659', 'd50-driving L22728', 'cc-camera L24002',
      'pitch-v30.88 L25644', 'v2-camfix L38500', 'nr-motion L40901',
      'fix-art L45614', 'fix-cast L46326', 'wave3-pose-bus-setter', 'wave5-cockpit-setter', 'wave8-charanim', 'wave8-charanim-restore', 'wave9-cockpit-outermost', 'wave12-combat', 'wave12-cockpit-outermost', 'cast-integration-closeup', 'cast-integration-closeup-wrap', 'allmodels-stage2-scan', 'castanim-pose-closeup', 'md-gameplay', 'md-cast', 'md2-cast-closeup'],
    findInteract: ['base L10105', 's3-steal L15343', 'leader-car L15602',
      'parley-gate L21908', 'tl85-target-lock L34154', 'wave6-bughunt-reconcile', 'biz-door-outermost'],
    doInteract: ['base L10120', 'cv36 L18162', 'en37 L18824',
      'nm39 L19797', 'r74-standing L31131', 'r76-relationships L32282',
      'wave0-economy', 'wave3-social-wrap', 'wave3-social-restore', 'wave8-gossip', 'wave8-gossip-restore', 'wave13-business', 'wave13-business-restore'],
    updatePolice: ['base L11384', 'p51-timing L23105', 'fix-police L41939', 'wave0-arrest-routing', 'wave3-police-knowledge'],
    completeJob: ['base L8892', 'r74 L31043', 't75 L31684', 'economy-completion L43975', 'wave13-missions', 'wave13-business'],
    makeCall: ['base L8859', 'mi94 L35949', 'v2 L38508', 'economy-completion L43910', 'wave0-jobs-trust', 'wave0-economy'],
    updateOcclusion: ['base', 'wave1-fade', 'wave2-kit', 'wave7-kit', 'wave11-kitstreet-outermost', 'wave14-perf-outermost', 'wave14-perf-restore'],
    updateMarkers: ['base', 'mission', 'labels-gate', 'crashfix-bursts-pin', 'crashfix-hud-wrap', 'crashfix-hud-restore'],
    makeFigure: ['base', 'wave3-descriptor', 'wave3-descriptor-restore', 'wave8-charanim', 'wave8-charanim-restore'],
    startDay: ['base', 'leader-car', 'mi94', 'wave0-jobs-trust', 'wave3-social', 'wave3-social-restore', 'wave3-police-setter', 'wave4-events', 'wave5-gossip', 'wave5-gossip-restore', 'wave9-missions-setter', 'wave13-missions', 'wave13-business', 'story-week-sync', 'md2-missions'],
    nr36NextRoad: ['base', 'wave4-traffic', 'wave4-traffic-restore', 'wave9-traffic', 'wave9-traffic-restore'],
    nr48TrafficCap: ['base', 'wave4-events', 'wave9-traffic', 'wave9-traffic-restore'],
    nr44Move: ['base', 'wave3-pednav', 'wave3-pednav-restore'],
    showBanner: ['base', 'wave4-factions', 'wave4-factions-restore'],
    toast: ['wave0-weather', 'wave0-weather-restore', 'base', 'wave3-social', 'wave3-social-restore', 'wave12-combat', 'wave13-business', 'wave13-business-restore', 'wave14-weather', 'wave14-weather-restore', 'coop-module-local-toast', 'md-ui-audio', 'md-ui-audio-restore', 'md2-coop-module-local-toast', 'md2-removals'],
    addHeat: ['base', 'v2ht', 'wave3-police-setter'],
    drawFullMap: ['base', 't75-territory', 'mapcopy2-osm-attribution', 'md2-map-qualified'],
    applyOutfitToFigure: ['base', 'hero-model', 'nr13-outfit'],
    nr85Grade: ['base', 'nr85-grade', 'wave2-atmos-setter'],
    nr98Exit: ['base', 'wave1-interior', 'wave5-hero-interiors'],
    nr98Frame: ['base', 'wave1-interior', 'wave5-hero-interiors'],
    complain: ['base', 'wave3-police-setter'],
    makeJobOffer: ['base', 'mi94', 'wave0-jobs-trust', 'wave4-missions', 'wave9-missions-setter', 'md-missions'],
    acceptJob: ['base', 'mi94', 'wave0-jobs-trust', 'wave4-missions', 'crashfix-comment-false-positive', 'crashfix-bursts', 'wave9-missions-setter'],
    updateSideJobs: ['base', 'wave0-jobs-trust', 'wave4-missions', 'wave9-missions-setter', 'wave13-missions'],
    jobDone: ['base', 'r74', 'mi94', 'economy-completion', 'wave0-jobs-trust', 'wave4-missions', 'wave9-missions-setter', 'story-week-sync', 'md2-missions'],
    jobFail: ['base', 'mi94', 'wave4-missions', 'wave9-missions-setter'],
    jobDoneDebt: ['base', 'mi94', 'economy-completion', 'wave9-missions-setter', 'md2-missions'],
    arrest: ['base', 'r76', 'mi94', 'wave0-arrest-routing', 'wave3-police-setter', 'wave13-business'],
    renderPhone: ['base', 'mandem', 'r74', 'mi94', 'v2', 'economy', 'wave0-jobs-trust', 'wave9-econ', 'wave13-business', 'wave14-ui', 'phone2-wrap', 'phone2-restore'],
    combatBrain: ['base', 'c46-brain', 'wave12-combat'],
    combatAITokens: ['base', 'wave12-combat'],
    updateCombatF1: ['base', 'c29-update', 'tl-update', 'wave12-combat'],
    nr130BeginSwing: ['base', 'shipped-wrap', 'wave12-combat', 'md-combat'],
    combatApplyHit: ['base', 'c46-apply-hit', 'shipped-wrap-1', 'kick-wrap', 'kick-restore', 'combat-feel', 's2-wrap', 'shipped-wrap-2', 'wave12-combat', 'md-combat-simple', 'md-combat'],
    combatPlayerHit: ['base', 'combat-feel', 'shipped-wrap', 'wave12-combat', 'md-combat-simple', 'md-combat'],
    nr69Chassis: ['base', 'wave12-vehicle', 'wave12-vehicle-restore'],
    nr69Axles: ['base', 'wave12-vehicle', 'wave12-vehicle-restore'],
    nr69Drift: ['base', 'wave12-vehicle', 'wave12-vehicle-restore'],
    nr66Lateral: ['base', 'wave12-vehicle', 'wave12-vehicle-restore'],
    nr66Brake: ['base', 'wave12-vehicle', 'wave12-vehicle-restore'],
    nr66Yaw: ['base', 'wave12-vehicle', 'wave12-vehicle-restore'],
    nr59Mass: ['base', 'wave12-vehicle', 'wave12-vehicle-restore'],
    nr61Contact: ['base', 'wave12-vehicle', 'wave12-vehicle-restore'],
    onCrash: ['base', 'd50-settle', 'wave12-vehicle', 'wave12-vehicle-restore', 'wave13-business'],
    startRace: ['base', 'wave0-escrow', 'wave12-race-outermost', 'wave13-race'],
    updateRace: ['base', 'wave12-race-outermost', 'wave13-race'],
    finishRace: ['base', 'shipped-wrap', 'cr64-closure-def', 'shipped-wrap-2', 'wave0-escrow', 'wave12-race-outermost', 'wave13-race', 'wave13-race-restore'],
    nr81GateCheck: ['base', 'nr-race-stub', 'wave12-dispatcher'],
    nr58Batch: ['base', 'wave12-tag-suppress'],
    nr43SAT: ['base', 'wave12-barricade-solid-guard'],
    '__CR64.startRace': ['cr64', 'wave9-econ', 'wave12-guard'],
    '__NRRace.setEnabled': ['nr-race', 'wave12-restore'],
    '__NRRace.state': ['nr-race', 'wave12-census', 'wave13-registry'],
    streetCircuitStart: ['base', 'nr-race', 'wave12-bookkeeping'],
    failJob: ['base', 'shipped-wrap', 'wave13-missions'],
    declineCall: ['base', 'wave13-missions'],
    robbery: ['base', 'wave13-business'],
    fightersDown: ['base', 'wave13-business'],
    exposeDodgy: ['base', 'wave13-business'],
    resolveIncidentStay: ['base', 'wave13-business'],
    nr13Transact: ['base', 'wave13-business'],
    nr17ClaimLive: ['base', 'wave13-business'],
    nr19StoryFinish: ['base', 'wave13-business'],
    nr74StoryGarage: ['base', 'wave13-business'],
    addStock: ['base', 'wave13-business'],
    subStock: ['base', 'wave13-business'],
    '__NREconomy.buy': ['economy', 'wave13-business'],
    '__NRSocial.attemptParley': ['social', 'wave13-business'],
    '__CR64.quitRace': ['cr64', 'wave13-business'],
    'cr64-internal': ['base', 'wave13-race'],
    '__daleP5.info': ['p5', 'wave14-weather'],
    '__daleP5.forceWeather': ['p5', 'wave14-weather'],
    nrPackLoop: ['base', 'wave14-audio'],
    nr62Motor: ['base', 'wave14-audio'],
    nr62Effect: ['base', 'wave14-audio'],
    beep: ['base', 'wave14-audio'],
    nr11Ambient: ['base', 'wave14-audio'],
    nr62Scene: ['base', 'wave14-audio'],
    ensureGoods: ['base', 'wave14-ui'],
    updateObjective: ['base', 'wave14-ui', 'md-missions'],
    updateFixAHud: ['base', 'wave14-ui'],
    '__daleLayout.apply': ['layout', 'wave14-ui'],
    '__daleLayout.exit': ['layout', 'wave14-ui'],
    '__daleLayout.reset': ['layout', 'wave14-ui']
  });

  /* ---- C7: prefs (dale.hudPrefs.v1 fields, CONTRACTS.md §7) ---- */
  var PREF_FIELDS = freezeList([
    'hud', 'ctl', 'mm', 'mmShow', 'feed', 'h24op', 'h24lefty',
    'h24joy', 'h24mode', 'h24ring', 'uiHidden60', 'uiGhost60', 'h41feed', 'hudLayoutPos'
  ]);
  /* Pure merge: the ONLY legal way to write hudPrefs (read-modify-
     write). Baseline savePrefs (L47224) overwrites the whole object
     and clobbers uiHidden60/uiGhost60 — U0 fixes it to this shape.
     This function is not wired to anything in Wave 0. */
  function prefsMerge(existing, patch) {
    var out = {};
    if (isObj(existing)) Object.keys(existing).forEach(function (k) { out[k] = existing[k]; });
    if (isObj(patch)) Object.keys(patch).forEach(function (k) {
      if (patch[k] !== undefined) out[k] = patch[k];
    });
    return out;
  }

  /* ---- C5: objective precedence (nr20Objective L12274, frozen) ----
     14-15 owns objective DATA and this precedence; 19 renders.
     Manual waypoint beats everything today; whether it should beat
     an active primary mission is a Wave 4 decision, not a silent
     change (CONTRACTS.md §5). */
  var OBJECTIVE_PRECEDENCE = freezeList([
    'manual-waypoint', 'line-delivery', 'side-job', 'race-checkpoint',
    'prologue-home', 'chapter-story', 'pin-waypoint'
  ]);
  function validateObjective(o) {
    var errs = [];
    if (!isObj(o)) return { ok: false, errors: ['objective must be an object'] };
    if (!isNum(o.x) || !isNum(o.z)) errs.push('objective.x/z must be finite numbers');
    if (!isStr(o.label)) errs.push('objective.label must be a non-empty string');
    if (o.kind !== undefined && OBJECTIVE_PRECEDENCE.indexOf(o.kind) < 0) {
      errs.push('objective.kind not in frozen precedence list: ' + o.kind);
    }
    if (o.anchorId !== undefined && ANCHOR_IDS.indexOf(o.anchorId) < 0 &&
        AREA_IDS.indexOf(o.anchorId) < 0) {
      errs.push('objective.anchorId unknown: ' + o.anchorId);
    }
    return { ok: errs.length === 0, errors: errs };
  }

  /* ---- C4: incident envelope (one bus, owner = People arch. / 07).
     Occurrence != perception != report != memory (PLAN §4). An
     incident is the OCCURRENCE; witnesses/knowledge are projections
     other lanes derive. Validators only — no bus is installed here;
     socialEmit/reportIncident land in Wave 3 behind this shape. */
  var INCIDENT_SOURCES = freezeList([
    'player', 'officer', 'aunty', 'ped', 'camera', 'dashcam',
    'radio', 'crew', 'system'
  ]);
  var INCIDENT_CONFIDENCE = freezeList(['vague', 'desc', 'plate', 'confirmed']);
  function validateIncident(env) {
    var errs = [];
    if (!isObj(env)) return { ok: false, errors: ['incident must be an object'] };
    if (!isStr(env.id)) errs.push('incident.id required (dedupe key)');
    if (!isStr(env.type)) errs.push('incident.type required');
    if (!isStr(env.actor)) errs.push('incident.actor required (person id or "player")');
    if (env.target !== undefined && env.target !== null && !isStr(env.target)) {
      errs.push('incident.target must be a person id or null');
    }
    if (env.witnesses !== undefined && !Array.isArray(env.witnesses)) {
      errs.push('incident.witnesses must be an array of person ids');
    }
    if (env.area !== undefined && env.area !== null && AREA_IDS.indexOf(env.area) < 0) {
      errs.push('incident.area unknown: ' + env.area);
    }
    if (env.severity !== undefined && (!isNum(env.severity) || env.severity < 0 || env.severity > 5)) {
      errs.push('incident.severity must be 0..5');
    }
    if (env.day !== undefined && (!isNum(env.day) || env.day < 1)) {
      errs.push('incident.day must be >= 1');
    }
    if (env.source !== undefined && INCIDENT_SOURCES.indexOf(env.source) < 0) {
      errs.push('incident.source unknown: ' + env.source);
    }
    if (env.confidence !== undefined && INCIDENT_CONFIDENCE.indexOf(env.confidence) < 0) {
      errs.push('incident.confidence unknown: ' + env.confidence);
    }
    if ((env.x === undefined) !== (env.z === undefined)) {
      errs.push('incident.x and incident.z must come as a pair');
    }
    if (env.x !== undefined && (!isNum(env.x) || !isNum(env.z))) {
      errs.push('incident.x/z must be finite numbers');
    }
    return { ok: errs.length === 0, errors: errs };
  }

  /* ---- C3: transaction split. 14-15 DECIDES what is owed (a
     RewardBundle); 13 SETTLES cash/stock (one scaler, one ledger).
     Nobody else mutates S.cash/S.stock/S.goods/S.homeCash once the
     ledger lands; until then this validator is the frozen request
     shape and direct mutation sites are inventoried, not blessed. */
  var TX_KINDS = freezeList([
    'mission-reward', 'job-pay', 'drop-pay', 'race-stake', 'race-payout',
    'shop-buy', 'shop-sell', 'supplier-buy', 'fence-sell', 'fine',
    'fee', 'stash', 'repair', 'food', 'investment', 'gift', 'seizure'
  ]);
  function validateTxRequest(req) {
    var errs = [];
    if (!isObj(req)) return { ok: false, errors: ['tx request must be an object'] };
    if (!isStr(req.id)) errs.push('tx.id required (idempotency key)');
    if (TX_KINDS.indexOf(req.kind) < 0) errs.push('tx.kind unknown: ' + req.kind);
    if (!isStr(req.decidedBy)) errs.push('tx.decidedBy required (lane/system that decided)');
    ['cash', 'homeCash', 'rep', 'heat', 'pendingHeat'].forEach(function (k) {
      if (req[k] !== undefined && !isNum(req[k])) errs.push('tx.' + k + ' must be a finite number');
    });
    if (req.stock !== undefined && !isObj(req.stock)) errs.push('tx.stock must be an object');
    if (req.goods !== undefined && !isObj(req.goods)) errs.push('tx.goods must be an object');
    if (req.cash === undefined && req.homeCash === undefined &&
        req.stock === undefined && req.goods === undefined) {
      errs.push('tx moves nothing: give cash/homeCash/stock/goods');
    }
    return { ok: errs.length === 0, errors: errs };
  }

  /* ---- C10/C11: World Kernel + People schemas (doc-frozen shapes;
     no registry is built in Wave 0). Kept as data so later waves
     diff against one place. Units are GAME units, never metres
     (PLAN §4: a units rewrite silently retunes every constant). */
  var WORLD_KERNEL_SCHEMA = freezeMap({
    units: 'game-units',
    cellSize: 700,
    registries: ['places', 'roads', 'buildings', 'streetAssets', 'interiors'],
    place: ['id', 'kind', 'areaId', 'x', 'z', 'doorAnchorId', 'evidence'],
    road: ['id', 'name', 'cls', 'halfWidth', 'pts', 'areaId'],
    building: ['id', 'placeId', 'footprint', 'height', 'doorAnchorId', 'cellId'],
    owners: ['atmos-clock-grade', 'collision-truth', 'cell-visibility', 'perf-ledger']
  });
  var PEOPLE_SCHEMA = freezeMap({
    person: ['id', 'kind', 'name', 'areaId', 'homeAnchorId', 'factionId',
      'traits', 'scheduleId', 'memoryRef'],
    kinds: ['player', 'leader', 'mate', 'resident', 'aunty', 'crew',
      'staff', 'officer', 'rival'],
    modes: ['schedule', 'social', 'react', 'flee', 'fight', 'follow',
      'scripted', 'down', 'custody'],
    tiers: ['T0-detailed', 'T1-near', 'T2-far', 'T3-dormant'],
    separation: ['occurrence', 'perception', 'report', 'memory', 'schedule']
  });
  /* Road-graph interface (11 traffic / 01 geography / 09 dispatch /
     10 closures consume ONE graph). Baseline implementation is
     NR40GPS over ROADS + nrLocalRoads (L12235-L12273); the frozen
     surface is what consumers may rely on, not the internals. */
  var ROAD_GRAPH_INTERFACE = freezeMap({
    source: 'ROADS + nrLocalRoads',
    methods: ['snap(x,z)', 'route(from,to)', 'nearestSegment(x,z)',
      'segmentsInCell(cellId)', 'invalidate()'],
    invalidation: 'array identity or length change of ROADS/nrLocalRoads',
    consumers: ['gps', 'traffic', 'police-dispatch', 'events-closures', 'ped-nav']
  });

  function has(list, v) { return list.indexOf(v) >= 0; }

  function state() {
    return {
      version: VERSION,
      enabled: enabled,
      killKey: KILL_KEY,
      saveKeys: Object.keys(SAVE_KEYS).length,
      otherKeys: Object.keys(OTHER_KEYS).length,
      saveSections: SAVE_SECTIONS.length,
      saveStateFields: SAVE_STATE_FIELDS.length,
      areaIds: AREA_IDS.length,
      anchorIds: ANCHOR_IDS.length,
      homeSiteIds: HOME_SITE_IDS.length,
      leaderIds: LEADER_IDS.length,
      policeStates: POLICE_STATES.length,
      wrapSeams: Object.keys(WRAP_ORDER).length,
      prefFields: PREF_FIELDS.length
    };
  }

  function selfTest() {
    var checks = [];
    function check(name, ok, detail) {
      checks.push({ name: name, ok: !!ok, detail: detail || '' });
    }
    check('enabled-or-killed-cleanly', typeof enabled === 'boolean',
      enabled ? 'enabled' : 'kill switch off (inert by design)');
    check('save-keys-unique', Object.keys(SAVE_KEYS).length === 276,
      Object.keys(SAVE_KEYS).length + ' dale.* keys registered');
    check('kill-key-registered', SAVE_KEYS[KILL_KEY] === 'flag-on', KILL_KEY);
    check('sections-include-npcMemory', has(SAVE_SECTIONS, 'npcMemory'),
      SAVE_SECTIONS.length + ' sections');
    check('anchors-cover-areas', AREA_IDS.every(function (a) { return has(ANCHOR_IDS, a); }),
      'every area id has an R1 anchor');
    check('home-sites-are-areas', HOME_SITE_IDS.every(function (a) { return has(AREA_IDS, a); }),
      HOME_SITE_IDS.join(','));
    check('panda-denied', has(DENY_PERSON_IDS, 'panda') && !has(LEADER_IDS, 'panda'),
      'owner exclusion present');
    check('police-custody-only-to-return',
      POLICE_TRANSITIONS.CUSTODY.length === 1 && POLICE_TRANSITIONS.CUSTODY[0] === 'RETURN',
      'CUSTODY -> RETURN only');
    check('police-transitions-valid', POLICE_STATES.every(function (s) {
      return (POLICE_TRANSITIONS[s] || []).every(function (t) { return has(POLICE_STATES, t); });
    }), 'all targets are real states');
    check('wrap-order-seams-pinned', Object.keys(WRAP_ORDER).length === 86,
      Object.keys(WRAP_ORDER).length + ' wrap seams registered');
    check('sections-pinned', SAVE_SECTIONS.length === 17,
      SAVE_SECTIONS.length + ' sections (16 collected + npcMemory)');
    check('wrap-order-nonempty', Object.keys(WRAP_ORDER).every(function (k) {
      return WRAP_ORDER[k].length >= 2;
    }), Object.keys(WRAP_ORDER).join(','));
    var merged = prefsMerge({ hud: 1, uiHidden60: ['a'] }, { hud: 2 });
    check('prefs-merge-keeps-unknown-fields',
      merged.hud === 2 && merged.uiHidden60 && merged.uiHidden60[0] === 'a',
      'merge-write never clobbers sibling fields');
    check('incident-validator-accepts-good', validateIncident({
      id: 't1', type: 'assault', actor: 'player', target: 'leader:kuzzo',
      witnesses: [], area: 'spotland', severity: 3, day: 1,
      source: 'ped', confidence: 'desc', x: 0, z: 0
    }).ok, 'well-formed envelope');
    check('incident-validator-rejects-bad',
      !validateIncident({ type: 'assault' }).ok, 'missing id/actor rejected');
    check('tx-validator-accepts-good', validateTxRequest({
      id: 't2', kind: 'job-pay', decidedBy: 'missions', cash: 100, rep: 1
    }).ok, 'well-formed request');
    check('tx-validator-rejects-empty',
      !validateTxRequest({ id: 't3', kind: 'job-pay', decidedBy: 'missions' }).ok,
      'moves-nothing rejected');
    check('objective-validator', validateObjective({
      x: 0, z: 0, label: 'Active delivery', kind: 'line-delivery', anchorId: 'deeplish'
    }).ok && !validateObjective({ x: 0, label: 'x' }).ok, 'shape + kind + anchor');
    /* Presence probes only — read, never call into gameplay. */
    check('probe-parley-gate', typeof window.__GATE42 === 'object' || !enabled,
      window.__GATE42 ? '__GATE42 present' : '__GATE42 absent (pre-splice or killed)');
    check('probe-save-system', typeof window.__SAVE35 === 'object' || !enabled,
      window.__SAVE35 ? '__SAVE35 present' : '__SAVE35 absent (pre-splice or killed)');
    var ok = checks.every(function (c) { return c.ok; });
    return { ok: ok, version: VERSION, enabled: enabled, checks: checks };
  }

  window.__NRContracts = Object.freeze({
    version: VERSION,
    enabled: enabled,
    killKey: KILL_KEY,
    SAVE_KEYS: SAVE_KEYS,
    OTHER_KEYS: OTHER_KEYS,
    SAVE_SECTIONS: SAVE_SECTIONS,
    SAVE_STATE_FIELDS: SAVE_STATE_FIELDS,
    AREA_IDS: AREA_IDS,
    ANCHOR_IDS: ANCHOR_IDS,
    HOME_SITE_IDS: HOME_SITE_IDS,
    LEADER_IDS: LEADER_IDS,
    DENY_PERSON_IDS: DENY_PERSON_IDS,
    POLICE_STATES: POLICE_STATES,
    POLICE_TRANSITIONS: POLICE_TRANSITIONS,
    POLICE_LEGACY_MODES: POLICE_LEGACY_MODES,
    WRAP_ORDER: WRAP_ORDER,
    PREF_FIELDS: PREF_FIELDS,
    OBJECTIVE_PRECEDENCE: OBJECTIVE_PRECEDENCE,
    INCIDENT_SOURCES: INCIDENT_SOURCES,
    INCIDENT_CONFIDENCE: INCIDENT_CONFIDENCE,
    TX_KINDS: TX_KINDS,
    WORLD_KERNEL_SCHEMA: WORLD_KERNEL_SCHEMA,
    PEOPLE_SCHEMA: PEOPLE_SCHEMA,
    ROAD_GRAPH_INTERFACE: ROAD_GRAPH_INTERFACE,
    prefsMerge: prefsMerge,
    validateIncident: validateIncident,
    validateTxRequest: validateTxRequest,
    validateObjective: validateObjective,
    isAreaId: function (v) { return has(AREA_IDS, v); },
    isAnchorId: function (v) { return has(ANCHOR_IDS, v); },
    isSaveKey: function (v) { return Object.prototype.hasOwnProperty.call(SAVE_KEYS, v); },
    isSaveSection: function (v) { return has(SAVE_SECTIONS, v); },
    state: state,
    selfTest: selfTest
  });
})();
