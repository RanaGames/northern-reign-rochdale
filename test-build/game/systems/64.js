/*NR-MD5-hud-layout*/
/* ============================================================================
   NR master wave5 — HUD DEFAULT LAYOUT (clean zones, successor default)
   Base: test-build-dev/index.html md5 a6234845d401768c3b0b9e1548b75dc5
   (wave5 candidate; NOT edited, NOT published; regular link untouched).
   Deliverable ONLY: master-wave5/hud-layout/{module.js,selftest.js,NOTES.md}
   Splice (HQ): own <script type="text/nr-deferred"> block at file tail, AFTER the wave5 Edit HUD
   module (__NRMd5EditHud, already in this base) so these default-zone
   rules win over shipped defaults. Saved user layout still wins: every
   position rule is guarded :not(.lay-moved):not(.md5hl-saved), and the
   solver never moves a saved/lay-moved unit.
   Global: window.__NRMd5HudLayout
     {state,census,solve,apply,reset,off,on,selfTest,zones,defaults,
      defaultRects,hits,solveOffset,version,isOn}
   Kill switch: localStorage dale.md5HudLayoutEnabled.v1 = '0' before
   load, or __NRMd5HudLayout.off() at runtime (removes style, body
   class, solver transforms and saved-marks; shipped defaults return).
   Zones (presented space; landscape primary, portrait overrides):
     minimap corner  tlcluster top-left, drawer + feed below it (left col)
     top objective   tasks (objective line lives inside #tasksPanel)
                     top-centre under the top bar; topbar top-right
     stamina         bars (HP/ST) bottom-right, above the controls
                     cluster, left of the phone tab
     controls        stick/steer bottom-left, fight/pedals bottom-right,
                     RUN/ENTER lane — owned by the buttons/Edit-HUD lane:
                     this module NEVER positions or resizes them, it only
                     reads their rects (and __NRMd5EditHud.census() when
                     present) as census obstacles/context.
     talk (parley)   bottom-centre (Edit-HUD default kept; portrait
                     override lifts it above stamina/speed)
   Reset: reset() delegates to __NRMd5EditHud.reset() when present (its
   undo + persist), else clears the shared pos map itself; either way
   saved positions clear and units fall back to THIS new default, not
   the shipped one. Edit HUD's own Reset does the same by construction.
   Census: census() -> {overlaps[], outOfSafeArea[], units[], counts,
   buttons, orientation, safeArea, anchorLimits}. Overlap = strict
   rect intersection (>0.5px both axes) among visible units + RUN/ENTER.
   Solver: bounded ring search (<=3 passes, tries counted) nudging only
   unsaved non-button units (tasks/feed/bars/speed/minimap drawer) by
   transform; idle while Edit HUD session is open. No save-schema
   change, no new storage key besides the kill switch, parley never
   auto-pops, race stays menu-only (no race unit created here).
   One figure-variable name rule: no figure variable in this file.
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'md5-hudlayout-1';
  var KILL = 'dale.md5HudLayoutEnabled.v1';
  var EDIT_LAYOUT_KEY = 'dale.md5EditHudLayout.v1'; /* read-only fallback */
  var GAP_PX = 4, MIN_INSET_PX = 6, SOLVER_PASSES = 3;
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});

  /* same 14 editable units as the Edit HUD lane (keys must match its
     pos map so saved layouts are recognised per unit). */
  var UNIT_DEFS = [
    { key: 'topbar',    label: 'Top bar',            sel: '.bar',         zone: 'top-right' },
    { key: 'tasks',     label: 'Objective / tasks',  sel: '#tasksPanel',  zone: 'top-centre' },
    { key: 'minimap',   label: 'Minimap drawer',     sel: '#statusDrawer', zone: 'left-column' },
    { key: 'tlcluster', label: 'Minimap + place',    sel: '#h24TL',       zone: 'minimap-corner' },
    { key: 'feed',      label: 'Side feed',          sel: '#sideFeed',    zone: 'left-column' },
    { key: 'bars',      label: 'HP / stamina bars',  sel: '#hpDock',      zone: 'bottom-right' },
    { key: 'speed',     label: 'Speed',              sel: '#speedCluster', zone: 'bottom-centre' },
    { key: 'phone',     label: 'Phone tab',          sel: '#nokiaMini',   zone: 'right-edge' },
    { key: 'stick',     label: 'Thumbstick',         sel: '#stick',       zone: 'controls-bottom-left',  buttons: true },
    { key: 'fight',     label: 'Fight buttons',      sel: '#fightBtns',   zone: 'controls-bottom-right', buttons: true },
    { key: 'steer',     label: 'Steering',           sel: '#steerBtns',   zone: 'controls-bottom-left',  buttons: true },
    { key: 'pedals',    label: 'Pedals',             sel: '#pedals',      zone: 'controls-bottom-right', buttons: true },
    { key: 'talk',      label: 'Talk choices',       sel: '#interactBar', zone: 'bottom-centre' },
    { key: 'side',      label: 'Side buttons',       sel: '#sideBtns',    zone: 'right-column' }
  ];
  var KNOWN = UNIT_DEFS.map(function (u) { return u.key; });
  /* solver may nudge these (unsaved only); buttons cluster + talk +
     topbar/tlcluster/phone/side are census obstacles, never moved here
     (talk + RUN/ENTER are the Edit-HUD solver's job). */
  var MOVABLE = ['tasks', 'feed', 'bars', 'speed', 'minimap'];
  var ANCHOR_LIMITS = { units: 14, movable: MOVABLE.length, gapPx: GAP_PX,
    minInsetPx: MIN_INSET_PX, solverPasses: SOLVER_PASSES,
    solverMaxTries: 400, censusBudgetMs: 16, buttonsMoved: 0 };

  var E = { enabled: true, installed: false, errors: 0, error: null,
    styleEl: null, timer: null, solveTimer: null, solverMoves: 0,
    lastReset: null, lastSolve: null, savedMarks: 0 };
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
  function hasClass(el, c) { return !!(el && el.classList && el.classList.contains(c)); }
  function defOf(key) {
    for (var i = 0; i < UNIT_DEFS.length; i++) if (UNIT_DEFS[i].key === key) return UNIT_DEFS[i];
    return null;
  }
  function editing() {
    var d = doc();
    return !!(d && d.body && (hasClass(d.body, 'md5-edit') ||
      hasClass(d.body, 'md4-edit') || hasClass(d.body, 'md3-edit')));
  }

  /* ---------- saved layout (read-only here except reset fallback) ---------- */
  function posMap() {
    try {
      var l = root.__daleLayout;
      if (l && l.pos) { var m = l.pos(); if (isObj(m)) return m; }
    } catch (e) {}
    var s = gS();
    if (s && isObj(s.ui) && isObj(s.ui.pos)) return s.ui.pos;
    return null;
  }
  function savedKeys() {
    var m = posMap(), out = {};
    if (m) {
      KNOWN.forEach(function (k) { if (isObj(m[k])) out[k] = true; });
      return out;
    }
    try { /* menu before a run: Edit HUD's own key is the record */
      var st = store(), r = st && st.getItem(EDIT_LAYOUT_KEY);
      if (r) {
        var pos = (JSON.parse(r) || {}).pos;
        if (isObj(pos)) KNOWN.forEach(function (k) { if (isObj(pos[k])) out[k] = true; });
      }
    } catch (e) {}
    return out;
  }
  var elCache = {};
  function unitEl(def) {
    var cached = elCache[def.key];
    if (cached && cached.isConnected !== false) return cached;
    var d = doc();
    try {
      var q = d && d.querySelector ? d.querySelector(def.sel) : null;
      if (q) elCache[def.key] = q;
      return q;
    } catch (e) { return null; }
  }
  /* mark units with a saved position so default-zone CSS never
     overrides them even before Edit HUD applies inline left/top
     (it skips hidden units). Refreshed on apply/census + 800ms tick,
     so a reset done inside Edit HUD un-marks within a tick. */
  function refreshSavedMarks() {
    var saved = savedKeys(), n = 0;
    UNIT_DEFS.forEach(function (def) {
      var el = unitEl(def);
      if (!el || !el.classList) return;
      var want = !!saved[def.key];
      if (want) n++;
      if (el.classList.toggle) el.classList.toggle('md5hl-saved', want);
      else if (want) el.classList.add('md5hl-saved');
      else el.classList.remove('md5hl-saved');
    });
    E.savedMarks = n;
    return n;
  }
  function isSaved(def, el, saved) {
    return !!(saved[def.key] || hasClass(el, 'lay-moved'));
  }

  /* ---------- geometry ---------- */
  function rootRect() {
    var r = $('root');
    if (r && r.getBoundingClientRect) {
      var b = r.getBoundingClientRect();
      if (b && b.width > 0 && b.height > 0) {
        return { left: b.left, top: b.top, right: b.right, bottom: b.bottom,
                 width: b.width, height: b.height };
      }
    }
    var w = root.innerWidth || 0, h = root.innerHeight || 0;
    return { left: 0, top: 0, right: w, bottom: h, width: w, height: h };
  }
  function rectOf(el) {
    if (!el || !el.getBoundingClientRect) return null;
    var b;
    try { b = el.getBoundingClientRect(); } catch (e) { return null; }
    if (!b || !(b.width > 0) || !(b.height > 0)) return null;
    return { x: b.left, y: b.top, w: b.width, h: b.height };
  }
  function safeInsets() {
    var out = { left: 0, top: 0, right: 0, bottom: 0 };
    try {
      var d = doc();
      if (d && d.documentElement && root.getComputedStyle) {
        var cs = root.getComputedStyle(d.documentElement);
        ['left', 'top', 'right', 'bottom'].forEach(function (side) {
          var v = parseFloat(cs.getPropertyValue('--sa' + side.charAt(0)));
          if (isFinite(v) && v > 0) out[side] = v;
        });
      }
    } catch (e) {}
    return out;
  }
  function hits(a, b, gap) {
    gap = gap || 0;
    return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x &&
           a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
  }
  function overlapsStrict(a, b) {
    var ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    var oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return ox > 0.5 && oy > 0.5;
  }
  /* bounded ring search: nearest offset clearing obstacles + bounds.
     Pure; tries counted and capped by construction (<400). */
  function solveOffset(r, obstacles, bounds, gap) {
    gap = (gap == null) ? GAP_PX : gap;
    function clear(x, y) {
      if (x < bounds.left || y < bounds.top ||
          x + r.w > bounds.right || y + r.h > bounds.bottom) return false;
      var cand = { x: x, y: y, w: r.w, h: r.h };
      for (var i = 0; i < obstacles.length; i++) {
        if (hits(cand, obstacles[i], gap)) return false;
      }
      return true;
    }
    if (clear(r.x, r.y)) return { x: 0, y: 0, tries: 1 };
    var tries = 1, seen = {};
    for (var ring = 1; ring <= 20; ring++) {
      var step = ring * 8, cands = [];
      for (var i = -ring; i <= ring; i++) {
        cands.push([i * 8, -step], [i * 8, step], [-step, i * 8], [step, i * 8]);
      }
      cands.sort(function (a, b) {
        return (a[0] * a[0] + a[1] * a[1]) - (b[0] * b[0] + b[1] * b[1]);
      });
      for (var j = 0; j < cands.length; j++) {
        var dx = cands[j][0], dy = cands[j][1], id = dx + ',' + dy;
        if (seen[id]) continue;
        seen[id] = 1; tries++;
        if (tries >= ANCHOR_LIMITS.solverMaxTries) return null;
        if (clear(r.x + dx, r.y + dy)) return { x: dx, y: dy, tries: tries };
      }
    }
    return null;
  }

  /* ---------- pure default-zone model (mirrors CSS below) ----------
     Assumed presented sizes from the shipped/Edit-HUD geometry; used
     by selfTest + screenshot plan to prove zones clear at phone sizes
     before any live DOM exists. safe = {l,t,r,b} insets. */
  var MODEL_SIZE = { topbar: [250, 52], tasks: [280, 118], tlcluster: [210, 140],
    minimap: [198, 180], feed: [200, 120], bars: [180, 46], speed: [170, 58],
    phone: [52, 56], stick: [112, 112], fight: [232, 172], steer: [160, 72],
    pedals: [232, 137], talk: [320, 52], side: [130, 52],
    run: [76, 52], enter: [76, 52] };
  function defaultRects(w, h, safe, mode) {
    safe = safe || {};
    var sl = safe.l || 0, st = safe.t || 0, sr = safe.r || 0, sb = safe.b || 0;
    var portrait = h > w, R = {};
    function put(key, x, y, mw, mh) {
      var s = MODEL_SIZE[key];
      R[key] = { x: Math.round(x), y: Math.round(y),
        w: Math.round(Math.min(s[0], mw || s[0])),
        h: Math.round(Math.min(s[1], mh || s[1])) };
    }
    if (!portrait) {
      put('tlcluster', 10 + sl, 10 + st);
      put('topbar', w - 10 - sr - Math.min(250, w * 0.46), 10 + st, w * 0.46);
      put('tasks', (w - Math.min(280, w * 0.28)) / 2, 66 + st, w * 0.28);
      put('side', w - 72 - sr - 130, 70 + st);
      put('feed', 10 + sl, 158 + st, w * 0.26, Math.max(36, h - 290 - sb));
      put('minimap', 10 + sl, 158 + st, w * 0.28, Math.max(36, h - 290 - sb));
      put('phone', w - sr - 52, 112 + st);
      put('bars', w - 72 - sr - 180, h - sb - 188 - 46, w * 0.30);
      put('speed', w / 2 - 24 - 170, h - sb - 12 - 58);
      put('talk', (w - 320) / 2, h - sb - 118 - 52);
      put('stick', 12 + sl, h - sb - 12 - 112);
      put('steer', 12 + sl, h - sb - 12 - 72);
      put('fight', w - 12 - sr - 232, h - sb - 12 - 172);
      put('pedals', w - 12 - sr - 232, h - sb - 12 - 137);
      /* RUN/ENTER lane left of the fight grid (Edit-HUD owned) */
      put('run', w - 12 - sr - 232 - 12 - 76, h - sb - 12 - 52);
      put('enter', w - 12 - sr - 232 - 12 - 76, h - sb - 74 - 52);
    } else {
      put('tlcluster', 10 + sl, 10 + st);
      put('side', w - 10 - sr - 130, 70 + st);
      put('topbar', w - 10 - sr - Math.min(250, w - 20 - sl - sr), 158 + st,
        w - 20 - sl - sr);
      put('tasks', (w - Math.min(340, w - 20 - sl - sr)) / 2, 222 + st,
        w - 20 - sl - sr);
      put('feed', 10 + sl, 352 + st, w * 0.62, Math.max(36, h - 722 - st - sb));
      put('minimap', 10 + sl, 352 + st, w * 0.62, Math.max(36, h - 722 - st - sb));
      put('phone', w - sr - 52, h / 2 - 28);
      put('talk', (w - Math.min(320, w - 24)) / 2, h - sb - 310 - 52, w - 24);
      put('speed', (w - 170) / 2, h - sb - 244 - 58);
      put('bars', w - 72 - sr - 180, h - sb - 188 - 46, w * 0.52);
      put('stick', 12 + sl, h - sb - 12 - 112);
      put('steer', 12 + sl, h - sb - 12 - 72);
      put('fight', w - 12 - sr - 232, h - sb - 12 - 172);
      put('pedals', w - 12 - sr - 232, h - sb - 12 - 137);
      put('run', 12 + sl, h - sb - 12 - 112 - 62);
      put('enter', 12 + sl, h - sb - 12 - 112 - 124);
    }
    var visible = (mode === 'driving')
      ? ['topbar', 'tasks', 'tlcluster', 'feed', 'bars', 'speed', 'phone',
         'steer', 'pedals', 'side']
      : ['topbar', 'tasks', 'tlcluster', 'feed', 'bars', 'speed', 'phone',
         'stick', 'fight'];
    if (mode === 'parley') visible = visible.concat(['talk']);
    if (mode === 'drawer') {
      visible = visible.filter(function (k) { return k !== 'feed'; })
        .concat(['minimap']);
    }
    var overlaps = [], out = [];
    visible.forEach(function (a, i) {
      var r = R[a];
      if (r.x < sl - 0.5 || r.y < st - 0.5 || r.x + r.w > w - sr + 0.5 ||
          r.y + r.h > h - sb + 0.5) out.push(a);
      visible.slice(i + 1).forEach(function (b) {
        if (overlapsStrict(r, R[b])) overlaps.push(a + ' x ' + b);
      });
    });
    return { rects: R, visible: visible, overlaps: overlaps,
      outOfSafeArea: out, portrait: portrait };
  }

  /* ---------- CSS: successor default zones ----------
     Guarded :not(.lay-moved):not(.md5hl-saved) everywhere a position
     is set, so a saved user layout always wins. No rule positions or
     resizes the buttons cluster (stick/fight/steer/pedals/RUN/ENTER).
     % caps (not vw) so the rotated presentation (html.dale-rot,
     presented landscape in a portrait viewport) keeps the same zones;
     portrait overrides are html:not(.dale-rot) only. */
  var G = ':not(.lay-moved):not(.md5hl-saved)';
  var CSS = [
    /* minimap corner + left column below it */
    'body.md5-hudlayout #hud #h24TL' + G + '{top:calc(10px + var(--sat,0px))!important;left:calc(10px + var(--sal,0px))!important;right:auto!important;bottom:auto!important;max-width:36%!important}',
    'body.md5-hudlayout #hud #statusDrawer' + G + '{top:calc(158px + var(--sat,0px))!important;left:calc(10px + var(--sal,0px))!important;right:auto!important;bottom:auto!important;width:min(198px,28%)!important;max-height:calc(100% - 290px - var(--sab,0px))!important}',
    'body.md5-hudlayout #hud #sideFeed' + G + '{top:calc(158px + var(--sat,0px))!important;left:calc(10px + var(--sal,0px))!important;right:auto!important;bottom:auto!important;width:min(200px,26%)!important;max-height:calc(100% - 290px - var(--sab,0px))!important}',
    'body.md5-hudlayout.drawer-open #hud #sideFeed' + G + '{left:calc(218px + var(--sal,0px))!important}',
    /* top bar top-right; objective/tasks top-centre under it */
    'body.md5-hudlayout #hud .bar' + G + '{top:calc(10px + var(--sat,0px))!important;right:calc(10px + var(--sar,0px))!important;left:auto!important;bottom:auto!important;max-width:46%!important}',
    'body.md5-hudlayout #hud #tasksPanel' + G + '{top:calc(66px + var(--sat,0px))!important;left:50%!important;right:auto!important;bottom:auto!important;transform:translateX(-50%)!important;width:min(280px,28%)!important;max-height:calc(100% - 260px)!important}',
    /* side buttons: right column under the top bar, clear of tasks
       centre + stamina; phone tab stays on the right edge */
    'body.md5-hudlayout #hud #sideBtns' + G + '{top:calc(70px + var(--sat,0px))!important;right:calc(72px + var(--sar,0px))!important;left:auto!important;bottom:auto!important}',
    'body.md5-hudlayout #nokiaMini' + G + '{right:var(--sar,0px)!important;top:calc(112px + var(--sat,0px))!important;height:56px!important;transform:none!important}',
    /* stamina (HP/ST) bottom-right: above the controls cluster
       (fight grid top = bottom 184px), left of the phone tab */
    'body.md5-hudlayout #hud #hpDock' + G + '{right:calc(72px + var(--sar,0px))!important;left:auto!important;bottom:calc(188px + var(--sab,0px))!important;top:auto!important;transform:none!important;width:min(180px,30%)!important}',
    /* speed bottom-centre-left, clear of stick + RUN lane */
    'body.md5-hudlayout #hud #speedCluster' + G + '{left:50%!important;right:auto!important;bottom:calc(12px + var(--sab,0px))!important;top:auto!important;transform:translateX(calc(-100% - 24px))!important}',
    /* portrait (true portrait only; rotated keeps landscape zones):
       stack top-down — minimap, side, top bar, objective/tasks,
       feed, then talk/speed/stamina above the controls cluster */
    '@media (orientation:portrait){' +
      'html:not(.dale-rot) body.md5-hudlayout #hud .bar' + G + '{top:calc(158px + var(--sat,0px))!important;max-width:calc(100% - 20px - var(--sal,0px) - var(--sar,0px))!important}' +
      'html:not(.dale-rot) body.md5-hudlayout #hud #tasksPanel' + G + '{top:calc(222px + var(--sat,0px))!important;width:min(340px,calc(100% - 20px - var(--sal,0px) - var(--sar,0px)))!important;max-height:38%!important}' +
      'html:not(.dale-rot) body.md5-hudlayout #hud #sideFeed' + G + '{top:calc(352px + var(--sat,0px))!important;width:min(200px,62%)!important;max-height:calc(100% - 722px - var(--sat,0px) - var(--sab,0px))!important}' +
      'html:not(.dale-rot) body.md5-hudlayout #hud #statusDrawer' + G + '{top:calc(352px + var(--sat,0px))!important;width:min(198px,62%)!important;max-height:calc(100% - 722px - var(--sat,0px) - var(--sab,0px))!important}' +
      'html:not(.dale-rot) body.md5-hudlayout.drawer-open #hud #sideFeed' + G + '{left:calc(10px + var(--sal,0px))!important;top:calc(470px + var(--sat,0px))!important}' +
      'html:not(.dale-rot) body.md5-hudlayout #hud #sideBtns' + G + '{right:calc(10px + var(--sar,0px))!important}' +
      'html:not(.dale-rot) body.md5-hudlayout #nokiaMini' + G + '{top:50%!important;transform:translateY(-50%)!important}' +
      'html:not(.dale-rot) body.md5-hudlayout #hud #hpDock' + G + '{width:min(180px,52%)!important}' +
      'html:not(.dale-rot) body.md5-hudlayout #hud #speedCluster' + G + '{transform:translateX(-50%)!important;bottom:calc(244px + var(--sab,0px))!important}' +
      'html:not(.dale-rot) body.md5-hudlayout #root #interactBar' + G + '{left:50%!important;right:auto!important;top:auto!important;bottom:calc(310px + var(--sab,0px))!important;transform:translateX(-50%)!important;max-width:calc(100% - 24px)!important}' +
    '}'
  ].join('\n');

  /* ---------- census ---------- */
  function buttonsContext() {
    /* buttons cluster coordination = census only: read the Edit-HUD
       lane's census when present, never move/resize its units. */
    try {
      var eh = root.__NRMd5EditHud;
      if (eh && eh.census) {
        var c = eh.census();
        return { present: true, source: '__NRMd5EditHud.census',
          counts: c.counts || null, overlaps: c.overlaps || [],
          retiredVisible: c.retiredVisible || [] };
      }
    } catch (e) { err(e); }
    return { present: false, source: null, counts: null, overlaps: [] };
  }
  function census() {
    var t0 = Date.now();
    refreshSavedMarks();
    var saved = savedKeys(), rr = rootRect(), ins = safeInsets();
    var units = [], rects = {};
    UNIT_DEFS.forEach(function (def) {
      var el = unitEl(def), r = rectOf(el);
      rects[def.key] = r;
      units.push({ key: def.key, label: def.label, zone: def.zone,
        buttons: !!def.buttons, movable: MOVABLE.indexOf(def.key) >= 0,
        visible: !!r, saved: isSaved(def, el, saved),
        rect: r ? { x: Math.round(r.x), y: Math.round(r.y),
                    w: Math.round(r.w), h: Math.round(r.h) } : null });
    });
    ['run', 'enter'].forEach(function (k) {
      var el = $(k === 'run' ? 'nrRunBtn' : 'nrEnterSign2');
      rects[k] = editing() ? null : rectOf(el);
    });
    var keys = KNOWN.concat(['run', 'enter']), overlaps = [];
    keys.forEach(function (a, i) {
      if (!rects[a]) return;
      keys.slice(i + 1).forEach(function (b) {
        if (rects[b] && overlapsStrict(rects[a], rects[b])) {
          overlaps.push(a + ' x ' + b);
        }
      });
    });
    var outOfSafeArea = [];
    if (rr.width) KNOWN.forEach(function (k) {
      var r = rects[k];
      if (!r) return;
      if (r.x < rr.left + ins.left - 0.5 || r.y < rr.top + ins.top - 0.5 ||
          r.x + r.w > rr.right - ins.right + 0.5 ||
          r.y + r.h > rr.bottom - ins.bottom + 0.5) outOfSafeArea.push(k);
    });
    var visible = units.filter(function (u) { return u.visible; }).length;
    return { overlaps: overlaps, outOfSafeArea: outOfSafeArea, units: units,
      counts: { units: UNIT_DEFS.length, unitsVisible: visible,
        overlaps: overlaps.length, outOfSafeArea: outOfSafeArea.length,
        saved: units.filter(function (u) { return u.saved; }).length,
        movable: MOVABLE.length, buttonsMoved: 0 },
      buttons: buttonsContext(),
      orientation: rr.height > rr.width ? 'portrait' : 'landscape',
      root: { w: Math.round(rr.width), h: Math.round(rr.height) },
      safeArea: ins, anchorLimits: ANCHOR_LIMITS,
      censusMs: Date.now() - t0 };
  }

  /* ---------- overlap solver (unsaved non-button units only) ---------- */
  function clearSolverTransform(el) {
    if (el && el.dataset && el.dataset.md5hlSolver) {
      try { el.style.removeProperty('transform'); } catch (e) {}
      delete el.dataset.md5hlSolver;
    }
  }
  function solve() {
    if (!on()) return { moved: 0, skipped: 'off' };
    if (editing()) return { moved: 0, skipped: 'editing' };
    var d = doc();
    if (!d || !d.body || !hasClass($('hud'), 'on')) {
      return { moved: 0, skipped: 'hud-off' };
    }
    refreshSavedMarks();
    var saved = savedKeys(), rr = rootRect(), ins = safeInsets();
    if (!rr.width) return { moved: 0, skipped: 'no-root' };
    var bounds = { left: rr.left + Math.max(MIN_INSET_PX, ins.left),
      top: rr.top + Math.max(MIN_INSET_PX, ins.top),
      right: rr.right - Math.max(MIN_INSET_PX, ins.right),
      bottom: rr.bottom - Math.max(MIN_INSET_PX, ins.bottom) };
    var report = {}, totalMoved = 0, totalTries = 0, passes = 0;
    function obstacleRects(exceptKey) {
      var out = [];
      UNIT_DEFS.forEach(function (def) {
        if (def.key === exceptKey) return;
        var r = rectOf(unitEl(def));
        if (r) out.push(r);
      });
      ['nrRunBtn', 'nrEnterSign2'].forEach(function (id) {
        var r = rectOf($(id));
        if (r) out.push(r);
      });
      return out;
    }
    for (var pass = 1; pass <= SOLVER_PASSES; pass++) {
      passes = pass;
      var movedThisPass = 0;
      MOVABLE.forEach(function (key) {
        var def = defOf(key), el = unitEl(def);
        if (!el) { report[key] = 'absent'; return; }
        if (isSaved(def, el, saved)) {
          clearSolverTransform(el); report[key] = 'saved'; return;
        }
        if (pass > 1 && el.dataset && el.dataset.md5hlSolver) {
          var kept = rectOf(el);
          if (kept) {
            var obs0 = obstacleRects(key), clash = false;
            for (var i = 0; i < obs0.length; i++) {
              if (overlapsStrict(kept, obs0[i])) clash = true;
            }
            if (!clash) { report[key] = 'clear-kept'; return; }
          }
        }
        clearSolverTransform(el);
        var r = rectOf(el);
        if (!r) { report[key] = 'hidden'; return; }
        var obstacles = obstacleRects(key);
        var needs = r.x < bounds.left || r.y < bounds.top ||
          r.x + r.w > bounds.right || r.y + r.h > bounds.bottom;
        if (!needs) {
          for (var j = 0; j < obstacles.length; j++) {
            if (overlapsStrict(r, obstacles[j])) { needs = true; break; }
          }
        }
        if (!needs) { report[key] = 'clear'; return; }
        var sol = solveOffset(r, obstacles, bounds, GAP_PX);
        if (!sol) { report[key] = 'no-clear-spot'; return; }
        totalTries += sol.tries;
        if (sol.x || sol.y) {
          /* tasks/speed defaults carry a translateX(-50%-ish) base
             transform; compose instead of replacing it. */
          var base = '';
          if (key === 'tasks') base = 'translateX(-50%) ';
          else if (key === 'speed') {
            base = (rr.height > rr.width && !hasClass(d.documentElement, 'dale-rot'))
              ? 'translateX(-50%) ' : 'translateX(calc(-100% - 24px)) ';
          }
          var rot = hasClass(d.documentElement, 'dale-rot');
          var dx = rot ? sol.y : sol.x, dy = rot ? -sol.x : sol.y;
          el.style.transform = base + 'translate(' + dx + 'px,' + dy + 'px)';
          if (el.dataset) el.dataset.md5hlSolver = '1';
          movedThisPass++; totalMoved++;
          report[key] = 'moved ' + sol.x + ',' + sol.y;
        } else report[key] = 'clear';
      });
      if (!movedThisPass) break;
    }
    E.solverMoves += totalMoved;
    E.lastSolve = { moved: totalMoved, passes: passes, tries: totalTries,
      report: report };
    return E.lastSolve;
  }
  function scheduleSolve() {
    if (E.solveTimer != null) return;
    E.solveTimer = setTimeout(function () {
      E.solveTimer = null;
      try { solve(); } catch (e) { err(e); }
    }, 60);
  }

  /* ---------- apply / reset / off / on ---------- */
  function apply() {
    if (!on()) return false;
    var d = doc();
    if (!d || !d.body) return false;
    if (!E.styleEl) {
      E.styleEl = d.createElement('style');
      E.styleEl.id = 'md5HudLayoutCss';
      E.styleEl.textContent = CSS;
      (d.head || d.body).appendChild(E.styleEl);
    }
    if (d.body.classList) d.body.classList.add('md5-hudlayout');
    refreshSavedMarks();
    scheduleSolve();
    return true;
  }
  function clearAllSolverTransforms() {
    UNIT_DEFS.forEach(function (def) { clearSolverTransform(unitEl(def)); });
  }
  function reset() {
    /* returns units to the NEW default zones: clear saved positions
       (Edit-HUD lane owns persist/undo when present), drop solver
       transforms + saved marks, re-assert default CSS, re-solve. */
    if (!on()) return false;
    clearAllSolverTransforms();
    var via = 'manual';
    try {
      var eh = root.__NRMd5EditHud;
      if (eh && eh.reset) { eh.reset(); via = '__NRMd5EditHud.reset'; }
    } catch (e) { err(e); }
    if (via === 'manual') {
      var m = posMap();
      if (m) KNOWN.forEach(function (k) { delete m[k]; });
      UNIT_DEFS.forEach(function (def) {
        var el = unitEl(def);
        if (!el) return;
        if (el.style) ['left', 'top', 'right', 'bottom', 'transform', 'width']
          .forEach(function (p) {
            try { el.style.removeProperty(p); } catch (e) {}
          });
        if (el.classList) el.classList.remove('lay-moved');
      });
      try {
        var st = store();
        if (st) st.setItem(EDIT_LAYOUT_KEY,
          JSON.stringify({ v: 1, pos: {}, updated: Date.now() }));
      } catch (e) { err(e); }
    }
    E.lastReset = via;
    apply();
    refreshSavedMarks();
    scheduleSolve();
    return true;
  }
  function off() {
    E.enabled = false;
    var d = doc();
    clearAllSolverTransforms();
    UNIT_DEFS.forEach(function (def) {
      var el = unitEl(def);
      if (el && el.classList) el.classList.remove('md5hl-saved');
    });
    if (E.styleEl && E.styleEl.parentNode) {
      E.styleEl.parentNode.removeChild(E.styleEl);
    }
    E.styleEl = null;
    if (d && d.body && d.body.classList) d.body.classList.remove('md5-hudlayout');
    if (E.timer != null) { clearInterval(E.timer); E.timer = null; }
    E.installed = false;
    return true;
  }
  function turnOn() {
    try {
      var s = store();
      if (s && s.getItem(KILL) === '0') return false;
    } catch (e) {}
    E.enabled = true;
    return install();
  }
  function install() {
    if (!on() || E.installed) return false;
    var d = doc();
    if (!d || !d.body) return false;
    E.installed = true;
    apply();
    /* cheap reconciliation tick: saved-marks follow Edit HUD drags /
       resets; solver re-checks only while the HUD is up. */
    E.timer = setInterval(function () {
      try {
        if (!on()) return;
        refreshSavedMarks();
        if (hasClass($('hud'), 'on') && !editing()) scheduleSolve();
      } catch (e) { err(e); }
    }, 800);
    try {
      root.addEventListener('resize', scheduleSolve);
      root.addEventListener('orientationchange', scheduleSolve);
    } catch (e) {}
    return true;
  }

  function state() {
    return { version: VERSION, enabled: on(), installed: E.installed,
      kill: KILL, units: KNOWN.slice(),
      zones: UNIT_DEFS.map(function (u) {
        return { key: u.key, zone: u.zone, buttons: !!u.buttons,
          movable: MOVABLE.indexOf(u.key) >= 0 };
      }),
      movable: MOVABLE.slice(), savedMarks: E.savedMarks,
      solverMoves: E.solverMoves, lastSolve: E.lastSolve,
      lastReset: E.lastReset, errors: E.errors, error: E.error,
      anchorLimits: ANCHOR_LIMITS };
  }

  /* ---------- self test (pure logic; no DOM needed) ---------- */
  function selfTest() {
    var checks = [];
    function ck(name, cond) { checks.push({ name: name, ok: !!cond }); }
    ck('kill-key', KILL === 'dale.md5HudLayoutEnabled.v1');
    ck('all-units-14', KNOWN.length === 14 &&
      ['topbar', 'tasks', 'minimap', 'tlcluster', 'feed', 'bars', 'speed',
       'phone', 'stick', 'fight', 'steer', 'pedals', 'talk', 'side']
        .every(function (k) { return KNOWN.indexOf(k) >= 0; }));
    ck('zones-named', defOf('tasks').zone === 'top-centre' &&
      defOf('tlcluster').zone === 'minimap-corner' &&
      defOf('bars').zone === 'bottom-right' &&
      defOf('fight').zone === 'controls-bottom-right' &&
      defOf('stick').zone === 'controls-bottom-left');
    ck('buttons-never-movable', MOVABLE.every(function (k) {
      return !defOf(k).buttons && k !== 'talk';
    }) && ANCHOR_LIMITS.buttonsMoved === 0);
    ck('css-saved-guard-everywhere', CSS.split('!important').length > 10 &&
      CSS.indexOf('#tasksPanel' + G) >= 0 &&
      CSS.indexOf('#hpDock' + G) >= 0 &&
      CSS.indexOf('#h24TL' + G) >= 0 &&
      CSS.indexOf('#sideFeed' + G) >= 0);
    ck('css-no-buttons-cluster-position',
      CSS.indexOf('#fightBtns') < 0 && CSS.indexOf('#steerBtns') < 0 &&
      CSS.indexOf('#pedals') < 0 && CSS.indexOf('#stick') < 0 &&
      CSS.indexOf('#nrRunBtn') < 0 && CSS.indexOf('#nrEnterSign2') < 0);
    ck('css-safe-area', CSS.indexOf('var(--sat') >= 0 &&
      CSS.indexOf('var(--sab') >= 0 && CSS.indexOf('var(--sal') >= 0 &&
      CSS.indexOf('var(--sar') >= 0);
    ck('css-stamina-bottom-right-above-controls',
      CSS.indexOf('bottom:calc(188px + var(--sab,0px))') >= 0 &&
      CSS.indexOf('right:calc(72px + var(--sar,0px))') >= 0);
    ck('css-tasks-top-centre',
      CSS.indexOf('top:calc(66px + var(--sat,0px))') >= 0 &&
      CSS.indexOf('translateX(-50%)') >= 0);
    ck('css-portrait-guarded-not-rot',
      CSS.indexOf('@media (orientation:portrait)') >= 0 &&
      CSS.indexOf('html:not(.dale-rot) body.md5-hudlayout #hud #tasksPanel') >= 0);
    ck('anchor-limits', ANCHOR_LIMITS.units === 14 &&
      ANCHOR_LIMITS.solverPasses === 3 &&
      ANCHOR_LIMITS.solverMaxTries === 400 && ANCHOR_LIMITS.gapPx === 4);
    /* default-zone model: no overlaps / out-of-safe at phone sizes */
    [[844, 390, null, 'onfoot'], [844, 390, null, 'driving'],
     [844, 390, null, 'parley'], [844, 390, null, 'drawer'],
     [740, 360, null, 'onfoot'], [740, 360, null, 'driving'],
     [844, 390, { l: 47, r: 47, b: 21 }, 'onfoot'],
     [844, 390, { l: 47, r: 47, b: 21 }, 'driving'],
     [390, 844, null, 'onfoot'], [390, 844, null, 'driving'],
     [390, 844, null, 'parley'], [390, 844, { t: 47, b: 34 }, 'onfoot']
    ].forEach(function (c) {
      var m = defaultRects(c[0], c[1], c[2], c[3]);
      var nonBtn = m.overlaps.filter(function (o) {
        return o.split(' x ').some(function (k) {
          var dd = defOf(k); return dd && !dd.buttons;
        });
      });
      ck('model-' + c[0] + 'x' + c[1] + '-' + c[3] +
         (c[2] ? '-notch' : '') + '-clear',
        nonBtn.length === 0 && m.outOfSafeArea.length === 0 &&
        (c[0] > c[1] ? m.overlaps.length === 0 : true));
    });
    var land = defaultRects(844, 390, null, 'onfoot');
    ck('model-stamina-bottom-right',
      land.rects.bars.x > 844 / 2 && land.rects.bars.y > 390 / 3 &&
      land.rects.bars.y + land.rects.bars.h <= land.rects.fight.y);
    ck('model-minimap-corner', land.rects.tlcluster.x <= 12 &&
      land.rects.tlcluster.y <= 12);
    ck('model-tasks-top-centre',
      Math.abs((land.rects.tasks.x + land.rects.tasks.w / 2) - 422) <= 1 &&
      land.rects.tasks.y < 100);
    /* solver pure scenarios */
    var bounds = { left: 6, top: 6, right: 838, bottom: 384 };
    var feedOnTasks = { x: 218, y: 158, w: 200, h: 100 };
    var tasksR = { x: 282, y: 66, w: 280, h: 118 };
    var stickR = { x: 12, y: 266, w: 112, h: 112 };
    var sol = solveOffset(feedOnTasks, [tasksR, stickR], bounds, GAP_PX);
    ck('solver-feed-off-tasks', !!sol && sol.tries < 400 &&
      !overlapsStrict({ x: feedOnTasks.x + sol.x, y: feedOnTasks.y + sol.y,
        w: 200, h: 100 }, tasksR));
    var sol2 = solveOffset({ x: -40, y: 380, w: 200, h: 46 }, [], bounds, GAP_PX);
    ck('solver-clamps-into-safe', !!sol2 &&
      -40 + sol2.x >= bounds.left && 380 + sol2.y + 46 <= bounds.bottom);
    var sol3 = solveOffset({ x: 10, y: 158, w: 200, h: 100 },
      [tasksR, stickR], bounds, GAP_PX);
    ck('solver-clear-stays', !!sol3 && sol3.x === 0 && sol3.y === 0);
    ck('hits-gap', hits({ x: 0, y: 0, w: 10, h: 10 },
      { x: 12, y: 0, w: 10, h: 10 }, 4) &&
      !hits({ x: 0, y: 0, w: 10, h: 10 }, { x: 12, y: 0, w: 10, h: 10 }, 0));
    var okAll = checks.every(function (c) { return c.ok; });
    return { ok: okAll, checks: checks,
      passed: checks.filter(function (c) { return c.ok; }).length,
      failed: checks.filter(function (c) { return !c.ok; }).length };
  }

  var api = { version: VERSION, isOn: on, state: state, census: census,
    solve: solve, apply: apply, reset: reset, off: off, on: turnOn,
    selfTest: selfTest, zones: function () { return state().zones; },
    defaults: function () { return defaultRects(844, 390, null, 'onfoot'); },
    defaultRects: defaultRects, hits: hits, solveOffset: solveOffset,
    css: function () { return CSS; }, install: install };
  root.__NRMd5HudLayout = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  /* install now if body exists, else on DOMContentLoaded; inert when
     killed. Never throws into the game. */
  try {
    var d0 = doc();
    if (d0 && d0.body) install();
    else if (d0 && d0.addEventListener) {
      d0.addEventListener('DOMContentLoaded', function () {
        try { install(); } catch (e) { err(e); }
      });
    }
  } catch (e) { err(e); }
})();

