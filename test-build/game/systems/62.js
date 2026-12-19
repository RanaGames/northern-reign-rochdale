/*NR-MD5-edithud*/
/* ============================================================================
   NR MASTER WAVE 5 — EDIT HUD + CONTROLS (additive, test-build only)
   ----------------------------------------------------------------------------
   Base: test-build-dev/index.html md5 1f5d9f9452bb8b6315029c1ef2ea7a53
   (wave4 editor __NRMd4EditHud already spliced in). This file does NOT
   edit the base; HQ splices it as its own <script type="text/nr-deferred"> block at the file
   tail, AFTER wave4. On install it stands wave4 down, then wave3,
   then wave2 (each off() restores the next older editor, so the whole
   chain must be stood down or two editors live), inherits wave4's
   layout key (then wave3's, then wave2's) if the wave5 key is empty,
   and restores wave4 only on off(). Standing a predecessor down
   writes its kill key '0'; wave5 immediately puts it back to '1' so a
   reload with wave5 killed still gets the wave4 editor instead of
   none. Saved S.ui.pos still wins per key.
   Kill: dale.md5EditHudEnabled.v1. Layout: dale.md5EditHudLayout.v1.

   Carried from wave4 (proven shape, unchanged semantics): Edit HUD
   from Settings + Pause (+ shipped buttons routed here), all 14 units
   force-shown together (topbar, tasks, minimap drawer, top-left
   minimap cluster, feed, HP/ST bars, speed, phone tab, thumbstick,
   fight, steering, pedals, parley/talk, side buttons), capture-phase
   drag, 8px grid + edge/centre snap, safe-area clamp, drop guard,
   Done/Esc restores origin state, Reset Layout, own-key persist with
   S.ui.pos + dale.hudPrefs.v1 write-through, >=52px targets with the
   fight grid a real 4-col (5-col fight-mode) grid floored at 52px,
   RUN/ENTER in a lane OUT of the fight grid (lefty mirrored), and the
   overlap solver for unsaved clusters (saved clusters never moved;
   RUN/ENTER always solver-eligible; solver idle while editing).

   Wave4 deltas carried: fast census, solver tries/passes, drag feel,
   phone-tab floor (detail in master-wave4/edithud/NOTES.md).
   Wave5 deltas:
   (e) Retired buttons never restored: PHONE/GET IN/BUY BAT/WALK are
       display:none under this module (incl. edit session), excluded
       from census targets, counted in census retiredVisible (want 0);
       the old sizing rule for shop/get-in is gone. STREET CIRCUIT is
       never created; race stays menu-only (no race unit or entry).
   (f) Easier press: touch-action:manipulation, no tap highlight,
       clear :active feedback on fight/pedals/steer/side/parley/
       RUN/ENTER; >=52px floors unchanged.
   (g) Census counts + anchor limits: counts {units,unitsVisible,
       targets,undersized,overlaps,retiredVisible,outOfAnchor,
       raceUnits:0}, outOfAnchor units outside the root rect, and
       ANCHOR_LIMITS {units:14,queries:1,minTargetPx:52,snapPx:8,
       minInsetPx:6,solverPasses:3,censusBudgetMs:16} in census/
       feelProbe/state; selfTest asserts counts against the limits.
   (a) FAST CENSUS feelProbe: one pass — each unit/RUN/ENTER rect read
       once, one target query, visibility style reads only where the
       answer is not already known — feeding overlaps, undersized,
       runEnterClear and counts, with censusMs + read counters so a
       probe can prove it stayed cheap. overlapReport/measureTargets
       share the same census. Unit elements are cached (isConnected
       checked) instead of rescanning __daleLayout/querySelector.
   (b) Solver: candidate offsets come from obstacle edges first
       (tries counted; near spots resolve in single-digit tries)
       merged with a local 8px grid so nearest-first holds, plus an
       expanding-ring fallback,
       instead of building+sorting a ~6.5k-point grid per cluster;
       up to 3 passes so an early cluster re-checks against later
       clusters that moved (kept transforms are re-verified, not
       blindly re-solved).
   (c) Drag feel: rAF-coalesced transform preview (no left/top layout
       writes per pointermove; commit on drop), snap guide lines on
       edge/centre snap, no-move tap leaves no saved position behind,
       double-tap a piece resets just that piece, Undo button +
       Ctrl/Cmd+Z (drag, reset, piece-reset, nudge; depth 20),
       arrow-key nudge of the selected piece (8px, Shift=1px).
   (d) Phone tab floored at 52px wide always (was edit-only).

   Kill switch: localStorage dale.md5EditHudEnabled.v1 = '0' before
   load, or __NRMd5EditHud.off() at runtime. Off = inert and wave4
   restored. No save-schema change, parley never auto-pops.
   One figure-variable name rule: no figure variable in this file.
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'md5-edithud-1';
  var PRED_KEY = 'dale.md4EditHudLayout.v1'; /* wave4 layout, inherited */
  var PRED3_KEY = 'dale.md3EditHudLayout.v1'; /* wave3 fallback */
  var PRED2_KEY = 'dale.md2EditHudLayout.v1'; /* wave2 fallback */
  var MIN_TARGET = 52;
  var KILL = 'dale.md5EditHudEnabled.v1';
  var OWN_KEY = 'dale.md5EditHudLayout.v1';
  var PREF_KEY = 'dale.hudPrefs.v1';
  var MIRROR_FIELD = 'hudLayoutPos';
  var SNAP_PX = 8, EDGE_SNAP_PX = 10, MIN_INSET_PX = 6, GAP_PX = 8;
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});

  /* every editable unit: shipped __daleLayout keys + the two visible
     clusters the shipped editor never registered (side buttons, the
     top-left circular-minimap cluster). sel is the fallback resolver
     when __daleLayout is absent; imp mirrors the shipped talk unit. */
  var UNIT_DEFS = [
    { key: 'topbar',  label: 'Top bar',    sel: '.bar' },
    { key: 'tasks',   label: 'Tasks',      sel: '#tasksPanel' },
    { key: 'minimap', label: 'Minimap drawer', sel: '#statusDrawer' },
    { key: 'tlcluster', label: 'Minimap + place', sel: '#h24TL' },
    { key: 'feed',    label: 'Side feed',  sel: '#sideFeed' },
    { key: 'bars',    label: 'HP / ST bars', sel: '#hpDock' },
    { key: 'speed',   label: 'Speed',      sel: '#speedCluster' },
    { key: 'phone',   label: 'Phone tab',  sel: '#nokiaMini' },
    { key: 'stick',   label: 'Thumbstick', sel: '#stick' },
    { key: 'fight',   label: 'Fight buttons', sel: '#fightBtns' },
    { key: 'steer',   label: 'Steering',   sel: '#steerBtns' },
    { key: 'pedals',  label: 'Pedals',     sel: '#pedals' },
    { key: 'talk',    label: 'Talk choices (parley)', sel: '#interactBar', imp: true },
    { key: 'side',    label: 'Side buttons', sel: '#sideBtns' }
  ];
  var KNOWN = UNIT_DEFS.map(function (u) { return u.key; });
  var PROTECTED = ['stick', 'tasks', 'talk'];
  /* retired HUD buttons: never created, sized, force-shown or counted
     as targets by this module (PHONE/GET IN/BUY BAT/WALK) */
  var RETIRED_IDS = ['h24PhoneBtn', 'h24GetInBtn', 'shopBtn', 'nr30ModeBtn'];
  var ANCHOR_LIMITS = { units: 14, queries: 1, minTargetPx: 52,
    snapPx: 8, minInsetPx: 6, solverPasses: 3, censusBudgetMs: 16 };

  var E = { enabled: true, installed: false, errors: 0, error: null,
    styleEl: null, barEl: null, rowEl: null, pauseBtnEl: null,
    statusEl: null, session: null, drag: null, listeners: [],
    timers: [], observer: null, solveTimer: null, lastPersist: null,
    lastRefusal: null, solverMoves: 0, seededFromOwn: 0,
    undoStack: [], selected: null, lastTap: null, guideV: null,
    guideH: null, rafId: null, lastNudgeAt: 0, persistTimer: null };
  try {
    E.enabled = !(typeof localStorage !== 'undefined' &&
      localStorage.getItem(KILL) === '0');
  } catch (e) {}

  function err(e) { E.errors++; E.error = String((e && e.message) || e).slice(0, 160); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function doc() { return (typeof document !== 'undefined') ? document : (root.document || null); }
  function $(id) { var d = doc(); try { return d ? d.getElementById(id) : null; } catch (e) { return null; } }
  function store() {
    try { if (typeof localStorage !== 'undefined') return localStorage; } catch (e) {}
    return root.localStorage || null;
  }
  function on() {
    if (!E.enabled) return false;
    try { var s = store(); if (s && s.getItem(KILL) === '0') return false; } catch (e) {}
    return true;
  }
  function gS() {
    try { if (typeof S !== 'undefined' && S) return S; } catch (e) {}
    return root.S || null;
  }
  function layout() { try { return root.__daleLayout || null; } catch (e) { return null; } }
  function hasClass(el, c) { return !!(el && el.classList && el.classList.contains(c)); }
  function setClass(el, c, v) { if (el && el.classList && el.classList.toggle) el.classList.toggle(c, !!v); }
  function rotated() {
    var d = doc();
    return !!(d && d.documentElement && hasClass(d.documentElement, 'dale-rot'));
  }
  function neutralise() {
    try { if (typeof daleNeutralInputs === 'function') daleNeutralInputs(); } catch (e) {}
    try { if (root.daleNeutralInputs) root.daleNeutralInputs(); } catch (e) {}
    try { if (typeof combatClearInputs === 'function') combatClearInputs(); } catch (e) {}
  }

  /* ---------- positions: own key + shipped S.ui.pos + prefs mirror ---------- */
  function sanitizePos(pos) {
    var out = {};
    if (!isObj(pos)) return out;
    KNOWN.forEach(function (k) {
      var p = pos[k];
      if (isObj(p) && typeof p.x === 'number' && typeof p.y === 'number' &&
          isFinite(p.x) && isFinite(p.y)) {
        out[k] = { x: Math.round(Math.max(0, Math.min(100, p.x)) * 100) / 100,
                   y: Math.round(Math.max(0, Math.min(100, p.y)) * 100) / 100 };
      }
    });
    return out;
  }
  var ownCache = null;
  function readOwn() {
    if (ownCache) return ownCache;
    var out = {};
    try {
      var s = store(), r = s && s.getItem(OWN_KEY);
      if (!r && s) r = s.getItem(PRED_KEY); /* inherit wave4 layout once */
      if (!r && s) r = s.getItem(PRED3_KEY); /* then wave3 */
      if (!r && s) r = s.getItem(PRED2_KEY); /* then wave2 */
      if (r) { var parsed = JSON.parse(r); out = sanitizePos(parsed && parsed.pos); }
    } catch (e) { out = {}; }
    ownCache = out;
    return out;
  }
  function posMap() {
    var l = layout();
    try { if (l && l.pos) { var m = l.pos(); if (isObj(m)) return m; } } catch (e) {}
    var s = gS();
    if (s) {
      if (!isObj(s.ui)) s.ui = { hud: 1, ctl: 1, mm: 1, mmShow: true, feed: 1, pos: {} };
      if (!isObj(s.ui.pos)) s.ui.pos = {};
      return s.ui.pos;
    }
    return readOwn(); /* menu before a run exists: own key is the map */
  }
  function persist(reason) {
    var pos = sanitizePos(posMap());
    ownCache = pos;
    try {
      var s = store();
      if (s) {
        s.setItem(OWN_KEY, JSON.stringify({ v: 1, pos: pos, updated: Date.now() }));
        var prefs = {};
        try { var r = s.getItem(PREF_KEY); if (r) prefs = JSON.parse(r) || {}; } catch (e) { prefs = {}; }
        if (!isObj(prefs)) prefs = {};
        prefs[MIRROR_FIELD] = pos;
        s.setItem(PREF_KEY, JSON.stringify(prefs));
      }
      E.lastPersist = reason || 'persist';
    } catch (e) { err(e); }
    var s2 = gS();
    if (s2 && s2.playing) {
      try {
        if (root.__SAVE35 && root.__SAVE35.saveNow && root.__SAVE35.saveNow()) {
          E.lastPersist = (reason || 'persist') + '+save';
        }
      } catch (e) { err(e); }
    }
    return E.lastPersist;
  }
  /* saved layout wins per key; own key only fills the gaps */
  function seedFromOwn() {
    var m = posMap(), own = readOwn(), filled = 0;
    Object.keys(own).forEach(function (k) {
      if (!m[k]) { m[k] = own[k]; filled++; }
    });
    E.seededFromOwn = filled;
    return filled;
  }

  /* ---------- unit resolution ---------- */
  var elCache = {};
  function unitEl(def) {
    var cached = elCache[def.key];
    if (cached && cached.isConnected !== false) return cached;
    var l = layout();
    if (l && l.units) {
      for (var i = 0; i < l.units.length; i++) {
        if (l.units[i] && l.units[i].key === def.key && l.units[i].el) {
          try { var el = l.units[i].el(); if (el) { elCache[def.key] = el; return el; } } catch (e) {}
        }
      }
    }
    var d = doc();
    try { var q = d && d.querySelector ? d.querySelector(def.sel) : null;
      if (q) elCache[def.key] = q; return q; } catch (e) { return null; }
  }
  function units() {
    return UNIT_DEFS.map(function (def) {
      return { key: def.key, label: def.label, imp: !!def.imp,
               el: function () { return unitEl(def); } };
    });
  }
  function defOf(key) {
    for (var i = 0; i < UNIT_DEFS.length; i++) if (UNIT_DEFS[i].key === key) return UNIT_DEFS[i];
    return null;
  }

  /* ---------- geometry (presented space, like the shipped editor) ---------- */
  function rootRect() {
    var r = $('root');
    if (r && r.getBoundingClientRect) {
      var b = r.getBoundingClientRect();
      if (b && b.width > 0 && b.height > 0) return b;
    }
    var w = root.innerWidth || 0, h = root.innerHeight || 0;
    return { left: 0, top: 0, right: w, bottom: h, width: w, height: h };
  }
  function safeInsets() {
    var v = { sal: 0, sar: 0, sat: 0, sab: 0 };
    try {
      var d = doc();
      var cs = root.getComputedStyle && d && d.documentElement
        ? root.getComputedStyle(d.documentElement) : null;
      if (cs && cs.getPropertyValue) {
        Object.keys(v).forEach(function (k) {
          var n = parseFloat(cs.getPropertyValue('--' + k));
          if (isFinite(n) && n > 0) v[k] = n;
        });
      }
    } catch (e) {}
    var horiz = Math.max(v.sal, v.sar), vert = Math.max(v.sat, v.sab);
    return { left: horiz, right: horiz, top: vert, bottom: vert };
  }
  function snapClamp(px, py, w, h, rr, insets, snap) {
    insets = insets || {};
    var il = Math.max(MIN_INSET_PX, insets.left || 0);
    var it = Math.max(MIN_INSET_PX, insets.top || 0);
    var ir = Math.max(MIN_INSET_PX, insets.right || 0);
    var ib = Math.max(MIN_INSET_PX, insets.bottom || 0);
    var minX = rr.left + il, minY = rr.top + it;
    var maxX = rr.right - ir - w, maxY = rr.bottom - ib - h;
    if (maxX < minX) maxX = minX;
    if (maxY < minY) maxY = minY;
    var snapX = null, snapY = null;
    var x = Math.max(minX, Math.min(maxX, px));
    var y = Math.max(minY, Math.min(maxY, py));
    if (snap) {
      x = minX + Math.round((x - minX) / SNAP_PX) * SNAP_PX;
      y = minY + Math.round((y - minY) / SNAP_PX) * SNAP_PX;
      var cx = rr.left + (rr.width - w) / 2, cy = rr.top + (rr.height - h) / 2;
      if (Math.abs(x - minX) <= EDGE_SNAP_PX) { x = minX; snapX = 'edge-l'; }
      else if (Math.abs(x - maxX) <= EDGE_SNAP_PX) { x = maxX; snapX = 'edge-r'; }
      else if (Math.abs(x - cx) <= EDGE_SNAP_PX) { x = cx; snapX = 'centre'; }
      if (Math.abs(y - minY) <= EDGE_SNAP_PX) { y = minY; snapY = 'edge-t'; }
      else if (Math.abs(y - maxY) <= EDGE_SNAP_PX) { y = maxY; snapY = 'edge-b'; }
      else if (Math.abs(y - cy) <= EDGE_SNAP_PX) { y = cy; snapY = 'centre'; }
      x = Math.max(minX, Math.min(maxX, x));
      y = Math.max(minY, Math.min(maxY, y));
    }
    return { x: x, y: y, snapX: snapX, snapY: snapY };
  }
  function rectOf(el) {
    if (!el || !el.getBoundingClientRect) return null;
    var r = el.getBoundingClientRect();
    if (!r || !r.width || !r.height) return null;
    return { x: r.left, y: r.top, w: r.width, h: r.height,
             left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }
  function hits(a, b, gap) {
    gap = gap || 0;
    return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x &&
           a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
  }
  /* smallest offset (presented px) that puts rect inside bounds and
     clear of every obstacle by gap; {x:0,y:0,clear:true} if already
     clear, null if no spot exists (caller leaves it where it is) */
  function solveOffset(rect, obstacles, bounds, gap) {
    gap = (gap == null) ? GAP_PX : gap;
    var tries = 0;
    function ok(x, y) {
      tries++;
      var r = { x: rect.x + x, y: rect.y + y, w: rect.w, h: rect.h };
      if (r.x < bounds.left + 4 || r.y < bounds.top + 4 ||
          r.x + r.w > bounds.right - 4 || r.y + r.h > bounds.bottom - 4) return false;
      for (var i = 0; i < obstacles.length; i++) if (hits(r, obstacles[i], gap)) return false;
      return true;
    }
    if (ok(0, 0)) return { x: 0, y: 0, clear: true, tries: tries };
    var seen = {}, list = [];
    function add(x, y) {
      x = Math.round(x); y = Math.round(y);
      var k = x + ',' + y;
      if (!seen[k]) { seen[k] = 1; list.push({ x: x, y: y, d: x * x + y * y }); }
    }
    obstacles.forEach(function (o) {
      add(o.x - gap - rect.w - rect.x, 0); add(o.x + o.w + gap - rect.x, 0);
      add(0, o.y - gap - rect.h - rect.y); add(0, o.y + o.h + gap - rect.y);
      add(o.x - gap - rect.w - rect.x, o.y - gap - rect.h - rect.y);
      add(o.x + o.w + gap - rect.x, o.y + o.h + gap - rect.y);
      add(o.x - gap - rect.w - rect.x, o.y + o.h + gap - rect.y);
      add(o.x + o.w + gap - rect.x, o.y - gap - rect.h - rect.y);
    });
    /* local grid candidates merged in, so a near clearing spot always
       beats a far obstacle-edge spot (nearest-first is the contract) */
    for (var lx = -96; lx <= 96; lx += 8) {
      for (var ly = -96; ly <= 96; ly += 8) add(lx, ly);
    }
    list.sort(function (a, b) { return a.d - b.d; });
    for (var i = 0; i < list.length; i++) {
      if (ok(list[i].x, list[i].y)) return { x: list[i].x, y: list[i].y, clear: false, tries: tries };
    }
    /* expanding-ring fallback (8px steps): only reached when every
       obstacle-edge candidate is itself blocked; nearest ring first */
    var maxR = Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top);
    for (var rad = 8; rad <= maxR; rad += 8) {
      var ring = [];
      for (var gx = -rad; gx <= rad; gx += 8) {
        ring.push({ x: gx, y: -rad }); ring.push({ x: gx, y: rad });
      }
      for (var gy = -rad + 8; gy <= rad - 8; gy += 8) {
        ring.push({ x: -rad, y: gy }); ring.push({ x: rad, y: gy });
      }
      ring.sort(function (a, b) { return (a.x * a.x + a.y * a.y) - (b.x * b.x + b.y * b.y); });
      for (var j = 0; j < ring.length; j++) {
        var k2 = ring[j].x + ',' + ring[j].y;
        if (seen[k2]) continue;
        seen[k2] = 1;
        if (ok(ring[j].x, ring[j].y)) {
          return { x: ring[j].x, y: ring[j].y, clear: false, tries: tries };
        }
      }
    }
    return null;
  }
  /* presented delta -> local transform delta (root turned 90deg CW
     under html.dale-rot: local x points down-screen, local y left) */
  function localDelta(dx, dy, rot) {
    return rot ? { x: dy, y: -dx } : { x: dx, y: dy };
  }
  function setLocal(def, el, px, py, rect, rr) {
    var loc;
    if (rotated()) loc = { x: py - rr.top, y: rr.width - (px - rr.left) - rect.width };
    else loc = { x: px - rr.left, y: py - rr.top };
    if (def.imp) {
      el.style.setProperty('left', loc.x + 'px', 'important');
      el.style.setProperty('top', loc.y + 'px', 'important');
      el.style.setProperty('right', 'auto', 'important');
      el.style.setProperty('bottom', 'auto', 'important');
      el.style.setProperty('transform', 'none', 'important');
    } else {
      el.style.left = loc.x + 'px'; el.style.top = loc.y + 'px';
      el.style.right = 'auto'; el.style.bottom = 'auto';
      el.style.transform = 'none';
    }
  }
  function clearInline(el) {
    if (!el || !el.style) return;
    ['left', 'top', 'right', 'bottom', 'transform', 'width'].forEach(function (p) {
      try { el.style.removeProperty(p); } catch (e) {}
    });
    if (el.classList) el.classList.remove('lay-moved');
  }
  function storePos(key, px, py, rr) {
    if (!rr.width || !rr.height) return;
    posMap()[key] = {
      x: Math.round(((px - rr.left) / rr.width * 100) * 100) / 100,
      y: Math.round(((py - rr.top) / rr.height * 100) * 100) / 100
    };
  }
  function applySaved() {
    var m = posMap(), rr = rootRect();
    if (!rr.width) return 0;
    var applied = 0;
    UNIT_DEFS.forEach(function (def) {
      var p = m[def.key];
      if (!p) return;
      var el = unitEl(def), r = rectOf(el);
      if (!el || !r) return; /* hidden unit: applies when it next shows / in edit */
      var px = rr.left + p.x / 100 * rr.width;
      var py = rr.top + p.y / 100 * rr.height;
      var c = snapClamp(px, py, r.w, r.h, rr, safeInsets(), false);
      setLocal(def, el, c.x, c.y, r, rr);
      if (el.classList) el.classList.add('lay-moved');
      applied++;
    });
    return applied;
  }

  /* ---------- CSS: bigger controls + edit session ---------- */
  var CSS = [
    /* --- control hit areas + spacing (always on while module on) --- */
    'body.md5-edithud #fightBtns{gap:12px!important}',
    'body.md5-edithud #fightBtns .btn{min-width:52px!important;min-height:52px!important;width:56px;height:56px}',
    'body.md5-edithud #fightBtns #attackBtn{width:72px!important;height:72px!important;min-width:72px!important;min-height:72px!important}',
    'body.md5-edithud #fightBtns #weaponBtn,body.md5-edithud #fightBtns #sprintBtn{width:auto!important;min-width:64px!important;min-height:52px!important;height:auto!important;padding:12px 18px!important;line-height:1.15!important}',
    'body.md5-edithud #steerBtns{gap:16px!important}',
    'body.md5-edithud #steerBtns .steerBtn{min-width:72px!important;min-height:72px!important;width:72px;height:72px}',
    'body.md5-edithud #pedals{gap:12px!important}',
    'body.md5-edithud #pedals .pedal.mini{min-width:56px!important;min-height:56px!important;width:56px;height:56px}',
    'body.md5-edithud #pedals .pedal.brake{min-width:64px!important;min-height:88px!important;width:64px;height:88px}',
    'body.md5-edithud #pedals .pedal.gas{min-width:72px!important;min-height:104px!important;width:72px;height:104px}',
    'body.md5-edithud .bar .iconBtn{min-width:52px!important;min-height:52px!important;width:52px;height:52px}',
    'body.md5-edithud #tasksHead{min-height:52px!important;padding-top:10px!important;padding-bottom:10px!important}',
    'body.md5-edithud #sideBtns{gap:10px!important}',
    'body.md5-edithud #sideBtns .btn{min-height:52px!important;padding:12px 16px!important}',
    'body.md5-edithud #stick{min-width:112px;min-height:112px}',
    'body.md5-edithud #layoutBar .btn{min-height:52px!important;min-width:64px;padding:12px 18px!important}',
    /* parley: bottom-centre between thumbstick and fight buttons,
       clear of tasks — only when the player has not placed it */
    'body.md5-edithud #root #interactBar:not(.lay-moved){left:50%!important;right:auto!important;top:auto!important;bottom:calc(118px + var(--sab,0px))!important;transform:translateX(-50%)!important;width:auto!important;max-width:min(560px,calc(100% - 360px))!important;flex-direction:row!important;flex-wrap:wrap!important;justify-content:center!important;gap:10px!important}',
    'body.md5-edithud #interactBar{gap:10px!important}',
    'body.md5-edithud #interactBar .btn{width:auto!important;min-height:52px!important;padding:14px 18px!important;font-size:15px!important}',
    /* compact landscape twins: shipped rules drop to 38-44px here */
    '@media (orientation:landscape) and (max-height:540px){' +
      'body.md5-edithud #fightBtns{gap:10px!important;max-height:calc(100dvh - 120px)!important}' +
      'body.md5-edithud #fightBtns .btn{width:52px;height:52px;min-width:52px!important;min-height:52px!important}' +
      'body.md5-edithud #fightBtns #attackBtn{width:64px!important;height:64px!important;min-width:64px!important;min-height:64px!important}' +
      'body.md5-edithud #root #interactBar:not(.lay-moved){bottom:calc(104px + var(--sab,0px))!important;max-width:min(520px,calc(100% - 330px))!important}' +
    '}',
    '@media (max-width:540px){' +
      'html.dale-rot body.md5-edithud #fightBtns{gap:10px!important;max-height:calc(100vw - 120px)!important}' +
      'html.dale-rot body.md5-edithud #fightBtns .btn{width:52px;height:52px;min-width:52px!important;min-height:52px!important}' +
      'html.dale-rot body.md5-edithud #fightBtns #attackBtn{width:64px!important;height:64px!important;min-width:64px!important;min-height:64px!important}' +
    '}',
    /* --- entry buttons --- */
    '#md5EditHudRow{border:1px solid rgba(232,179,58,.55);border-radius:12px;padding:10px;margin:10px 0;background:rgba(232,179,58,.07)}',
    '#md5EditHudRow .md5-head{font-family:"Barlow Condensed",sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--gold,#e8b33a);font-size:15px;margin:0 0 2px}',
    '#md5EditHudBtn{width:100%;min-height:56px;margin:6px 0 2px;font-size:17px}',
    '#md5EditHudPauseBtn{min-height:56px;font-size:16px}',
    /* --- edit session: every unit visible + draggable --- */
    'body.md5-edit #layoutBar{display:none!important}',
    'body.md5-edit #hud{display:block!important}',
    'body.md5-edit .md5-unit{outline:2px dashed rgba(232,179,58,.9)!important;outline-offset:2px;cursor:grab;touch-action:none!important;pointer-events:auto!important;animation:none!important;transition:none!important}',
    'body.md5-edit .md5-unit.md5-dragging{cursor:grabbing;outline-style:solid!important}',
    'body.md5-edit .md5-unit::after{content:attr(data-md5-label);position:absolute;top:2px;left:4px;z-index:6;background:rgba(232,179,58,.92);color:#14100a;font:700 10px "Barlow Condensed",sans-serif;letter-spacing:.08em;text-transform:uppercase;padding:2px 6px;border-radius:6px;pointer-events:none;white-space:nowrap}',
    'body.md5-edit #stick{display:block!important}',
    'body.md5-edit #steerBtns{display:flex!important}',
    'body.md5-edit #pedals{display:flex!important}',
    'body.md5-edit #fightBtns{display:flex!important}',
    'body.md5-edit #statusDrawer{display:flex!important;visibility:visible!important}',
    'body.md5-edit #h24TL{display:flex!important;visibility:visible!important}',
    'body.md5-edit #speedCluster{display:flex!important}',
    'body.md5-edit #speedCluster #spdMain{display:block!important}',
    'body.md5-edit #sideFeed{display:flex!important;min-height:52px;min-width:120px}',
    'body.md5-edit #hpDock{display:flex!important;visibility:visible!important;min-height:44px}',
    'body.md5-edit #nokiaMini{display:flex!important;visibility:visible!important;min-width:48px;min-height:72px}',
    'body.md5-edit #root #interactBar{display:flex!important;visibility:visible!important}',
    'body.md5-edit #sideBtns{display:flex!important;visibility:visible!important}',
    'body.md5-edit #tasksPanel{display:block!important;visibility:visible!important}',
    /* --- session bar: bottom-centre, clear of stick (left) + fight (right) --- */
    '#md5EditBar{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(14px + var(--sab,0px));z-index:9999;display:none;align-items:center;gap:10px;background:rgba(10,12,16,.94);border:1px solid rgba(232,179,58,.6);border-radius:14px;padding:8px 10px;box-shadow:0 10px 34px rgba(0,0,0,.55);pointer-events:auto;max-width:min(560px,calc(100% - 340px));flex-wrap:wrap;justify-content:center}',
    'body.md5-edit #md5EditBar{display:flex}',
    '#md5EditBar .md5-note{font-family:"Barlow Condensed",sans-serif;font-size:13px;letter-spacing:.06em;color:#cfd8e0;text-transform:uppercase;text-align:center}',
    '#md5EditBar .btn{min-height:52px!important;min-width:84px;padding:12px 18px!important;font-size:16px}',
    /* --- wave3: 52px key floor + real grid (overrides above + shipped) --- */
    'body.md5-edithud #root{--nr30-key:clamp(52px,calc(var(--nr30-base,52px) * var(--ctlF,1)),64px)!important;--nr30-gap:8px!important}',
    'body.md5-edithud #hud #fightBtns{display:grid!important;grid-template-columns:repeat(4,minmax(52px,var(--nr30-key)))!important;grid-template-rows:repeat(3,minmax(52px,var(--nr30-key)))!important;gap:8px!important;max-height:none!important;width:max-content!important}',
    'body.md5-edithud #hud #fightBtns>.btn{width:100%!important;height:100%!important;min-width:52px!important;min-height:52px!important;padding:3px!important}',
    'body.md5-edithud.onfoot.nr30-fight #hud #fightBtns{--nr22-key:clamp(52px,min(var(--nr30-key),12vw),64px)!important;grid-template-columns:repeat(5,minmax(52px,var(--nr22-key)))!important;grid-template-rows:minmax(52px,calc(var(--nr22-key) * 1.05)) minmax(52px,calc(var(--nr22-key) * 1.25))!important;gap:8px!important}',
    'body.md5-edithud.driving #hud #pedals{display:grid!important;grid-template-columns:repeat(4,minmax(52px,var(--nr30-key)))!important;grid-template-rows:minmax(52px,var(--nr30-key)) minmax(72px,calc(var(--nr30-key) * 1.48))!important;gap:8px!important}',
    'body.md5-edithud.driving #hud #pedals>.btn{min-width:52px!important;min-height:52px!important;width:100%!important;height:100%!important}',
    'body.md5-edit #hud #fightBtns{display:grid!important}',
    'body.md5-edit #hud #pedals{display:grid!important}',
    'body.md5-edit #nokiaMini{min-width:52px!important}',
    /* --- wave3: RUN/ENTER lane OUT of the fight grid ---
       gridW = cols*key + (cols-1)*8; lane right edge sits 12px clear
       of grid left edge; grid right edge is 12px + safe-area. */
    'body.md5-edithud #nrRunBtn,body.md5-edithud #nrEnterSign2{min-height:52px!important;min-width:76px!important;padding:14px 18px!important;left:auto!important;right:calc(12px + var(--sar,0px) + (max(52px,var(--nr30-key,52px)) * 4) + 24px + 12px)!important}',
    'body.md5-edithud #nrRunBtn{bottom:calc(12px + var(--sab,0px))!important}',
    'body.md5-edithud #nrEnterSign2{bottom:calc(74px + var(--sab,0px))!important}',
    'body.md5-edithud.onfoot.nr30-fight #nrRunBtn,body.md5-edithud.onfoot.nr30-fight #nrEnterSign2{right:calc(12px + var(--sar,0px) + (max(52px,var(--nr30-key,52px)) * 5) + 32px + 12px)!important}',
    'body.md5-edithud.h24-lefty #nrRunBtn,body.md5-edithud.h24-lefty #nrEnterSign2,body.md5-edithud.h24-joyr #nrRunBtn,body.md5-edithud.h24-joyr #nrEnterSign2{right:auto!important;left:calc(12px + var(--sal,0px) + (max(52px,var(--nr30-key,52px)) * 4) + 24px + 12px)!important}',
    'body.md5-edithud.h24-lefty.onfoot.nr30-fight #nrRunBtn,body.md5-edithud.h24-lefty.onfoot.nr30-fight #nrEnterSign2,body.md5-edithud.h24-joyr.onfoot.nr30-fight #nrRunBtn,body.md5-edithud.h24-joyr.onfoot.nr30-fight #nrEnterSign2{left:calc(12px + var(--sal,0px) + (max(52px,var(--nr30-key,52px)) * 5) + 32px + 12px)!important}',
    /* lay-moved grid: keep the lane (solver nudges), never corner-stack */
    'body.md5-edithud:has(#fightBtns.lay-moved) #nrRunBtn{right:calc(12px + var(--sar,0px) + (max(52px,var(--nr30-key,52px)) * 4) + 24px + 12px)!important;bottom:calc(12px + var(--sab,0px))!important}',
    'body.md5-edithud:has(#fightBtns.lay-moved) #nrEnterSign2{right:calc(12px + var(--sar,0px) + (max(52px,var(--nr30-key,52px)) * 4) + 24px + 12px)!important;bottom:calc(74px + var(--sab,0px))!important}',
    'body.md5-edit #nrRunBtn,body.md5-edit #nrEnterSign2{visibility:hidden!important;pointer-events:none!important}',
    /* --- wave5: snap guides, selected piece, phone-tab floor, undo --- */
    'body.md5-edithud #nokiaMini{min-width:52px!important}',
    'body.md5-edit .md5-unit.md5-selected{outline-color:#fff!important;outline-width:3px!important}',
    '.md5-guide{position:absolute;z-index:9998;background:rgba(255,255,255,.85);pointer-events:none;display:none}',
    '#md5GuideV{top:0;bottom:0;width:2px}',
    '#md5GuideH{left:0;right:0;height:2px}',
    'body.md5-edit .md5-guide.md5-on{display:block}',
    '#md5EditBar .btn[disabled]{opacity:.4}',
    /* --- wave5: retired buttons NEVER restored (PHONE/GET IN/BUY BAT/
       WALK; STREET CIRCUIT is menu-retired, never created here), race
       stays menu-only (no race unit/entry created by this module) --- */
    'body.md5-edithud #h24PhoneBtn,body.md5-edithud #h24GetInBtn,body.md5-edithud #shopBtn,body.md5-edithud #nr30ModeBtn,body.md5-edit #h24PhoneBtn,body.md5-edit #h24GetInBtn,body.md5-edit #shopBtn,body.md5-edit #nr30ModeBtn{display:none!important;visibility:hidden!important;pointer-events:none!important}',
    /* --- wave5: easier press — no tap delay/highlight, clear :active --- */
    'body.md5-edithud #fightBtns .btn,body.md5-edithud #pedals .btn,body.md5-edithud #steerBtns .steerBtn,body.md5-edithud #sideBtns .btn,body.md5-edithud #interactBar .btn,body.md5-edithud #nrRunBtn,body.md5-edithud #nrEnterSign2{touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}',
    'body.md5-edithud #fightBtns .btn:active,body.md5-edithud #pedals .btn:active,body.md5-edithud #steerBtns .steerBtn:active,body.md5-edithud #sideBtns .btn:active,body.md5-edithud #interactBar .btn:active,body.md5-edithud #nrRunBtn:active,body.md5-edithud #nrEnterSign2:active{filter:brightness(1.3)!important;outline:2px solid rgba(255,255,255,.85)!important;outline-offset:-2px}'
  ].join('\n');

  /* ---------- overlap solver (unsaved clusters only) ---------- */
  var CLUSTERS = [
    { key: 'fight', avoid: ['stick', 'tasks', 'talk'] },
    { key: 'steer', avoid: ['tasks', 'talk'] },
    { key: 'pedals', avoid: ['stick', 'tasks', 'talk'] },
    { key: 'talk', avoid: ['stick', 'tasks', 'fight', 'pedals'] },
    { key: 'side', avoid: ['stick', 'tasks', 'talk', 'fight'] },
    { key: 'run', id: 'nrRunBtn', avoid: ['fight', 'stick', 'talk', 'tasks', 'bars'] },
    { key: 'enter', id: 'nrEnterSign2', avoid: ['fight', 'stick', 'talk', 'tasks', 'bars', 'run'] }
  ];
  var CLUSTER_IDS = { run: 'nrRunBtn', enter: 'nrEnterSign2' };
  function clusterEl(key) {
    if (CLUSTER_IDS[key]) return $(CLUSTER_IDS[key]);
    var def = defOf(key);
    return def ? unitEl(def) : null;
  }
  function clearSolverTransform(el) {
    if (el && el.dataset && el.dataset.md5Solver) {
      try { el.style.removeProperty('transform'); } catch (e) {}
      delete el.dataset.md5Solver;
    }
  }
  function solveOverlaps() {
    if (!on() || E.session) return { moved: 0, skipped: 'off-or-editing' };
    var d = doc();
    if (!d || !d.body || !hasClass($('hud'), 'on')) return { moved: 0, skipped: 'hud-off' };
    var m = posMap(), rr = rootRect(), report = {}, totalMoved = 0, passes = 0;
    if (!rr.width) return { moved: 0, skipped: 'no-root' };
    var ins = safeInsets();
    var bounds = { left: rr.left + Math.max(4, ins.left), top: rr.top + Math.max(4, ins.top),
      right: rr.right - Math.max(4, ins.right), bottom: rr.bottom - Math.max(4, ins.bottom) };
    function obstaclesFor(cl) {
      var obstacles = [];
      cl.avoid.forEach(function (k) {
        var oEl = clusterEl(k);
        /* never clear an obstacle's solver transform: it may be a
           cluster already solved this pass — measure where it sits */
        var o = rectOf(oEl);
        if (o && oEl && getComputedStyleSafe(oEl) !== 'hidden') obstacles.push(o);
      });
      return obstacles;
    }
    function rectClear(r, obstacles) {
      if (r.x < bounds.left + 4 || r.y < bounds.top + 4 ||
          r.x + r.w > bounds.right - 4 || r.y + r.h > bounds.bottom - 4) return false;
      for (var i = 0; i < obstacles.length; i++) if (hits(r, obstacles[i], GAP_PX)) return false;
      return true;
    }
    for (var pass = 1; pass <= 3; pass++) {
      passes = pass;
      var movedThisPass = 0;
      CLUSTERS.forEach(function (cl) {
        var def = defOf(cl.key), el = clusterEl(cl.key);
        if (!el) return;
        if (def && (m[cl.key] || hasClass(el, 'lay-moved'))) {
          clearSolverTransform(el); report[cl.key] = 'saved'; return;
        }
        if (pass > 1 && el.dataset && el.dataset.md5Solver) {
          var kept = rectOf(el);
          if (kept && rectClear(kept, obstaclesFor(cl))) {
            report[cl.key] = 'clear-kept'; return;
          }
        }
        clearSolverTransform(el);
        var r = rectOf(el);
        if (!r) { report[cl.key] = 'hidden'; return; }
        var sol = solveOffset(r, obstaclesFor(cl), bounds, GAP_PX);
        if (!sol) { report[cl.key] = 'no-clear-spot'; return; }
        if (sol.x || sol.y) {
          var ld = localDelta(sol.x, sol.y, rotated());
          var base = (cl.key === 'talk') ? 'translateX(-50%) ' : '';
          el.style.transform = base + 'translate(' + ld.x + 'px,' + ld.y + 'px)';
          if (el.dataset) el.dataset.md5Solver = '1';
          movedThisPass++; E.solverMoves++;
          report[cl.key] = 'moved ' + sol.x + ',' + sol.y + ' (tries ' + sol.tries + ')';
        } else report[cl.key] = 'clear';
      });
      totalMoved += movedThisPass;
      if (!movedThisPass) break;
    }
    return { moved: totalMoved, passes: passes, report: report };
  }
  function getComputedStyleSafe(el) {
    try {
      var cs = root.getComputedStyle && root.getComputedStyle(el);
      return cs ? cs.visibility : '';
    } catch (e) { return ''; }
  }
  function nowMs() {
    try {
      if (root.performance && root.performance.now) return root.performance.now();
    } catch (e) {}
    return Date.now();
  }
  /* FAST CENSUS: one pass feeds overlaps + targets + counts.
     Each unit/RUN/ENTER rect is read once, targets come from a single
     query, and a visibility style read happens only when the answer
     is not already known (RUN/ENTER are hidden while editing). */
  function census() {
    var t0 = nowMs();
    var reads = { rects: 0, styles: 0, queries: 0 };
    var rects = {}, report = {};
    UNIT_DEFS.forEach(function (def) {
      var el = unitEl(def);
      var r = el ? rectOf(el) : null;
      if (el) reads.rects++;
      rects[def.key] = r;
      report[def.key] = r ? { x: Math.round(r.x), y: Math.round(r.y),
        w: Math.round(r.w), h: Math.round(r.h) } : null;
    });
    ['run', 'enter'].forEach(function (k) {
      var el = clusterEl(k);
      var r = (!E.session && el) ? rectOf(el) : null;
      if (!E.session && el) reads.rects++;
      rects[k] = r;
      report[k] = r ? { x: Math.round(r.x), y: Math.round(r.y),
        w: Math.round(r.w), h: Math.round(r.h) } : null;
    });
    var overlaps = [];
    ['run', 'enter'].forEach(function (a) {
      ['fight', 'stick', 'talk', 'tasks', 'bars'].forEach(function (b) {
        if (rects[a] && rects[b] && hits(rects[a], rects[b], 0)) overlaps.push(a + ' x ' + b);
      });
    });
    if (rects.run && rects.enter && hits(rects.run, rects.enter, 0)) overlaps.push('run x enter');
    PROTECTED.forEach(function (a) {
      ['fight', 'steer', 'pedals', 'side', 'talk', 'stick', 'tasks'].forEach(function (b) {
        if (a >= b || !rects[a] || !rects[b]) return;
        if (hits(rects[a], rects[b], 0)) overlaps.push(a + ' x ' + b);
      });
    });
    report._overlaps = overlaps;
    var targets = [], undersized = [];
    var d = doc();
    if (d && d.querySelectorAll) {
      reads.queries++;
      var sel = '#fightBtns>.btn,#pedals>.btn,#steerBtns .steerBtn,' +
        '#sideBtns .btn,#interactBar .btn,.bar .iconBtn,#tasksHead,' +
        '#nrRunBtn,#nrEnterSign2,#nokiaMini,#md5EditHudBtn,' +
        '#md5EditHudPauseBtn,#md5EditBar .btn,#layoutBar .btn';
      var els = d.querySelectorAll(sel);
      for (var i = 0; i < els.length; i++) {
        var el = els[i], r2 = rectOf(el);
        reads.rects++;
        if (!r2) continue;
        if (RETIRED_IDS.indexOf(el.id) >= 0) continue; /* retired: never a target */
        if (E.session && (el.id === 'nrRunBtn' || el.id === 'nrEnterSign2')) continue;
        reads.styles++;
        if (getComputedStyleSafe(el) === 'hidden') continue;
        var rec = { id: el.id || el.className || '?',
          w: Math.round(r2.w), h: Math.round(r2.h) };
        targets.push(rec);
        if (r2.w < MIN_TARGET - 0.5 || r2.h < MIN_TARGET - 0.5) undersized.push(rec);
      }
    }
    var visibleUnits = UNIT_DEFS.filter(function (def) { return !!rects[def.key]; }).length;
    /* retired census by id only (no extra query): visible = has a rect */
    var retiredVisible = [];
    RETIRED_IDS.forEach(function (id) {
      var el = $(id);
      if (el && rectOf(el)) { reads.rects++; retiredVisible.push(id); }
    });
    var rr2 = rootRect(), outOfAnchor = [];
    if (rr2.width) UNIT_DEFS.forEach(function (def) {
      var r = rects[def.key];
      if (r && (r.x < rr2.left - 0.5 || r.y < rr2.top - 0.5 ||
          r.x + r.w > rr2.right + 0.5 || r.y + r.h > rr2.bottom + 0.5)) {
        outOfAnchor.push(def.key);
      }
    });
    report._retiredVisible = retiredVisible;
    report._outOfAnchor = outOfAnchor;
    return { report: report, overlaps: overlaps, targets: targets,
      undersized: undersized, reads: reads, retiredVisible: retiredVisible,
      outOfAnchor: outOfAnchor, anchorLimits: ANCHOR_LIMITS,
      counts: { units: UNIT_DEFS.length, unitsVisible: visibleUnits,
        targets: targets.length, undersized: undersized.length,
        overlaps: overlaps.length, retiredVisible: retiredVisible.length,
        outOfAnchor: outOfAnchor.length, raceUnits: 0 },
      censusMs: Math.round((nowMs() - t0) * 100) / 100 };
  }
  function overlapReport() { return census().report; }
  function scheduleSolve() {
    if (E.solveTimer != null) return;
    E.solveTimer = setTimeout(function () {
      E.solveTimer = null;
      try { solveOverlaps(); } catch (e) { err(e); }
    }, 60);
  }

  /* ---------- edit session ---------- */
  function snapshot() {
    var d = doc(), s = gS(), screens = [];
    if (d && d.querySelectorAll) {
      var open = d.querySelectorAll('.screen.on');
      for (var i = 0; i < open.length; i++) if (open[i].id) screens.push(open[i].id);
    }
    return {
      playing: !!(s && s.playing), paused: !!(s && s.paused),
      screens: screens,
      settingsOn: hasClass($('settingsPanel'), 'on'),
      hudOn: hasClass($('hud'), 'on'),
      onfoot: !!(d && hasClass(d.body, 'onfoot')),
      driving: !!(d && hasClass(d.body, 'driving')),
      drawerOpen: !!(d && hasClass(d.body, 'drawer-open'))
    };
  }
  function markUnits() {
    var marked = [];
    UNIT_DEFS.forEach(function (def) {
      var el = unitEl(def);
      if (!el) return;
      if (el.classList) el.classList.add('md5-unit');
      if (el.setAttribute) el.setAttribute('data-md5-label', def.label);
      if (el.dataset) el.dataset.md5Key = def.key;
      marked.push(def.key);
    });
    return marked;
  }
  function unmarkUnits() {
    UNIT_DEFS.forEach(function (def) {
      var el = unitEl(def);
      if (!el) return;
      if (el.classList) el.classList.remove('md5-unit', 'md5-dragging', 'md5-selected');
      if (el.removeAttribute) el.removeAttribute('data-md5-label');
      if (el.dataset) delete el.dataset.md5Key;
    });
  }
  function buildBar() {
    var d = doc();
    if (!d || E.barEl) return E.barEl;
    var bar = d.createElement('div');
    bar.id = 'md5EditBar';
    bar.setAttribute('role', 'toolbar');
    bar.setAttribute('aria-label', 'Edit HUD layout');
    var note = d.createElement('span');
    note.className = 'md5-note';
    note.textContent = 'Drag pieces — snap guides show. Double-tap resets one piece.';
    bar.appendChild(note);
    var reset = d.createElement('button');
    reset.type = 'button'; reset.className = 'btn ghost'; reset.id = 'md5EditResetBtn';
    reset.textContent = 'Reset Layout';
    reset.addEventListener('click', function () { try { resetLayout(); } catch (e) { err(e); } });
    bar.appendChild(reset);
    var undoBtn = d.createElement('button');
    undoBtn.type = 'button'; undoBtn.className = 'btn ghost'; undoBtn.id = 'md5EditUndoBtn';
    undoBtn.textContent = 'Undo';
    undoBtn.addEventListener('click', function () { try { undo(); } catch (e) { err(e); } });
    bar.appendChild(undoBtn);
    var done = d.createElement('button');
    done.type = 'button'; done.className = 'btn gold'; done.id = 'md5EditDoneBtn';
    done.textContent = 'Done';
    done.addEventListener('click', function () { try { exitEdit(); } catch (e) { err(e); } });
    bar.appendChild(done);
    ($('root') || d.body).appendChild(bar);
    E.barEl = bar;
    ['md5GuideV', 'md5GuideH'].forEach(function (id) {
      var g = d.createElement('div');
      g.id = id; g.className = 'md5-guide';
      ($('root') || d.body).appendChild(g);
      if (id === 'md5GuideV') E.guideV = g; else E.guideH = g;
    });
    refreshUndoBtn();
    return bar;
  }
  function enterEdit(origin) {
    if (!on()) { E.lastRefusal = 'kill-switch-off'; return false; }
    if (E.session) return true;
    var d = doc(), s = gS();
    if (!d || !d.body) { E.lastRefusal = 'no-dom'; return false; }
    var snap = snapshot();
    var kind = (origin === 'pause' || snap.playing) ? 'ingame' : 'preview';
    if (snap.playing) {
      var blocked = snap.screens.filter(function (id) {
        return id !== 'pauseScreen' && id !== 'menuScreen' && id !== 'startScreen';
      });
      if (blocked.length) {
        E.lastRefusal = 'screen-open:' + blocked[0];
        if (E.statusEl) E.statusEl.textContent =
          'Close the current screen first, then Edit HUD from Pause or Settings.';
        return false;
      }
    }
    seedFromOwn();
    try {
      neutralise();
      CLUSTERS.forEach(function (cl) { clearSolverTransform(clusterEl(cl.key)); });
      snap.screens.forEach(function (id) { setClass($(id), 'on', false); });
      setClass($('settingsPanel'), 'on', false);
      setClass($('hud'), 'on', true);
      if (!snap.onfoot && !snap.driving) setClass(d.body, 'onfoot', true);
      setClass(d.body, 'drawer-open', true);
      setClass(d.body, 'md5-edit', true);
      if (s) s.paused = true;
      buildBar();
      applySaved();
      var marked = markUnits();
      E.session = { kind: kind, origin: origin || (kind === 'ingame' ? 'pause' : 'settings'),
                    snap: snap, marked: marked };
      E.lastRefusal = null;
      var done = $('md5EditDoneBtn');
      try { if (done && done.focus) done.focus(); } catch (e) {}
      return true;
    } catch (e) {
      err(e);
      E.session = { kind: kind, origin: origin || 'settings', snap: snap, marked: [] };
      exitEdit();
      E.lastRefusal = 'enter-failed';
      return false;
    }
  }
  function exitEdit() {
    var sess = E.session;
    if (!sess) return false;
    E.session = null;
    E.drag = null;
    hideGuides();
    var d = doc(), s = gS(), snap = sess.snap;
    try { persist('done'); } catch (e) { err(e); }
    unmarkUnits();
    if (d && d.body) {
      setClass(d.body, 'md5-edit', false);
      setClass(d.body, 'onfoot', snap.onfoot);
      setClass(d.body, 'driving', snap.driving);
      setClass(d.body, 'drawer-open', snap.drawerOpen);
    }
    setClass($('hud'), 'on', snap.hudOn);
    snap.screens.forEach(function (id) { setClass($(id), 'on', true); });
    if (sess.kind === 'preview') {
      if (sess.origin === 'menu' && !snap.screens.length) setClass($('menuScreen'), 'on', true);
      else setClass($('settingsPanel'), 'on', true);
    } else if (!snap.screens.length) {
      setClass($('pauseScreen'), 'on', true);
    }
    if (s) { s.playing = snap.playing; s.paused = sess.kind === 'ingame' ? true : snap.paused; }
    neutralise();
    try { var l = layout(); if (l && l.apply) l.apply(); } catch (e) {}
    applySaved();
    scheduleSolve();
    return true;
  }
  function pushUndo(snapPos) {
    E.undoStack.push(sanitizePos(snapPos || posMap()));
    if (E.undoStack.length > 20) E.undoStack.shift();
    refreshUndoBtn();
  }
  function refreshUndoBtn() {
    var b = $('md5EditUndoBtn');
    if (b) { if (E.undoStack.length) b.removeAttribute && b.removeAttribute('disabled');
             else b.setAttribute && b.setAttribute('disabled', 'disabled'); }
  }
  function applyPosMap(snapPos) {
    var map = posMap();
    KNOWN.forEach(function (k) { delete map[k]; });
    Object.keys(snapPos).forEach(function (k) { map[k] = snapPos[k]; });
    UNIT_DEFS.forEach(function (def) { clearInline(unitEl(def)); });
    try { var l = layout(); if (l && l.apply) l.apply(); } catch (e) {}
    applySaved();
    if (E.session) markUnits();
  }
  function undo() {
    if (!E.undoStack.length) return false;
    var snapPos = E.undoStack.pop();
    applyPosMap(snapPos);
    persist('undo');
    refreshUndoBtn();
    scheduleSolve();
    return true;
  }
  function resetUnit(key) {
    var def = defOf(key);
    if (!def) return false;
    pushUndo();
    delete posMap()[key];
    clearInline(unitEl(def));
    try { var l = layout(); if (l && l.apply) l.apply(); } catch (e) {}
    if (E.session) markUnits();
    persist('reset-unit');
    scheduleSolve();
    return true;
  }
  function resetLayout() {
    pushUndo();
    var m = posMap();
    KNOWN.forEach(function (k) { delete m[k]; });
    ownCache = {};
    UNIT_DEFS.forEach(function (def) { clearInline(unitEl(def)); });
    try { var l = layout(); if (l && l.apply) l.apply(); } catch (e) {}
    persist('reset');
    if (E.session) markUnits();
    scheduleSolve();
    return true;
  }

  /* drag: capture-phase, units only; everything else in edit mode is
     swallowed so the world / buttons never receive the gesture */
  function unitFromTarget(t) {
    var n = t;
    while (n) {
      if (n.dataset && n.dataset.md5Key) return defOf(n.dataset.md5Key);
      n = n.parentNode || n.parent || null;
    }
    return null;
  }
  function showGuides(drag) {
    var rr = drag.rr;
    if (E.guideV) {
      if (drag.snapX) {
        var gx = drag.snapX === 'centre' ? rr.left + rr.width / 2
          : (drag.snapX === 'edge-r' ? drag.cx + drag.w : drag.cx);
        E.guideV.style.left = (gx - rr.left) + 'px';
        setClass(E.guideV, 'md5-on', true);
      } else setClass(E.guideV, 'md5-on', false);
    }
    if (E.guideH) {
      if (drag.snapY) {
        var gy = drag.snapY === 'centre' ? rr.top + rr.height / 2
          : (drag.snapY === 'edge-b' ? drag.cy + drag.h : drag.cy);
        E.guideH.style.top = (gy - rr.top) + 'px';
        setClass(E.guideH, 'md5-on', true);
      } else setClass(E.guideH, 'md5-on', false);
    }
  }
  function hideGuides() {
    setClass(E.guideV, 'md5-on', false);
    setClass(E.guideH, 'md5-on', false);
  }
  function inBar(t) {
    var n = t;
    while (n) { if (n.id === 'md5EditBar') return true; n = n.parentNode || n.parent || null; }
    return false;
  }
  function selectUnit(key) {
    E.selected = key;
    UNIT_DEFS.forEach(function (def) {
      var el = unitEl(def);
      if (el && el.classList) el.classList.toggle('md5-selected', def.key === key);
    });
  }
  function onPointerDown(e) {
    if (!E.session) return;
    if (inBar(e.target)) return;
    var def = unitFromTarget(e.target);
    if (e.preventDefault) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    if (!def || E.drag) return;
    var el = unitEl(def), r = rectOf(el);
    if (!el || !r) return;
    var rr = rootRect();
    setLocal(def, el, r.x, r.y, r, rr); /* pin at current spot, geometry-identical */
    if (el.classList) { el.classList.add('lay-moved'); el.classList.add('md5-dragging'); }
    selectUnit(def.key);
    E.drag = { def: def, pid: e.pointerId, sx: e.clientX, sy: e.clientY,
               rx: r.x, ry: r.y, w: r.w, h: r.h, cx: r.x, cy: r.y, rr: rr,
               snapX: null, snapY: null, moved: false,
               hadPos: !!posMap()[def.key],
               before: sanitizePos(posMap()),
               t0: (typeof e.timeStamp === 'number') ? e.timeStamp : Date.now() };
    try { if (el.setPointerCapture) el.setPointerCapture(e.pointerId); } catch (ex) {}
  }
  function applyDragPreview() {
    E.rafId = null;
    var drag = E.drag;
    if (!drag) return;
    var el = unitEl(drag.def);
    if (!el) return;
    var ld = localDelta(drag.cx - drag.rx, drag.cy - drag.ry, rotated());
    var tf = 'translate(' + ld.x + 'px,' + ld.y + 'px)';
    if (drag.def.imp) el.style.setProperty('transform', tf, 'important');
    else el.style.transform = tf;
    showGuides(drag);
  }
  function onPointerMove(e) {
    if (!E.session || !E.drag) return;
    if (e.pointerId !== undefined && e.pointerId !== E.drag.pid) return;
    if (e.preventDefault) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
    var rr = E.drag.rr;
    var px = E.drag.rx + (e.clientX - E.drag.sx);
    var py = E.drag.ry + (e.clientY - E.drag.sy);
    var c = snapClamp(px, py, E.drag.w, E.drag.h, rr, safeInsets(), true);
    E.drag.cx = c.x; E.drag.cy = c.y;
    E.drag.snapX = c.snapX; E.drag.snapY = c.snapY;
    if (Math.abs(c.x - E.drag.rx) > 2 || Math.abs(c.y - E.drag.ry) > 2) E.drag.moved = true;
    var tick = Math.round(c.x / SNAP_PX) + ':' + Math.round(c.y / SNAP_PX);
    if (E.drag.tick && E.drag.tick !== tick) {
      try { if (root.navigator && root.navigator.vibrate) root.navigator.vibrate(5); } catch (ex2) {}
    }
    E.drag.tick = tick;
    if (root.requestAnimationFrame && E.rafId == null) {
      E.rafId = root.requestAnimationFrame(applyDragPreview);
    } else if (!root.requestAnimationFrame) applyDragPreview();
  }
  function onPointerUp(e) {
    if (!E.session || !E.drag) return;
    if (e.pointerId !== undefined && e.pointerId !== E.drag.pid) return;
    var drag = E.drag;
    E.drag = null;
    if (E.rafId != null && root.cancelAnimationFrame) {
      try { root.cancelAnimationFrame(E.rafId); } catch (ex0) {}
    }
    E.rafId = null;
    hideGuides();
    var el = unitEl(drag.def), rr = drag.rr;
    if (el && el.classList) el.classList.remove('md5-dragging');
    var now = (typeof e.timeStamp === 'number') ? e.timeStamp : Date.now();
    if (!drag.moved) {
      /* a plain tap leaves nothing behind; a double-tap resets the piece */
      if (!drag.hadPos) clearInline(el);
      else setLocal(drag.def, el, drag.rx, drag.ry, { width: drag.w, height: drag.h }, rr);
      if (E.session) markUnits();
      selectUnit(drag.def.key);
      if (E.lastTap && E.lastTap.key === drag.def.key && now - E.lastTap.at < 400 &&
          now - drag.t0 < 300) {
        E.lastTap = null;
        resetUnit(drag.def.key);
        selectUnit(drag.def.key);
      } else E.lastTap = { key: drag.def.key, at: now };
      return;
    }
    E.lastTap = null;
    /* commit: left/top once, here — moves were transform-only */
    setLocal(drag.def, el, drag.cx, drag.cy, { width: drag.w, height: drag.h }, rr);
    storePos(drag.def.key, drag.cx, drag.cy, rr);
    /* drop guard: never leave a piece sitting on thumbstick/tasks/parley */
    try {
      var r = rectOf(el);
      if (r) {
        var obstacles = [];
        PROTECTED.forEach(function (k) {
          if (k === drag.def.key) return;
          var o = rectOf(unitEl(defOf(k)));
          if (o) obstacles.push(o);
        });
        var sol = solveOffset(r, obstacles, rr, GAP_PX);
        if (sol && (sol.x || sol.y)) {
          var nx = r.x + sol.x, ny = r.y + sol.y;
          setLocal(drag.def, el, nx, ny, r, rr);
          storePos(drag.def.key, nx, ny, rr);
        }
      }
    } catch (ex) { err(ex); }
    pushUndo(drag.before);
    persist('drag');
  }
  function onClickCapture(e) {
    if (E.session) {
      if (inBar(e.target)) return;
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      return;
    }
    if (!on()) return;
    var t = e.target, id = t && t.id;
    if (id === 'pauseLayoutBtn') {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      enterEdit('pause');
    } else if (id === 'nrHudEditBtn') {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      enterEdit('settings');
    }
  }
  function nudgeSelected(k, step) {
    var def = defOf(E.selected);
    if (!def) return false;
    var el = unitEl(def), r = rectOf(el);
    if (!el || !r) return false;
    var now = Date.now();
    if (now - E.lastNudgeAt > 800) pushUndo();
    E.lastNudgeAt = now;
    var dx = k === 'arrowleft' ? -step : k === 'arrowright' ? step : 0;
    var dy = k === 'arrowup' ? -step : k === 'arrowdown' ? step : 0;
    var rr = rootRect();
    var c = snapClamp(r.x + dx, r.y + dy, r.w, r.h, rr, safeInsets(), false);
    setLocal(def, el, c.x, c.y, r, rr);
    if (el.classList) el.classList.add('lay-moved');
    storePos(def.key, c.x, c.y, rr);
    if (E.persistTimer != null) clearTimeout(E.persistTimer);
    E.persistTimer = setTimeout(function () {
      E.persistTimer = null;
      try { persist('nudge'); } catch (e) { err(e); }
    }, 400);
    return true;
  }
  function onKey(e) {
    if (!E.session) return;
    var k = String(e.key || '').toLowerCase();
    if (e.type === 'keydown' && (e.ctrlKey || e.metaKey) && k === 'z') {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      undo();
      return;
    }
    if (e.type === 'keydown' && k.indexOf('arrow') === 0 && E.selected) {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      nudgeSelected(k, e.shiftKey ? 1 : SNAP_PX);
      return;
    }
    if (k === 'escape' && e.type === 'keydown') {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      exitEdit();
      return;
    }
    if ((k === 'tab' || k === 'enter' || k === ' ') && inBar(e.target)) return;
    if (e.preventDefault) e.preventDefault();
    if (e.stopPropagation) e.stopPropagation();
  }

  /* ---------- entry buttons ---------- */
  function buildEntries() {
    var d = doc();
    if (!d || !d.createElement) return false;
    var built = false;
    if (!E.rowEl) {
      var panel = $('settingsPanel');
      var card = panel && panel.querySelector ? panel.querySelector('.card') : null;
      if (card) {
        var row = d.createElement('div');
        row.id = 'md5EditHudRow';
        var head = d.createElement('div');
        head.className = 'md5-head'; head.textContent = 'HUD layout';
        row.appendChild(head);
        var btn = d.createElement('button');
        btn.type = 'button'; btn.className = 'btn gold'; btn.id = 'md5EditHudBtn';
        btn.textContent = '✎ Edit HUD';
        btn.setAttribute('aria-label', 'Edit HUD layout: drag every HUD piece to move it');
        btn.addEventListener('click', function () { try { enterEdit('settings'); } catch (e) { err(e); } });
        row.appendChild(btn);
        var note = d.createElement('p');
        note.className = 'small';
        note.textContent = 'Drag every piece — top bar, tasks, minimap, stick, fight ' +
          'buttons, steering, pedals, talk choices and more. Pieces snap into place ' +
          'and the layout is kept on this device.';
        row.appendChild(note);
        var status = d.createElement('p');
        status.className = 'small'; status.id = 'md5EditHudStatus';
        status.setAttribute('aria-live', 'polite');
        row.appendChild(status);
        var h2 = card.querySelector ? card.querySelector('h2') : null;
        if (h2 && h2.nextSibling && card.insertBefore) card.insertBefore(row, h2.nextSibling);
        else card.appendChild(row);
        E.rowEl = row; E.statusEl = status;
        built = true;
      }
    }
    if (!E.pauseBtnEl) {
      var shipped = $('pauseLayoutBtn');
      if (shipped && shipped.parentNode) {
        var pb = d.createElement('button');
        pb.type = 'button'; pb.className = 'btn ghost'; pb.id = 'md5EditHudPauseBtn';
        pb.textContent = '✎ Edit HUD';
        pb.setAttribute('aria-label', 'Edit HUD layout: drag every HUD piece to move it');
        pb.style.width = '100%'; pb.style.margin = '6px 0';
        pb.addEventListener('click', function () { try { enterEdit('pause'); } catch (e) { err(e); } });
        shipped.parentNode.insertBefore(pb, shipped.nextSibling);
        E.pauseBtnEl = pb;
        built = true;
      }
    }
    return built || !!(E.rowEl && E.pauseBtnEl);
  }

  /* ---------- install / uninstall ---------- */
  function listen(target, type, fn, capture) {
    if (!target || !target.addEventListener) return;
    target.addEventListener(type, fn, !!capture);
    E.listeners.push({ target: target, type: type, fn: fn, capture: !!capture });
  }
  var predStoodDown = []; /* names: 'md4'/'md3'/'md2' */
  function predecessors() {
    var out = [];
    try {
      out.push({ name: 'md4', api: root.__NRMd4EditHud || null,
                 kill: 'dale.md4EditHudEnabled.v1' });
      out.push({ name: 'md3', api: root.__NRMd3EditHud || null,
                 kill: 'dale.md3EditHudEnabled.v1' });
      out.push({ name: 'md2', api: root.__NRMd2EditHud || null,
                 kill: 'dale.md2EditHudEnabled.v1' });
    } catch (e) {}
    return out;
  }
  function predecessor() {
    var ps = predecessors();
    return ps.length ? ps[0].api : null;
  }
  function standDownPredecessor() {
    if (predStoodDown.length) return predStoodDown.length > 0;
    /* wave4 first: its off() restores wave3, whose off() restores
       wave2, so all three are stood down in order — otherwise two
       editors live at once. Each off() writes
       that editor's kill key '0'; put it back to '1' immediately so a
       reload with wave5 killed still gets the predecessor editor. */
    predecessors().forEach(function (pred) {
      if (!pred.api) return;
      try {
        var st = pred.api.state && pred.api.state();
        if (st && st.installed && pred.api.off) {
          pred.api.off();
          predStoodDown.push(pred.name);
          try { var s = store(); if (s) s.setItem(pred.kill, '1'); } catch (e2) {}
        }
      } catch (e) { err(e); }
    });
    return predStoodDown.length > 0;
  }
  function restorePredecessor() {
    if (!predStoodDown.length) return false;
    var stood = predStoodDown;
    predStoodDown = [];
    var ps = predecessors();
    /* wave4's on() stands wave3+wave2 down itself; fall back to
       wave3, then wave2, only if the newer editor is absent */
    var target = (stood.indexOf('md4') >= 0 && ps[0] && ps[0].api) ? ps[0]
      : (stood.indexOf('md3') >= 0 && ps[1] && ps[1].api) ? ps[1]
      : (ps[2] && ps[2].api ? ps[2] : null);
    try { if (target && target.api.on) target.api.on(); } catch (e) { err(e); }
    return true;
  }
  function install() {
    if (E.installed || !on()) return false;
    standDownPredecessor();
    var d = doc();
    if (!d || !d.body) return false;
    try {
      seedFromOwn();
      setClass(d.body, 'md5-edithud', true);
      var st = d.createElement('style');
      st.id = 'md5EditHudStyle'; st.textContent = CSS;
      (d.head || d.body).appendChild(st);
      E.styleEl = st;
      buildEntries();
      buildBar();
      listen(d, 'pointerdown', onPointerDown, true);
      listen(d, 'click', onClickCapture, true);
      listen(d, 'keydown', onKey, true);
      listen(d, 'keyup', onKey, true);
      listen(root, 'pointermove', onPointerMove, true);
      listen(root, 'pointerup', onPointerUp, true);
      listen(root, 'pointercancel', onPointerUp, true);
      listen(root, 'resize', scheduleSolve, false);
      listen(root, 'orientationchange', scheduleSolve, false);
      if (typeof MutationObserver !== 'undefined' && d.body) {
        E.observer = new MutationObserver(scheduleSolve);
        E.observer.observe(d.body, { attributes: true, attributeFilter: ['class'] });
        var hud = $('hud');
        if (hud) E.observer.observe(hud, { attributes: true, attributeFilter: ['class'] });
      }
      /* late S / layout / entry hosts: re-seed + re-apply, never move saved */
      [400, 1400, 3200].forEach(function (ms) {
        E.timers.push(setTimeout(function () {
          try { seedFromOwn(); buildEntries(); applySaved(); scheduleSolve(); } catch (e) { err(e); }
        }, ms));
      });
      E.timers.push(setInterval(function () {
        try { if (!E.session) solveOverlaps(); } catch (e) { err(e); }
      }, 2000));
      applySaved();
      scheduleSolve();
      E.installed = true;
      return true;
    } catch (e) { err(e); uninstall(); return false; }
  }
  function uninstall() {
    if (E.session) { try { exitEdit(); } catch (e) {} }
    E.timers.forEach(function (t) { try { clearTimeout(t); clearInterval(t); } catch (e) {} });
    E.timers = [];
    if (E.solveTimer != null) { clearTimeout(E.solveTimer); E.solveTimer = null; }
    if (E.persistTimer != null) { clearTimeout(E.persistTimer); E.persistTimer = null; }
    if (E.rafId != null && root.cancelAnimationFrame) {
      try { root.cancelAnimationFrame(E.rafId); } catch (e) {}
      E.rafId = null;
    }
    if (E.observer) { try { E.observer.disconnect(); } catch (e) {} E.observer = null; }
    E.listeners.forEach(function (h) {
      try { h.target.removeEventListener(h.type, h.fn, h.capture); } catch (e) {}
    });
    E.listeners = [];
    CLUSTERS.forEach(function (cl) { clearSolverTransform(clusterEl(cl.key)); });
    [E.rowEl, E.pauseBtnEl, E.barEl, E.styleEl, E.guideV, E.guideH].forEach(function (el) {
      try { if (el && el.remove) el.remove(); } catch (e) {}
    });
    E.rowEl = null; E.pauseBtnEl = null; E.barEl = null; E.styleEl = null; E.statusEl = null;
    E.guideV = null; E.guideH = null; elCache = {};
    var d = doc();
    if (d && d.body) { setClass(d.body, 'md5-edithud', false); setClass(d.body, 'md5-edit', false); }
    E.installed = false;
    restorePredecessor();
    return true;
  }
  function setEnabled(v) {
    E.enabled = !!v;
    try { var s = store(); if (s) s.setItem(KILL, v ? '1' : '0'); } catch (e) {}
    if (v) install(); else uninstall();
    return on();
  }
  /* presented-space RUN/ENTER lane geometry, mirroring the CSS, so a
     probe can prove clearance without trusting the stylesheet */
  function lanePlan(w, h, safe, fightMode, lefty) {
    safe = safe || {};
    var sl = safe.l || 0, sr = safe.r || 0, sb = safe.b || 0;
    var key = Math.max(MIN_TARGET, Math.min(64, Math.round(h * 0.122)));
    var cols = fightMode ? 5 : 4;
    var gridW = cols * key + (cols - 1) * 8;
    var gridH = fightMode ? Math.round(key * 1.05) + Math.round(key * 1.25) + 8
                          : key * 3 + 16;
    var grid = lefty
      ? { id: 'fightBtns', x: sl + 12, y: h - sb - 12 - gridH, w: gridW, h: gridH }
      : { id: 'fightBtns', x: w - sr - 12 - gridW, y: h - sb - 12 - gridH, w: gridW, h: gridH };
    var runW = 92, enterW = 148, btnH = MIN_TARGET;
    var laneEdge = lefty ? grid.x + gridW + 12 : grid.x - 12;
    var run = { id: 'nrRunBtn', x: lefty ? laneEdge : laneEdge - runW,
      y: h - sb - 12 - btnH, w: runW, h: btnH };
    var enter = { id: 'nrEnterSign2', x: lefty ? laneEdge : laneEdge - enterW,
      y: h - sb - 74 - btnH, w: enterW, h: btnH };
    var stick = { id: 'stick', x: lefty ? w - sr - 14 - 112 : sl + 14,
      y: h - sb - 14 - 112, w: 112, h: 112 };
    var overlaps = [];
    [['run', run, 'fight', grid], ['enter', enter, 'fight', grid],
     ['run', run, 'stick', stick], ['enter', enter, 'stick', stick],
     ['run', run, 'enter', enter]].forEach(function (t) {
      if (hits(t[1], t[3], 0)) overlaps.push(t[0] + ' x ' + t[2]);
    });
    return { key: key, cols: cols, grid: grid, run: run, enter: enter,
      stick: stick, overlaps: overlaps,
      onScreen: run.x >= sl && enter.x >= sl &&
        run.x + run.w <= w - sr && enter.x + enter.w <= w - sr &&
        enter.y >= 0 };
  }
  function measureTargets() {
    var c = census();
    return { targets: c.targets, undersized: c.undersized,
      minTargetPx: MIN_TARGET, censusMs: c.censusMs, reads: c.reads };
  }
  function feelProbe() {
    var c = census();
    return { version: VERSION, state: state(), overlaps: c.overlaps,
      rects: c.report, undersized: c.undersized, targets: c.targets,
      counts: c.counts, censusMs: c.censusMs, reads: c.reads,
      budgetMs: 16, withinBudget: c.censusMs < 16,
      retiredVisible: c.retiredVisible, outOfAnchor: c.outOfAnchor,
      anchorLimits: ANCHOR_LIMITS, raceMenuOnly: true,
      runEnterClear: c.overlaps.filter(function (o) {
        return o.indexOf('run') === 0 || o.indexOf('enter') === 0;
      }).length === 0,
      lane844: lanePlan(844, 390), lane844Fight: lanePlan(844, 390, null, true),
      lane740: lanePlan(740, 360, { l: 47, r: 47, b: 21 }) };
  }
  function state() {
    return {
      version: VERSION, killKey: KILL, ownKey: OWN_KEY,
      enabled: on(), installed: E.installed,
      editing: !!E.session,
      session: E.session ? { kind: E.session.kind, origin: E.session.origin,
                             marked: E.session.marked.slice() } : null,
      units: KNOWN.slice(),
      entries: { settings: !!E.rowEl, pause: !!E.pauseBtnEl, bar: !!E.barEl },
      pos: sanitizePos(posMap()),
      seededFromOwn: E.seededFromOwn,
      lastPersist: E.lastPersist, lastRefusal: E.lastRefusal,
      solverMoves: E.solverMoves,
      snapPx: SNAP_PX, minTargetPx: MIN_TARGET,
      retiredIds: RETIRED_IDS.slice(), raceMenuOnly: true,
      anchorLimits: ANCHOR_LIMITS,
      predecessorStoodDown: predStoodDown.length > 0,
      predecessorsStoodDown: predStoodDown.slice(),
      undoDepth: E.undoStack.length, selected: E.selected,
      errors: E.errors, error: E.error
    };
  }
  function selfTest() {
    var checks = [];
    function ck(name, cond) { checks.push({ name: name, ok: !!cond }); }
    ck('kill-key', KILL === 'dale.md5EditHudEnabled.v1');
    ck('own-key', OWN_KEY === 'dale.md5EditHudLayout.v1' && OWN_KEY !== KILL);
    ck('all-units', KNOWN.length === 14 &&
      ['topbar', 'tasks', 'minimap', 'tlcluster', 'feed', 'bars', 'speed',
       'phone', 'stick', 'fight', 'steer', 'pedals', 'talk', 'side']
        .every(function (k) { return KNOWN.indexOf(k) >= 0; }));
    ck('css-min-target-52', CSS.indexOf('min-height:52px!important') >= 0 &&
      CSS.indexOf('--nr30-key:clamp(52px') >= 0 &&
      CSS.indexOf('.steerBtn{min-width:72px!important') >= 0);
    ck('css-fight-grid-not-flex', CSS.indexOf(
      '#hud #fightBtns{display:grid!important;grid-template-columns:repeat(4,minmax(52px') >= 0 &&
      CSS.indexOf('body.md5-edit #hud #fightBtns{display:grid!important}') >= 0);
    ck('css-fight-mode-5col-52', CSS.indexOf('repeat(5,minmax(52px,var(--nr22-key)))') >= 0 &&
      CSS.indexOf('--nr22-key:clamp(52px') >= 0);
    ck('css-run-enter-lane', CSS.indexOf('#nrRunBtn,body.md5-edithud #nrEnterSign2{min-height:52px') >= 0 &&
      CSS.indexOf('(max(52px,var(--nr30-key,52px)) * 4) + 24px + 12px') >= 0 &&
      CSS.indexOf('(max(52px,var(--nr30-key,52px)) * 5) + 32px + 12px') >= 0 &&
      CSS.indexOf('var(--sar,0px)') >= 0 && CSS.indexOf('var(--sal,0px)') >= 0 &&
      CSS.indexOf('var(--sab,0px)') >= 0);
    ck('css-run-enter-hidden-in-edit', CSS.indexOf(
      'body.md5-edit #nrRunBtn,body.md5-edit #nrEnterSign2{visibility:hidden!important') >= 0);
    var lp = lanePlan(844, 390), lpf = lanePlan(844, 390, null, true);
    var lpn = lanePlan(844, 390, { l: 47, r: 47, b: 21 });
    var lpl = lanePlan(844, 390, null, true, true);
    ck('lane-844-clear', lp.overlaps.length === 0 && lp.onScreen && lp.key >= 52);
    ck('lane-844-fight-clear', lpf.overlaps.length === 0 && lpf.onScreen && lpf.cols === 5);
    ck('lane-notch-clear', lpn.overlaps.length === 0 && lpn.onScreen);
    ck('lane-lefty-fight-clear', lpl.overlaps.length === 0 && lpl.onScreen);
    ck('lane-740-clear', lanePlan(740, 360, { l: 47, r: 47, b: 21 }).overlaps.length === 0);
    ck('css-spacing', CSS.indexOf('#fightBtns{gap:12px!important}') >= 0 &&
      CSS.indexOf('#steerBtns{gap:16px!important}') >= 0 &&
      CSS.indexOf('#pedals{gap:12px!important}') >= 0 &&
      CSS.indexOf('#interactBar{gap:10px!important}') >= 0);
    ck('css-parley-clear-of-tasks',
      CSS.indexOf('#interactBar:not(.lay-moved)') >= 0 &&
      CSS.indexOf('bottom:calc(118px') >= 0 &&
      CSS.indexOf('calc(100% - 360px)') >= 0);
    ck('css-edit-force-show-all',
      ['#steerBtns{display:flex!important}', '#hud #pedals{display:grid!important}',
       '#interactBar{display:flex!important', '#stick{display:block!important}',
       '#statusDrawer{display:flex!important']
        .every(function (s) { return CSS.indexOf(s) >= 0; }));
    var rr = { left: 0, top: 0, right: 844, bottom: 390, width: 844, height: 390 };
    var a = snapClamp(-50, 999, 100, 40, rr, { left: 20, top: 0, right: 20, bottom: 10 }, true);
    ck('snap-clamp-safe', a.x === 20 && a.y === 390 - 10 - 40);
    var b = snapClamp(103, 51, 100, 40, rr, {}, true);
    ck('snap-grid', (b.x - MIN_INSET_PX) % SNAP_PX === 0 && (b.y - MIN_INSET_PX) % SNAP_PX === 0);
    var c = snapClamp(103, 51, 100, 40, rr, {}, false);
    ck('clamp-only-no-grid', c.x === 103 && c.y === 51);
    var sp = sanitizePos({ stick: { x: 120, y: -3 }, bogus: { x: 1, y: 1 },
      talk: { x: 'x', y: 2 }, side: { x: 50, y: 50 } });
    ck('sanitize-pos', sp.stick.x === 100 && sp.stick.y === 0 &&
      !sp.bogus && !sp.talk && sp.side.x === 50);
    ck('sanitize-corrupt', Object.keys(sanitizePos('junk')).length === 0 &&
      Object.keys(sanitizePos(null)).length === 0);
    /* overlap solver: fight cluster parked on tasks + parley must clear
       stick/tasks/parley and stay in bounds; clear rect must not move */
    var stick = { x: 14, y: 272, w: 112, h: 112 };
    var tasks = { x: 598, y: 64, w: 238, h: 96 };
    var parley = { x: 322, y: 220, w: 200, h: 52 };
    var fightOnTasks = { x: 700, y: 90, w: 120, h: 180 };
    var sol = solveOffset(fightOnTasks, [stick, tasks, parley], rr, GAP_PX);
    ck('solve-clears-protected', !!sol && (sol.x || sol.y) &&
      !hits({ x: fightOnTasks.x + sol.x, y: fightOnTasks.y + sol.y, w: 120, h: 180 }, tasks, GAP_PX) &&
      !hits({ x: fightOnTasks.x + sol.x, y: fightOnTasks.y + sol.y, w: 120, h: 180 }, parley, GAP_PX) &&
      !hits({ x: fightOnTasks.x + sol.x, y: fightOnTasks.y + sol.y, w: 120, h: 180 }, stick, GAP_PX));
    var clear = solveOffset({ x: 720, y: 220, w: 110, h: 160 }, [stick, tasks, parley], rr, GAP_PX);
    ck('solve-clear-no-move', !!clear && clear.x === 0 && clear.y === 0 && clear.clear);
    var parleyOnStick = { x: 40, y: 300, w: 200, h: 52 };
    var sol2 = solveOffset(parleyOnStick, [stick, tasks], rr, GAP_PX);
    ck('solve-parley-off-stick', !!sol2 &&
      !hits({ x: parleyOnStick.x + sol2.x, y: parleyOnStick.y + sol2.y, w: 200, h: 52 }, stick, GAP_PX));
    var ld = localDelta(30, -12, true);
    ck('rotated-delta', ld.x === -12 && ld.y === -30);
    var ld2 = localDelta(30, -12, false);
    ck('unrotated-delta', ld2.x === 30 && ld2.y === -12);
    ck('pred-keys', PRED_KEY === 'dale.md4EditHudLayout.v1' &&
      PRED3_KEY === 'dale.md3EditHudLayout.v1' &&
      PRED2_KEY === 'dale.md2EditHudLayout.v1');
    ck('css-wave5-guides-selected-nokia',
      CSS.indexOf('.md5-guide{') >= 0 && CSS.indexOf('#md5GuideV{') >= 0 &&
      CSS.indexOf('.md5-unit.md5-selected{') >= 0 &&
      CSS.indexOf('body.md5-edithud #nokiaMini{min-width:52px!important}') >= 0);
    ck('solve-tries-bounded', !!sol && sol.tries > 0 && sol.tries < 400);
    var sc = snapClamp(6, 300, 100, 40, rr, {}, true);
    ck('snap-labels', sc.snapX === 'edge-l' && sc.snapY === null);
    var sc2 = snapClamp((844 - 100) / 2, 6, 100, 40, rr, {}, true);
    ck('snap-labels-centre-top', sc2.snapX === 'centre' && sc2.snapY === 'edge-t');
    ck('css-retired-never-restored',
      RETIRED_IDS.every(function (id) {
        return CSS.indexOf('#' + id) >= 0; }) &&
      CSS.indexOf('display:none!important;visibility:hidden!important') >= 0 &&
      CSS.indexOf('#shopBtn{width') < 0);
    ck('css-easier-press', CSS.indexOf('touch-action:manipulation') >= 0 &&
      CSS.indexOf(':active{filter:brightness(1.3)!important') >= 0);
    ck('race-menu-only-no-unit', KNOWN.indexOf('race') < 0 &&
      UNIT_DEFS.every(function (u) { return !/race|circuit/i.test(u.key + u.label); }));
    ck('anchor-limits', ANCHOR_LIMITS.units === 14 &&
      ANCHOR_LIMITS.queries === 1 && ANCHOR_LIMITS.minTargetPx === 52 &&
      ANCHOR_LIMITS.snapPx === SNAP_PX && ANCHOR_LIMITS.solverPasses === 3);
    var cen = census();
    ck('census-shape', cen.counts.units === 14 && cen.reads.queries <= 1 &&
      typeof cen.censusMs === 'number' && Array.isArray(cen.overlaps));
    ck('census-counts-anchor-limits', cen.counts.units === ANCHOR_LIMITS.units &&
      cen.reads.queries <= ANCHOR_LIMITS.queries &&
      cen.counts.retiredVisible === cen.retiredVisible.length &&
      cen.counts.outOfAnchor === cen.outOfAnchor.length &&
      cen.counts.raceUnits === 0 &&
      cen.counts.targets >= cen.counts.undersized);
    return { ok: checks.every(function (x) { return x.ok; }), checks: checks };
  }

  root.__NRMd5EditHud = {
    version: VERSION,
    on: function () { return setEnabled(true); },
    off: function () { return setEnabled(false); },
    isOn: on, state: state, selfTest: selfTest,
    enter: enterEdit, exit: exitEdit, reset: resetLayout,
    units: units, unitKeys: function () { return KNOWN.slice(); },
    persist: persist, applySaved: applySaved,
    solveOverlaps: solveOverlaps, overlapReport: overlapReport,
    snapClamp: snapClamp, sanitizePos: sanitizePos,
    solveOffset: solveOffset, hits: hits,
    lanePlan: lanePlan, measureTargets: measureTargets, feelProbe: feelProbe,
    census: census, undo: undo, resetUnit: resetUnit,
    clusterEl: clusterEl,
    css: function () { return CSS; }
  };
  if (typeof module !== 'undefined' && module && module.exports) {
    module.exports = root.__NRMd5EditHud;
  }
  try { install(); } catch (e) { err(e); }
})();

