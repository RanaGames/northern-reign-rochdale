/*NR-MD4-perf*/
/* =====================================================================
   NR MASTER WAVE 4 — PERF SOAK + FAST CENSUS SEAM (test-build only)
   Base: test-build-dev/index.html md5 c1ec7ce8024ba503ce2662ebb4c81b6b
   (master wave 3 spliced). This lane does NOT edit/publish the base;
   HQ splices on the owner's word (see NOTES.md).

   Splice: own <script type="text/nr-deferred"> block at the file tail, AFTER the master-perf
   block (__NRMasterPerf). Everything is late-bound through published
   seams (__NRPerfScene, __NRMasterPerf, __NRMd3PopulationPerf /
   __NRMd3Census, __NRMd2Perf), so splice order vs md2/md3 perf is not
   load-bearing. Kill switch: localStorage
   'dale.md4PerfEnabled.v1' === '0' before load = fully inert (no
   timer, mutators refuse, state/censusFast still readable); flipped
   mid-session, the next tick stands down. Runtime .off()/.on().
   Errors self-disable after 20 (house convention).

   WHY (wave-3 probe evidence, master-wave3/probe.log): boot to menu
   alone took 51,212 ms headless; the flow loop then burned five
   30 s eval timeouts (FLOW1..FLOW5 printed "[object Object]" — the
   {__err:'eval-timeout'} objects) because every poll was a fresh
   Runtime.evaluate queued onto a blocked main thread, and the
   MODULES step was ONE mega-evaluate calling state()+selfTest() on
   14 modules serially with a 90 s timeout. The probe died at the
   240 s outer limit having recorded nothing after FLOW_RESULT.
   The game-side half of that fix lives here: a census seam that is
   O(1) and small enough to call from a probe eval in milliseconds,
   and a deep scene census that is CHUNKED (time-boxed steps the
   probe drives one eval at a time) instead of one uninterruptible
   traversal. The probe-side half is probe.mjs in this folder.

   WHAT THIS LAYER DOES (adds to master/md2/md3 perf, replaces none)
   1. FAST CENSUS SEAM. censusFast(label) reads only O(1) counters:
      renderer.info (draw/tris/geometries/textures/programs), heap
      (null on iOS), pixel ratio, master tier/frameEma, md3 density
      summary. No traversal, no deep clone, flat small object.
      Every seam read is timed; a seam that takes >8 ms is marked
      slow and skipped for 30 s (adaptive seam backoff), so a sick
      neighbour can never make the census itself the hitch. Samples
      land in a preallocated 240-slot ring. Published as
      window.__NRMd4Census for probes/other lanes.
   2. CHUNKED DEEP CENSUS. startDeep() begins an iterative-stack
      scene walk; each step(budgetMs) scans until its time budget
      (default 4 ms) or node cap, then returns progress. The probe
      (or the shared timer, auto mode) drives steps; no single call
      can block a frame or an eval. Counts objects/meshes/visible/
      instanced/skinned/sprites/frustumOff + unique geometry/
      material/texture refs (Sets released on done/cancel, counts
      only kept). Mutation-tolerant: children are read at visit
      time, anomalies counted, hard node cap 60,000.
   3. ADAPTIVE TIER ASSIST. A 1 s tick (shared timer) watches draw
      vs the active master-tier ceiling and frameEma. On a sustained
      breach (5 samples) it steps __NRMasterPerf ONE tier down,
      preserving auto mode, measuring applyMs; if apply itself is
      expensive (>50 ms, the full-scene scan md3 warned about) the
      cooldown doubles. Coordination with md3's spike ladder: if
      the tier already stepped down within the last 10 s (md3 or
      master auto acted), the breach counter resets instead of
      double-stepping. It NEVER raises a tier — recovery stays with
      master perf's auto engine. setMode('observe') makes it
      report-only; default 'assist'.
   4. CHUNKED DISPOSAL QUEUE. enqueueRelease(name) /
      enqueueTree(name, root) queue shared-safe disposal through
      __NRMasterPerf only (register+release pairing for trees),
      processed one group per tick / per processStep(budgetMs), so
      teardown of several groups never lands in one frame or one
      probe eval. Bounded ledger (128), duplicate/unknown refused,
      master absent/killed = refuse and dispose nothing. Pool/live
      models are never disposed by this layer.
   5. SOAK. startSoak({everyMs, durationMs}) samples censusFast on
      the shared timer into the ring; trend() fits per-minute slopes
      (least squares, bounded n) for heap/draw/geometries/textures/
      DOM and returns a leak-suspect verdict with the numbers, never
      a bare pass. Heap is null on iOS — verdict says so.

   Census of this module: 1 setTimeout site (shared tick multiplexes
   tier-assist + disposal queue + soak + deep auto-step), 0 rAF,
   0 listeners, 0 wraps, 0 DOM writes, 0 mesh creation/clone,
   0 storage writes, 0 save data. No figure variable in this file.
   ===================================================================== */
(function () {
  'use strict';
  var VERSION = 'md4-perf-1';
  var KILL_KEY = 'dale.md4PerfEnabled.v1';
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});

  function killed() {
    try {
      return typeof localStorage !== 'undefined' &&
        localStorage.getItem(KILL_KEY) === '0';
    } catch (e) { return false; }
  }
  var enabled = !killed();

  var CFG = {
    tickMs: 1000,          /* shared timer cadence */
    seamSlowMs: 8,         /* seam read slower than this backs off */
    seamBackoffMs: 30000,
    ringSize: 240,
    deepBudgetMs: 4,       /* per-step deep census budget */
    deepMaxNodes: 60000,
    breachSamples: 5,      /* sustained samples before tier step */
    tierCooldownMs: 8000,
    tierCoordMs: 10000,    /* recent down-step by md3/master = defer */
    applySlowMs: 50,       /* applyTier cost that doubles cooldown */
    ledgerMax: 128,
    killCheckEveryTicks: 5
  };

  var ST = {
    errors: 0, lastError: null, ticks: 0,
    censuses: 0, deepRuns: 0, deepCancels: 0,
    tierSteps: 0, tierDefers: 0, lastApplyMs: null,
    queued: 0, released: 0, releaseRefusals: 0,
    soakSamples: 0, mode: 'assist'
  };
  function err(where, e) {
    ST.errors++;
    ST.lastError = where + ': ' + String((e && e.message) || e);
    if (ST.errors >= 20 && enabled) standDown('error-limit');
  }
  function nowMs() {
    try { return performance.now(); } catch (e) { return Date.now(); }
  }
  function wallMs() { return Date.now(); }

  /* ---- seam access with timing + adaptive backoff ------------------ */
  var seamHealth = {}; /* name -> {slowUntil, lastMs, skips} */
  function seam(name, fn) {
    var h = seamHealth[name] ||
      (seamHealth[name] = { slowUntil: 0, lastMs: null, skips: 0 });
    if (wallMs() < h.slowUntil) { h.skips++; return undefined; }
    var t0 = nowMs(), v;
    try { v = fn(); } catch (e) { err('seam:' + name, e); return undefined; }
    h.lastMs = +(nowMs() - t0).toFixed(2);
    if (h.lastMs > CFG.seamSlowMs) h.slowUntil = wallMs() + CFG.seamBackoffMs;
    return v;
  }
  function perfScene() {
    return seam('perfScene', function () {
      var s = root.__NRPerfScene;
      if (!s) return null;
      var o = (typeof s === 'function') ? s() : s;
      return (o && (o.scene || o.renderer || o.camera)) ? o : null;
    }) || null;
  }
  function master() {
    var m = root.__NRMasterPerf;
    return (m && m.state && m.tiers) ? m : null;
  }
  var tierCache = { at: 0, tiers: null };
  function masterTiers(m) {
    if (!m) return null;
    if (tierCache.tiers && wallMs() - tierCache.at < 5000)
      return tierCache.tiers;
    var t = seam('masterTiers', function () { return m.tiers(); });
    if (t && t.length) { tierCache = { at: wallMs(), tiers: t }; }
    return tierCache.tiers;
  }

  /* ---- 1. fast census ---------------------------------------------- */
  var ring = new Array(CFG.ringSize), ringHead = 0, ringCount = 0;
  function ringPush(s) {
    ring[ringHead] = s;
    ringHead = (ringHead + 1) % CFG.ringSize;
    if (ringCount < CFG.ringSize) ringCount++;
  }
  function ringList() {
    var out = [], i;
    var start = (ringHead - ringCount + CFG.ringSize) % CFG.ringSize;
    for (i = 0; i < ringCount; i++)
      out.push(ring[(start + i) % CFG.ringSize]);
    return out;
  }

  function censusFast(label) {
    var t0 = nowMs();
    var s = {
      version: VERSION, label: String(label || 'sample'),
      atMs: wallMs(), enabled: enabled,
      draw: null, tris: null, geometries: null, textures: null,
      programs: null, heapMB: null, pixelRatio: null,
      tier: null, tierName: null, drawCeil: null, frameEmaMs: null,
      density: null, costMs: null
    };
    var ps = perfScene();
    if (ps && ps.renderer && ps.renderer.info) {
      var info = ps.renderer.info;
      if (info.render) {
        s.draw = info.render.calls;
        s.tris = info.render.triangles;
      }
      if (info.memory) {
        s.geometries = info.memory.geometries;
        s.textures = info.memory.textures;
      }
      s.programs = info.programs ? info.programs.length : null;
      if (ps.renderer.getPixelRatio) {
        s.pixelRatio = seam('pixelRatio', function () {
          return ps.renderer.getPixelRatio();
        });
        if (s.pixelRatio === undefined) s.pixelRatio = null;
      }
    }
    try {
      if (typeof performance !== 'undefined' && performance.memory)
        s.heapMB = +(performance.memory.usedJSHeapSize / 1048576)
          .toFixed(1);
    } catch (e) {}
    var m = master();
    if (m) {
      var ms = seam('masterState', function () { return m.state(); });
      if (ms) {
        s.tier = (typeof ms.tier === 'number') ? ms.tier : null;
        s.tierName = ms.tierName || null;
        s.frameEmaMs = (typeof ms.frameEmaMs === 'number')
          ? +ms.frameEmaMs.toFixed(1) : null;
        var tiers = masterTiers(m);
        if (tiers && s.tier !== null && tiers[s.tier])
          s.drawCeil = tiers[s.tier].drawCeil || null;
      }
    }
    /* md3 density summary: perf() is its cheap door; pool() would
       run a full population census, so it is never called here. */
    var md3 = root.__NRMd3PopulationPerf;
    if (md3 && md3.perf) {
      var p = seam('md3Perf', function () { return md3.perf(); });
      if (p) {
        if (s.draw === null && typeof p.draw === 'number') s.draw = p.draw;
        s.density = {
          culledNow: (typeof p.culledNow === 'number') ? p.culledNow : null,
          tickAvgMs: (p.tickMs && typeof p.tickMs.avg === 'number')
            ? p.tickMs.avg : null,
          spike: !!(p.spike && p.spike.active)
        };
      }
    }
    s.costMs = +(nowMs() - t0).toFixed(2);
    ST.censuses++;
    ringPush(s);
    return s;
  }

  /* ---- 2. chunked deep census --------------------------------------- */
  var deep = null; /* {gen, stack, counts, sets, done, startedAt, auto} */
  var deepGen = 0;
  function deepCounts() {
    return { objects: 0, meshes: 0, visibleMeshes: 0, instanced: 0,
      skinned: 0, sprites: 0, frustumOff: 0, anomalies: 0,
      uniqueGeometries: 0, uniqueMaterials: 0, uniqueTextures: 0 };
  }
  function startDeep(opts) {
    if (!enabled) return { refused: 'kill-switch-off' };
    opts = opts || {};
    var ps = perfScene();
    var sceneRoot = opts.root || (ps && ps.scene) || null;
    if (!sceneRoot) return { refused: 'no-scene-seam' };
    if (deep && !deep.done) { ST.deepCancels++; }
    deep = {
      gen: ++deepGen, stack: [sceneRoot], counts: deepCounts(),
      geo: new Set(), mat: new Set(), tex: new Set(),
      done: false, capped: false, steps: 0, scanned: 0,
      maxStepMs: 0, startedAt: wallMs(), auto: !!opts.auto,
      budgetMs: opts.budgetMs || CFG.deepBudgetMs,
      maxNodes: opts.maxNodes || CFG.deepMaxNodes
    };
    ST.deepRuns++;
    ensureTimer();
    return { started: true, gen: deep.gen, auto: deep.auto };
  }
  function deepStep(budgetMs) {
    if (!deep) return { refused: 'no-deep-census' };
    if (deep.done) return deepReport();
    var budget = budgetMs || deep.budgetMs;
    var t0 = nowMs(), c = deep.counts;
    /* check the clock every 64 nodes: nowMs() per node would cost
       more than the counting it protects */
    var sinceCheck = 0;
    while (deep.stack.length) {
      var node = deep.stack.pop();
      deep.scanned++;
      if (deep.scanned > deep.maxNodes) { deep.capped = true; break; }
      try {
        c.objects++;
        if (node.isMesh) {
          c.meshes++;
          if (node.visible !== false) c.visibleMeshes++;
          if (node.frustumCulled === false) c.frustumOff++;
          if (node.geometry) deep.geo.add(node.geometry);
          var mat = node.material;
          if (mat) {
            var mats = Array.isArray(mat) ? mat : [mat];
            for (var i = 0; i < mats.length; i++) {
              if (!mats[i]) continue;
              deep.mat.add(mats[i]);
              if (mats[i].map) deep.tex.add(mats[i].map);
            }
          }
        }
        if (node.isInstancedMesh) c.instanced++;
        if (node.isSkinnedMesh) c.skinned++;
        if (node.isSprite) c.sprites++;
        var kids = node.children;
        if (kids && kids.length)
          for (var j = kids.length - 1; j >= 0; j--)
            if (kids[j]) deep.stack.push(kids[j]);
      } catch (e) { c.anomalies++; }
      if (++sinceCheck >= 64) {
        sinceCheck = 0;
        if (nowMs() - t0 >= budget) break;
      }
    }
    var ms = nowMs() - t0;
    deep.steps++;
    if (ms > deep.maxStepMs) deep.maxStepMs = +ms.toFixed(2);
    if (!deep.stack.length || deep.capped) {
      deep.done = true;
      c.uniqueGeometries = deep.geo.size;
      c.uniqueMaterials = deep.mat.size;
      c.uniqueTextures = deep.tex.size;
      /* release ref sets: counts only survive */
      deep.geo = deep.mat = deep.tex = null;
      deep.stack = [];
    }
    return deepReport();
  }
  function deepReport() {
    if (!deep) return null;
    return {
      gen: deep.gen, done: deep.done, capped: deep.capped,
      scanned: deep.scanned, queued: deep.stack ? deep.stack.length : 0,
      steps: deep.steps, maxStepMs: deep.maxStepMs,
      elapsedMs: wallMs() - deep.startedAt,
      counts: deep.done ? deep.counts : null,
      partial: deep.done ? null : {
        objects: deep.counts.objects, meshes: deep.counts.meshes }
    };
  }
  function cancelDeep() {
    if (!deep || deep.done) return { cancelled: false };
    deep.stack = []; deep.geo = deep.mat = deep.tex = null;
    deep.done = true; deep.capped = true;
    ST.deepCancels++;
    return { cancelled: true, scanned: deep.scanned };
  }

  /* ---- 3. adaptive tier assist --------------------------------------- */
  var tierCtl = {
    breach: 0, lastStepAt: 0, lastSeenTier: null,
    lastDownAt: 0, cooldownMs: CFG.tierCooldownMs, lastWhy: null
  };
  /* pure verdict: given recent samples + tier facts, decide.
     Exported for probes/self-test; no side effects. */
  function tierVerdict(input) {
    var s = input.sample || {};
    var breach = input.breach || 0;
    var overDraw = (typeof s.draw === 'number' &&
      typeof s.drawCeil === 'number' && s.draw > s.drawCeil);
    var slowFrame = (typeof s.frameEmaMs === 'number' &&
      s.frameEmaMs > 46);
    var breaching = overDraw || slowFrame;
    var nextBreach = breaching ? breach + 1 : 0;
    if (!breaching)
      return { action: 'none', breach: 0, why: 'within-budget' };
    if (typeof s.tier !== 'number')
      return { action: 'none', breach: nextBreach, why: 'no-master-tier' };
    if (s.tier >= 3)
      return { action: 'none', breach: nextBreach, why: 'already-emergency' };
    if (nextBreach < CFG.breachSamples)
      return { action: 'watch', breach: nextBreach,
        why: overDraw ? 'draw-over-ceil' : 'frame-ema-slow' };
    if (input.now - (input.lastDownAt || 0) < CFG.tierCoordMs)
      return { action: 'defer', breach: 0,
        why: 'tier-already-stepped-by-md3-or-master' };
    if (input.now - (input.lastStepAt || 0) < input.cooldownMs)
      return { action: 'defer', breach: nextBreach, why: 'cooldown' };
    return { action: 'step-down', breach: 0, toTier: s.tier + 1,
      why: overDraw ? 'draw-over-ceil-sustained' : 'frame-ema-sustained' };
  }
  function tierTick(sample) {
    var m = master();
    if (!m || typeof sample.tier !== 'number') return;
    if (tierCtl.lastSeenTier !== null &&
        sample.tier > tierCtl.lastSeenTier)
      tierCtl.lastDownAt = wallMs(); /* someone else stepped down */
    tierCtl.lastSeenTier = sample.tier;
    var v = tierVerdict({
      sample: sample, breach: tierCtl.breach, now: wallMs(),
      lastDownAt: tierCtl.lastDownAt, lastStepAt: tierCtl.lastStepAt,
      cooldownMs: tierCtl.cooldownMs
    });
    tierCtl.breach = v.breach;
    tierCtl.lastWhy = v.why;
    if (v.action === 'defer' &&
        v.why === 'tier-already-stepped-by-md3-or-master')
      ST.tierDefers++;
    if (v.action !== 'step-down' || ST.mode !== 'assist') return;
    var wasAuto = null;
    try {
      var ms = m.state();
      wasAuto = !!(ms && ms.auto);
    } catch (e) {}
    var t0 = nowMs();
    try {
      m.setTier(v.toTier); /* clears auto: restore it below */
      if (wasAuto && m.setAuto) m.setAuto(true);
    } catch (e) { err('tierStep', e); return; }
    ST.lastApplyMs = +(nowMs() - t0).toFixed(1);
    ST.tierSteps++;
    tierCtl.lastStepAt = wallMs();
    tierCtl.lastDownAt = tierCtl.lastStepAt;
    tierCtl.lastSeenTier = v.toTier;
    /* expensive apply (full-scene scan) => step less often */
    tierCtl.cooldownMs = (ST.lastApplyMs > CFG.applySlowMs)
      ? Math.min(tierCtl.cooldownMs * 2, 60000)
      : CFG.tierCooldownMs;
  }

  /* ---- 4. chunked disposal queue ------------------------------------- */
  var queue = [];      /* {name, root|null, enqueuedAt} */
  var queuedNames = new Set();
  var ledger = [];     /* bounded release records */
  function ledgerPush(rec) {
    ledger.push(rec);
    if (ledger.length > CFG.ledgerMax)
      ledger.splice(0, ledger.length - CFG.ledgerMax);
  }
  function enqueue(item) {
    if (!enabled) { ST.releaseRefusals++; return { refused: 'kill-switch-off' }; }
    if (!item.name || typeof item.name !== 'string')
      { ST.releaseRefusals++; return { refused: 'bad-name' }; }
    if (queuedNames.has(item.name))
      { ST.releaseRefusals++; return { refused: 'already-queued' }; }
    if (!master())
      { ST.releaseRefusals++; return { refused: 'no-master-perf' }; }
    queue.push({ name: item.name, root: item.root || null,
      enqueuedAt: wallMs() });
    queuedNames.add(item.name);
    ST.queued++;
    ensureTimer();
    return { queued: true, depth: queue.length };
  }
  function processStep(budgetMs) {
    var budget = budgetMs || CFG.deepBudgetMs;
    var t0 = nowMs(), done = [];
    while (queue.length) {
      var item = queue[0];
      var m = master();
      if (!m) {
        queue.shift(); queuedNames.delete(item.name);
        ST.releaseRefusals++;
        ledgerPush({ name: item.name, ok: false,
          why: 'master-gone', atMs: wallMs() });
        done.push(item.name);
        break;
      }
      var r0 = nowMs(), ok = false, why = null;
      try {
        if (item.root) {
          /* pair through the shared-safe registry: register then
             release; a name clash refuses rather than overwriting */
          var reg = m.registerGroup(item.name, item.root);
          if (!reg || reg.ok !== true) why = 'register-refused';
          else {
            var rel = m.releaseGroup(item.name);
            ok = !!(rel && rel.ok === true);
            if (!ok) why = 'release-refused';
          }
        } else {
          var rel2 = m.releaseGroup(item.name);
          ok = !!(rel2 && rel2.ok === true);
          if (!ok) why = 'unknown-or-refused';
        }
      } catch (e) { why = 'error:' + String((e && e.message) || e); }
      queue.shift(); queuedNames.delete(item.name);
      if (ok) ST.released++; else ST.releaseRefusals++;
      ledgerPush({ name: item.name, ok: ok, why: why,
        ms: +(nowMs() - r0).toFixed(1), atMs: wallMs() });
      done.push(item.name);
      /* one group minimum, then respect the budget: a single big
         release cannot be split, but the NEXT one waits a tick */
      if (nowMs() - t0 >= budget) break;
    }
    return { processed: done, depth: queue.length,
      ms: +(nowMs() - t0).toFixed(1) };
  }

  /* ---- 5. soak + trend ------------------------------------------------ */
  var soak = { on: false, everyMs: 2000, untilMs: 0, lastAt: 0,
    startedAt: 0, samples: 0 };
  function startSoak(opts) {
    if (!enabled) return { refused: 'kill-switch-off' };
    opts = opts || {};
    soak.on = true;
    soak.everyMs = Math.max(250, opts.everyMs || 2000);
    soak.untilMs = opts.durationMs ? wallMs() + opts.durationMs : 0;
    soak.startedAt = wallMs();
    soak.samples = 0;
    soak.lastAt = 0;
    ensureTimer();
    return { soaking: true, everyMs: soak.everyMs,
      durationMs: opts.durationMs || null };
  }
  function stopSoak() {
    var was = soak.on;
    soak.on = false;
    return { stopped: was, samples: soak.samples };
  }
  function slopePerMin(list, key) {
    var pts = [];
    for (var i = 0; i < list.length; i++)
      if (typeof list[i][key] === 'number')
        pts.push([list[i].atMs, list[i][key]]);
    if (pts.length < 3) return null;
    var n = pts.length, sx = 0, sy = 0, sxx = 0, sxy = 0, i2;
    var t0 = pts[0][0];
    for (i2 = 0; i2 < n; i2++) {
      var x = (pts[i2][0] - t0) / 60000, y = pts[i2][1];
      sx += x; sy += y; sxx += x * x; sxy += x * y;
    }
    var den = n * sxx - sx * sx;
    if (!den) return null;
    return {
      slopePerMin: +(((n * sxy - sx * sy) / den)).toFixed(3),
      first: pts[0][1], last: pts[n - 1][1],
      delta: +(pts[n - 1][1] - pts[0][1]).toFixed(1), n: n,
      spanMs: pts[n - 1][0] - pts[0][0]
    };
  }
  function trend() {
    var list = ringList();
    var heap = slopePerMin(list, 'heapMB');
    var draw = slopePerMin(list, 'draw');
    var geo = slopePerMin(list, 'geometries');
    var tex = slopePerMin(list, 'textures');
    var verdict = 'insufficient-samples';
    if (list.length >= 3) {
      if (!heap) verdict = 'heap-unavailable-on-this-platform';
      else if (heap.slopePerMin > 2 && heap.delta > 10)
        verdict = 'leak-suspect';
      else verdict = 'flat-within-noise';
    }
    return { samples: list.length, heap: heap, draw: draw,
      geometries: geo, textures: tex, verdict: verdict,
      note: 'Chrome heap is quantised and absent on iOS; ' +
        'streaming raises geo/tex/draw without leaking' };
  }

  /* ---- shared timer ---------------------------------------------------- */
  var timer = null;
  function ensureTimer() {
    if (!enabled || timer !== null) return;
    if (typeof setTimeout === 'undefined') return;
    timer = setTimeout(tick, CFG.tickMs);
  }
  function stopTimer() {
    if (timer !== null && typeof clearTimeout !== 'undefined')
      clearTimeout(timer);
    timer = null;
  }
  function tick() {
    timer = null;
    if (!enabled) return;
    try {
      ST.ticks++;
      if (ST.ticks % CFG.killCheckEveryTicks === 0 && killed()) {
        standDown('kill-key-flipped');
        return;
      }
      /* deep auto-step gets several budgets per tick, still bounded */
      if (deep && !deep.done && deep.auto) {
        var guard = 0;
        while (deep && !deep.done && guard++ < 8) deepStep();
      }
      if (queue.length) processStep();
      var needSample = soak.on ||
        (ST.mode === 'assist' && master());
      if (soak.on && soak.untilMs && wallMs() >= soak.untilMs)
        soak.on = false;
      if (needSample &&
          (!soak.on || wallMs() - soak.lastAt >= soak.everyMs)) {
        var s = censusFast(soak.on ? 'soak' : 'tier-watch');
        if (soak.on) { soak.lastAt = wallMs(); soak.samples++; ST.soakSamples++; }
        tierTick(s);
      }
    } catch (e) { err('tick', e); }
    /* keep ticking while assist/soak/queue/deep-auto need it;
       observe mode with nothing queued parks the timer entirely */
    if (enabled && (ST.mode === 'assist' || soak.on || queue.length ||
        (deep && !deep.done && deep.auto)))
      ensureTimer();
  }
  function standDown(why) {
    enabled = false;
    stopTimer();
    soak.on = false;
    if (deep && !deep.done) cancelDeep();
    /* queued releases are dropped, never executed after stand-down */
    var dropped = queue.length;
    queue = []; queuedNames.clear();
    ST.lastError = ST.lastError || ('stand-down:' + why);
    return { off: true, why: why, droppedQueue: dropped };
  }

  /* ---- self-test (fast, fake seams, leaves no trace) ------------------- */
  function selfTest() {
    var checks = [];
    function ck(name, cond, extra) {
      checks.push({ name: name, ok: !!cond,
        extra: cond ? undefined : String(extra || '') });
    }
    ck('version', VERSION === 'md4-perf-1');
    ck('kill-key', KILL_KEY === 'dale.md4PerfEnabled.v1');
    if (!enabled) {
      ck('kill-inert-enqueue', enqueue({ name: 'x' }).refused ===
        'kill-switch-off');
      ck('kill-inert-deep', startDeep({ root: {} }).refused ===
        'kill-switch-off');
      ck('kill-census-readable', typeof censusFast('self').costMs ===
        'number');
      var p0 = checks.filter(function (c) { return c.ok; }).length;
      return { ok: p0 === checks.length, pass: p0,
        total: checks.length, version: VERSION, enabled: false,
        checks: checks };
    }
    /* self-test fakes are not real census/disposal: restore after */
    var savedCounters = { censuses: ST.censuses, queued: ST.queued,
      released: ST.released, refusals: ST.releaseRefusals,
      deepRuns: ST.deepRuns, deepCancels: ST.deepCancels,
      ledgerLen: ledger.length, ringHead: ringHead,
      ringCount: ringCount };
    /* tier verdict pure cases */
    var base = { now: 100000, lastDownAt: 0, lastStepAt: 0,
      cooldownMs: 8000 };
    var hot = { draw: 2264, drawCeil: 875, frameEmaMs: 20, tier: 1 };
    var v = tierVerdict(Object.assign({}, base,
      { sample: hot, breach: 0 }));
    ck('tier-watch', v.action === 'watch' && v.breach === 1, v.why);
    v = tierVerdict(Object.assign({}, base, { sample: hot, breach: 4 }));
    ck('tier-step', v.action === 'step-down' && v.toTier === 2, v.why);
    v = tierVerdict(Object.assign({}, base,
      { sample: hot, breach: 4, lastDownAt: 99000 }));
    ck('tier-defer-md3', v.action === 'defer' && v.breach === 0, v.why);
    v = tierVerdict(Object.assign({}, base,
      { sample: { draw: 100, drawCeil: 875, frameEmaMs: 20, tier: 1 },
        breach: 4 }));
    ck('tier-clear', v.action === 'none' && v.breach === 0, v.why);
    v = tierVerdict(Object.assign({}, base,
      { sample: { draw: 2264, drawCeil: 700, frameEmaMs: 90, tier: 3 },
        breach: 9 }));
    ck('tier-emergency-floor', v.action === 'none', v.why);
    /* chunked deep census on a fake tree, tiny budget forces steps */
    var sharedGeo = {}, sharedMat = { map: {} };
    function node(kids) {
      return { isMesh: true, visible: true, frustumCulled: false,
        geometry: sharedGeo, material: sharedMat, children: kids || [] };
    }
    var kids = [], i;
    for (i = 0; i < 40; i++) kids.push(node([node(), node()]));
    var fakeRoot = { children: kids };
    var prevDeep = deep;
    var started = startDeep({ root: fakeRoot, budgetMs: 0.001 });
    ck('deep-start', started.started === true);
    var rep = deepStep(0.001), guard = 0;
    while (!rep.done && guard++ < 500) rep = deepStep(1);
    ck('deep-done', rep.done === true, JSON.stringify(rep));
    ck('deep-counts', rep.counts.objects === 121 &&
      rep.counts.meshes === 120 &&
      rep.counts.uniqueGeometries === 1 &&
      rep.counts.uniqueMaterials === 1 &&
      rep.counts.uniqueTextures === 1,
      JSON.stringify(rep.counts));
    ck('deep-chunked', rep.steps >= 2, 'steps=' + rep.steps);
    deep = prevDeep;
    /* disposal queue against a fake master, restored after */
    var prevMaster = root.__NRMasterPerf;
    var groups = new Map(), released = [];
    root.__NRMasterPerf = {
      state: function () { return { tier: 1, tierName: 'balanced',
        auto: true, frameEmaMs: 20 }; },
      tiers: function () {
        return [{ drawCeil: 950 }, { drawCeil: 875 },
          { drawCeil: 800 }, { drawCeil: 700 }];
      },
      registerGroup: function (n, r) {
        if (groups.has(n)) return { ok: false };
        groups.set(n, r); return { ok: true };
      },
      releaseGroup: function (n) {
        if (!groups.has(n)) return { ok: false };
        groups.delete(n); released.push(n); return { ok: true };
      },
      setTier: function () { return {}; },
      setAuto: function () { return {}; }
    };
    tierCache = { at: 0, tiers: null };
    var savedQueue = queue, savedNames = queuedNames;
    queue = []; queuedNames = new Set();
    ck('queue-enqueue', enqueue({ name: '__md4self', root: {} }).queued ===
      true);
    ck('queue-duplicate-refused',
      enqueue({ name: '__md4self', root: {} }).refused ===
        'already-queued');
    var pr = processStep(50);
    ck('queue-processed', pr.processed.length === 1 &&
      released[0] === '__md4self' && pr.depth === 0,
      JSON.stringify(pr));
    ck('queue-unknown-refused', (function () {
      enqueue({ name: '__md4ghost' });
      var r = processStep(50);
      return r.depth === 0 && released.length === 1;
    })());
    queue = savedQueue; queuedNames = savedNames;
    if (prevMaster === undefined) delete root.__NRMasterPerf;
    else root.__NRMasterPerf = prevMaster;
    tierCache = { at: 0, tiers: null };
    /* census fast is flat + timed */
    var c = censusFast('selftest');
    ck('census-flat', typeof c.costMs === 'number' &&
      'draw' in c && 'tier' in c && !('counts' in c));
    ck('trend-shape', typeof trend().verdict === 'string');
    ST.censuses = savedCounters.censuses;
    ST.queued = savedCounters.queued;
    ST.released = savedCounters.released;
    ST.releaseRefusals = savedCounters.refusals;
    ST.deepRuns = savedCounters.deepRuns;
    ST.deepCancels = savedCounters.deepCancels;
    ledger.length = savedCounters.ledgerLen;
    ringHead = savedCounters.ringHead;
    ringCount = savedCounters.ringCount;
    var pass = checks.filter(function (x) { return x.ok; }).length;
    return { ok: pass === checks.length, pass: pass,
      total: checks.length, version: VERSION, enabled: enabled,
      checks: checks };
  }

  function state() {
    var seams = {};
    Object.keys(seamHealth).forEach(function (k) {
      seams[k] = { lastMs: seamHealth[k].lastMs,
        skips: seamHealth[k].skips,
        backingOff: wallMs() < seamHealth[k].slowUntil };
    });
    return {
      version: VERSION, enabled: enabled, killKey: KILL_KEY,
      mode: ST.mode, errors: ST.errors, lastError: ST.lastError,
      ticks: ST.ticks, censuses: ST.censuses,
      ring: ringCount, seams: seams,
      tier: { breach: tierCtl.breach, why: tierCtl.lastWhy,
        steps: ST.tierSteps, defers: ST.tierDefers,
        lastApplyMs: ST.lastApplyMs, cooldownMs: tierCtl.cooldownMs },
      deep: deepReport(),
      disposal: { depth: queue.length, queued: ST.queued,
        released: ST.released, refusals: ST.releaseRefusals,
        ledger: ledger.slice(-8) },
      soak: { on: soak.on, samples: soak.samples,
        everyMs: soak.everyMs }
    };
  }

  var api = {
    version: VERSION, killKey: KILL_KEY, config: CFG,
    get enabled() { return enabled; },
    state: state,
    censusFast: censusFast, census: censusFast,
    samples: ringList,
    startDeep: startDeep, deepStep: deepStep,
    deepReport: deepReport, cancelDeep: cancelDeep,
    tierVerdict: tierVerdict,
    setMode: function (mode) {
      if (mode !== 'assist' && mode !== 'observe')
        return { refused: 'bad-mode' };
      ST.mode = mode;
      if (enabled) ensureTimer();
      return { mode: ST.mode };
    },
    enqueueRelease: function (name) { return enqueue({ name: name }); },
    enqueueTree: function (name, treeRoot) {
      return enqueue({ name: name, root: treeRoot });
    },
    processStep: processStep,
    disposalLedger: function () { return ledger.slice(); },
    startSoak: startSoak, stopSoak: stopSoak, trend: trend,
    selfTest: selfTest,
    off: function () {
      if (!enabled) return 'already off';
      return standDown('runtime-off');
    },
    on: function () {
      if (enabled) return 'already on';
      if (killed())
        return 'kill switch set in storage; clear ' + KILL_KEY +
          ' and reload';
      enabled = true;
      ensureTimer();
      return { on: true };
    }
  };
  root.__NRMd4Perf = api;
  root.__NRMd4PerfCensus = censusFast; /* HQ: population owns __NRMd4Census */ /* the fast census seam door */
  if (enabled) ensureTimer();
  if (typeof module !== 'undefined' && module.exports)
    module.exports = api;
})();

