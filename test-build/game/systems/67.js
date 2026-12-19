/*NR-MD5-race-delete*/
/* =====================================================================
   NR MASTER WAVE 5 — RACE DELETE ENTIRELY (owner order, test-only)
   =====================================================================
   Base: test-build-dev/index.html md5 a6234845d401768c3b0b9e1548b75dc5
   (wave-5 candidate). Base NOT edited here; nothing published;
   regular link untouched. HQ splices this file as its own <script type="text/nr-deferred">
   block immediately before </body> (after every wave-5 script), so
   its CSS and API wraps are outermost. It also works spliced inside
   the main closure: the closure startRace/startCharRace bindings
   are wrapped too when they are in scope.

   Owner order: delete/remove race mode ENTIRELY — menu, HUD,
   prompts and systems. No race entry anywhere. This supersedes the
   earlier menu-only removal and the new-race sole-door arrangement
   (#nrMenuRaceBtn whitelisted by wave-2 QA / wave-5 ui-audio):
   that door is now removed like every other race entry.
   Live census must read zero: {visibleEntries:0, visibleHud:0,
   prompts:0} via __NRMd5RaceRemoval.census().

   What it does, by construction:
   1. DOM: removes #nrMenuRaceBtn (menu RACE door) and #nr2RaceBtn
      (free-roam pill) from the document; hides + disables +
      aria-hides every other audited race selector (new-race panel/
      pause/results/HUD/message, Street Circuit panel/overlay/menu
      button, character-race chip/panel/HUD/settings row, online
      lobby door/panel, Nokia [data-race]/[data-cr64] links, wave-12
      HUD, race timing/feed/status/action bars). One CSS rule with
      !important covers nodes appended later (Nokia 900 ms interval
      appends); a 300 ms sweep re-applies inline hiding, removes
      re-created doors, and hides any generic button-like race pill
      (flag emoji / "challenge ... to a race" / leading RACE word)
      that no selector names. Mission objective text is not a
      button and is never touched.
   2. APIs: every audited race start/open API is wrapped to refuse
      (return false, counted) — __NRNewRace.open/start/setEnabled,
      __DALE_RACE.open, __CR64.openPanel/startRace/setEnabled,
      __NRRace.setEnabled, __NRWave12Race.setEnabled,
      __NRWave13Race.setEnabled, and the closure startRace /
      startCharRace bindings when in scope. setEnabled(false) is
      still honoured (turning a race layer off is always allowed);
      setEnabled(true) is refused. Read-only state/audit surfaces
      stay readable. A capture-phase click guard swallows clicks on
      any race entry that somehow survives.
   3. Live session void: if a race is somehow active at splice
      time, its own quit is called once before the wraps land.
   4. Saves dormant only: this module reads exactly one storage
      key (its own flag) and writes NO storage key at all. Race
      profile/records/options, in-save race records and the
      character-race section are neither read, written nor deleted;
      old saves load exactly as before, race data simply dormant.

   Kill / restore: localStorage 'dale.md5RaceRemoved.v1' === '0'
   BEFORE load restores race exactly as shipped (module installs an
   inert surface only). Default (absent / any other value / storage
   throws) is REMOVED. Changing the flag needs a reload — there is
   deliberately no runtime restore, so a removed race cannot
   resurrect mid-session. Errors stop the sweep poll after 20 but
   never undo the CSS, DOM removal or API wraps.
   One figure-variable name rule: no figure variable in this file.
   ===================================================================== */
(function () {
  'use strict';
  var root = (typeof window !== 'undefined') ? window : globalThis;
  if (root.__NRMd5RaceRemoval) return;

  var VERSION = 'md5-race-delete-1';
  var FLAG_KEY = 'dale.md5RaceRemoved.v1';

  /* Audited on base a6234845 — see NOTES.md for the full census. */
  var REMOVE_IDS = ['nrMenuRaceBtn', 'nr2RaceBtn'];
  var ENTRY_SELECTORS = [
    '#nrMenuRaceBtn', '#nr2RaceBtn',          /* new race: door + pill */
    '#dscMenuBtn', '#nr64Open',               /* Street Circuit + lobby door */
    '[data-race]', '[data-cr64]',             /* Nokia mates-view links */
    '#cr64SetBtn',                            /* settings row button */
    '.setRow:has(#cr64SetBtn)'                /* settings row itself */
  ];
  var PANEL_SELECTORS = [
    '#nr2RacePanel', '#nr2RacePause', '#nr2RaceResults',
    '#dscPanel', '#cr64Panel', '#nr64Lobby'
  ];
  var HUD_SELECTORS = [
    '#nr2RaceHud', '#nr2RaceMsg', '#dscOverlay', '#cr64Hud',
    '#w12RaceHud', '#nr54-race-hud', '#nr31RaceProgress',
    '#nr31RaceActions', '#nr81RaceTiming', '#nr81RaceFeed',
    '#nr81RaceStatus'
  ];
  var PROMPT_SELECTORS = ['#cr64Chip'];       /* "Challenge X to a race" */
  var ALL_SELECTORS = ENTRY_SELECTORS.concat(PANEL_SELECTORS,
    HUD_SELECTORS, PROMPT_SELECTORS);
  var HIDE_SELECTORS = ALL_SELECTORS.filter(function (s) {
    return REMOVE_IDS.indexOf(s.slice(1)) < 0;
  });

  /* [global, method, kind] kind: 'refuse' always false;
     'enable' false only when turning ON. */
  var API_WRAPS = [
    ['__NRNewRace', 'open', 'refuse'],
    ['__NRNewRace', 'start', 'refuse'],
    ['__NRNewRace', 'setEnabled', 'enable'],
    ['__DALE_RACE', 'open', 'refuse'],
    ['__CR64', 'openPanel', 'refuse'],
    ['__CR64', 'startRace', 'refuse'],
    ['__CR64', 'setEnabled', 'enable'],
    ['__NRRace', 'setEnabled', 'enable'],
    ['__NRWave12Race', 'setEnabled', 'enable'],
    ['__NRWave13Race', 'setEnabled', 'enable']
  ];

  function removedFor(v) { return v !== '0'; }
  var removed = true;
  try { removed = removedFor(root.localStorage.getItem(FLAG_KEY)); }
  catch (e) { removed = true; }

  var stats = { sweeps: 0, removedNodes: 0, hiddenNodes: 0,
    pillsHidden: 0, refusedCalls: 0, refusedClicks: 0,
    voidedSessions: 0, wraps: [], missing: [], errors: 0,
    pollStopped: false };
  function err() {
    stats.errors++;
    if (stats.errors >= 20 && timer) {
      try { clearInterval(timer); } catch (e) {}
      timer = null; stats.pollStopped = true;
    }
  }

  /* Generic race-pill detector: button-like text only. Leading
     RACE / flag emoji / challenge-to-a-race. "Race to the drop"
     (mission objective wording) is deliberately not a match, and
     callers only apply this to button-like elements. */
  function isRaceEntryText(text) {
    var t = String(text == null ? '' : text).trim();
    if (!t) return false;
    if (t.indexOf('\uD83C\uDFC1') >= 0) return true;   /* chequered flag */
    if (/challenge\b[^.]{0,40}\bto a race\b/i.test(t)) return true;
    if (/^race\b/i.test(t) && !/^race to\b/i.test(t)) return true;
    if (/^street (circuit|racing)\b/i.test(t)) return true;
    if (/^character races\b/i.test(t)) return true;
    return false;
  }

  function hasDoc() {
    return typeof document !== 'undefined' && !!document &&
      !!document.body;
  }
  function qsa(sel) {
    try { return Array.prototype.slice.call(
      document.querySelectorAll(sel)); }
    catch (e) { return []; }
  }
  function visible(node) {
    if (!node) return false;
    try {
      if (node.hidden) return false;
      var cs = null;
      if (typeof getComputedStyle === 'function') {
        try { cs = getComputedStyle(node); } catch (e) { cs = null; }
      }
      if (cs) {
        if (cs.display === 'none' || cs.visibility === 'hidden')
          return false;
      } else if (node.style && node.style.display === 'none') {
        return false;
      }
      if (node.getClientRects && node.getClientRects().length === 0 &&
          cs && cs.position !== 'fixed') return false;
      return true;
    } catch (e) { return false; }
  }
  function genericPills() {
    if (!hasDoc()) return [];
    return qsa('button,[role="button"]').filter(function (node) {
      return isRaceEntryText(node.textContent);
    });
  }

  function census() {
    var out = { visibleEntries: 0, visibleHud: 0, prompts: 0,
      removed: removed, present: { entries: 0, panels: 0, hud: 0,
      prompts: 0 } };
    if (!hasDoc()) return out;
    var seen = [];
    function count(selectors, bucket, visKey) {
      selectors.forEach(function (sel) {
        qsa(sel).forEach(function (node) {
          if (seen.indexOf(node) >= 0) return;
          seen.push(node);
          out.present[bucket]++;
          if (visKey && visible(node)) out[visKey]++;
        });
      });
    }
    count(ENTRY_SELECTORS, 'entries', 'visibleEntries');
    count(PANEL_SELECTORS, 'panels', 'visibleHud');
    count(HUD_SELECTORS, 'hud', 'visibleHud');
    count(PROMPT_SELECTORS, 'prompts', 'prompts');
    genericPills().forEach(function (node) {
      if (seen.indexOf(node) >= 0) return;
      seen.push(node);
      out.present.entries++;
      if (visible(node)) out.visibleEntries++;
    });
    return out;
  }

  function state() {
    return { version: VERSION, flagKey: FLAG_KEY, removed: removed,
      restore: "set localStorage '" + FLAG_KEY + "' to '0' and reload",
      census: census(), sweeps: stats.sweeps,
      removedNodes: stats.removedNodes, hiddenNodes: stats.hiddenNodes,
      pillsHidden: stats.pillsHidden,
      refusedCalls: stats.refusedCalls,
      refusedClicks: stats.refusedClicks,
      voidedSessions: stats.voidedSessions,
      wraps: stats.wraps.slice(), missing: stats.missing.slice(),
      errors: stats.errors, pollStopped: stats.pollStopped,
      selectors: { entries: ENTRY_SELECTORS.slice(),
        panels: PANEL_SELECTORS.slice(), hud: HUD_SELECTORS.slice(),
        prompts: PROMPT_SELECTORS.slice(),
        removeIds: REMOVE_IDS.slice() } };
  }

  var api = { version: VERSION, flagKey: FLAG_KEY, removed: removed,
    census: census, state: state, removedFor: removedFor,
    isRaceEntryText: isRaceEntryText,
    sweepNow: function () { if (removed) sweep(); return census(); } };
  root.__NRMd5RaceRemoval = api;
  if (!removed) return; /* inert surface only: race as shipped */

  /* ---- void any live session once, before wraps land ---- */
  try {
    var nr = root.__NRNewRace;
    if (nr && nr.state && nr.quit && nr.state().phase !== 'idle') {
      nr.quit(); stats.voidedSessions++;
    }
  } catch (e) { err(); }
  try {
    var dsc = root.__DALE_RACE;
    if (dsc && dsc.active && dsc.active() && dsc.quit) {
      dsc.quit(); stats.voidedSessions++;
    }
  } catch (e) { err(); }
  try {
    var cr = root.__CR64;
    if (cr && cr.state && cr.quitRace && cr.state().race) {
      cr.quitRace(); stats.voidedSessions++;
    }
  } catch (e) { err(); }

  /* ---- CSS: covers late-appended nodes between sweeps ---- */
  var timer = null;
  try {
    if (hasDoc() && !document.getElementById('nrMd5RaceRemovedStyle')) {
      var style = document.createElement('style');
      style.id = 'nrMd5RaceRemovedStyle';
      style.textContent = ALL_SELECTORS.join(',') +
        '{display:none!important;visibility:hidden!important;' +
        'pointer-events:none!important}';
      (document.head || document.body).appendChild(style);
    }
  } catch (e) { err(); }

  /* ---- DOM sweep ---- */
  function hideNode(node) {
    try {
      var already = node.getAttribute &&
        node.getAttribute('data-md5-race-removed') === '1';
      if (node.style && node.style.setProperty) {
        node.style.setProperty('display', 'none', 'important');
        node.style.setProperty('visibility', 'hidden', 'important');
        node.style.setProperty('pointer-events', 'none', 'important');
      } else if (node.style) node.style.display = 'none';
      if (node.setAttribute) {
        node.setAttribute('aria-hidden', 'true');
        node.setAttribute('data-md5-race-removed', '1');
      }
      if ('disabled' in node) node.disabled = true;
      if (!already) stats.hiddenNodes++;
    } catch (e) { err(); }
  }
  function sweep() {
    if (!hasDoc()) return;
    stats.sweeps++;
    REMOVE_IDS.forEach(function (id) {
      var node = null;
      try { node = document.getElementById(id); } catch (e) {}
      if (node && node.parentNode) {
        try { node.parentNode.removeChild(node);
          stats.removedNodes++; } catch (e) { err(); hideNode(node); }
      } else if (node) hideNode(node);
    });
    HIDE_SELECTORS.forEach(function (sel) {
      qsa(sel).forEach(hideNode);
    });
    genericPills().forEach(function (node) {
      if (visible(node)) stats.pillsHidden++;
      hideNode(node);
    });
  }

  /* ---- API wraps: refuse / void ---- */
  function wrapMethod(obj, name, kind, label) {
    if (!obj || typeof obj[name] !== 'function') {
      stats.missing.push(label); return;
    }
    if (obj[name].__md5RaceRemoved) { stats.wraps.push(label); return; }
    var orig = obj[name];
    var wrapped = function () {
      if (kind === 'enable' && arguments[0] === false)
        return orig.apply(this, arguments);
      stats.refusedCalls++;
      return false;
    };
    wrapped.__md5RaceRemoved = true;
    try { obj[name] = wrapped; stats.wraps.push(label); }
    catch (e) { err(); stats.missing.push(label); }
  }
  API_WRAPS.forEach(function (w) {
    wrapMethod(root[w[0]], w[1], w[2], w[0] + '.' + w[1]);
  });
  /* Closure bindings, only when spliced inside the main closure.
     Their shipped callers are the DOM entries removed above; this
     is belt-and-braces for any in-closure caller. */
  try {
    if (typeof startRace === 'function' && !startRace.__md5RaceRemoved) {
      var refuseMate = function () { stats.refusedCalls++; return false; };
      refuseMate.__md5RaceRemoved = true;
      startRace = refuseMate; stats.wraps.push('startRace(closure)');
    }
  } catch (e) { /* tail splice: binding not in scope, DOM+API wraps own it */ }
  try {
    if (typeof startCharRace === 'function' &&
        !startCharRace.__md5RaceRemoved) {
      var refuseChar = function () { stats.refusedCalls++; return false; };
      refuseChar.__md5RaceRemoved = true;
      startCharRace = refuseChar;
      stats.wraps.push('startCharRace(closure)');
    }
  } catch (e) { /* as above */ }

  /* ---- click guard: nothing race-shaped is clickable ---- */
  try {
    if (hasDoc() && document.addEventListener) {
      document.addEventListener('click', function (ev) {
        try {
          var t = ev && ev.target;
          if (!t) return;
          var hit = null;
          if (t.closest) {
            try { hit = t.closest(ALL_SELECTORS.join(',')); }
            catch (e) { hit = null; }
            if (!hit) {
              var btn = null;
              try { btn = t.closest('button,[role="button"]'); }
              catch (e) { btn = null; }
              if (btn && isRaceEntryText(btn.textContent)) hit = btn;
            }
          }
          if (hit) {
            stats.refusedClicks++;
            if (ev.preventDefault) ev.preventDefault();
            if (ev.stopPropagation) ev.stopPropagation();
            if (ev.stopImmediatePropagation)
              ev.stopImmediatePropagation();
            sweep();
          }
        } catch (e) { err(); }
      }, true);
    }
  } catch (e) { err(); }

  sweep();
  try {
    if (hasDoc() && typeof setInterval === 'function')
      timer = setInterval(sweep, 300);
  } catch (e) { err(); }
  if (timer && timer.unref) timer.unref(); /* node selftest exits */
})();

