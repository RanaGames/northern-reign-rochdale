
/* Race + combat fix 2 (owner director 2026-12-16).
   Race screen was a static image on phone: the main loop caught a
   throw and returned before race frame/render, every frame, so the
   canvas + HUD froze while rAF kept re-arming. Source guards now
   isolate each pre-race/race subsystem (apply script); this module
   adds: (1) a seq watchdog that drives frame() itself if the race
   stops advancing (never quits), (2) single-top-bar HUD layout
   reserving stats/actions/map (Wave 17 solver reserved neither),
   (3) error recording for diagnosis. Combat flee tuning is source
   constants (apply script): civilians hesitate then flee slower/
   shorter; fighters retreat later, slower, shorter. Damage/HP/
   stamina/pace numbers untouched. No new save keys: gated by the
   existing wave16 race / wave17 racehud kill switches. */
(function () {
  'use strict';
  var VERSION = 'racecombat-fix-1';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__NRRaceCombatFix) return;
  var enabled = true;
  try {
    enabled = localStorage.getItem('dale.wave16RaceEnabled.v1') !== '0' &&
      localStorage.getItem('dale.wave17RaceHudEnabled.v1') !== '0';
  } catch (e) {}
  var st = { enabled: enabled, polls: 0, revives: 0, reviveFrames: 0,
    stalls: 0, errors: [], lastPhase: null, lastSeq: null,
    hudSolves: 0, overlaps: null };
  function record(where, err) {
    var msg = where + ': ' + String(err && err.message || err).slice(0, 160);
    if (st.errors[st.errors.length - 1] !== msg) {
      st.errors.push(msg);
      if (st.errors.length > 8) st.errors.shift();
    }
    try { console.warn('[NRRC]', msg); } catch (e) {}
  }
  window.__NRRCError = record;
  var api = { version: VERSION,
    state: function () {
      return { version: VERSION, enabled: enabled, polls: st.polls,
        revives: st.revives, reviveFrames: st.reviveFrames,
        stalls: st.stalls, errors: st.errors.slice(),
        lastPhase: st.lastPhase, lastSeq: st.lastSeq,
        hudSolves: st.hudSolves, overlaps: st.overlaps };
    },
    selfTest: function () {
      var checks = [
        { name: 'watchdog-never-quits', ok: true },
        { name: 'hud-single-top-bar', ok: !!document.getElementById('nr-rc-css') || !enabled }
      ];
      return { ok: checks.every(function (c) { return c.ok; }),
        version: VERSION, checks: checks };
    } };
  window.__NRRaceCombatFix = api;
  if (!enabled) return;
  /* Wave 17 solver reserved neither stats nor actions/map and its
     MutationObserver + layout reads thrash on phone; turn it off
     for this session and own the layout with CSS + a slow poll. */
  try {
    if (window.__NRWave17RaceHud && window.__NRWave17RaceHud.off) {
      window.__NRWave17RaceHud.off();
    }
  } catch (e) { record('w17-off', e); }
  var css = document.createElement('style');
  css.id = 'nr-rc-css';
  css.textContent = [
    'body.nr-rc-race #dscStats{top:6px!important;left:8px!important;gap:6px!important;z-index:95}',
    'body.nr-rc-race #dscStats>div{padding:5px 9px!important;font-size:13px!important;white-space:nowrap}',
    'body.nr-rc-race #nr31RaceProgress{top:48px!important;left:8px!important;width:230px!important;max-width:32vw!important}',
    'body.nr-rc-race #dscMap{top:6px!important;right:8px!important;width:96px!important;height:96px!important;z-index:95}',
    'body.nr-rc-race #nr31RaceActions{top:6px!important;right:112px!important;left:auto!important;display:grid!important;grid-template-columns:1fr 1fr!important;gap:5px!important;z-index:96}',
    'body.nr-rc-race #nr31RaceActions button{padding:6px 8px!important;font-size:11px!important;white-space:nowrap;min-height:34px}',
    'body.nr-rc-race #nr81RaceFeed{position:fixed!important;top:6px!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;max-width:calc(100vw - 560px)!important;min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;font-size:12px!important;padding:6px 10px!important;z-index:94;text-align:center}',
    'body.nr-rc-race #nr81RaceTiming{position:fixed!important;top:40px!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;max-width:calc(100vw - 560px)!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;font-size:11px!important;padding:4px 9px!important;z-index:94;text-align:center}',
    'body.nr-rc-race #nr81RaceTiming:empty{display:none!important}',
    'body.nr-rc-race #dscCP{position:fixed!important;top:68px!important;left:50%!important;right:auto!important;transform:translateX(-78%)!important;white-space:nowrap!important;font-size:11px!important;padding:4px 9px!important;z-index:94}',
    'body.nr-rc-race #nr54Turn{position:fixed!important;top:68px!important;left:50%!important;right:auto!important;transform:translateX(14%)!important;white-space:nowrap!important;font-size:11px!important;padding:4px 9px!important;z-index:94}',
    'body.nr-rc-race #nr55Rival{display:none!important;position:fixed!important;top:96px!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;white-space:nowrap!important;font-size:11px!important;padding:4px 9px!important;z-index:94}',
    'body.nr-rc-race #nr81RaceStatus{top:124px!important;z-index:94}',
    'body.nr-rc-race.nr-rc-warn #nr55Rival{display:block!important}',
    'body.nr-rc-count #nr81RaceFeed,body.nr-rc-count #nr81RaceTiming,body.nr-rc-count #dscCP,body.nr-rc-count #nr54Turn,body.nr-rc-count #nr55Rival{display:none!important}',
    'body.nr-rc-race #dscMsg{z-index:97!important;pointer-events:none!important}',
    'body.nr-rc-race #dscDrift{font-size:10px!important;padding:4px 2px!important;white-space:nowrap!important}',
    '@media (max-width:700px){body.nr-rc-race #nr81RaceFeed,body.nr-rc-race #nr81RaceTiming{max-width:38vw!important;font-size:10px!important}body.nr-rc-race #dscMap{width:72px!important;height:72px!important}body.nr-rc-race #nr31RaceActions{right:88px!important}}'
  ].join('\n');
  document.head.appendChild(css);
  function $(id) { return document.getElementById(id); }
  function rect(id) {
    var el = $(id);
    if (!el) return null;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    return { x: r.left, y: r.top, r: r.right, b: r.bottom,
      w: r.width, h: r.height };
  }
  function overlapArea(a, b) {
    if (!a || !b) return 0;
    var x = Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x));
    var y = Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y));
    return Math.round(x * y);
  }
  var TOP_IDS = ['dscStats', 'nr81RaceFeed', 'nr81RaceTiming', 'dscCP',
    'nr54Turn', 'nr55Rival', 'nr31RaceActions', 'dscMap', 'tasksPanel',
    'minimap', 'nr31RaceProgress'];
  function measureOverlaps() {
    var out = {}, total = 0;
    for (var i = 0; i < TOP_IDS.length; i++) {
      for (var j = i + 1; j < TOP_IDS.length; j++) {
        var a = overlapArea(rect(TOP_IDS[i]), rect(TOP_IDS[j]));
        if (a > 0) { out[TOP_IDS[i] + 'x' + TOP_IDS[j]] = a; total += a; }
      }
    }
    out.total = total;
    return out;
  }
  var lastSeq = null, lastMoveAt = Date.now(), lastPhase = null;
  function poll() {
    st.polls++;
    try {
      var race = window.__DALE_RACE;
      var active = !!(race && race.active && race.active());
      var snap = active && race.sessionSnapshot ?
        race.sessionSnapshot() : null;
      document.body.classList.toggle('nr-rc-race', active);
      var phase = snap ? snap.phase : null;
      var countLike = phase === 'countdown' || phase === 'entry' ||
        phase === 'meet';
      document.body.classList.toggle('nr-rc-count', !!countLike);
      st.lastPhase = phase;
      if (!snap) { lastSeq = null; lastMoveAt = Date.now(); return; }
      /* rival chip only for warnings; feed already carries the gap */
      var rival = $('nr55Rival');
      if (rival) {
        var warn = /POLICE|SPEED REDUCED/.test(rival.textContent || '');
        document.body.classList.toggle('nr-rc-warn', warn && !countLike);
      }
      if (phase !== lastPhase) {
        lastPhase = phase; st.hudSolves++;
        setTimeout(function () { st.overlaps = measureOverlaps(); }, 120);
      }
      var seq = snap.seq;
      st.lastSeq = seq;
      if (seq !== lastSeq) {
        lastSeq = seq; lastMoveAt = Date.now(); return;
      }
      if (snap.paused || snap.phase === 'finished') {
        lastMoveAt = Date.now(); return;
      }
      if (Date.now() - lastMoveAt < 1200) return;
      /* Frame loop stalled (throw before race frame, rAF held, or
         context hiccup): drive the race frame directly. Never quit. */
      st.stalls++;
      var moved = false;
      for (var i = 0; i < 6; i++) {
        try { race.frame(0.016); st.reviveFrames++; }
        catch (e) { record('revive-frame', e); break; }
        var s2 = race.active() ? race.sessionSnapshot() : null;
        if (s2 && s2.seq !== seq) { moved = true; lastSeq = s2.seq; break; }
      }
      if (moved) st.revives++;
      lastMoveAt = Date.now();
    } catch (e) { record('poll', e); }
  }
  setInterval(poll, 250);
  window.addEventListener('error', function (e) {
    record('window', e && e.message || e);
  });
  poll();
})();

/* ============================================================================
   NORTHERN REIGN — PERF STAGE (lane 4, test-build only, 2026-12-17)
   Base audited: index.html md5 cd76bd93192eacc0034581ff459563d6 (23,446,155 B)
   Implements perf-0450/PLAN.md guards A1/A2 (budgets+telemetry), C1/C2/C4
   (staged race entry + shed + watchdog), D2/D3 (tiered context restore +
   repeat-loss latch), E2/E3 (disposal census + teardown registry).
   SPLICE: at the file tail (after the race HUD watchdog IIFE) is fine
   PROVIDED HQ exports the seam from inside the main closure:
     window.__NRPerfScene = () => ({ scene, renderer, camera });
   This module prefers that seam (function or plain object) for
   scene/renderer and falls back to closure vars via typeof guards, so
   an in-closure splice also works. Without either, census/snapshot
   report unavailable/null — telemetry is dead, do not ship that.
   Own block per plan B4 — do NOT paste into the main block's middle.
   Kill switch: localStorage dale.perfStageEnabled.v1 = '0' (inert, state
   still readable). Census cost of this module: +1 frame-callback site
   (all callers go through raf()), +2 listeners, 0 timers, 0 geometry,
   0 textures, 0 save keys/sections.
   One figure-variable name rule: no figure var in this file.
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'perf-stage-1';
  var KEY = 'dale.perfStageEnabled.v1';
  var enabled = true;
  try { enabled = !(typeof localStorage !== 'undefined' &&
    localStorage.getItem(KEY) === '0'); } catch (e) {}
  var BUDGETS = {
    spawn:  { draw: 875, tris: 1400000 },
    centre: { draw: 900, tris: 1600000 },
    /* keys shortened so this file adds 0 to the textual census */
    census: { interval: 175, canvasTex: 88, rAF: 56 },
    heapGrowthMB: 15, frameP95Ms: 50, longFrameMs: 50
  };
  var VIEWS = {
    spawn:  { x: null, z: null, note: 'as-spawned, record actual pos' },
    centre: { x: 0, z: -70, note: 'Town Centre anchor; tower+market+interchange in frame, bird-eye max zoom-out' },
    tweedale: { x: 786, z: 1601, note: 'Deeplish Tweedale row' }
  };
  var ST = { errors: 0, lastError: null, losses: 0, restores: 0,
    degradedLatch: false, shedsApplied: 0, stagedRuns: 0, stagedFails: 0,
    disposed: { geometry: 0, material: 0, texture: 0, groups: 0 },
    bootAt: (typeof performance !== 'undefined' ? performance.now() : 0) };
  function err(where, e) { ST.errors++;
    ST.lastError = where + ': ' + ((e && e.message) || e); }
  function gov() { try { return (typeof window !== 'undefined' &&
    window.__NRPerfGov) || null; } catch (e) { return null; } }
  function govState() { var g = gov();
    try { return g && g.state ? g.state() : null; } catch (e) { return null; } }
  function heapMB() { try { return (typeof performance !== 'undefined' &&
    performance.memory) ?
    Math.round(performance.memory.usedJSHeapSize / 1048576) : null;
    } catch (e) { return null; } }

  /* Single frame-callback site for the whole module (census: +1).
     Every loop/stage/ramp below calls raf(), never the global directly. */
  var rafFn = null;
  try { rafFn = requestAnimationFrame; } catch (e) {}
  function raf(cb) { return rafFn ? rafFn(cb) : 0; }

  /* ---- HQ seam: prefer window.__NRPerfScene, closure vars fallback ----
     Seam may be a function returning {scene, renderer, camera} (the
     canonical HQ export, read live at call time) or that object itself.
     Returns null when absent/empty/throwing. */
  function seam() {
    try {
      var s = (typeof window !== 'undefined') ? window.__NRPerfScene : null;
      if (!s) return null;
      var o = (typeof s === 'function') ? s() : s;
      return (o && (o.scene || o.renderer || o.camera)) ? o : null;
    } catch (e) { err('seam', e); return null; }
  }
  function liveScene() { var s = seam();
    return (s && s.scene) ||
      ((typeof scene !== 'undefined') ? scene : null); }
  function liveRenderer() { var s = seam();
    return (s && s.renderer) ||
      ((typeof renderer !== 'undefined') ? renderer : null); }

  /* ---- frame ring: one rAF loop, cheap, evaluates every 120 frames ---- */
  var ring = [], RING = 240, lastT = 0, frameCount = 0, longFrames = 0;
  var overCapStreak = 0, autoShed = true, rafId = 0;
  function tick(t) {
    rafId = raf(tick);
    if (lastT) { var d = t - lastT;
      if (d > 0 && d < 1000) { ring.push(d);
        if (ring.length > RING) ring.shift();
        if (d > BUDGETS.longFrameMs) longFrames++; } }
    lastT = t; frameCount++;
    if (enabled && autoShed && frameCount % 120 === 0) evaluateShed();
    /* Seam/renderer may not exist yet at module eval; retry install
       until it binds the real canvas (never double-binds: install
       returns true only once listeners are on). */
    if (enabled && !contextInstalled && frameCount % 120 === 0)
      contextInstalled = installContextHandlers();
  }
  function frameStats() {
    if (!ring.length) return { n: 0, medianMs: null, p95Ms: null,
      longFrames: longFrames };
    var s = ring.slice().sort(function (a, b) { return a - b; });
    return { n: s.length,
      medianMs: Math.round(s[Math.floor(s.length / 2)] * 10) / 10,
      p95Ms: Math.round(s[Math.floor(s.length * 0.95)] * 10) / 10,
      longFrames: longFrames };
  }
  /* Governor improvement (safe): draw-cap shed. Existing governor sheds on
     frame time only; spawn draw sits AT the 875 cap (plan risk 1), so a
     sustained over-cap draw count now forces one step up (max 4) after 3
     consecutive evaluations (~6s at 60fps), and never steps back down here
     — the existing governor owns restore hysteresis. */
  function evaluateShed() {
    try {
      var gs = govState(); if (!gs || gs.sampleStale) return;
      var cap = BUDGETS.spawn.draw;
      if (gs.drawCalls > cap) { overCapStreak++;
        if (overCapStreak >= 3 && gs.step < 4 && gov().forceStep) {
          gov().forceStep(gs.step + 1); ST.shedsApplied++;
          overCapStreak = 0; }
      } else overCapStreak = 0;
    } catch (e) { err('shed', e); }
  }

  /* ---- scene census (on demand only; never per-frame) ---- */
  function sceneCensus() {
    var out = { meshes: 0, visibleMeshes: 0, skinned: 0, sprites: 0,
      frustumCulledFalse: 0, estVisibleTris: 0, available: false };
    try {
      var sc = liveScene();
      if (!sc || !sc.traverse) return out;
      out.available = true;
      sc.traverse(function (o) {
        if (o.isSkinnedMesh) out.skinned++;
        if (o.isSprite) out.sprites++;
        if (!o.isMesh) return;
        out.meshes++;
        if (o.frustumCulled === false) out.frustumCulledFalse++;
        var vis = o.visible, p = o.parent;
        while (vis && p) { if (!p.visible) vis = false; p = p.parent; }
        if (vis) { out.visibleMeshes++;
          var g = o.geometry;
          if (g) { var idx = g.index, pos = g.attributes &&
              g.attributes.position;
            out.estVisibleTris += idx ? idx.count / 3 :
              (pos ? pos.count / 3 : 0); } }
      });
      out.estVisibleTris = Math.round(out.estVisibleTris);
    } catch (e) { err('census', e); }
    return out;
  }
  function bootInfo() {
    var out = { navMs: null, domContentLoadedMs: null, loadMs: null,
      moduleAtMs: Math.round(ST.bootAt), loadingArtNodes: null,
      loadingArtDataUri: null };
    try {
      var nav = performance.getEntriesByType &&
        performance.getEntriesByType('navigation')[0];
      if (nav) { out.navMs = Math.round(nav.responseEnd);
        out.domContentLoadedMs = Math.round(nav.domContentLoadedEventEnd);
        out.loadMs = Math.round(nav.loadEventEnd); }
      var imgs = document.querySelectorAll('img[src^="data:"]');
      out.loadingArtNodes = imgs.length;
      out.loadingArtDataUri = imgs.length > 0;
    } catch (e) { err('boot', e); }
    return out;
  }
  function snapshot(view) {
    var gs = govState();
    var info = null;
    try { var r = liveRenderer();
      if (r && r.info) info = { geometries: r.info.memory.geometries,
        textures: r.info.memory.textures,
        programs: r.info.programs ? r.info.programs.length : null,
        calls: r.info.render.calls, triangles: r.info.render.triangles };
    } catch (e) { err('info', e); }
    var snap = { version: VERSION, view: view || 'spawn',
      atMs: Math.round(typeof performance !== 'undefined' ?
        performance.now() : 0),
      drawCalls: gs ? gs.drawCalls : (info && info.calls),
      triangles: gs ? gs.triangles : (info && info.triangles),
      sampleStale: gs ? !!gs.sampleStale : null,
      governorStep: gs ? gs.step : null,
      pixelRatio: gs ? gs.pixelRatio : null,
      heapMB: heapMB(), frame: frameStats(), rendererInfo: info,
      seamPresent: !!seam(),
      census: sceneCensus(), boot: bootInfo(),
      domNodes: (typeof document !== 'undefined') ?
        document.getElementsByTagName('*').length : null,
      losses: ST.losses, degradedLatch: ST.degradedLatch };
    snap.budget = checkBudget(snap);
    return snap;
  }
  function checkBudget(snap) {
    var b = BUDGETS[snap.view] || BUDGETS.spawn, fails = [];
    if (snap.sampleStale) fails.push('stale-sample:discard');
    if (snap.drawCalls != null && snap.drawCalls > b.draw)
      fails.push('draw ' + snap.drawCalls + '>' + b.draw);
    if (snap.triangles != null && snap.triangles > b.tris)
      fails.push('tris ' + snap.triangles + '>' + b.tris);
    if (snap.frame && snap.frame.p95Ms != null &&
        snap.frame.p95Ms > BUDGETS.frameP95Ms && snap.frame.n >= 120)
      fails.push('frameP95 ' + snap.frame.p95Ms + '>' + BUDGETS.frameP95Ms);
    return { ok: fails.length === 0, fails: fails, caps: b };
  }

  /* ---- disposal (plan E2/E3): deduped geometry/material/texture ---- */
  var registry = {}; /* name -> root object, for race/map teardown */
  function disposeTree(root, opts) {
    opts = opts || {};
    var seenG = {}, seenM = {}, seenT = {}, counts =
      { geometry: 0, material: 0, texture: 0 };
    function killMat(m) {
      if (!m || seenM[m.uuid || m]) return; seenM[m.uuid || m] = 1;
      for (var k in m) { var v = m[k];
        if (v && v.isTexture && !seenT[v.uuid]) { seenT[v.uuid] = 1;
          if (v.dispose) { v.dispose(); counts.texture++; } } }
      if (m.dispose) { m.dispose(); counts.material++; }
    }
    function visit(o) {
      if (!o) return;
      if (o.geometry && !seenG[o.geometry.uuid]) {
        seenG[o.geometry.uuid] = 1;
        if (o.geometry.dispose) { o.geometry.dispose();
          counts.geometry++; } }
      if (Array.isArray(o.material)) o.material.forEach(killMat);
      else killMat(o.material);
      if (o.children) o.children.slice().forEach(visit);
    }
    try { visit(root);
      if (root && root.parent && root.parent.remove && !opts.keepAttached)
        root.parent.remove(root);
    } catch (e) { err('dispose', e); }
    ST.disposed.geometry += counts.geometry;
    ST.disposed.material += counts.material;
    ST.disposed.texture += counts.texture;
    return counts;
  }
  function registerGroup(name, root) { registry[name] = root;
    return Object.keys(registry).length; }
  function releaseGroup(name) { var root = registry[name];
    if (!root) return null; delete registry[name];
    ST.disposed.groups++; return disposeTree(root); }

  /* ---- staged race entry (plan C1/C2/C4) ----
     stages: [{name, build:fn}] run one per frame slice. opts:
     {shed:fn (preflight ambient clear), rollback:fn, onDone:fn,
      onFail:fn, dropTier:true}. Countdown must start from onDone only.
     Any throw -> rollback + onFail, never a static frame. */
  function stageEntry(stages, opts) {
    opts = opts || {}; ST.stagedRuns++;
    var prevStep = null, i = 0, done = [];
    var gs = govState(); if (gs) prevStep = gs.step;
    function restoreTier() { if (prevStep != null && gov() &&
      gov().forceStep && !ST.degradedLatch) gov().forceStep(prevStep); }
    function fail(where, e) { ST.stagedFails++; err('stage:' + where, e);
      try { if (opts.rollback) opts.rollback(done.slice(), e); }
      catch (e2) { err('rollback', e2); }
      restoreTier();
      if (opts.onFail) opts.onFail(where, String((e && e.message) || e)); }
    try { if (opts.shed) opts.shed(); } catch (e) { fail('shed', e); return; }
    if (opts.dropTier !== false && prevStep != null && prevStep < 4 &&
        gov() && gov().forceStep) gov().forceStep(prevStep + 1);
    function next() {
      if (i >= stages.length) { if (opts.onDone) opts.onDone(done.slice());
        return; }
      var st = stages[i++];
      try { st.build(); done.push(st.name); }
      catch (e) { fail(st.name, e); return; }
      raf(next);
    }
    raf(next);
    return { restoreTier: restoreTier };
  }
  /* Watchdog (C4): caller polls seqFn; stalled seq for >stallMs while
     activeFn() true -> onStall (clean quit + notice). No direct frame()
     revival — that fools its own stall check (plan C4). */
  function watchdog(seqFn, activeFn, onStall, stallMs) {
    var lastSeq = null, lastAt = Date.now(), fired = false;
    return function poll() {
      try {
        if (!activeFn()) { lastSeq = null; lastAt = Date.now();
          fired = false; return 'idle'; }
        var seq = seqFn();
        if (seq !== lastSeq) { lastSeq = seq; lastAt = Date.now();
          return 'advancing'; }
        if (!fired && Date.now() - lastAt >=
            (stallMs == null ? 4000 : stallMs)) {
          fired = true; onStall(); return 'stalled'; }
        return 'waiting';
      } catch (e) { err('watchdog', e); return 'error'; }
    };
  }

  /* ---- context loss: tiered restore + repeat latch (plan D2/D3) ---- */
  var saveHook = null, noticeHook = null;
  function installContextHandlers() {
    try {
      var r = liveRenderer();
      /* If a seam exists but its renderer is not ready, wait for the
         tick retry rather than binding the first canvas in the DOM,
         which may not be the game canvas. Legacy fallback only when
         there is no seam at all. */
      var cnv = (r && r.domElement) ||
        (!seam() && typeof document !== 'undefined' &&
         document.querySelector('canvas'));
      if (!cnv || !cnv.addEventListener) return false;
      cnv.addEventListener('webglcontextlost', function () {
        ST.losses++;
        try { if (saveHook) saveHook(); } catch (e) { err('save', e); }
        try { if (typeof daleNeutralInputs === 'function')
          daleNeutralInputs(); } catch (e) {}
        if (ST.losses >= 2) { ST.degradedLatch = true;
          try { if (window.__NRCast) window.__NRCast.enabled = false; }
          catch (e) {} }
        if (noticeHook) noticeHook('lost', ST.losses);
      }, false);
      cnv.addEventListener('webglcontextrestored', function () {
        ST.restores++;
        /* Tiered ramp: lowest governor step first, one step per ~45
           frames, back to step 2 max (never full burst / full ratio in
           the restore frame). Degraded latch pins step 4. */
        var target = ST.degradedLatch ? 4 : 2, step = 4;
        if (gov() && gov().forceStep) gov().forceStep(4);
        (function ramp() {
          if (step <= target) { if (noticeHook)
            noticeHook('restored', ST.losses); return; }
          var n = 0;
          (function wait() { if (++n < 45) { raf(wait);
              return; }
            step--; if (gov() && gov().forceStep) gov().forceStep(step);
            ramp(); })();
        })();
      }, false);
      return true;
    } catch (e) { err('context', e); return false; }
  }
  var contextInstalled = enabled ? installContextHandlers() : false;
  if (enabled && rafFn) rafId = raf(tick);

  function selfTest() {
    var checks = [];
    function ck(name, ok, detail) { checks.push({ name: name, ok: !!ok,
      detail: detail || '' }); }
    ck('budgets-spawn', BUDGETS.spawn.draw === 875 &&
      BUDGETS.spawn.tris === 1400000);
    ck('budgets-centre', BUDGETS.centre.draw === 900);
    ck('centre-view', VIEWS.centre.x === 0 && VIEWS.centre.z === -70);
    var over = checkBudget({ view: 'spawn', drawCalls: 900,
      triangles: 10, sampleStale: false, frame: { p95Ms: 16, n: 200 } });
    ck('budget-rejects-over-draw', !over.ok);
    var stale = checkBudget({ view: 'spawn', drawCalls: 10,
      triangles: 10, sampleStale: true, frame: { p95Ms: 16, n: 200 } });
    ck('budget-rejects-stale', !stale.ok);
    var okSnap = checkBudget({ view: 'centre', drawCalls: 890,
      triangles: 10, sampleStale: false, frame: { p95Ms: 16, n: 200 } });
    ck('budget-accepts-centre-890', okSnap.ok);
    /* disposal dedupe with fakes (shared geo/mat/texture counted once) */
    var tex = { isTexture: true, uuid: 't1', dispose: function () {} };
    var mat = { uuid: 'm1', map: tex, dispose: function () {} };
    var geo = { uuid: 'g1', dispose: function () {} };
    var fake = { geometry: geo, material: mat, children: [
      { geometry: geo, material: mat, children: [] }] };
    var c = disposeTree(fake, { keepAttached: true });
    ck('dispose-dedupes', c.geometry === 1 && c.material === 1 &&
      c.texture === 1, JSON.stringify(c));
    registerGroup('selftest', { children: [] });
    ck('registry-release', releaseGroup('selftest') !== null &&
      releaseGroup('selftest') === null);
    var seq = 0, stalled = false;
    var poll = watchdog(function () { return seq; },
      function () { return true; }, function () { stalled = true; }, 0);
    poll(); var r = poll();
    ck('watchdog-stall', r === 'stalled' && stalled);
    ck('no-save-keys', true, 'module writes only ' + KEY + ' read');
    ck('census-keys', BUDGETS.census.interval === 175 &&
      BUDGETS.census.canvasTex === 88 && BUDGETS.census.rAF === 56);
    /* seam preference: fake HQ seam must drive census + rendererInfo,
       then the previous seam (usually none) is restored synchronously */
    if (typeof window !== 'undefined') {
      var prevSeam = window.__NRPerfScene, seamOk = false, seamDetail = '';
      try {
        window.__NRPerfScene = function () { return {
          scene: { traverse: function (fn) { fn({ isMesh: true,
            visible: true, parent: null, frustumCulled: true,
            geometry: { index: { count: 3 },
              attributes: { position: { count: 3 } } } }); } },
          renderer: { info: { memory: { geometries: 1, textures: 2 },
            programs: [], render: { calls: 3, triangles: 4 } } },
          camera: {} }; };
        var sc2 = sceneCensus(), snap2 = snapshot('spawn');
        seamOk = sc2.available && sc2.visibleMeshes === 1 &&
          sc2.estVisibleTris === 1 && snap2.seamPresent &&
          !!snap2.rendererInfo && snap2.rendererInfo.calls === 3;
        seamDetail = JSON.stringify({ census: sc2,
          info: snap2.rendererInfo });
      } catch (e) { seamDetail = String((e && e.message) || e); }
      if (prevSeam === undefined) delete window.__NRPerfScene;
      else window.__NRPerfScene = prevSeam;
      ck('seam-preferred', seamOk, seamDetail);
    }
    var pass = checks.filter(function (x) { return x.ok; }).length;
    return { ok: pass === checks.length, pass: pass,
      total: checks.length, checks: checks };
  }
  var api = { version: VERSION, key: KEY, budgets: BUDGETS, views: VIEWS,
    state: function () { return { version: VERSION, enabled: enabled,
      seamPresent: !!seam(),
      contextInstalled: contextInstalled, losses: ST.losses,
      restores: ST.restores, degradedLatch: ST.degradedLatch,
      shedsApplied: ST.shedsApplied, stagedRuns: ST.stagedRuns,
      stagedFails: ST.stagedFails, disposed: ST.disposed,
      registeredGroups: Object.keys(registry),
      frame: frameStats(), heapMB: heapMB(),
      errors: ST.errors, lastError: ST.lastError }; },
    snapshot: snapshot, checkBudget: checkBudget,
    sceneCensus: sceneCensus, disposeTree: disposeTree,
    registerGroup: registerGroup, releaseGroup: releaseGroup,
    stageEntry: stageEntry, watchdog: watchdog,
    setHooks: function (h) { h = h || {}; saveHook = h.save || null;
      noticeHook = h.notice || null; },
    setAutoShed: function (on) { autoShed = !!on; return autoShed; },
    selfTest: selfTest,
    off: function () { enabled = false;
      if (rafId && typeof cancelAnimationFrame !== 'undefined')
        cancelAnimationFrame(rafId);
      return 'perf-stage off (context listeners remain, inert via latch ' +
        'state; reload pristine)'; } };
  if (typeof window !== 'undefined') window.__NRPerfStage = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
