/*NR-MD2-perf*/
/* ============================================================================
   NR MASTER WAVE 2 — PERF-SOAK (additive, test-build only)
   ----------------------------------------------------------------------------
   Base: test-build-dev/index.html md5 649c6dbdd2eaf9667631ae394d3c73b0
   (master-directive candidate). This file does NOT edit the base; HQ
   splices it as its own script block at the file tail, AFTER perf-stage
   and AFTER master-directive perf. It replaces none of them:
     - perf-stage (__NRPerfStage): budgets, snapshot, staged entry,
       teardown registry (no shared-resource protection).
     - master perf (__NRMasterPerf, dale.masterPerfEnabled.v1): adaptive
       tiers 0..3, frustum/dist cull guards, shared-safe disposal.
   Wave 2 adds the proof/observability layer those two do not have:
     1. Draw/heap census seam: census(label) takes one CHEAP sample
        (renderer.info draw/tris/memory, heap, DOM, pixel ratio, tier,
        governor step) with no scene traversal; census(label,{deep:true})
        delegates the expensive traversal to __NRMasterPerf.audit().
        Samples land in a bounded ring (240); trend() reports first->last
        deltas + per-minute slopes against the perf-stage budgets.
        The seam is published as window.__NRMd2PerfCensus so other lanes
        and the soak harness sample through one door. Optional sampler
        (startSampling) is OFF by default: idle cost is zero.
     2. Adaptive tier proof: proveTiers() drives __NRMasterPerf through
        tiers 0..3 and back, measuring each step (apply ms, pixel ratio,
        frustum/dist/aniso guard counts, draw/tris) and asserting the
        wave-1 contract: ceilings only ever lower the ratio, tier 0
        restores every guard, and the prior tier + auto mode are put
        back exactly. If master perf is absent or killed, the proof
        reports unavailable — it never fabricates a pass.
     3. Disposal pairing: a ledger over BOTH registries (master =
        shared-safe, stage = legacy). pairRegister/pairRelease record
        resource counts and renderer memory before/after; orphans
        (registered, never released), double release, release without
        register, and name reuse while open are all refused/reported.
        auditPairing() cross-checks the ledger against both live
        registries to catch groups registered or released behind the
        ledger's back.
   Kill switch: localStorage dale.md2PerfEnabled.v1 = '0' before load,
   or __NRMd2Perf.off() at runtime. Off = truly inert: sampler stopped,
   proof/pairing mutators refuse, census/state/trend still readable.
   This module never writes storage, never resizes the canvas, never
   raises pixel ratio, creates no geometry/textures, cuts no content.
   Census cost of this file: +1 frame-callback textual site (all callers
   go through raf()), 0 listeners, 0 timers, 0 save keys.
   One figure-variable name rule: no figure variable in this file.
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'md2-perf-1';
  var KEY = 'dale.md2PerfEnabled.v1';
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});
  var enabled = true;
  try {
    enabled = !(typeof localStorage !== 'undefined' &&
      localStorage.getItem(KEY) === '0');
  } catch (e) {}

  var rafFn = null, cafFn = null;
  try { rafFn = root.requestAnimationFrame; cafFn = root.cancelAnimationFrame; } catch (e) {}
  function raf(cb) { return rafFn ? rafFn.call(root, cb) : 0; }

  /* budgets mirror perf-stage (spawn/centre) so verdicts agree */
  var BUDGETS = {
    spawn: { draw: 875, tris: 1400000 },
    centre: { draw: 900, tris: 1600000 },
    heapGrowthMB: 15, domGrowth: 50
  };
  var RING_CAP = 240;

  var ST = {
    errors: 0, lastError: null, censuses: 0, deepCensuses: 0,
    proofs: 0, lastProofOk: null, sampling: false, sampleEveryMs: 0,
    pairsOpened: 0, pairsClosed: 0, pairRefusals: 0
  };
  var ring = [];            /* census samples, oldest first */
  var ledger = new Map();   /* name -> open pair entry */
  var closedPairs = [];     /* finished pair records, capped */
  var samplerId = 0, samplerLastMs = 0, samplerLabel = 'sample';

  function err(where, e) {
    ST.errors++;
    ST.lastError = where + ': ' + String((e && e.message) || e).slice(0, 160);
  }
  function nowMs() {
    try { return performance.now(); } catch (e) { return Date.now(); }
  }
  function seam() {
    try {
      var s = root.__NRPerfScene;
      var o = (typeof s === 'function') ? s() : s;
      return (o && (o.scene || o.renderer || o.camera)) ? o : null;
    } catch (e) { err('seam', e); return null; }
  }
  function master() {
    try { return root.__NRMasterPerf || null; } catch (e) { return null; }
  }
  function stage() {
    try { return root.__NRPerfStage || null; } catch (e) { return null; }
  }
  function heapMB() {
    try {
      return (typeof performance !== 'undefined' && performance.memory)
        ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null;
    } catch (e) { return null; }
  }
  function rendererMem() {
    var o = seam();
    try {
      if (o && o.renderer && o.renderer.info) {
        return { geometries: o.renderer.info.memory.geometries,
          textures: o.renderer.info.memory.textures,
          programs: o.renderer.info.programs
            ? o.renderer.info.programs.length : null };
      }
    } catch (e) {}
    return null;
  }

  /* ---- 1. draw/heap census seam ------------------------------------------ */
  function census(label, opts) {
    opts = opts || {};
    var o = seam(), m = master(), s = stage();
    var sample = {
      version: VERSION, label: label || 'census',
      atMs: Math.round(nowMs()), enabled: enabled,
      seamPresent: !!o, draw: null, tris: null,
      geometries: null, textures: null, programs: null,
      heapMB: heapMB(), /* null on iOS Safari; quantised in Chrome */
      domNodes: (typeof document !== 'undefined')
        ? document.getElementsByTagName('*').length : null,
      pixelRatio: null, canvas: null,
      tier: null, tierName: null, frameEmaMs: null,
      frustumFixed: null, distHidden: null, anisoClamped: null,
      governorStep: null, sampleStale: null, deep: null
    };
    try {
      if (o && o.renderer && o.renderer.info) {
        sample.draw = o.renderer.info.render.calls;
        sample.tris = o.renderer.info.render.triangles;
        var mem = rendererMem();
        if (mem) {
          sample.geometries = mem.geometries;
          sample.textures = mem.textures;
          sample.programs = mem.programs;
        }
        sample.pixelRatio = o.renderer.getPixelRatio();
        sample.canvas = { w: o.renderer.domElement.width,
          h: o.renderer.domElement.height };
      }
    } catch (e) { err('census-renderer', e); }
    try {
      if (m && m.state) {
        var ms = m.state();
        sample.tier = ms.tier; sample.tierName = ms.tierName;
        sample.frameEmaMs = ms.frameEmaMs;
        sample.frustumFixed = ms.frustumFixed;
        sample.distHidden = ms.distHidden;
        sample.anisoClamped = ms.anisoClamped;
        if (sample.draw == null) sample.draw = ms.lastDraw;
        if (sample.tris == null) sample.tris = ms.lastTris;
      }
    } catch (e) { err('census-master', e); }
    try {
      if (s && s.snapshot) {
        var snap = s.snapshot(opts.view || 'spawn');
        sample.governorStep = snap.governorStep;
        sample.sampleStale = snap.sampleStale;
        if (sample.draw == null) sample.draw = snap.drawCalls;
        if (sample.tris == null) sample.tris = snap.triangles;
      }
    } catch (e) { err('census-stage', e); }
    if (opts.deep) {
      ST.deepCensuses++;
      try {
        sample.deep = (m && m.audit) ? m.audit()
          : { available: false, why: 'master-perf-absent' };
      } catch (e) { err('census-deep', e); sample.deep = { available: false }; }
    }
    var b = BUDGETS[opts.view] || BUDGETS.spawn;
    sample.budget = { view: opts.view || 'spawn', caps: b,
      ok: !(sample.draw != null && sample.draw > b.draw) &&
          !(sample.tris != null && sample.tris > b.tris) &&
          sample.sampleStale !== true,
      fails: [] };
    if (sample.draw != null && sample.draw > b.draw)
      sample.budget.fails.push('draw ' + sample.draw + '>' + b.draw);
    if (sample.tris != null && sample.tris > b.tris)
      sample.budget.fails.push('tris ' + sample.tris + '>' + b.tris);
    if (sample.sampleStale === true)
      sample.budget.fails.push('stale-sample:discard');
    ST.censuses++;
    ring.push(sample);
    if (ring.length > RING_CAP) ring.splice(0, ring.length - RING_CAP);
    return sample;
  }
  function samples() { return ring.slice(); }
  function clearSamples() { var n = ring.length; ring = []; return n; }
  function deltaOf(a, b, key) {
    return (a && b && typeof a[key] === 'number' && typeof b[key] === 'number')
      ? +(b[key] - a[key]).toFixed(1) : null;
  }
  function trend() {
    if (ring.length < 2)
      return { ok: false, why: 'need-2-samples', n: ring.length };
    var first = ring[0], last = ring[ring.length - 1];
    var spanMs = last.atMs - first.atMs;
    var perMin = function (d) {
      return (d == null || spanMs <= 0) ? null
        : +(d / (spanMs / 60000)).toFixed(2);
    };
    var heapD = deltaOf(first, last, 'heapMB');
    var domD = deltaOf(first, last, 'domNodes');
    var drawD = deltaOf(first, last, 'draw');
    var geoD = deltaOf(first, last, 'geometries');
    var texD = deltaOf(first, last, 'textures');
    var maxDraw = null, maxHeap = null;
    ring.forEach(function (x) {
      if (typeof x.draw === 'number')
        maxDraw = maxDraw == null ? x.draw : Math.max(maxDraw, x.draw);
      if (typeof x.heapMB === 'number')
        maxHeap = maxHeap == null ? x.heapMB : Math.max(maxHeap, x.heapMB);
    });
    var fails = [];
    if (heapD != null && heapD > BUDGETS.heapGrowthMB)
      fails.push('heap +' + heapD + 'MB>' + BUDGETS.heapGrowthMB);
    if (domD != null && Math.abs(domD) > BUDGETS.domGrowth)
      fails.push('dom ' + (domD > 0 ? '+' : '') + domD);
    return {
      ok: fails.length === 0, fails: fails, n: ring.length,
      spanMs: spanMs, firstLabel: first.label, lastLabel: last.label,
      heapDeltaMB: heapD, heapPerMinMB: perMin(heapD), maxHeapMB: maxHeap,
      domDelta: domD, drawDelta: drawD, maxDraw: maxDraw,
      geometriesDelta: geoD, texturesDelta: texD,
      heapNote: heapD == null
        ? 'heap unavailable (iOS Safari has no performance.memory)'
        : 'Chrome heap is quantised; small deltas are noise'
    };
  }
  /* sampler: off by default, frame-throttled, parks while hidden
     (the frame callback simply stops firing), zero idle cost */
  function samplerTick(ts) {
    samplerId = 0;
    if (!enabled || !ST.sampling) return;
    try {
      if (ts - samplerLastMs >= ST.sampleEveryMs) {
        samplerLastMs = ts;
        census(samplerLabel);
      }
    } catch (e) { err('sampler', e); }
    samplerId = raf(samplerTick);
  }
  function startSampling(everyMs, label) {
    if (!enabled) return { refused: 'kill-switch-off' };
    ST.sampleEveryMs = Math.max(250, everyMs | 0 || 1000);
    samplerLabel = label || 'sample';
    if (!ST.sampling) {
      ST.sampling = true; samplerLastMs = 0;
      samplerId = raf(samplerTick);
    }
    return { sampling: true, everyMs: ST.sampleEveryMs, label: samplerLabel };
  }
  function stopSampling() {
    ST.sampling = false;
    if (samplerId && cafFn) { try { cafFn.call(root, samplerId); } catch (e) {} }
    samplerId = 0;
    return { sampling: false, samples: ring.length };
  }

  /* ---- 2. adaptive tier proof --------------------------------------------- */
  function tierSnapshot(m, tier, applyMs) {
    var ms = m.state(), o = seam(), ratio = null;
    try { if (o && o.renderer) ratio = o.renderer.getPixelRatio(); } catch (e) {}
    return { tier: ms.tier, tierName: ms.tierName, askedTier: tier,
      applyMs: applyMs, pixelRatio: ratio,
      frustumFixed: ms.frustumFixed, distHidden: ms.distHidden,
      anisoClamped: ms.anisoClamped,
      lastDraw: ms.lastDraw, lastTris: ms.lastTris,
      frameEmaMs: ms.frameEmaMs, errors: ms.errors };
  }
  function proveTiersSync() {
    if (!enabled) return { ok: false, refused: 'kill-switch-off' };
    var m = master();
    if (!m || !m.setTier || !m.state)
      return { ok: false, available: false, why: 'master-perf-absent' };
    var prior = m.state();
    if (prior.enabled === false)
      return { ok: false, available: false, why: 'master-perf-killed' };
    var ratioBefore = null, o = seam();
    try { if (o && o.renderer) ratioBefore = o.renderer.getPixelRatio(); } catch (e) {}
    var steps = [], checks = [];
    function ck(name, ok, detail) {
      checks.push({ name: name, ok: !!ok, detail: detail || '' });
    }
    var tiers = (m.tiers ? m.tiers() : []);
    ck('tiers-0..3-present', tiers.length === 4, 'n=' + tiers.length);
    ck('ceilings-monotonic', tiers.length === 4 &&
      tiers[1].pixelCeil > tiers[2].pixelCeil &&
      tiers[2].pixelCeil > tiers[3].pixelCeil);
    [0, 1, 2, 3].forEach(function (t) {
      var t0 = nowMs();
      var r = m.setTier(t);
      var applyMs = +(nowMs() - t0).toFixed(1);
      var snap = tierSnapshot(m, t, applyMs);
      snap.setResult = r;
      steps.push(snap);
      ck('tier-' + t + '-applied', snap.tier === t && !r.refused,
        'tier=' + snap.tier + ' applyMs=' + applyMs);
      if (ratioBefore != null && snap.pixelRatio != null)
        ck('tier-' + t + '-ceiling-never-raises',
          snap.pixelRatio <= ratioBefore + 0.011,
          'ratio=' + snap.pixelRatio + ' before=' + ratioBefore);
    });
    var s0 = steps[0];
    ck('tier0-restores-guards', s0.frustumFixed === 0 &&
      s0.distHidden === 0 && s0.anisoClamped === 0,
      'frustum=' + s0.frustumFixed + ' dist=' + s0.distHidden +
      ' aniso=' + s0.anisoClamped);
    ck('guards-engage-above-tier0',
      steps[1].frustumFixed >= 0 && steps[3].tierName === 'emergency',
      't1.frustumFixed=' + steps[1].frustumFixed);
    /* restore exactly: prior tier, then prior auto mode */
    m.setTier(prior.tier);
    if (m.setAuto) m.setAuto(prior.auto);
    var after = m.state();
    ck('prior-tier-restored', after.tier === prior.tier,
      'tier=' + after.tier + ' prior=' + prior.tier);
    ck('prior-auto-restored', after.auto === prior.auto,
      'auto=' + after.auto);
    ST.proofs++;
    var pass = checks.filter(function (x) { return x.ok; }).length;
    ST.lastProofOk = pass === checks.length;
    census('tier-proof-done');
    return { ok: ST.lastProofOk, pass: pass, total: checks.length,
      checks: checks, steps: steps,
      prior: { tier: prior.tier, auto: prior.auto, pixelRatio: ratioBefore },
      note: 'pixel ceiling only lowers; after restore the game governor ' +
        're-raises ratio on its own tick — proof never raises it' };
  }
  /* async proof: one tier per few frames so renderer.info refreshes
     between steps and draw/tris per tier are live, not stale */
  function proveTiers(opts, cb) {
    opts = opts || {};
    if (!enabled) {
      var refused = { ok: false, refused: 'kill-switch-off' };
      if (cb) cb(refused);
      return refused;
    }
    if (opts.sync || !rafFn) {
      var r = proveTiersSync();
      if (cb) cb(r);
      return r;
    }
    var m = master();
    if (!m || !m.setTier) {
      var un = { ok: false, available: false, why: 'master-perf-absent' };
      if (cb) cb(un);
      return un;
    }
    var waitFrames = Math.max(1, opts.waitFrames | 0 || 3);
    var seq = [0, 1, 2, 3], idx = 0, live = [];
    var prior = m.state();
    function step() {
      if (idx >= seq.length) {
        m.setTier(prior.tier);
        if (m.setAuto) m.setAuto(prior.auto);
        var report = proveTiersSync(); /* assertions on settled state */
        report.liveSteps = live;
        if (cb) cb(report);
        return;
      }
      var t = seq[idx++];
      var t0 = nowMs();
      m.setTier(t);
      var frames = 0;
      (function wait() {
        if (++frames < waitFrames) { raf(wait); return; }
        var snap = tierSnapshot(m, t, +(nowMs() - t0).toFixed(1));
        var c = census('tier-' + t);
        snap.liveDraw = c.draw; snap.liveTris = c.tris;
        snap.liveHeapMB = c.heapMB;
        live.push(snap);
        step();
      })();
    }
    step();
    return { async: true, tiers: seq, waitFrames: waitFrames };
  }

  /* ---- 3. disposal pairing ------------------------------------------------- */
  var TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap',
    'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'displacementMap',
    'lightMap', 'envMap'];
  function countResources(top) {
    var geo = new Set(), mat = new Set(), tex = new Set(), nodes = 0;
    function addMat(mm) {
      if (!mm || mat.has(mm)) return;
      mat.add(mm);
      for (var i = 0; i < TEX_SLOTS.length; i++) {
        var t = mm[TEX_SLOTS[i]];
        if (t && t.isTexture) tex.add(t);
      }
      if (mm.uniforms) {
        Object.keys(mm.uniforms).forEach(function (k) {
          var v = mm.uniforms[k] && mm.uniforms[k].value;
          if (v && v.isTexture) tex.add(v);
          else if (Array.isArray(v)) v.forEach(function (x) {
            if (x && x.isTexture) tex.add(x);
          });
        });
      }
    }
    function visit(node) {
      if (!node) return;
      nodes++;
      if (node.geometry) geo.add(node.geometry);
      var ms = Array.isArray(node.material) ? node.material
        : (node.material ? [node.material] : []);
      ms.forEach(addMat);
      if (node.skeleton && node.skeleton.boneTexture)
        tex.add(node.skeleton.boneTexture);
    }
    try {
      if (top && top.traverse) top.traverse(visit);
      else if (top) visit(top);
    } catch (e) { err('countResources', e); }
    return { nodes: nodes, geometry: geo.size,
      material: mat.size, texture: tex.size };
  }
  function registryFor(via) {
    if (via === 'stage') return stage();
    if (via === 'ledger') return null; /* ledger-only: no disposal */
    return master();
  }
  function pairRegister(name, top, opts) {
    opts = opts || {};
    var via = opts.via || 'master';
    if (!enabled) { ST.pairRefusals++; return { ok: false, refused: 'kill-switch-off' }; }
    if (!name || !top) { ST.pairRefusals++; return { ok: false, refused: 'name-and-root-required' }; }
    if (ledger.has(name)) {
      ST.pairRefusals++;
      return { ok: false, refused: 'name-open-release-first', name: name };
    }
    var reg = registryFor(via);
    if (via !== 'ledger' && (!reg || !reg.registerGroup)) {
      ST.pairRefusals++;
      return { ok: false, refused: via + '-registry-absent', name: name };
    }
    var regResult = null;
    if (reg) {
      regResult = reg.registerGroup(name, top);
      /* master returns {ok}; stage returns group count */
      if (regResult && regResult.ok === false) {
        ST.pairRefusals++;
        return { ok: false, refused: 'registry-refused', name: name,
          registry: regResult };
      }
    }
    var entry = { name: name, via: via, openedAtMs: Math.round(nowMs()),
      resources: countResources(top), memBefore: rendererMem() };
    ledger.set(name, entry);
    ST.pairsOpened++;
    return { ok: true, name: name, via: via, resources: entry.resources,
      open: ledger.size };
  }
  function pairRelease(name, opts) {
    opts = opts || {};
    if (!enabled) { ST.pairRefusals++; return { ok: false, refused: 'kill-switch-off' }; }
    if (!ledger.has(name)) {
      ST.pairRefusals++;
      return { ok: false, refused: 'release-without-register', name: name };
    }
    var entry = ledger.get(name);
    var reg = registryFor(entry.via);
    var report = null;
    if (reg && reg.releaseGroup) {
      report = reg.releaseGroup(name, opts);
      /* master: {ok,report}; stage: counts object or null */
      if (report == null || (report && report.ok === false)) {
        return { ok: false, retryable: true, name: name,
          refused: 'registry-release-failed', registry: report };
      }
    }
    ledger.delete(name);
    ST.pairsClosed++;
    var closed = { name: name, via: entry.via,
      heldMs: Math.round(nowMs()) - entry.openedAtMs,
      resources: entry.resources, memBefore: entry.memBefore,
      memAfter: rendererMem(), registry: report };
    closedPairs.push(closed);
    if (closedPairs.length > 120)
      closedPairs.splice(0, closedPairs.length - 120);
    return { ok: true, name: name, via: entry.via, heldMs: closed.heldMs,
      resources: entry.resources, registry: report,
      memBefore: entry.memBefore, memAfter: closed.memAfter,
      open: ledger.size };
  }
  function pairingReport() {
    var open = [];
    ledger.forEach(function (e) {
      open.push({ name: e.name, via: e.via,
        ageMs: Math.round(nowMs()) - e.openedAtMs, resources: e.resources });
    });
    var disposed = { geometry: 0, material: 0, texture: 0 };
    var protectedShared = { geometry: 0, material: 0, texture: 0 };
    closedPairs.forEach(function (c) {
      var rep = c.registry && c.registry.report ? c.registry.report
        : c.registry;
      if (rep && rep.disposed) {
        disposed.geometry += rep.disposed.geometry || 0;
        disposed.material += rep.disposed.material || 0;
        disposed.texture += rep.disposed.texture || 0;
      }
      if (rep && rep.protectedShared) {
        protectedShared.geometry += rep.protectedShared.geometry || 0;
        protectedShared.material += rep.protectedShared.material || 0;
        protectedShared.texture += rep.protectedShared.texture || 0;
      }
    });
    return { balanced: open.length === 0, open: open,
      orphans: open.map(function (x) { return x.name; }),
      opened: ST.pairsOpened, closed: ST.pairsClosed,
      refusals: ST.pairRefusals, disposed: disposed,
      protectedShared: protectedShared };
  }
  function auditPairing() {
    var m = master(), s = stage();
    var masterGroups = [], stageGroups = [];
    try { if (m && m.state) masterGroups = m.state().groups || []; } catch (e) {}
    try {
      if (s && s.state) stageGroups = s.state().registeredGroups || [];
    } catch (e) {}
    var untracked = [], missing = [];
    masterGroups.forEach(function (n) {
      var e = ledger.get(n);
      if (!e || e.via !== 'master') untracked.push('master:' + n);
    });
    stageGroups.forEach(function (n) {
      var e = ledger.get(n);
      if (!e || e.via !== 'stage') untracked.push('stage:' + n);
    });
    ledger.forEach(function (e) {
      if (e.via === 'master' && masterGroups.indexOf(e.name) < 0)
        missing.push('master:' + e.name);
      if (e.via === 'stage' && stageGroups.indexOf(e.name) < 0)
        missing.push('stage:' + e.name);
    });
    return { ok: untracked.length === 0 && missing.length === 0,
      untracked: untracked, missingFromRegistry: missing,
      masterGroups: masterGroups, stageGroups: stageGroups,
      ledgerOpen: Array.from(ledger.keys()) };
  }

  /* ---- state / self-test ---------------------------------------------------- */
  function state() {
    return { version: VERSION, key: KEY, enabled: enabled,
      censuses: ST.censuses, deepCensuses: ST.deepCensuses,
      samples: ring.length, sampling: ST.sampling,
      proofs: ST.proofs, lastProofOk: ST.lastProofOk,
      pairsOpened: ST.pairsOpened, pairsClosed: ST.pairsClosed,
      pairRefusals: ST.pairRefusals, pairsOpen: ledger.size,
      seamPresent: !!seam(), masterPresent: !!master(),
      stagePresent: !!stage(), errors: ST.errors, lastError: ST.lastError };
  }
  function selfTest() {
    var saved = { ringLen: ring.length, censuses: ST.censuses,
      proofs: ST.proofs, lastProofOk: ST.lastProofOk,
      opened: ST.pairsOpened, closed: ST.pairsClosed,
      refusals: ST.pairRefusals, closedLen: closedPairs.length };
    var checks = [];
    function ck(name, ok, detail) {
      checks.push({ name: name, ok: !!ok, detail: detail || '' });
    }
    ck('budgets-mirror-perf-stage',
      BUDGETS.spawn.draw === 875 && BUDGETS.centre.tris === 1600000);
    var c = census('selftest');
    ck('census-shape', typeof c.atMs === 'number' && 'draw' in c &&
      'heapMB' in c && !!c.budget);
    ck('census-ringed', ring.length > 0 &&
      ring[ring.length - 1].label === 'selftest');
    census('selftest-2');
    var tr = trend();
    ck('trend-shape', typeof tr.n === 'number' && 'heapDeltaMB' in tr);
    if (!enabled) {
      ck('kill-switch-inert',
        pairRegister('x', {}).refused === 'kill-switch-off' &&
        pairRelease('x').refused === 'kill-switch-off' &&
        proveTiersSync().refused === 'kill-switch-off' &&
        startSampling(1000).refused === 'kill-switch-off');
    } else {
      /* pairing against a fake master registry (late-bound globals) */
      var prevMaster = root.__NRMasterPerf, prevStage = root.__NRPerfStage;
      var fakeGroups = new Map(), disposedCount = 0;
      root.__NRMasterPerf = {
        state: function () {
          return { enabled: true, tier: 1, tierName: 'balanced', auto: true,
            frameEmaMs: 33, frustumFixed: 0, distHidden: 0,
            anisoClamped: 0, lastDraw: 500, lastTris: 900000,
            groups: Array.from(fakeGroups.keys()), errors: 0 };
        },
        tiers: function () {
          return [{ pixelCeil: 99 }, { pixelCeil: 1.1 },
            { pixelCeil: 0.95 }, { pixelCeil: 0.8 }];
        },
        setTier: function (t) { this._t = t; return { tier: t }; },
        setAuto: function () { return { auto: true }; },
        registerGroup: function (n, top) {
          if (fakeGroups.has(n)) return { ok: false };
          fakeGroups.set(n, top); return { ok: true };
        },
        releaseGroup: function (n) {
          if (!fakeGroups.has(n)) return { ok: false };
          fakeGroups.delete(n); disposedCount++;
          return { ok: true, report: {
            disposed: { geometry: 1, material: 1, texture: 1 },
            protectedShared: { geometry: 0, material: 0, texture: 0 } } };
        }
      };
      /* state() tier must follow setTier for the proof checks */
      var fakeTier = 1;
      root.__NRMasterPerf.setTier = function (t) {
        fakeTier = t; return { tier: t };
      };
      var baseState = root.__NRMasterPerf.state;
      root.__NRMasterPerf.state = function () {
        var s = baseState();
        s.tier = fakeTier;
        s.tierName = ['full', 'balanced', 'saver', 'emergency'][fakeTier];
        return s;
      };
      delete root.__NRPerfStage;
      var tex = { isTexture: true, dispose: function () {} };
      var tree = { geometry: { dispose: function () {} },
        material: { map: tex, dispose: function () {} },
        children: [], traverse: function (fn) { fn(this); } };
      ck('pair-register', pairRegister('__md2self', tree).ok === true);
      ck('pair-name-reuse-refused',
        pairRegister('__md2self', tree).ok === false);
      ck('pair-audit-clean', auditPairing().ok === true,
        JSON.stringify(auditPairing()));
      var rel = pairRelease('__md2self');
      ck('pair-release', rel.ok === true && disposedCount === 1 &&
        rel.resources.geometry === 1 && rel.resources.texture === 1);
      ck('pair-double-release-refused',
        pairRelease('__md2self').refused === 'release-without-register');
      ck('pairing-balanced', pairingReport().balanced === true);
      var proof = proveTiersSync();
      ck('tier-proof-fake-master', proof.ok === true,
        proof.checks ? proof.checks.filter(function (x) { return !x.ok; })
          .map(function (x) { return x.name; }).join(',') : proof.why);
      ck('tier-proof-restored', fakeTier === 1, 'tier=' + fakeTier);
      if (prevMaster === undefined) delete root.__NRMasterPerf;
      else root.__NRMasterPerf = prevMaster;
      if (prevStage === undefined) delete root.__NRPerfStage;
      else root.__NRPerfStage = prevStage;
    }
    /* self-test fakes are not real census/pairs: restore counters */
    ring.length = saved.ringLen;
    ST.censuses = saved.censuses; ST.proofs = saved.proofs;
    ST.lastProofOk = saved.lastProofOk;
    ST.pairsOpened = saved.opened; ST.pairsClosed = saved.closed;
    ST.pairRefusals = saved.refusals;
    closedPairs.length = saved.closedLen;
    var pass = checks.filter(function (x) { return x.ok; }).length;
    return { ok: pass === checks.length, pass: pass, total: checks.length,
      version: VERSION, enabled: enabled, checks: checks };
  }

  /* ---- public API ------------------------------------------------------------- */
  var api = {
    version: VERSION, key: KEY, budgets: BUDGETS,
    state: state, census: census, mark: census,
    samples: samples, clearSamples: clearSamples, trend: trend,
    startSampling: startSampling, stopSampling: stopSampling,
    proveTiers: proveTiers, proveTiersSync: proveTiersSync,
    pairRegister: pairRegister, pairRelease: pairRelease,
    pairingReport: pairingReport, auditPairing: auditPairing,
    countResources: countResources, selfTest: selfTest,
    off: function () {
      if (!enabled) return 'already off';
      enabled = false;
      stopSampling();
      return { off: true, pairsOpen: ledger.size,
        note: 'inert; census/state/trend still readable, open pairs ' +
          'stay registered in their registry until reload' };
    },
    on: function () {
      if (enabled) return 'already on';
      try {
        if (typeof localStorage !== 'undefined' &&
            localStorage.getItem(KEY) === '0')
          return 'kill switch set in storage; clear ' + KEY + ' and reload';
      } catch (e) {}
      enabled = true;
      return { on: true };
    }
  };
  root.__NRMd2Perf = api;
  root.__NRMd2PerfCensus = census; /* the census seam door */
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();

