/*NR-MD5-perf*/
/* =====================================================================
   NR MASTER WAVE 5 — PERF SOAK + DRAW-SPIKE SHEDDING ADVISORY
   (test-build only)
   Base: test-build-dev/index.html md5
   1f5d9f9452bb8b6315029c1ef2ea7a53 (master wave 4 candidate, md4
   perf already spliced at the tail). This lane does NOT edit or
   publish the base; HQ splices on the owner's word (see NOTES.md).

   Splice: own <script type="text/nr-deferred"> block at the file tail, AFTER the md4 perf
   block. Everything is late-bound through published seams
   (__NRPerfScene, __NRMasterPerf, __NRMd3PopulationPerf,
   __NRMd4Perf), so a missing neighbour degrades to null fields,
   never to a throw. Kill switch: localStorage
   'dale.md5PerfEnabled.v1' === '0' before load = fully inert (no
   timer, mutators refuse, state/censusFast/trend still readable);
   flipped mid-session, a later kill-check tick stands down.
   Runtime .off()/.on(). Errors self-disable after 20 (house rule).

   WHAT THIS LAYER ADDS (adds to master/md3/md4 perf, replaces none)
   1. FAST CENSUS. censusFast(label) reads only O(1) counters:
      renderer.info (draw/tris/geometries/textures/programs), heap
      (null on iOS), pixel ratio, master tier + draw/tris ceilings
      + frameEma, md3 density summary. No traversal, no deep clone,
      flat small object, label truncated. Every seam read is timed;
      a seam slower than 8 ms backs off for 30 s, so a sick
      neighbour cannot make the census itself the hitch. Samples
      land in a preallocated bounded ring (180 slots).
   2. TIER ASSIST, COORDINATED. A shared 1 s tick watches draw vs
      drawCeil, tris vs trisCeil, and frameEma (>46 ms). A breach
      sustained for 5 samples steps __NRMasterPerf ONE tier down,
      auto mode preserved, apply cost measured; an expensive apply
      (>50 ms) doubles the cooldown (8 s, 60 s max). It NEVER
      raises a tier. Coordination: while md4 perf is present,
      enabled, and in assist mode, this layer defers and only
      reports — md4 owns the step, there is no double-step. It
      steps only when md4 is absent, off, or in observe mode, and
      also defers for 10 s after any observed down-step by anyone.
      setMode('observe') = report-only; default 'assist'.
   3. DISPOSAL QUEUE. enqueueRelease(name) / enqueueTree(name,
      root) queue shared-safe disposal through __NRMasterPerf only
      (register+release pairing for trees, name clash refuses),
      processed under a per-step time budget (one group minimum,
      then the budget is respected). Hard limits: queue depth 32,
      name length 80, ledger 96 records. Duplicate/unknown/over-
      limit refused; master absent = refuse, dispose nothing.
      Queued items are dropped, never executed, on stand-down.
   4. SOAK TREND API. startSoak({everyMs, durationMs}) samples
      censusFast on the shared tick into the bounded ring;
      trend() or trend(samples) fits least-squares per-minute
      slopes for heap/draw/tris/geometries/textures over at most
      the last 180 samples, with first/last/delta/n/span and draw
      min/max/p95 attached. Verdicts: insufficient-samples,
      insufficient-span, heap-unavailable-on-this-platform,
      leak-suspect, flat-within-noise. A short or heap-less run
      is never dressed up as a leak verdict either way.
   5. DRAW-SPIKE SHEDDING ADVISORY. A bounded 30-sample draw
      window gives a median baseline. spikeVerdict() is pure;
      spikeAdvice() reports level none/watch/shed with reasons,
      the numbers behind them, and ranked advisory actions. The
      advisory executes NOTHING: every action is marked
      advisoryOnly with expectedEffect 'unmeasured', and the
      result carries claimsSavings:false. This layer makes no
      numeric claim about what shedding would recover — that is
      only known after measuring on the device. The one shedding
      act this layer does take is on itself: while a sustained
      spike is active it defers its own disposal processing
      (bounded to 30 s so the queue cannot starve), because
      teardown work landing mid-spike is its own overhead.

   Census of this module: 1 timer site (shared tick multiplexes
   tier assist + spike watch + disposal + soak), 0 interval
   timers, 0 animation-frame callbacks, 0 listeners, 0 wraps,
   0 DOM writes, 0 mesh creation/clone, 0 storage writes,
   0 save data. No pose-variable name is used in this file.
   ===================================================================== */
(function () {
  'use strict';
  var VERSION = 'md5-perf-1';
  var KILL_KEY = 'dale.md5PerfEnabled.v1';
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
    tickMs: 1000,           /* shared timer cadence */
    seamSlowMs: 8,          /* seam read slower than this backs off */
    seamBackoffMs: 30000,
    ringSize: 180,          /* bounded census/soak sample ring */
    labelMax: 40,           /* census label truncation limit */
    breachSamples: 5,       /* sustained samples before tier step */
    breachCap: 999,         /* breach counter hard cap */
    frameSlowMs: 46,
    tierCooldownMs: 8000,
    tierCooldownMaxMs: 60000,
    tierCoordMs: 10000,     /* recent down-step by anyone = defer */
    applySlowMs: 50,        /* applyTier cost that doubles cooldown */
    queueMax: 32,           /* disposal queue depth hard limit */
    nameMax: 80,            /* disposal group name length limit */
    ledgerMax: 96,          /* disposal ledger hard limit */
    processBudgetMs: 4,     /* default disposal step budget */
    spikeWindow: 30,        /* bounded draw baseline window */
    spikeMinBaseline: 5,    /* prior samples before spike judging */
    spikeCeilRatio: 1.2,    /* draw >= ceil*ratio = spike */
    spikeBaseRatio: 1.4,    /* draw >= median*ratio ... */
    spikeBaseDelta: 200,    /* ... and at least this far over it */
    spikeShedStreak: 3,     /* consecutive spikes = shed level */
    shedDeferMaxMs: 30000,  /* own disposal deferral starvation cap */
    trendMaxPoints: 180,    /* trend input hard limit */
    trendMinSpanMs: 30000,  /* shorter span = no leak verdict */
    killCheckEveryTicks: 5
  };

  var ST = {
    errors: 0, lastError: null, ticks: 0,
    censuses: 0, tierSteps: 0, tierDefers: 0, lastApplyMs: null,
    queued: 0, released: 0, releaseRefusals: 0,
    soakSamples: 0, spikeWatches: 0, spikeSheds: 0,
    disposalDeferred: 0, mode: 'assist'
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
  function isNum(v) { return typeof v === 'number' && isFinite(v); }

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
    if (t && t.length) tierCache = { at: wallMs(), tiers: t };
    return tierCache.tiers;
  }
  function md4State() {
    var md4 = root.__NRMd4Perf;
    if (!md4 || !md4.state) return null;
    var s = seam('md4State', function () { return md4.state(); });
    return s || null;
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
      version: VERSION,
      label: String(label || 'sample').slice(0, CFG.labelMax),
      atMs: wallMs(), enabled: enabled,
      draw: null, tris: null, geometries: null, textures: null,
      programs: null, heapMB: null, pixelRatio: null,
      tier: null, tierName: null, drawCeil: null, trisCeil: null,
      frameEmaMs: null, density: null, costMs: null
    };
    var ps = perfScene();
    if (ps && ps.renderer && ps.renderer.info) {
      var info = ps.renderer.info;
      if (info.render) {
        s.draw = isNum(info.render.calls) ? info.render.calls : null;
        s.tris = isNum(info.render.triangles) ? info.render.triangles : null;
      }
      if (info.memory) {
        s.geometries = isNum(info.memory.geometries)
          ? info.memory.geometries : null;
        s.textures = isNum(info.memory.textures)
          ? info.memory.textures : null;
      }
      s.programs = info.programs ? info.programs.length : null;
      if (ps.renderer.getPixelRatio) {
        var pr = seam('pixelRatio', function () {
          return ps.renderer.getPixelRatio();
        });
        s.pixelRatio = isNum(pr) ? pr : null;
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
        s.tier = isNum(ms.tier) ? ms.tier : null;
        s.tierName = ms.tierName || null;
        s.frameEmaMs = isNum(ms.frameEmaMs)
          ? +ms.frameEmaMs.toFixed(1) : null;
        var tiers = masterTiers(m);
        if (tiers && s.tier !== null && tiers[s.tier]) {
          s.drawCeil = isNum(tiers[s.tier].drawCeil)
            ? tiers[s.tier].drawCeil : null;
          s.trisCeil = isNum(tiers[s.tier].trisCeil)
            ? tiers[s.tier].trisCeil : null;
        }
      }
    }
    /* md3 density summary: perf() is its cheap door; a full
       population census is never called from here. */
    var md3 = root.__NRMd3PopulationPerf;
    if (md3 && md3.perf) {
      var p = seam('md3Perf', function () { return md3.perf(); });
      if (p) {
        if (s.draw === null && isNum(p.draw)) s.draw = p.draw;
        s.density = {
          culledNow: isNum(p.culledNow) ? p.culledNow : null,
          tickAvgMs: (p.tickMs && isNum(p.tickMs.avg))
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

  /* ---- 5. draw-spike shedding advisory (pure verdict) --------------- */
  function spikeActions() {
    return [
      { id: 'defer-own-disposal-queue', advisoryOnly: true,
        expectedEffect: 'unmeasured',
        note: 'this layer already defers its own queue at shed level' },
      { id: 'step-tier-down-one', advisoryOnly: true,
        expectedEffect: 'unmeasured',
        note: 'tier assist owns this; advisory does not step' },
      { id: 'shed-population-density', advisoryOnly: true,
        expectedEffect: 'unmeasured',
        note: 'md3 population lane owns density; not called here' },
      { id: 'pause-deep-census', advisoryOnly: true,
        expectedEffect: 'unmeasured',
        note: 'md4 deep census is probe-driven; not cancelled here' }
    ];
  }
  /* Pure: given one sample, a baseline median and the current
     consecutive-spike streak, decide the advisory level. No side
     effects, nothing executed, no recovered-cost numbers claimed. */
  function spikeVerdict(input) {
    input = input || {};
    var s = input.sample || {};
    var baseline = isNum(input.baseline) ? input.baseline : null;
    var streak = isNum(input.streak) ? input.streak : 0;
    var reasons = [];
    var overCeil = isNum(s.draw) && isNum(s.drawCeil) &&
      s.draw >= s.drawCeil * CFG.spikeCeilRatio;
    var overBase = isNum(s.draw) && baseline !== null &&
      s.draw >= baseline * CFG.spikeBaseRatio &&
      (s.draw - baseline) >= CFG.spikeBaseDelta;
    if (overCeil) reasons.push('draw-over-ceiling-x' + CFG.spikeCeilRatio);
    if (overBase) reasons.push('draw-over-baseline-median');
    if (isNum(s.frameEmaMs) && s.frameEmaMs > CFG.frameSlowMs)
      reasons.push('frame-ema-slow');
    var spiking = overCeil || overBase;
    var nextStreak = spiking ? Math.min(streak + 1, CFG.breachCap) : 0;
    var level = 'none';
    if (spiking && nextStreak >= CFG.spikeShedStreak) level = 'shed';
    else if (spiking) level = 'watch';
    var actions = level === 'none' ? [] : spikeActions();
    return {
      level: level, spiking: spiking, streak: nextStreak,
      reasons: reasons, actions: actions, claimsSavings: false,
      numbers: {
        draw: isNum(s.draw) ? s.draw : null,
        drawCeil: isNum(s.drawCeil) ? s.drawCeil : null,
        baselineMedian: baseline,
        overCeilBy: (isNum(s.draw) && isNum(s.drawCeil))
          ? s.draw - s.drawCeil : null,
        overBaselineBy: (isNum(s.draw) && baseline !== null)
          ? s.draw - baseline : null,
        frameEmaMs: isNum(s.frameEmaMs) ? s.frameEmaMs : null
      },
      note: 'advisory only: nothing was shed by this call and no ' +
        'recovered draw, time or frame rate is claimed; measure ' +
        'on device before crediting any action'
    };
  }

  var spike = {
    window: [], streak: 0, level: 'none', reasons: [],
    shedSinceMs: 0, lastNumbers: null
  };
  function medianOf(list) {
    if (!list.length) return null;
    var copy = list.slice().sort(function (a, b) { return a - b; });
    var mid = Math.floor(copy.length / 2);
    return copy.length % 2 ? copy[mid]
      : Math.round((copy[mid - 1] + copy[mid]) / 2);
  }
  function spikeObserve(sample) {
    var baseline = spike.window.length >= CFG.spikeMinBaseline
      ? medianOf(spike.window) : null;
    var v = spikeVerdict({ sample: sample, baseline: baseline,
      streak: spike.streak });
    spike.streak = v.streak;
    spike.reasons = v.reasons;
    spike.lastNumbers = v.numbers;
    if (v.level === 'watch' && spike.level === 'none') ST.spikeWatches++;
    if (v.level === 'shed' && spike.level !== 'shed') {
      ST.spikeSheds++;
      spike.shedSinceMs = wallMs();
    }
    if (v.level !== 'shed') spike.shedSinceMs = 0;
    spike.level = v.level;
    if (isNum(sample.draw)) {
      spike.window.push(sample.draw);
      if (spike.window.length > CFG.spikeWindow)
        spike.window.splice(0, spike.window.length - CFG.spikeWindow);
    }
    return v;
  }
  /* Read-only advice for probes/other lanes. With a sample argument
     it judges that sample against the live baseline without
     recording it; without one it reports the current detector. */
  function spikeAdvice(sample) {
    if (sample) {
      var baseline = spike.window.length >= CFG.spikeMinBaseline
        ? medianOf(spike.window) : null;
      return spikeVerdict({ sample: sample, baseline: baseline,
        streak: spike.streak });
    }
    return {
      level: spike.level, spiking: spike.level !== 'none',
      streak: spike.streak, reasons: spike.reasons.slice(),
      actions: spike.level === 'none' ? [] : spikeActions(),
      claimsSavings: false, numbers: spike.lastNumbers,
      baselineMedian: spike.window.length >= CFG.spikeMinBaseline
        ? medianOf(spike.window) : null,
      windowSamples: spike.window.length,
      note: 'advisory only: nothing was shed by this call and no ' +
        'recovered draw, time or frame rate is claimed'
    };
  }
  function sheddingActive() {
    return spike.level === 'shed' && spike.shedSinceMs > 0 &&
      (wallMs() - spike.shedSinceMs) < CFG.shedDeferMaxMs;
  }

  /* ---- 2. adaptive tier assist, coordinated with md4 ---------------- */
  var tierCtl = {
    breach: 0, lastStepAt: 0, lastSeenTier: null,
    lastDownAt: 0, lastMd4Steps: null,
    cooldownMs: CFG.tierCooldownMs, lastWhy: null
  };
  /* Pure verdict: recent sample + tier facts -> decision.
     Exported for probes/self-test; no side effects. */
  function tierVerdict(input) {
    input = input || {};
    var s = input.sample || {};
    var breach = isNum(input.breach) ? input.breach : 0;
    var overDraw = isNum(s.draw) && isNum(s.drawCeil) &&
      s.draw > s.drawCeil;
    var overTris = isNum(s.tris) && isNum(s.trisCeil) &&
      s.tris > s.trisCeil;
    var slowFrame = isNum(s.frameEmaMs) &&
      s.frameEmaMs > CFG.frameSlowMs;
    var breaching = overDraw || overTris || slowFrame;
    var why = overDraw ? 'draw-over-ceil'
      : overTris ? 'tris-over-ceil' : 'frame-ema-slow';
    if (!breaching)
      return { action: 'none', breach: 0, why: 'within-budget' };
    var nextBreach = Math.min(breach + 1, CFG.breachCap);
    if (!isNum(s.tier))
      return { action: 'none', breach: nextBreach, why: 'no-master-tier' };
    if (s.tier >= 3)
      return { action: 'none', breach: nextBreach,
        why: 'already-emergency' };
    if (nextBreach < CFG.breachSamples)
      return { action: 'watch', breach: nextBreach, why: why };
    if (input.md4Assisting)
      return { action: 'defer', breach: nextBreach,
        why: 'md4-assist-owns-tier-step' };
    if (input.now - (input.lastDownAt || 0) < CFG.tierCoordMs)
      return { action: 'defer', breach: 0,
        why: 'tier-already-stepped-by-other-lane' };
    if (input.now - (input.lastStepAt || 0) < input.cooldownMs)
      return { action: 'defer', breach: nextBreach, why: 'cooldown' };
    return { action: 'step-down', breach: 0, toTier: s.tier + 1,
      why: why + '-sustained' };
  }
  function tierTick(sample) {
    var m = master();
    if (!m || !isNum(sample.tier)) return;
    if (tierCtl.lastSeenTier !== null &&
        sample.tier > tierCtl.lastSeenTier)
      tierCtl.lastDownAt = wallMs(); /* someone else stepped down */
    tierCtl.lastSeenTier = sample.tier;
    var md4 = md4State();
    var md4Assisting = !!(md4 && md4.enabled && md4.mode === 'assist');
    if (md4 && md4.tier && isNum(md4.tier.steps)) {
      if (tierCtl.lastMd4Steps !== null &&
          md4.tier.steps > tierCtl.lastMd4Steps)
        tierCtl.lastDownAt = wallMs(); /* md4 stepped since last tick */
      tierCtl.lastMd4Steps = md4.tier.steps;
    }
    var v = tierVerdict({
      sample: sample, breach: tierCtl.breach, now: wallMs(),
      lastDownAt: tierCtl.lastDownAt, lastStepAt: tierCtl.lastStepAt,
      cooldownMs: tierCtl.cooldownMs, md4Assisting: md4Assisting
    });
    tierCtl.breach = v.breach;
    tierCtl.lastWhy = v.why;
    if (v.action === 'defer') ST.tierDefers++;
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
      ? Math.min(tierCtl.cooldownMs * 2, CFG.tierCooldownMaxMs)
      : CFG.tierCooldownMs;
  }

  /* ---- 3. chunked disposal queue ------------------------------------- */
  var queue = [];      /* {name, root|null, enqueuedAt} */
  var queuedNames = new Set();
  var ledger = [];     /* bounded release records */
  function ledgerPush(rec) {
    ledger.push(rec);
    if (ledger.length > CFG.ledgerMax)
      ledger.splice(0, ledger.length - CFG.ledgerMax);
  }
  function enqueue(item) {
    function refuse(why) {
      ST.releaseRefusals++;
      return { refused: why };
    }
    if (!enabled) return refuse('kill-switch-off');
    if (!item.name || typeof item.name !== 'string')
      return refuse('bad-name');
    if (item.name.length > CFG.nameMax) return refuse('name-too-long');
    if (queuedNames.has(item.name)) return refuse('already-queued');
    if (queue.length >= CFG.queueMax) return refuse('queue-full');
    if (!master()) return refuse('no-master-perf');
    queue.push({ name: item.name, root: item.root || null,
      enqueuedAt: wallMs() });
    queuedNames.add(item.name);
    ST.queued++;
    ensureTimer();
    return { queued: true, depth: queue.length };
  }
  function processStep(budgetMs, force) {
    if (!force && queue.length && sheddingActive()) {
      ST.disposalDeferred++;
      return { processed: [], depth: queue.length, ms: 0,
        deferred: 'draw-spike-shedding' };
    }
    var budget = isNum(budgetMs) ? budgetMs : CFG.processBudgetMs;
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

  /* ---- 4. soak + trend ------------------------------------------------ */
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
      if (list[i] && isNum(list[i][key]) && isNum(list[i].atMs))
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
  function drawStats(list) {
    var vals = [];
    for (var i = 0; i < list.length; i++)
      if (list[i] && isNum(list[i].draw)) vals.push(list[i].draw);
    if (!vals.length) return null;
    var sorted = vals.slice().sort(function (a, b) { return a - b; });
    var p95i = Math.min(sorted.length - 1,
      Math.floor(sorted.length * 0.95));
    return { n: vals.length, min: sorted[0],
      max: sorted[sorted.length - 1], p95: sorted[p95i],
      median: medianOf(vals) };
  }
  /* trend() reads the bounded ring; trend(samples) judges a caller
     list (probe captures), capped to the last trendMaxPoints. */
  function trend(input) {
    var list = Array.isArray(input)
      ? input.slice(-CFG.trendMaxPoints) : ringList();
    var heap = slopePerMin(list, 'heapMB');
    var draw = slopePerMin(list, 'draw');
    var tris = slopePerMin(list, 'tris');
    var geo = slopePerMin(list, 'geometries');
    var tex = slopePerMin(list, 'textures');
    var spanMs = list.length >= 2 &&
      isNum(list[0].atMs) && isNum(list[list.length - 1].atMs)
      ? list[list.length - 1].atMs - list[0].atMs : 0;
    var verdict = 'insufficient-samples';
    if (list.length >= 3) {
      if (!heap) verdict = 'heap-unavailable-on-this-platform';
      else if (spanMs < CFG.trendMinSpanMs)
        verdict = 'insufficient-span';
      else if (heap.slopePerMin > 2 && heap.delta > 10)
        verdict = 'leak-suspect';
      else verdict = 'flat-within-noise';
    }
    return { samples: list.length, spanMs: spanMs, heap: heap,
      draw: draw, tris: tris, geometries: geo, textures: tex,
      drawStats: drawStats(list), verdict: verdict,
      claimsSavings: false,
      note: 'Chrome heap is quantised and absent on iOS; ' +
        'streaming raises geo/tex/draw/tris without leaking; ' +
        'a slope is a smoke alarm, not a leak proof' };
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
  function tickBody() {
    if (!enabled) return;
    ST.ticks++;
    if (ST.ticks % CFG.killCheckEveryTicks === 0 && killed()) {
      standDown('kill-key-flipped');
      return;
    }
    if (soak.on && soak.untilMs && wallMs() >= soak.untilMs)
      soak.on = false;
    var needSample = soak.on || (ST.mode === 'assist' && master());
    if (needSample &&
        (!soak.on || wallMs() - soak.lastAt >= soak.everyMs)) {
      var s = censusFast(soak.on ? 'soak' : 'tier-watch');
      if (soak.on) {
        soak.lastAt = wallMs(); soak.samples++; ST.soakSamples++;
      }
      spikeObserve(s);
      tierTick(s);
    }
    /* own disposal work yields to a sustained draw spike, bounded
       by shedDeferMaxMs inside sheddingActive() */
    if (queue.length) processStep();
  }
  function tick() {
    timer = null;
    if (!enabled) return;
    try { tickBody(); } catch (e) { err('tick', e); }
    /* keep ticking while assist/soak/queue need it; observe mode
       with nothing queued parks the timer entirely */
    if (enabled && (ST.mode === 'assist' || soak.on || queue.length))
      ensureTimer();
  }
  function standDown(why) {
    enabled = false;
    stopTimer();
    soak.on = false;
    /* queued releases are dropped, never executed after stand-down */
    var dropped = queue.length;
    queue = []; queuedNames.clear();
    spike.level = 'none'; spike.streak = 0; spike.shedSinceMs = 0;
    ST.lastError = ST.lastError || ('stand-down:' + why);
    return { off: true, why: why, droppedQueue: dropped };
  }

  /* ---- self-test (fast, fake seams, restores counters) ----------------- */
  function selfTest() {
    var checks = [];
    function ck(name, cond, extra) {
      checks.push({ name: name, ok: !!cond,
        extra: cond ? undefined : String(extra || '') });
    }
    ck('version', VERSION === 'md5-perf-1');
    ck('kill-key', KILL_KEY === 'dale.md5PerfEnabled.v1');
    ck('limits', CFG.ringSize === 180 && CFG.queueMax === 32 &&
      CFG.ledgerMax === 96 && CFG.spikeWindow === 30 &&
      CFG.trendMaxPoints === 180);
    if (!enabled) {
      ck('kill-inert-enqueue', enqueue({ name: 'x' }).refused ===
        'kill-switch-off');
      ck('kill-inert-soak', startSoak({}).refused === 'kill-switch-off');
      ck('kill-census-readable', typeof censusFast('self').costMs ===
        'number');
      ck('kill-trend-readable', typeof trend([]).verdict === 'string');
      var p0 = checks.filter(function (c) { return c.ok; }).length;
      return { ok: p0 === checks.length, pass: p0,
        total: checks.length, version: VERSION, enabled: false,
        checks: checks };
    }
    var saved = { censuses: ST.censuses, queued: ST.queued,
      released: ST.released, refusals: ST.releaseRefusals,
      ledgerLen: ledger.length, ringHead: ringHead,
      ringCount: ringCount };
    /* tier verdict pure cases */
    var base = { now: 100000, lastDownAt: 0, lastStepAt: 0,
      cooldownMs: 8000, md4Assisting: false };
    var hot = { draw: 2264, drawCeil: 875, tris: 900000,
      trisCeil: 1500000, frameEmaMs: 20, tier: 1 };
    var v = tierVerdict(Object.assign({}, base,
      { sample: hot, breach: 0 }));
    ck('tier-watch', v.action === 'watch' && v.breach === 1, v.why);
    v = tierVerdict(Object.assign({}, base, { sample: hot, breach: 4 }));
    ck('tier-step', v.action === 'step-down' && v.toTier === 2, v.why);
    v = tierVerdict(Object.assign({}, base,
      { sample: hot, breach: 4, md4Assisting: true }));
    ck('tier-defer-md4', v.action === 'defer' &&
      v.why === 'md4-assist-owns-tier-step', v.why);
    v = tierVerdict(Object.assign({}, base, { breach: 4,
      sample: { draw: 100, drawCeil: 875, tris: 2000000,
        trisCeil: 1500000, frameEmaMs: 20, tier: 1 } }));
    ck('tier-tris-breach', v.action === 'step-down' &&
      v.why === 'tris-over-ceil-sustained', v.why);
    v = tierVerdict(Object.assign({}, base, { breach: 4,
      sample: { draw: 100, drawCeil: 875, tris: 1, trisCeil: 9,
        frameEmaMs: 20, tier: 1 } }));
    ck('tier-clear', v.action === 'none' && v.breach === 0, v.why);
    v = tierVerdict(Object.assign({}, base, { breach: 9,
      sample: { draw: 2264, drawCeil: 700, tris: 1, trisCeil: 9,
        frameEmaMs: 90, tier: 3 } }));
    ck('tier-emergency-floor', v.action === 'none', v.why);
    /* spike advisory pure cases: advisory only, no numeric claim */
    var sv = spikeVerdict({ baseline: 600, streak: 0,
      sample: { draw: 650, drawCeil: 875, frameEmaMs: 20 } });
    ck('spike-none', sv.level === 'none' && sv.actions.length === 0);
    sv = spikeVerdict({ baseline: 600, streak: 2,
      sample: { draw: 2264, drawCeil: 875, frameEmaMs: 60 } });
    ck('spike-shed', sv.level === 'shed' && sv.streak === 3,
      sv.level);
    ck('spike-advisory-only', sv.claimsSavings === false &&
      sv.actions.length > 0 && sv.actions.every(function (a) {
        return a.advisoryOnly === true &&
          a.expectedEffect === 'unmeasured';
      }));
    /* disposal queue against a fake master, restored after */
    var prevMaster = root.__NRMasterPerf;
    var groups = new Map(), released = [];
    root.__NRMasterPerf = {
      state: function () { return { tier: 1, tierName: 'balanced',
        auto: true, frameEmaMs: 20 }; },
      tiers: function () {
        return [{ drawCeil: 950, trisCeil: 1700000 },
          { drawCeil: 875, trisCeil: 1500000 },
          { drawCeil: 800, trisCeil: 1350000 },
          { drawCeil: 700, trisCeil: 1100000 }];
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
    ck('queue-enqueue', enqueue({ name: '__md5self', root: {} }).queued ===
      true);
    ck('queue-duplicate-refused',
      enqueue({ name: '__md5self', root: {} }).refused ===
        'already-queued');
    ck('queue-name-limit',
      enqueue({ name: new Array(90).join('x') }).refused ===
        'name-too-long');
    var pr = processStep(50, true);
    ck('queue-processed', pr.processed.length === 1 &&
      released[0] === '__md5self' && pr.depth === 0,
      JSON.stringify(pr));
    ck('queue-unknown-refused', (function () {
      enqueue({ name: '__md5ghost' });
      var r = processStep(50, true);
      return r.depth === 0 && released.length === 1;
    })());
    queue = savedQueue; queuedNames = savedNames;
    if (prevMaster === undefined) delete root.__NRMasterPerf;
    else root.__NRMasterPerf = prevMaster;
    tierCache = { at: 0, tiers: null };
    /* census flat + trend over an injected bounded series */
    var c = censusFast('selftest');
    ck('census-flat', typeof c.costMs === 'number' &&
      'draw' in c && 'tris' in c && 'trisCeil' in c &&
      !('counts' in c));
    var series = [], i;
    for (i = 0; i < 7; i++)
      series.push({ atMs: i * 10000, heapMB: 100 + i * 5,
        draw: 600 + i * 10, tris: 900000 + i * 1000,
        geometries: 100, textures: 50 });
    var tr = trend(series);
    ck('trend-slopes', tr.heap && tr.heap.slopePerMin > 2 &&
      tr.draw && tr.tris && tr.drawStats &&
      tr.drawStats.max === 660, JSON.stringify(tr.heap));
    ck('trend-leak-suspect', tr.verdict === 'leak-suspect', tr.verdict);
    ck('trend-short-span', trend(series.slice(0, 3)).verdict ===
      'insufficient-span');
    ck('trend-bounded', trend(new Array(500).fill(series[0])).samples ===
      CFG.trendMaxPoints);
    ST.censuses = saved.censuses;
    ST.queued = saved.queued;
    ST.released = saved.released;
    ST.releaseRefusals = saved.refusals;
    ledger.length = saved.ledgerLen;
    ringHead = saved.ringHead;
    ringCount = saved.ringCount;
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
      ring: ringCount, ringMax: CFG.ringSize, seams: seams,
      tier: { breach: tierCtl.breach, why: tierCtl.lastWhy,
        steps: ST.tierSteps, defers: ST.tierDefers,
        lastApplyMs: ST.lastApplyMs, cooldownMs: tierCtl.cooldownMs },
      spike: { level: spike.level, streak: spike.streak,
        reasons: spike.reasons.slice(),
        windowSamples: spike.window.length,
        windowMax: CFG.spikeWindow,
        watches: ST.spikeWatches, sheds: ST.spikeSheds,
        sheddingActive: sheddingActive(),
        disposalDeferred: ST.disposalDeferred },
      disposal: { depth: queue.length, depthMax: CFG.queueMax,
        queued: ST.queued, released: ST.released,
        refusals: ST.releaseRefusals, ledger: ledger.slice(-8),
        ledgerMax: CFG.ledgerMax },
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
    tierVerdict: tierVerdict,
    spikeVerdict: spikeVerdict, spikeAdvice: spikeAdvice,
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
    /* probe/test door: run one tick body now, bounded, without
       disturbing the shared timer schedule */
    tickNow: function () {
      if (!enabled) return { refused: 'kill-switch-off' };
      try { tickBody(); } catch (e) { err('tickNow', e); }
      return state();
    },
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
  root.__NRMd5Perf = api;
  if (enabled) ensureTimer();
  if (typeof module !== 'undefined' && module.exports)
    module.exports = api;
})();

