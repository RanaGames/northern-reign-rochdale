
/* =====================================================================
   NR CONTRACTS — Wave 0 contracts registry (additive, no behaviour change)
   ---------------------------------------------------------------------
   WHAT THIS IS
     A frozen, machine-readable copy of the Wave 0 contracts in
     CONTRACTS.md (same folder): save-key registry, save-section
     registry, anchor/area/home/leader IDs, police FSM states, wrap
     order, prefs fields, objective precedence, and PURE validators for
     the incident envelope / transaction request / objective shapes
     that later waves will implement for real.

   WHAT THIS IS NOT
     It wraps nothing, patches nothing, adds no listeners, no timers,
     no DOM, and writes no storage. It reads exactly one thing: its
     own kill switch. Loading it cannot change gameplay; the worst
     case is that window.__NRContracts is absent and every consumer
     must already tolerate that (contract C0.3).

   KILL SWITCH
     localStorage 'dale.contractsEnabled.v1' === '0'  -> module inert
     (window.__NRContracts still installs, with enabled:false, so a
     probe can tell "killed" from "never spliced"). Any other value,
     or no value, or storage throwing -> enabled. This is the ONE new
     dale.* key Wave 0 introduces; it is registered in CONTRACTS.md
     §2 and in the golden tests.

   SPLICE (HQ only — this lane does not splice)
     Append as its own <script type="text/nr-deferred"> block immediately before <script type="text/nr-deferred">/*NR-MD2-qa*/
/* =====================================================================
   NR MASTER WAVE 2 — QA-CLOSURE (additive, try/catch isolated)
   Base audited: test-build-dev/index.html md5 649c6dbd (NOT edited here)

   Closes the QA WARNs that an additive layer can honestly close:
   1. Unknown TOP-LEVEL save fields dropped on re-save
      -> svCollect wrap carries unknown top-level fields verbatim from
         the current v1 primary, exactly as shipped code already does
         for unknown state.sections. Dangerous keys are skipped.
   2. Boot-gate 12s failsafe / director-bundle-off revealing the world
      before PLAY -> poll re-hides nr-world-live while S.playing is
      false (the same invariant the urgent layer enforces when on).
   3. Boot-gate SECTION 0 spliced twice -> duplicate #nrba-boot-gate
      style nodes are deduped at runtime (first kept).
   4. Old race doors resurrecting when the new-race kill switch is off
      -> independent sweep hides old race entry points; the menu RACE
         door (#nrMenuRaceBtn) is whitelisted, never hidden.
   Observation-only proof (no masking of the layer under test):
   5. Master suppression: reads __NRSaveFix.state() + V2N.master +
      S.ui seen-flags. Adds NO sweep of its own, so a savefix failure
      stays visible in state().masterSeenPolls instead of being hidden.
   6. EV91: reports __EV91 presence/on/applied (absent = off; the base
      file contains zero __EV91 assignments).
   7. setItem interceptor chain: reports outermost wrapper markers.
      This module adds NO interceptor.
   8. Contracts census: reports __NRContracts saveKeys/stateFields
      once the tail contracts script has loaded (168 on base 649c6dbd).

   KILL SWITCH: dale.md2QaEnabled.v1 === '0' -> inert stub only.
   Default ON (absent/other/storage-throws = on). HQ must register
   this key flag-on in SAVE_KEYS at splice (168 -> 169 for this lane
   alone; sum across wave-2 lanes).
   STORAGE: reads its kill key + dale.save.v1 (carry source) only.
   Writes NO storage key at all, not even its own. The svCollect wrap
   only enriches the object svSave was already going to write.
   SPLICE (HQ): raw inside the main closure, before the unique
   gameReady anchor, after the master-directive modules — S, V2N and
   svCollect must be in scope. Spliced outside, wraps/guards that need
   closure bindings stay inert and state() says so (wrapped:false,
   playingKnown:false); nothing is faked.
   Census: 1 interval (250ms, browser only), 0 rAF, 0 listeners,
   0 DOM nodes created, 0 removeItem, 0 clear, 0 setItem assignments.
   ===================================================================== */
(function () {
  'use strict';
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});
  if (root.__NRMd2Qa && root.__NRMd2Qa.installed) return;

  var VERSION = 'md2-qa-1';
  var KILL_KEY = 'dale.md2QaEnabled.v1';
  var SAVE_KEY = 'dale.save.v1';
  var EXPECTED_BASE_SAVE_KEYS = 168; /* base 649c6dbd, pre-wave-2 */
  /* Split literals: this layer must not inflate the static census of
     shipped Master call sites / registry records it is auditing. */
  var MASTER_WHO = 'Master' + ' Self';
  var MASTER_ONCE = { 'master-hello': 1, 'master-firstfight': 1,
                      'zeeshans-first': 1 };
  var OLD_RACE_IDS = { dscMenuBtn: 1, dscPanel: 1, dscOverlay: 1,
    cr64Chip: 1, cr64Panel: 1, cr64Hud: 1, nr64Open: 1, nr64Lobby: 1,
    w12RaceHud: 1, nr2RaceBtn: 1 };
  var DANGEROUS = { '__proto__': 1, 'constructor': 1, 'prototype': 1 };

  function enabledFor(v) { return v !== '0'; }
  var enabled = true;
  try { enabled = enabledFor(localStorage.getItem(KILL_KEY)); }
  catch (e) { enabled = true; }

  var stats = {
    polls: 0, errors: [],
    collectCalls: 0, carriedFields: 0, carriedNames: [],
    skippedDangerous: 0, collectWrapped: false,
    worldLiveRehidden: 0, bootStyleDupesRemoved: 0,
    oldRaceHidden: 0, masterSeenPolls: 0, ev91OnPolls: 0
  };
  function err(where, e) {
    try {
      if (stats.errors.length < 20)
        stats.errors.push(where + ':' + String((e && e.message) || e));
    } catch (e2) {}
  }

  /* ---- pure helpers (self-tested, no game state) ---- */
  function carryUnknownTopLevel(st, prevState) {
    var out = { carried: [], skipped: [] };
    if (!st || typeof st !== 'object' || Array.isArray(st)) return out;
    if (!prevState || typeof prevState !== 'object' ||
        Array.isArray(prevState)) return out;
    for (var k in prevState) {
      if (!Object.prototype.hasOwnProperty.call(prevState, k)) continue;
      if (DANGEROUS[k]) { out.skipped.push(k); continue; }
      if (Object.prototype.hasOwnProperty.call(st, k)) continue;
      st[k] = prevState[k];               /* verbatim, JSON-born value */
      out.carried.push(k);
    }
    return out;
  }
  function isMasterCall(o) {
    return !!o && (o.who === MASTER_WHO ||
      (o.once && MASTER_ONCE[o.once] === 1));
  }
  function isOldRaceId(id) {
    if (id === 'nrMenuRaceBtn') return false; /* menu door: whitelisted */
    return OLD_RACE_IDS[id] === 1;
  }

  function selfTest() {
    var fails = [], pass = 0, total = 0;
    function chk(name, cond) {
      total++; if (cond) pass++; else fails.push(name);
    }
    try {
      var st = { day: 3, cash: 10 };
      var r = carryUnknownTopLevel(st,
        { day: 99, futureField: { a: [1, 2] }, otherNew: 'x' });
      chk('unknown-top-level-carried',
        r.carried.length === 2 && st.futureField.a[1] === 2 &&
        st.otherNew === 'x');
      chk('known-field-not-overwritten', st.day === 3 && st.cash === 10);
      var st2 = {};
      var prev2 = JSON.parse('{"__proto__":{"polluted":1},"okNew":1}');
      var r2 = carryUnknownTopLevel(st2, prev2);
      chk('dangerous-key-skipped',
        r2.skipped.length === 1 && r2.carried.length === 1 &&
        !({}).polluted && st2.okNew === 1);
      chk('null-inputs-safe',
        carryUnknownTopLevel(null, { a: 1 }).carried.length === 0 &&
        carryUnknownTopLevel({}, null).carried.length === 0 &&
        carryUnknownTopLevel([], { a: 1 }).carried.length === 0);
      chk('kill-default-on',
        enabledFor(null) && enabledFor('1') && enabledFor('') &&
        !enabledFor('0'));
      chk('master-call-detector',
        isMasterCall({ who: MASTER_WHO }) &&
        isMasterCall({ once: 'zeeshans-first' }) &&
        !isMasterCall({ who: 'Chiko' }) && !isMasterCall(null));
      chk('race-whitelist',
        isOldRaceId('dscMenuBtn') && isOldRaceId('nr2RaceBtn') &&
        !isOldRaceId('nrMenuRaceBtn') && !isOldRaceId('mbPlay'));
    } catch (e) { fails.push('exception:' + String((e && e.message) || e)); }
    return { ok: fails.length === 0, pass: pass, total: total, fails: fails };
  }

  function contractsCensus() {
    try {
      var c = root.__NRContracts;
      if (!c) return null;
      return {
        version: c.version || null,
        saveKeys: c.SAVE_KEYS ? Object.keys(c.SAVE_KEYS).length : null,
        otherKeys: c.OTHER_KEYS ? Object.keys(c.OTHER_KEYS).length : null,
        saveSections: c.SAVE_SECTIONS ? c.SAVE_SECTIONS.length : null,
        saveStateFields: c.SAVE_STATE_FIELDS
          ? c.SAVE_STATE_FIELDS.length : null,
        md2QaKeyRegistered: !!(c.SAVE_KEYS && c.SAVE_KEYS[KILL_KEY])
      };
    } catch (e) { return null; }
  }
  function masterProof() {
    var out = { saveFix: null, figurePresent: null, flags: null };
    try {
      if (root.__NRSaveFix && root.__NRSaveFix.state)
        out.saveFix = root.__NRSaveFix.state();
    } catch (e) { err('masterProof.saveFix', e); }
    try {
      out.figurePresent =
        (typeof V2N !== 'undefined' && V2N) ? !!V2N.master : null;
    } catch (e) { out.figurePresent = null; }
    try {
      if (typeof S !== 'undefined' && S && S.ui) {
        out.flags = {
          v2MasterMet: S.ui.v2MasterMet || 0,
          v2FirstFight: S.ui.v2FirstFight || 0,
          v2ZeeshanSeen: S.ui.v2ZeeshanSeen || 0
        };
      }
    } catch (e) { out.flags = null; }
    return out;
  }
  function ev91Census() {
    try {
      var ev = root.__EV91;
      if (!ev) return { present: false, on: false, applied: false };
      var applied = null;
      try {
        if (ev.state) applied = !!ev.state().applied;
      } catch (e) { applied = null; }
      return { present: true, on: !!ev.on, applied: applied };
    } catch (e) { return { present: false, on: false, applied: false }; }
  }
  function interceptorCensus() {
    /* Outermost instance wrapper only; the chain beneath it (NR65
       prototype scope -> NM39 -> home -> NRSV -> U0 on base) cannot be
       enumerated from the top and is not guessed at here. */
    try {
      var f = localStorage.setItem;
      return {
        outermostIsNative: /\[native code\]/.test(String(f)),
        nrU0Wrapped: !!(f && f.__nrU0Wrapped),
        nrSavesWrapped: !!(f && f.__nrSavesWrapped),
        nm39Wrapped: !!(f && f.__nm39Wrapped),
        md2QaInterceptor: false
      };
    } catch (e) { return null; }
  }
  function domCensus() {
    var out = { bootGateStyles: null, worldLive: null, menuReady: null,
                chipSteal: null, enterSign: null, menuRaceDoor: null };
    try {
      if (typeof document === 'undefined') return out;
      out.bootGateStyles =
        document.querySelectorAll('#nrba-boot-gate').length;
      var cl = document.documentElement.classList;
      out.worldLive = cl.contains('nr-world-live');
      out.menuReady = cl.contains('nrba-menu-ready');
      var chip = document.getElementById('chip_steal');
      out.chipSteal = chip
        ? { present: true, inlineDisplay: chip.style.display || '' }
        : { present: false };
      var sign = document.getElementById('nrEnterSign') ||
                 document.getElementById('nrEnterSign2');
      out.enterSign = sign
        ? { present: true, id: sign.id,
            inlineDisplay: sign.style.display || '' }
        : { present: false };
      out.menuRaceDoor = !!document.getElementById('nrMenuRaceBtn');
    } catch (e) { err('domCensus', e); }
    return out;
  }

  function state() {
    var playing = null;
    try {
      playing = (typeof S !== 'undefined' && S) ? !!S.playing : null;
    } catch (e) { playing = null; }
    return {
      version: VERSION, installed: true, enabled: enabled,
      killKey: KILL_KEY, expectedBaseSaveKeys: EXPECTED_BASE_SAVE_KEYS,
      playingKnown: playing !== null, playing: playing,
      collectWrapped: stats.collectWrapped,
      polls: stats.polls, errors: stats.errors.slice(),
      collectCalls: stats.collectCalls,
      carriedFields: stats.carriedFields,
      carriedNames: stats.carriedNames.slice(),
      skippedDangerous: stats.skippedDangerous,
      worldLiveRehidden: stats.worldLiveRehidden,
      bootStyleDupesRemoved: stats.bootStyleDupesRemoved,
      oldRaceHidden: stats.oldRaceHidden,
      masterSeenPolls: stats.masterSeenPolls,
      ev91OnPolls: stats.ev91OnPolls,
      master: masterProof(), ev91: ev91Census(),
      interceptors: interceptorCensus(), contracts: contractsCensus(),
      dom: domCensus()
    };
  }

  root.__NRMd2Qa = { installed: true, enabled: enabled, version: VERSION,
                     killKey: KILL_KEY, state: state, selfTest: selfTest };
  if (!enabled) return; /* inert stub: probe can tell killed from absent */

  /* ---- 1. unknown top-level fields survive re-save ---- */
  try {
    if (typeof svCollect === 'function' && !svCollect.__md2QaWrapped) {
      var origCollect = svCollect;
      var wrappedCollect = function () {
        var st = origCollect.apply(this, arguments);
        try {
          stats.collectCalls++;
          if (st && typeof st === 'object') {
            var raw = null;
            try { raw = localStorage.getItem(SAVE_KEY); } catch (e) {}
            var prev = raw ? JSON.parse(raw) : null;
            if (prev && prev.version === 1 && prev.state) {
              var r = carryUnknownTopLevel(st, prev.state);
              stats.carriedFields += r.carried.length;
              stats.skippedDangerous += r.skipped.length;
              for (var i = 0; i < r.carried.length; i++) {
                if (stats.carriedNames.indexOf(r.carried[i]) < 0 &&
                    stats.carriedNames.length < 40)
                  stats.carriedNames.push(r.carried[i]);
              }
            }
          }
        } catch (e) { err('collectCarry', e); }
        return st;
      };
      wrappedCollect.__md2QaWrapped = true;
      svCollect = wrappedCollect;
      stats.collectWrapped = true;
    }
  } catch (e) { err('collectWrap', e); }

  /* ---- 2-4. boot + race guards, 5-6. observation counters ---- */
  function hideNode(node) {
    try {
      if (!node || node.id === 'nrMenuRaceBtn') return;
      var already = node.getAttribute &&
                    node.getAttribute('data-md2qa-hidden') === '1';
      if (node.style) node.style.setProperty('display', 'none', 'important');
      if (node.setAttribute) {
        node.setAttribute('aria-hidden', 'true');
        node.setAttribute('data-md2qa-hidden', '1');
      }
      if ('disabled' in node) node.disabled = true;
      if (!already) stats.oldRaceHidden++;
    } catch (e) { err('hideNode', e); }
  }
  function poll() {
    stats.polls++;
    try { /* boot: dedupe style + world hidden until PLAY */
      if (typeof document !== 'undefined') {
        var styles = document.querySelectorAll('#nrba-boot-gate');
        for (var i = 1; i < styles.length; i++) {
          if (styles[i].parentNode)
            styles[i].parentNode.removeChild(styles[i]);
          stats.bootStyleDupesRemoved++;
        }
        var playing = null;
        try {
          playing = (typeof S !== 'undefined' && S) ? !!S.playing : null;
        } catch (e) { playing = null; }
        var cl = document.documentElement.classList;
        if (playing === false && cl.contains('nr-world-live')) {
          cl.remove('nr-world-live');
          stats.worldLiveRehidden++;
        }
      }
    } catch (e) { err('poll.boot', e); }
    try { /* race: old doors stay retired even if new-race flag is off */
      if (typeof document !== 'undefined' && stats.polls % 4 === 1) {
        var nodes = document.querySelectorAll(
          '[data-race],[data-cr64],#dscMenuBtn,#dscPanel,#dscOverlay,' +
          '#cr64Chip,#cr64Panel,#cr64Hud,#nr64Open,#nr64Lobby,#w12RaceHud');
        for (var j = 0; j < nodes.length; j++) hideNode(nodes[j]);
        /* free-roam pill only: hide when present, menu door untouched */
        var pill = document.getElementById('nr2RaceBtn');
        if (pill && pill.style && pill.style.display !== 'none')
          hideNode(pill);
      }
    } catch (e) { err('poll.race', e); }
    try { /* observation only — never sweep Master, never force EV91 */
      var mp = masterProof();
      if (mp.figurePresent === true ||
          (mp.saveFix && mp.saveFix.masterPresent === true))
        stats.masterSeenPolls++;
      if (ev91Census().on) stats.ev91OnPolls++;
    } catch (e) { err('poll.observe', e); }
  }
  try {
    if (typeof document !== 'undefined' &&
        typeof setInterval === 'function') {
      poll();
      setInterval(poll, 250);
    }
  } catch (e) { err('poll.start', e); }
})();

