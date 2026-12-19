
/* ---- master-directive/perf/module.js (tail, after perf-stage) ---- */
/* ============================================================================
   NR MASTER-DIRECTIVE — PERFORMANCE (additive, test-build only)
   ----------------------------------------------------------------------------
   Layers ON TOP of the shipped systems, replaces none of them:
     - nr15Perf / GFX16 adaptive resolution + quality tier (closure)
     - governor shed ladder + cast distance cull (closure, step 0..4)
     - perf-stage telemetry / staged entry / disposal registry
       (window.__NRPerfStage, spliced at file tail)
   This module adds what those do not have:
     1. Adaptive quality tiers 0..3 with hysteresis + cooldown, driven by
        frame-time EMA and renderer.info draw/tris ceilings. Tier actions
        are REVERSIBLE and content-preserving: pixel-ratio CEILING only
        (never raises above what the game itself set; the game's own
        governor re-raises on its tick when the ceiling lifts),
        anisotropy clamp (originals recorded, restored), and the culling
        guards below. No content is cut, hidden permanently, or resized
        for file size — ever.
     2. Frustum-cull guard: re-enables frustumCulled on meshes where it is
        provably safe (regular Mesh, not skinned/instanced/sprite/points,
        non-shader material, finite bounding sphere). Three.js culls with
        the live world matrix, so moving meshes stay correct; only
        deforming/shader-displaced/instanced-spread meshes need it off.
        Every change is tracked and restored exactly on off()/tier 0.
     3. Opt-in distance cull with hysteresis for objects the owner of a
        system marks userData.mdCullRadius (world units). Only objects
        this module hid are ever unhidden.
     4. Disposal guards: disposeTreeSafe() first censuses what the LIVE
        scene still references outside the target tree and SKIPS shared
        geometry/material/texture (the perf-stage registry's known gap),
        walks shader uniforms + skeleton bone textures, dedupes by object
        identity, and reports exactly what was disposed vs protected.
        Registry release is retryable (entry removed only after success)
        and re-registering a name never orphans the old root silently.
     5. Mobile viewport classification (844x390 landscape / 390x844
        portrait / other) with per-orientation pixel ceilings; resize is
        observed, never driven — this module never calls setSize.
   Kill switch: localStorage dale.masterPerfEnabled.v1 = '0' before load,
   or __NRMasterPerf.off() at runtime. Off = truly inert: no frame loop,
   no listeners, all mutators no-op, every tracked change restored,
   state()/audit() still readable.
   Splice: own <script type="text/nr-deferred"> block at file tail, AFTER perf-stage. Needs only
   the HQ seam window.__NRPerfScene (function or object). Without the
   seam every scene operation reports unavailable and nothing throws.
   Census cost of this file: +1 frame-callback textual site (all callers
   go through raf()), +2 listeners (resize, visibilitychange), 0 timers,
   0 geometry, 0 textures, 0 save keys. One figure-variable name rule:
   no figure variable in this file.
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'master-perf-1';
  var KEY = 'dale.masterPerfEnabled.v1';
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

  /* ---- tiers ------------------------------------------------------------
     pixelCeil: ceiling only. anisoCap: clamp, originals restored.
     drawCeil/trisCeil: sustained breach counts toward downgrade.
     frameSlowMs/frameFastMs: EMA bands (30 fps floor on mobile cadence
     gate means ~33 ms is healthy; slow starts well above it). */
  var TIERS = [
    { name: 'full',    pixelCeil: 99,   anisoCap: 8, drawCeil: 950,  trisCeil: 1700000, frustumGuard: false, distCull: false },
    { name: 'balanced',pixelCeil: 1.10, anisoCap: 4, drawCeil: 875,  trisCeil: 1500000, frustumGuard: true,  distCull: true },
    { name: 'saver',   pixelCeil: 0.95, anisoCap: 2, drawCeil: 800,  trisCeil: 1350000, frustumGuard: true,  distCull: true },
    { name: 'emergency',pixelCeil: 0.80, anisoCap: 1, drawCeil: 700, trisCeil: 1150000, frustumGuard: true,  distCull: true }
  ];
  var FRAME_SLOW_MS = 46, FRAME_FAST_MS = 36;
  var SLOW_WINDOWS_TO_DROP = 3, FAST_WINDOWS_TO_RAISE = 6;
  var COOLDOWN_MS = 10000, WINDOW_FRAMES = 90;

  var ST = {
    tier: 1, auto: true, errors: 0, lastError: null,
    frameEmaMs: 0, framesSeen: 0, slowWindows: 0, fastWindows: 0,
    lastTierChangeMs: 0, tierChanges: 0, evaluations: 0,
    lastDraw: null, lastTris: null, viewport: null,
    frustumFixed: 0, distHidden: 0, anisoClamped: 0,
    disposed: { geometry: 0, material: 0, texture: 0, protectedShared: 0 },
    running: false
  };
  var frustumTouched = new Set();   /* meshes we set frustumCulled=true */
  var distHiddenSet = new Set();    /* objects we hid by distance */
  var anisoOriginals = new Map();   /* texture -> original anisotropy */
  var registry = new Map();         /* name -> root object */
  var rafId = 0, winFrames = 0, winSlow = 0, lastTs = 0;
  /* full-scene scans are expensive (measured ~200 ms sandbox traversal of
     ~18k objects): cache them. A rescan happens on tier change, when the
     scene root child count or uploaded-geometry count changes, or after
     SCAN_MAX_AGE_MS — never per evaluation window. */
  var SCAN_MAX_AGE_MS = 30000, lastScanMs = -1e9, lastScanSig = '';
  var distOptIns = [];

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
  function playing() {
    try {
      if (root.__NRUrgent && root.__NRUrgent.debug) {
        var d = root.__NRUrgent.debug();
        return !!(d && d.playing && !d.paused);
      }
    } catch (e) {}
    return true; /* no seam for play state: assume active, visibility gates */
  }

  /* ---- viewport --------------------------------------------------------- */
  function classifyViewport(w, h) {
    if (w === 844 && h === 390) return 'landscape-844x390';
    if (w === 390 && h === 844) return 'portrait-390x844';
    if (w > h) return 'landscape-other';
    if (h > w) return 'portrait-other';
    return 'square';
  }
  function readViewport() {
    var w = 0, h = 0, dpr = 1;
    try { w = root.innerWidth || 0; h = root.innerHeight || 0; dpr = root.devicePixelRatio || 1; } catch (e) {}
    ST.viewport = { w: w, h: h, dpr: dpr, kind: classifyViewport(w, h) };
    return ST.viewport;
  }

  /* ---- texture walk (shared by audit / aniso / disposal) ---------------- */
  var TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap',
    'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'displacementMap',
    'lightMap', 'envMap'];
  function texturesOfMaterial(mat, out) {
    if (!mat) return;
    for (var i = 0; i < TEX_SLOTS.length; i++) {
      var t = mat[TEX_SLOTS[i]];
      if (t && t.isTexture) out.add(t);
    }
    if (mat.uniforms) {
      var keys = Object.keys(mat.uniforms);
      for (var j = 0; j < keys.length; j++) {
        var v = mat.uniforms[keys[j]] && mat.uniforms[keys[j]].value;
        if (v && v.isTexture) out.add(v);
        else if (Array.isArray(v)) {
          for (var k = 0; k < v.length; k++) if (v[k] && v[k].isTexture) out.add(v[k]);
        }
      }
    }
  }
  function materialsOf(node) {
    if (!node || !node.material) return [];
    return Array.isArray(node.material) ? node.material : [node.material];
  }
  function collectResources(top, into) {
    if (!top || !top.traverse) return into;
    top.traverse(function (node) {
      if (node.geometry) into.geometry.add(node.geometry);
      var ms = materialsOf(node);
      for (var i = 0; i < ms.length; i++) {
        if (ms[i]) { into.material.add(ms[i]); texturesOfMaterial(ms[i], into.texture); }
      }
      if (node.skeleton && node.skeleton.boneTexture) into.texture.add(node.skeleton.boneTexture);
    });
    return into;
  }
  function emptyRes() {
    return { geometry: new Set(), material: new Set(), texture: new Set() };
  }

  /* ---- audit: measured census, no mutation ------------------------------ */
  function audit() {
    var o = seam();
    var base = { version: VERSION, enabled: enabled, tier: ST.tier,
      tierName: TIERS[ST.tier].name, viewport: readViewport(),
      seamPresent: !!o };
    if (!o || !o.scene) { base.available = false; return base; }
    var c = { objects: 0, meshes: 0, visibleMeshes: 0, skinned: 0,
      instanced: 0, instancedCount: 0, sprites: 0, frustumOff: 0,
      frustumOffVisible: 0, frustumGuardCandidates: 0, distCullOptIns: 0,
      estTrisVisible: 0, transparentVisible: 0 };
    var res = emptyRes();
    function visChain(n) {
      while (n) { if (n.visible === false) return false; n = n.parent; }
      return true;
    }
    try {
      o.scene.traverse(function (node) {
        c.objects++;
        if (node.isSprite) c.sprites++;
        if (node.userData && typeof node.userData.mdCullRadius === 'number') c.distCullOptIns++;
        if (!node.isMesh && !node.isSkinnedMesh) return;
        c.meshes++;
        if (node.isSkinnedMesh) c.skinned++;
        if (node.isInstancedMesh) { c.instanced++; c.instancedCount += (node.count || 0); }
        if (node.frustumCulled === false) {
          c.frustumOff++;
          if (frustumGuardSafe(node)) c.frustumGuardCandidates++;
        }
        if (node.geometry) res.geometry.add(node.geometry);
        var ms = materialsOf(node);
        for (var i = 0; i < ms.length; i++) {
          if (ms[i]) { res.material.add(ms[i]); texturesOfMaterial(ms[i], res.texture); }
        }
        var tris = 0, g = node.geometry;
        if (g) {
          var cnt = g.index ? g.index.count
            : (g.attributes && g.attributes.position ? g.attributes.position.count : 0);
          tris = Math.floor(cnt / 3) * (node.isInstancedMesh ? (node.count || 1) : 1);
        }
        if (visChain(node)) {
          c.visibleMeshes++;
          c.estTrisVisible += tris;
          if (node.frustumCulled === false) c.frustumOffVisible++;
          if (ms.some(function (m) { return m && m.transparent; })) c.transparentVisible++;
        }
      });
    } catch (e) { err('audit', e); }
    var texBytes = 0, texSized = 0, largest = [];
    res.texture.forEach(function (t) {
      var im = t.image;
      var w = im && (im.width || im.videoWidth), h = im && (im.height || im.videoHeight);
      if (w && h) {
        var b = w * h * 4 * (t.generateMipmaps === false ? 1 : 1.34);
        texBytes += b; texSized++;
        largest.push({ w: w, h: h, mb: +(b / 1048576).toFixed(2) });
      }
    });
    largest.sort(function (a, b) { return b.mb - a.mb; });
    var info = null;
    try {
      if (o.renderer && o.renderer.info) {
        info = { calls: o.renderer.info.render.calls,
          triangles: o.renderer.info.render.triangles,
          geometries: o.renderer.info.memory.geometries,
          textures: o.renderer.info.memory.textures,
          programs: o.renderer.info.programs ? o.renderer.info.programs.length : null };
      }
    } catch (e) {}
    base.available = true;
    base.census = c;
    base.uniqueGeometries = res.geometry.size;
    base.uniqueMaterials = res.material.size;
    base.uniqueTextures = res.texture.size;
    base.texturesSized = texSized;
    base.textureEstMB = +(texBytes / 1048576).toFixed(1);
    base.largestTextures = largest.slice(0, 6);
    base.rendererInfo = info;
    base.pixelRatio = o.renderer ? o.renderer.getPixelRatio() : null;
    base.canvas = o.renderer
      ? { w: o.renderer.domElement.width, h: o.renderer.domElement.height } : null;
    base.heapMB = (typeof performance !== 'undefined' && performance.memory)
      ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null;
    base.domNodes = (typeof document !== 'undefined')
      ? document.getElementsByTagName('*').length : null;
    return base;
  }

  /* ---- frustum guard ------------------------------------------------------ */
  function frustumGuardSafe(node) {
    if (!node || !node.isMesh) return false;
    if (node.isSkinnedMesh || node.isInstancedMesh) return false;
    if (node.userData && node.userData.mdKeepFrustumOff) return false;
    var ms = materialsOf(node);
    for (var i = 0; i < ms.length; i++) {
      if (ms[i] && ms[i].isShaderMaterial) return false;
    }
    var g = node.geometry;
    if (!g) return false;
    try {
      if (!g.boundingSphere && g.computeBoundingSphere) g.computeBoundingSphere();
    } catch (e) { return false; }
    var bs = g.boundingSphere;
    if (!bs || !isFinite(bs.radius) || bs.radius <= 0) return false;
    /* huge spheres (ground, sky, landmarks) gain nothing and risk a
       wrong bound hiding the world: leave them exactly as shipped */
    if (bs.radius > 400) return false;
    return true;
  }
  function scanSig(o) {
    var kids = (o.scene && o.scene.children) ? o.scene.children.length : -1;
    var geos = -1;
    try { geos = o.renderer.info.memory.geometries; } catch (e) {}
    return kids + '/' + geos;
  }
  function applyFrustumGuard(force) {
    var o = seam();
    if (!o || !o.scene) return 0;
    var sig = scanSig(o);
    if (!force && sig === lastScanSig &&
        nowMs() - lastScanMs < SCAN_MAX_AGE_MS) return 0; /* cached */
    lastScanSig = sig; lastScanMs = nowMs();
    var fixed = 0;
    distOptIns = [];
    try {
      o.scene.traverse(function (node) {
        if (node.userData && typeof node.userData.mdCullRadius === 'number')
          distOptIns.push(node);
        if (node.isMesh && node.frustumCulled === false && frustumGuardSafe(node)) {
          node.frustumCulled = true;
          frustumTouched.add(node);
          fixed++;
        }
      });
    } catch (e) { err('frustumGuard', e); }
    ST.frustumFixed = frustumTouched.size;
    return fixed;
  }
  function restoreFrustumGuard() {
    var n = 0;
    frustumTouched.forEach(function (node) {
      try { node.frustumCulled = false; n++; } catch (e) {}
    });
    frustumTouched.clear();
    ST.frustumFixed = 0;
    return n;
  }

  /* ---- opt-in distance cull ---------------------------------------------- */
  function applyDistCull() {
    var o = seam();
    if (!o || !o.scene || !o.camera) return 0;
    var cx = o.camera.position.x, cz = o.camera.position.z, hidden = 0;
    try {
      distOptIns.forEach(function (node) {
        var r = node.userData && node.userData.mdCullRadius;
        if (typeof r !== 'number' || !(r > 0)) return;
        var p = node.position;
        if (!p) return;
        /* world position without allocating: walk parents */
        var wx = p.x, wz = p.z, par = node.parent;
        while (par) { if (par.position) { wx += par.position.x; wz += par.position.z; } par = par.parent; }
        var d = Math.hypot(wx - cx, wz - cz);
        if (d > r && node.visible) { node.visible = false; distHiddenSet.add(node); }
        else if (d < r * 0.9 && distHiddenSet.has(node)) {
          node.visible = true; distHiddenSet.delete(node);
        }
      });
    } catch (e) { err('distCull', e); }
    distHiddenSet.forEach(function () { hidden++; });
    ST.distHidden = hidden;
    return hidden;
  }
  function restoreDistCull() {
    var n = 0;
    distHiddenSet.forEach(function (node) {
      try { node.visible = true; n++; } catch (e) {}
    });
    distHiddenSet.clear();
    ST.distHidden = 0;
    return n;
  }

  /* ---- anisotropy clamp ---------------------------------------------------- */
  function applyAnisoCap(cap) {
    var o = seam();
    if (!o || !o.scene) return 0;
    var res = collectResources(o.scene, emptyRes());
    var clamped = 0;
    res.texture.forEach(function (t) {
      try {
        if (typeof t.anisotropy !== 'number') return;
        if (!anisoOriginals.has(t)) anisoOriginals.set(t, t.anisotropy);
        var orig = anisoOriginals.get(t);
        var want = Math.min(orig, cap);
        if (t.anisotropy !== want) { t.anisotropy = want; t.needsUpdate = true; }
        if (want < orig) clamped++;
      } catch (e) {}
    });
    ST.anisoClamped = clamped;
    return clamped;
  }
  function restoreAniso() {
    var n = 0;
    anisoOriginals.forEach(function (orig, t) {
      try {
        if (t.anisotropy !== orig) { t.anisotropy = orig; t.needsUpdate = true; n++; }
      } catch (e) {}
    });
    anisoOriginals.clear();
    ST.anisoClamped = 0;
    return n;
  }

  /* ---- pixel ceiling (never raises, never setSize) ------------------------ */
  function applyPixelCeiling() {
    var o = seam();
    if (!o || !o.renderer) return null;
    var ceil = TIERS[ST.tier].pixelCeil;
    try {
      var cur = o.renderer.getPixelRatio();
      if (cur > ceil + 0.01) { o.renderer.setPixelRatio(ceil); return ceil; }
      return cur;
    } catch (e) { err('pixelCeiling', e); return null; }
  }

  /* ---- tier engine ---------------------------------------------------------- */
  function applyTier(tier, why) {
    tier = Math.max(0, Math.min(TIERS.length - 1, tier | 0));
    var changed = tier !== ST.tier;
    ST.tier = tier;
    if (changed) { ST.tierChanges++; ST.lastTierChangeMs = nowMs(); }
    var t = TIERS[tier];
    if (t.frustumGuard) applyFrustumGuard(true); else restoreFrustumGuard();
    if (t.distCull) applyDistCull(); else restoreDistCull();
    applyAnisoCap(t.anisoCap);
    applyPixelCeiling();
    return { tier: tier, name: t.name, why: why || 'manual', changed: changed };
  }
  function evaluate() {
    ST.evaluations++;
    var o = seam();
    var draw = null, tris = null;
    try {
      if (o && o.renderer && o.renderer.info) {
        draw = o.renderer.info.render.calls;
        tris = o.renderer.info.render.triangles;
      }
    } catch (e) {}
    if (typeof draw === 'number' && draw > 0) ST.lastDraw = draw;
    if (typeof tris === 'number' && tris > 0) ST.lastTris = tris;
    var t = TIERS[ST.tier];
    var slow = ST.frameEmaMs > FRAME_SLOW_MS ||
      (ST.lastDraw !== null && ST.lastDraw > t.drawCeil) ||
      (ST.lastTris !== null && ST.lastTris > t.trisCeil);
    var fast = ST.frameEmaMs > 0 && ST.frameEmaMs < FRAME_FAST_MS &&
      (ST.lastDraw === null || ST.lastDraw < t.drawCeil * 0.85) &&
      (ST.lastTris === null || ST.lastTris < t.trisCeil * 0.85);
    if (slow) { ST.slowWindows++; ST.fastWindows = 0; }
    else if (fast) { ST.fastWindows++; ST.slowWindows = 0; }
    else { ST.slowWindows = 0; ST.fastWindows = 0; }
    if (!ST.auto) return { tier: ST.tier, action: 'manual-hold' };
    var cooled = nowMs() - ST.lastTierChangeMs > COOLDOWN_MS;
    if (ST.slowWindows >= SLOW_WINDOWS_TO_DROP && ST.tier < TIERS.length - 1) {
      ST.slowWindows = 0;
      return applyTier(ST.tier + 1, 'sustained-slow');
    }
    if (ST.fastWindows >= FAST_WINDOWS_TO_RAISE && ST.tier > 0 && cooled) {
      ST.fastWindows = 0;
      return applyTier(ST.tier - 1, 'sustained-fast');
    }
    /* steady state: keep guards fresh for newly built content, cheaply */
    if (t.frustumGuard) applyFrustumGuard();
    if (t.distCull) applyDistCull();
    applyPixelCeiling();
    return { tier: ST.tier, action: 'hold' };
  }

  /* ---- frame loop: parks when hidden, idles at menu/paused ---------------- */
  function tick(ts) {
    rafId = 0;
    if (!enabled) return;
    try {
      if (typeof document !== 'undefined' && document.hidden) {
        ST.running = false;
        return; /* visibilitychange resumes */
      }
      ST.running = true;
      if (lastTs && ts > lastTs) {
        var delta = ts - lastTs;
        if (delta < 1000) { /* ignore tab-switch / boot stalls */
          ST.frameEmaMs = ST.frameEmaMs
            ? ST.frameEmaMs * 0.92 + delta * 0.08 : delta;
          ST.framesSeen++;
        }
      }
      lastTs = ts;
      winFrames++;
      var need = playing() ? WINDOW_FRAMES : WINDOW_FRAMES * 4;
      if (winFrames >= need) { winFrames = 0; evaluate(); }
    } catch (e) { err('tick', e); }
    rafId = raf(tick);
  }
  function startLoop() {
    if (!enabled || rafId) return;
    lastTs = 0; winFrames = 0;
    rafId = raf(tick);
  }
  function stopLoop() {
    if (rafId && cafFn) { try { cafFn.call(root, rafId); } catch (e) {} }
    rafId = 0; ST.running = false;
  }
  function onResize() { readViewport(); if (enabled) applyPixelCeiling(); }
  function onVisibility() {
    if (typeof document !== 'undefined' && !document.hidden) startLoop();
  }

  /* ---- disposal guards ------------------------------------------------------ */
  function disposeTreeSafe(top, opts) {
    var report = { disposed: { geometry: 0, material: 0, texture: 0 },
      protectedShared: { geometry: 0, material: 0, texture: 0 },
      available: !!top, forced: !!(opts && opts.force) };
    if (!enabled) { report.refused = 'kill-switch-off'; return report; }
    if (!top) return report;
    try {
      var mine = collectResources(top, emptyRes());
      var live = emptyRes();
      if (!report.forced) {
        var o = seam();
        if (o && o.scene && o.scene !== top) {
          /* census live references EXCLUDING the target subtree */
          var inTop = new Set();
          if (top.traverse) top.traverse(function (n) { inTop.add(n); });
          o.scene.traverse(function (node) {
            if (inTop.has(node)) return;
            if (node.geometry) live.geometry.add(node.geometry);
            var ms = materialsOf(node);
            for (var i = 0; i < ms.length; i++) {
              if (ms[i]) { live.material.add(ms[i]); texturesOfMaterial(ms[i], live.texture); }
            }
            if (node.skeleton && node.skeleton.boneTexture) live.texture.add(node.skeleton.boneTexture);
          });
        }
      }
      ['texture', 'material', 'geometry'].forEach(function (kind) {
        mine[kind].forEach(function (res) {
          if (live[kind].has(res)) { report.protectedShared[kind]++; return; }
          try {
            if (res && typeof res.dispose === 'function') res.dispose();
            report.disposed[kind]++;
            if (kind === 'texture') anisoOriginals.delete(res);
          } catch (e) { err('dispose-' + kind, e); }
        });
      });
      ST.disposed.geometry += report.disposed.geometry;
      ST.disposed.material += report.disposed.material;
      ST.disposed.texture += report.disposed.texture;
      ST.disposed.protectedShared += report.protectedShared.geometry +
        report.protectedShared.material + report.protectedShared.texture;
      if (top.parent && top.parent.remove) top.parent.remove(top);
    } catch (e) { err('disposeTreeSafe', e); report.error = ST.lastError; }
    return report;
  }
  function registerGroup(name, top) {
    if (!enabled) return { ok: false, refused: 'kill-switch-off' };
    if (!name || !top) return { ok: false, refused: 'name-and-root-required' };
    if (registry.has(name) && registry.get(name) !== top) {
      return { ok: false, refused: 'name-in-use-release-first', name: name };
    }
    registry.set(name, top);
    return { ok: true, name: name, groups: registry.size };
  }
  function releaseGroup(name, opts) {
    if (!enabled) return { ok: false, refused: 'kill-switch-off' };
    if (!registry.has(name)) return { ok: false, refused: 'unknown-group', name: name };
    var top = registry.get(name);
    var report = disposeTreeSafe(top, opts);
    if (report.error) return { ok: false, retryable: true, name: name, report: report };
    registry.delete(name); /* only after success: failed release retries */
    return { ok: true, name: name, report: report, groups: registry.size };
  }

  /* ---- state / self-test ----------------------------------------------------- */
  function state() {
    return { version: VERSION, enabled: enabled, running: ST.running,
      tier: ST.tier, tierName: TIERS[ST.tier].name, auto: ST.auto,
      frameEmaMs: +ST.frameEmaMs.toFixed(1), framesSeen: ST.framesSeen,
      evaluations: ST.evaluations, tierChanges: ST.tierChanges,
      lastDraw: ST.lastDraw, lastTris: ST.lastTris,
      viewport: ST.viewport || readViewport(),
      frustumFixed: ST.frustumFixed, distHidden: ST.distHidden,
      anisoClamped: ST.anisoClamped, groups: Array.from(registry.keys()),
      disposed: ST.disposed, errors: ST.errors, lastError: ST.lastError };
  }
  function selfTest() {
    var checks = [];
    function ck(name, ok, detail) {
      checks.push({ name: name, ok: !!ok, detail: detail || '' });
    }
    ck('viewport-landscape', classifyViewport(844, 390) === 'landscape-844x390');
    ck('viewport-portrait', classifyViewport(390, 844) === 'portrait-390x844');
    ck('tiers-monotonic-pixel',
      TIERS[1].pixelCeil > TIERS[2].pixelCeil &&
      TIERS[2].pixelCeil > TIERS[3].pixelCeil);
    ck('tier0-restores', TIERS[0].frustumGuard === false && TIERS[0].distCull === false);
    /* frustum guard safety on fakes */
    function fakeMesh(extra) {
      var m = { isMesh: true, frustumCulled: false, userData: {},
        material: {}, geometry: { boundingSphere: { radius: 10 } } };
      Object.assign(m, extra || {});
      return m;
    }
    ck('frustum-safe-plain', frustumGuardSafe(fakeMesh()) === true);
    ck('frustum-unsafe-skinned', frustumGuardSafe(fakeMesh({ isSkinnedMesh: true })) === false);
    ck('frustum-unsafe-instanced', frustumGuardSafe(fakeMesh({ isInstancedMesh: true })) === false);
    ck('frustum-unsafe-shader',
      frustumGuardSafe(fakeMesh({ material: { isShaderMaterial: true } })) === false);
    ck('frustum-unsafe-huge',
      frustumGuardSafe(fakeMesh({ geometry: { boundingSphere: { radius: 900 } } })) === false);
    ck('frustum-unsafe-optout',
      frustumGuardSafe(fakeMesh({ userData: { mdKeepFrustumOff: true } })) === false);
    /* disposal: shared resource protected, private disposed, uniforms walked */
    var disposedBefore = Object.assign({}, ST.disposed);
    if (enabled) {
      var disposedCount = { shared: 0, priv: 0, uni: 0 };
      function res(key) { return { dispose: function () { disposedCount[key]++; } }; }
      var sharedGeo = res('shared'), privGeo = res('priv'), uniTex = res('uni');
      uniTex.isTexture = true;
      var sharedMat = { dispose: function () {} };
      function node(geo, mat) {
        return { geometry: geo, material: mat, children: [],
          traverse: function (fn) { fn(this); } };
      }
      var target = { children: [], parent: null,
        traverse: function (fn) {
          fn(this);
          fn(node(sharedGeo, sharedMat));
          fn(node(privGeo, { uniforms: { t: { value: uniTex } },
            dispose: function () {} }));
        } };
      var prevSeam = root.__NRPerfScene;
      root.__NRPerfScene = function () {
        return { scene: { traverse: function (fn) {
          fn(node(sharedGeo, sharedMat)); /* live scene still uses these */
        } }, renderer: null, camera: null };
      };
      var rep = disposeTreeSafe(target);
      if (prevSeam === undefined) delete root.__NRPerfScene;
      else root.__NRPerfScene = prevSeam;
      ck('dispose-protects-shared-geo', disposedCount.shared === 0 &&
        rep.protectedShared.geometry === 1, JSON.stringify(rep.protectedShared));
      ck('dispose-private-geo', disposedCount.priv === 1);
      ck('dispose-uniform-texture', disposedCount.uni === 1 &&
        rep.disposed.texture === 1);
      /* registry overwrite guard + retryable release */
      var g1 = { traverse: function (fn) { fn(this); }, parent: null };
      var g2 = { traverse: function (fn) { fn(this); }, parent: null };
      ck('registry-register', registerGroup('__selftest', g1).ok === true);
      ck('registry-overwrite-refused', registerGroup('__selftest', g2).ok === false);
      ck('registry-release', releaseGroup('__selftest').ok === true);
      ck('registry-release-unknown', releaseGroup('__selftest').ok === false);
    } else {
      ck('kill-switch-inert',
        disposeTreeSafe({ traverse: function () {} }).refused === 'kill-switch-off' &&
        registerGroup('x', {}).ok === false);
    }
    ST.disposed = disposedBefore; /* self-test fakes are not real disposal */
    var pass = checks.filter(function (x) { return x.ok; }).length;
    return { ok: pass === checks.length, pass: pass, total: checks.length,
      version: VERSION, enabled: enabled, checks: checks };
  }

  /* ---- public API ------------------------------------------------------------- */
  var api = {
    version: VERSION,
    state: state,
    audit: audit,
    selfTest: selfTest,
    tiers: function () { return TIERS.map(function (t) { return Object.assign({}, t); }); },
    setTier: function (tier) {
      if (!enabled) return { refused: 'kill-switch-off' };
      ST.auto = false;
      return applyTier(tier, 'manual');
    },
    setAuto: function (on) {
      if (!enabled) return { refused: 'kill-switch-off' };
      ST.auto = !!on;
      return { auto: ST.auto, tier: ST.tier };
    },
    evaluateNow: function () {
      if (!enabled) return { refused: 'kill-switch-off' };
      return evaluate();
    },
    disposeTreeSafe: disposeTreeSafe,
    registerGroup: registerGroup,
    releaseGroup: releaseGroup,
    off: function () {
      if (!enabled) return 'already off';
      enabled = false;
      stopLoop();
      var restored = { frustum: restoreFrustumGuard(),
        dist: restoreDistCull(), aniso: restoreAniso() };
      try { root.removeEventListener('resize', onResize); } catch (e) {}
      try {
        if (typeof document !== 'undefined')
          document.removeEventListener('visibilitychange', onVisibility);
      } catch (e) {}
      return { off: true, restored: restored,
        note: 'inert; pixel ceiling lifted, game governor re-raises ratio' };
    },
    on: function () {
      if (enabled) return 'already on';
      try {
        if (typeof localStorage !== 'undefined' &&
            localStorage.getItem(KEY) === '0')
          return 'kill switch set in storage; clear ' + KEY + ' and reload';
      } catch (e) {}
      enabled = true;
      install();
      return { on: true, tier: ST.tier };
    }
  };

  function install() {
    readViewport();
    try { root.addEventListener('resize', onResize); } catch (e) {}
    try {
      if (typeof document !== 'undefined')
        document.addEventListener('visibilitychange', onVisibility);
    } catch (e) {}
    /* start at balanced: guards on, ceiling = shipped mobile cap 1.10,
       so first paint is unchanged; auto engine moves from evidence */
    applyTier(ST.tier, 'install');
    startLoop();
  }
  if (enabled) {
    try { install(); } catch (e) { err('install', e); }
  }
  root.__NRMasterPerf = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
