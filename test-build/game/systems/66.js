/*NR-MD5-pinch*/
/* ============================================================================
   NR MASTER WAVE 5 — PINCH ZOOM EVERY VIEW (additive, test-build only)
   ----------------------------------------------------------------------------
   Base: test-build-dev/index.html md5 a6234845d401768c3b0b9e1548b75dc5
   (wave5 candidate; NOT edited, NOT published). HQ splices this file as
   its own <script type="text/nr-deferred"> block at the file tail, AFTER every wave5 lane, so
   its camPlace wrap is the outermost. No closing-script sequence.

   Owner ask: pinch zoom in/out in EVERY view — bird / chase / first /
   interior / vehicle — smooth, limited, no page-zoom conflict, and the
   analogue + buttons multi-touch must keep working.

   AUDIT OF THE BASE (what already existed, not redone):
   - Seven camera views: STREET/CLOSE/CLASSIC/HIGH/FAR/AERIAL (indices
     0-5, north-up height rig, camPlace(cx,cz,h,tilt,hMin,hMax)) plus
     CHASE appended at index 6 (__CC54). Driving reuses the same cycle
     with driveBase+speed rise. Pinch existed ONLY on CHASE (__IF60:
     canvas two-pointer, zoomF 0.4-2.2 / zoomD 0.45-1.9 distance
     factors, distance clamps foot 28-175 / drive 65-330, direct ratio
     with NO damping) and on the __IF60 free camera. Every north-up
     view had no pinch at all.
   - No true first-person view ships in this base (no firstPerson /
     cockpit / eye-cam seam). STREET (tilt 38, foot 125) is the lowest,
     closest view; it gets the FOV-zoom treatment below and is reported
     as mode 'first' so the mechanism is real, tested and ready to move
     onto a true FP view the day one lands. This is named, not hidden.
   - Interior = NR98 safe-house/venue room: separate camera (fov 43,
     position reset every nr98Frame), S.paused stays true inside, and
     #nr98Room overlay (pointer-events:auto) covers the canvas, so the
     pinch surface there is the overlay background, never its buttons.
   - Page zoom already guarded: viewport maximum-scale=1 +
     user-scalable=no, touch-action:none on html/body/#game/#hud/
     #game canvas, S4 gesturestart/gesturechange/gestureend +
     multi-touch touchmove preventDefault. This lane re-asserts
     touch-action:none on the canvas + interior overlay and adds its
     own scoped gesture/touchmove guards so it stands alone if an
     older guard is ever stripped; it never removes those tokens.
   - Controls hold their own pointer captures on their own elements
     (#stick pid, fight/pedal/steer heldId idiom). A pointer is a pinch
     pointer ONLY if it lands on the game surface (renderer canvas, or
     #nr98Room background). Control pointers never enter the map, are
     never preventDefaulted/stopped by this lane, and single surface
     pointers are left completely alone (chase drag-orbit, tap attack
     and free-cam drag keep working exactly as shipped).

   HOW ZOOM APPLIES (factor z: >1 = zoomed IN / closer):
   - bird    (views 1-5 on foot): outermost camPlace wrap scales the
             placed camera around the subject by 1/z (rigid transform,
             look direction preserved), z in [0.55, 2.4], effective
             height clamped [90, 780], floor y>=6.
   - vehicle (views 0-5 driving): same transform, z in [0.6, 2.2],
             height clamp [80, 700]. Speed rise still applies inside.
   - chase   (view 6 foot/drive): __IF60 keeps owning the gesture and
             its limits (no double zoom: this lane never adds a second
             factor). The wrap damps it: smoothedK eases toward the
             __IF60 distance factor and a correction scale of
             smoothedK/targetK is applied, so the visible zoom is
             smooth while the settled zoom is exactly __IF60's. If
             __IF60 is absent/off, chase falls back to the own-factor
             transform with z in [0.5, 2.2].
   - first   (STREET on foot): FOV zoom. fov = baseFov / z clamped
             [28, 78], z in [0.7, 2.6]. baseFov is captured from the
             live camera whenever this lane is not driving fov (so
             fitCamera's aspect fov is respected); fov is restored on
             mode exit / off().
   - interior (NR98 active): FOV zoom on NR98.cam, base 43, fov clamp
             [22, 62], z in [0.7, 2.4], driven by this lane's rAF tick
             (nr98Frame never writes fov, so nothing fights it).
   - Free camera (__IF60 free): untouched pass-through; its own pinch
     already zooms. Race (NR58/DSC) camera: separate screen + rig, not
     camPlace; not covered here (race stays menu-only), named in NOTES.
   Damping: current eases to target at 1-exp(-dt*10) per camPlace/tick;
   pinch ratio feeds the target only, so jitter never reaches the lens.
   Per-mode factors are session-only (no save schema, no storage key
   besides the kill switch); reset() returns every mode to z=1.

   Kill: localStorage dale.md5PinchEnabled.v1 = '0' before load, or
   __NRMd5Pinch.off() at runtime (unwraps camPlace if still outermost,
   restores fov, removes listeners/style). Census/metrics:
   __NRMd5Pinch.census() -> {mode, zoom, limits, events, counts, ...}.
   One figure-variable name rule: no figure variable in this file.
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'md5-pinch-1';
  var KILL = 'dale.md5PinchEnabled.v1';
  var BASE_MD5 = 'a6234845d401768c3b0b9e1548b75dc5';
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});

  /* per-mode limits. z>1 = zoom in. hMin/hMax = effective camera
     height clamp after scaling; fovMin/fovMax for FOV modes. */
  var LIMITS = {
    bird:     { zMin: 0.55, zMax: 2.4, hMin: 90, hMax: 780, kind: 'height' },
    vehicle:  { zMin: 0.6,  zMax: 2.2, hMin: 80, hMax: 700, kind: 'height' },
    chase:    { zMin: 0.5,  zMax: 2.2, hMin: 28, hMax: 330, kind: 'chase-if60',
                if60FootK: [0.4, 2.2], if60DriveK: [0.45, 1.9],
                if60FootDist: [28, 175], if60DriveDist: [65, 330] },
    first:    { zMin: 0.7,  zMax: 2.6, fovMin: 28, fovMax: 78, kind: 'fov' },
    interior: { zMin: 0.7,  zMax: 2.4, fovMin: 22, fovMax: 62, baseFov: 43,
                kind: 'fov' }
  };
  var MODES = ['bird', 'chase', 'first', 'interior', 'vehicle'];
  var ANCHOR_LIMITS = { views: 7, modes: 5, surfaces: 2, dampRate: 10,
    minPinchPx: 24, floorY: 6, censusBudgetMs: 16 };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function fin(v) { return typeof v === 'number' && isFinite(v); }
  function killed() {
    try {
      return typeof localStorage !== 'undefined' &&
        localStorage.getItem(KILL) === '0';
    } catch (e) { return false; }
  }
  function host(name) {
    try {
      /* shipped globals are var/function in classic scripts; root[name]
         sees them, and the bare-name fallback covers let/const seams */
      if (root && root[name] !== undefined) return root[name];
    } catch (e) {}
    try {
      /* eslint-disable no-eval */
      return eval('typeof ' + name + " !== 'undefined' ? " + name +
        ' : undefined');
    } catch (e2) { return undefined; }
  }

  var E = {
    enabled: !killed(), installed: false, errors: 0, error: null,
    styleEl: null, listeners: [], surfaces: [],
    ptrs: {}, pinchD: 0, pinchMode: null,
    target: { bird: 1, vehicle: 1, chase: 1, first: 1, interior: 1 },
    current: { bird: 1, vehicle: 1, chase: 1, first: 1, interior: 1 },
    chaseSmoothK: null, chaseLastMode: null,
    baseFov: null, fovDriven: false, interiorFovDriven: false,
    lastMode: null, lastTickMs: 0, rafId: 0, wrapped: null, origCamPlace: null,
    events: { down: 0, move: 0, up: 0, cancel: 0, pinchStart: 0,
      pinchMove: 0, pinchEnd: 0, ignoredControl: 0, ignoredGate: 0,
      preventedPageZoom: 0, clampHits: 0, modeSwitches: 0, wraps: 0,
      fovWrites: 0, heightWrites: 0, chaseCorrections: 0 }
  };
  function note(e) {
    E.errors++;
    E.error = String((e && e.message) || e);
  }

  /* ---------- mode detection (seams audited in header) ---------- */
  function detectMode() {
    try {
      var nr98 = host('NR98');
      if (nr98 && nr98.active) return 'interior';
      var S = host('S');
      if (!S || !S.playing || S.paused) return null;
      if (host('custody') || host('arrestSeq')) return null;
      var if60 = root.__IF60;
      if (if60 && if60.state) {
        var st = if60.state();
        if (st && st.free) return 'free';
      }
      var name = null, idx = -1;
      var camView = host('camView');
      if (typeof camView === 'function') {
        var v = camView();
        if (v && v.name) name = v.name;
      }
      var camModeIdx = host('camModeIdx');
      if (typeof camModeIdx === 'function') idx = camModeIdx();
      var cc = root.__CC54;
      var ccIdx = -1;
      if (cc && cc.params) ccIdx = cc.params().idx;
      var foot = !!host('footMode');
      if (name === 'CHASE' || (ccIdx >= 0 && idx === ccIdx)) return 'chase';
      if (!foot) return 'vehicle';
      if (name === 'STREET' || idx === 0) return 'first';
      return 'bird';
    } catch (e) { note(e); return null; }
  }
  function subject() {
    var foot = host('footMode');
    if (foot && fin(foot.x) && fin(foot.z)) return { x: foot.x, z: foot.z };
    var player = host('player');
    if (player && fin(player.x) && fin(player.z))
      return { x: player.x, z: player.z };
    return null;
  }

  /* ---------- zoom maths (pure, probe-tested) ---------- */
  function clampZoom(mode, z) {
    var L = LIMITS[mode];
    if (!L || !fin(z)) return 1;
    var c = clamp(z, L.zMin, L.zMax);
    if (c !== z) E.events.clampHits++;
    return c;
  }
  function pinchTarget(mode, z0, d0, d1) {
    /* fingers apart (d1>d0) = zoom in: z grows with the ratio */
    if (!(d0 > 0) || !(d1 > 0)) return clampZoom(mode, z0);
    return clampZoom(mode, z0 * (d1 / d0));
  }
  function damp(cur, tgt, dt) {
    if (!fin(cur)) return tgt;
    var k = 1 - Math.exp(-Math.max(0, Math.min(0.05, dt || 0)) *
      ANCHOR_LIMITS.dampRate);
    var n = cur + (tgt - cur) * k;
    return Math.abs(tgt - n) < 0.0005 ? tgt : n;
  }
  function fovFor(mode, baseFov, z) {
    var L = LIMITS[mode];
    return clamp(baseFov / clampZoom(mode, z), L.fovMin, L.fovMax);
  }
  function heightScaleFor(mode, h, z) {
    /* returns distance scale so effective height stays in [hMin,hMax] */
    var L = LIMITS[mode];
    var s = 1 / clampZoom(mode, z);
    if (fin(h) && h > 0) {
      var eff = clamp(h * s, L.hMin, L.hMax);
      s = eff / h;
    }
    return s;
  }

  /* ---------- applying zoom ---------- */
  function scaleCameraAroundSubject(scale) {
    var camera = host('camera'), subj = subject();
    if (!camera || !camera.position || !subj || !(scale > 0) ||
        Math.abs(scale - 1) < 0.0005) return false;
    var P = camera.position;
    var dx = P.x - subj.x, dz = P.z - subj.z;
    var look = null;
    if (typeof camera.getWorldDirection === 'function') {
      var dv = { x: 0, y: 0, z: -1 };
      try {
        var got = camera.getWorldDirection(
          (typeof THREE !== 'undefined' && THREE.Vector3)
            ? new THREE.Vector3() : dv);
        if (got && fin(got.x)) dv = got;
      } catch (e) {}
      var L = Math.sqrt(dx * dx + P.y * P.y + dz * dz) || 1;
      look = { x: P.x + dv.x * L, y: P.y + dv.y * L, z: P.z + dv.z * L };
    }
    P.x = subj.x + dx * scale;
    P.z = subj.z + dz * scale;
    P.y = Math.max(ANCHOR_LIMITS.floorY, P.y * scale);
    if (look && typeof camera.lookAt === 'function') {
      camera.lookAt(subj.x + (look.x - subj.x) * scale,
        Math.max(0, look.y * scale),
        subj.z + (look.z - subj.z) * scale);
    } else if (typeof camera.lookAt === 'function') {
      camera.lookAt(subj.x, 0, subj.z);
    }
    return true;
  }
  function driveFov(mode, dt) {
    var camera = host('camera');
    if (!camera || !fin(camera.fov)) return;
    if (!E.fovDriven) E.baseFov = camera.fov; /* fitCamera's live base */
    E.current[mode] = damp(E.current[mode], E.target[mode], dt);
    var want = fovFor(mode, E.baseFov || 55, E.current[mode]);
    if (Math.abs(camera.fov - want) > 0.01) {
      camera.fov = want;
      if (camera.updateProjectionMatrix) camera.updateProjectionMatrix();
      E.events.fovWrites++;
    }
    E.fovDriven = Math.abs(E.current[mode] - 1) > 0.0005 ||
      Math.abs(E.target[mode] - 1) > 0.0005;
    if (!E.fovDriven && E.baseFov !== null &&
        Math.abs(camera.fov - E.baseFov) > 0.01) {
      camera.fov = E.baseFov;
      if (camera.updateProjectionMatrix) camera.updateProjectionMatrix();
    }
  }
  function restoreFov() {
    var camera = host('camera');
    if (camera && E.baseFov !== null && fin(camera.fov) &&
        Math.abs(camera.fov - E.baseFov) > 0.01) {
      camera.fov = E.baseFov;
      if (camera.updateProjectionMatrix) camera.updateProjectionMatrix();
    }
    E.fovDriven = false;
    var nr98 = host('NR98');
    if (nr98 && nr98.cam && fin(nr98.cam.fov) &&
        Math.abs(nr98.cam.fov - LIMITS.interior.baseFov) > 0.01) {
      nr98.cam.fov = LIMITS.interior.baseFov;
      if (nr98.cam.updateProjectionMatrix)
        nr98.cam.updateProjectionMatrix();
    }
    E.interiorFovDriven = false;
  }
  function chaseCorrection(dt) {
    /* __IF60 owns chase pinch + limits; damp its distance factor.
       Returns the correction scale to apply, or null to fall back. */
    var if60 = root.__IF60;
    if (!if60 || !if60.state) return null;
    var st;
    try { st = if60.state(); } catch (e) { return null; }
    if (!st || st.free) return null;
    var foot = !!host('footMode');
    var k = foot ? st.zoomF : st.zoomD;
    if (!fin(k) || k <= 0) return null;
    var sub = foot ? 'foot' : 'drive';
    if (E.chaseSmoothK === null || E.chaseLastMode !== sub) {
      E.chaseSmoothK = k; /* join settled: no jump on entry/switch */
      E.chaseLastMode = sub;
    }
    E.chaseSmoothK = damp(E.chaseSmoothK, k, dt);
    E.current.chase = clampZoom('chase', 1 / E.chaseSmoothK);
    E.target.chase = clampZoom('chase', 1 / k);
    var corr = E.chaseSmoothK / k;
    if (Math.abs(corr - 1) < 0.0005) return 1;
    E.events.chaseCorrections++;
    return corr;
  }
  function applyAfterPlace(dt) {
    var mode = detectMode();
    if (mode !== E.lastMode) {
      E.events.modeSwitches++;
      if (E.lastMode === 'first' && mode !== 'first') restoreFov();
      if (mode !== 'chase') { E.chaseSmoothK = null; E.chaseLastMode = null; }
      E.lastMode = mode;
    }
    if (!mode || mode === 'free' || mode === 'interior') return mode;
    if (mode === 'first') { driveFov('first', dt); return mode; }
    if (mode === 'chase') {
      var corr = chaseCorrection(dt);
      if (corr !== null) {
        if (corr !== 1) scaleCameraAroundSubject(corr);
        return mode;
      }
      /* __IF60 absent: own-factor fallback below */
    }
    E.current[mode] = damp(E.current[mode], E.target[mode], dt);
    if (Math.abs(E.current[mode] - 1) < 0.0005) return mode;
    var camera = host('camera');
    var h = camera && camera.position ? camera.position.y : NaN;
    var scale = heightScaleFor(mode, h, E.current[mode]);
    if (scaleCameraAroundSubject(scale)) E.events.heightWrites++;
    return mode;
  }
  function tickInterior(dt) {
    var nr98 = host('NR98');
    if (!nr98 || !nr98.active || !nr98.cam || !fin(nr98.cam.fov)) {
      if (E.interiorFovDriven) restoreFov();
      return;
    }
    E.current.interior = damp(E.current.interior, E.target.interior, dt);
    var want = fovFor('interior', LIMITS.interior.baseFov,
      E.current.interior);
    if (Math.abs(nr98.cam.fov - want) > 0.01) {
      nr98.cam.fov = want;
      if (nr98.cam.updateProjectionMatrix)
        nr98.cam.updateProjectionMatrix();
      E.events.fovWrites++;
    }
    E.interiorFovDriven = Math.abs(E.current.interior - 1) > 0.0005 ||
      Math.abs(E.target.interior - 1) > 0.0005;
  }

  /* ---------- gesture handling: game surface ONLY ---------- */
  function isControlTarget(t) {
    if (!t) return true;
    try {
      if (t.closest && t.closest('button,#stick,#fightBtns,#steerBtns,' +
          '#pedals,#hud .btn,input,select,textarea,a,.panel'))
        return true;
    } catch (e) {}
    return false;
  }
  function surfaceOf(t) {
    /* returns 'canvas' | 'interior' | null for an event target */
    if (!t) return null;
    try {
      if (t.id === 'nr98Room') return 'interior';
      if (t.tagName === 'CANVAS' && t.parentNode &&
          t.parentNode.id === 'game') return 'canvas';
      if (t.id === 'game') return 'canvas';
      /* interior overlay children (head/hint) are surface too;
         its buttons were already excluded as controls by onDown */
      if (t.closest && t.closest('#nr98Room')) return 'interior';
    } catch (e) {}
    return null;
  }
  function ptrDist() {
    var ids = Object.keys(E.ptrs);
    if (ids.length !== 2) return 0;
    var a = E.ptrs[ids[0]], b = E.ptrs[ids[1]];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  function onDown(e) {
    try {
      if (!E.enabled) return;
      if (isControlTarget(e.target) || !surfaceOf(e.target)) {
        E.events.ignoredControl++;
        return; /* analogue/buttons: never touched, never stopped */
      }
      var mode = detectMode();
      if (!mode || mode === 'free') { E.events.ignoredGate++; return; }
      E.events.down++;
      E.ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, mode: mode };
      if (Object.keys(E.ptrs).length === 2) {
        E.pinchD = ptrDist();
        E.pinchMode = mode;
        E.events.pinchStart++;
        if (e.cancelable && e.preventDefault) {
          e.preventDefault(); /* page-zoom belt; no stopPropagation,
                                 __IF60 chase orbit/pinch still sees it */
          E.events.preventedPageZoom++;
        }
      }
      /* no setPointerCapture steal: shipped canvas handlers keep theirs;
         moves outside still arrive via window listeners below */
    } catch (err) { note(err); }
  }
  function onMove(e) {
    try {
      var p = E.ptrs[e.pointerId];
      if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      E.events.move++;
      if (Object.keys(E.ptrs).length !== 2 || !E.pinchMode) return;
      var nd = ptrDist();
      if (E.pinchD >= ANCHOR_LIMITS.minPinchPx && nd > 0) {
        var mode = E.pinchMode;
        if (mode === 'chase' && root.__IF60 && root.__IF60.state) {
          /* __IF60's own canvas handler moves its factor; we only
             mirror the target here, damping happens in the wrap */
          var st = root.__IF60.state();
          var k = host('footMode') ? st.zoomF : st.zoomD;
          if (fin(k) && k > 0) E.target.chase = clampZoom('chase', 1 / k);
        } else {
          E.target[mode] = pinchTarget(mode, E.target[mode],
            E.pinchD, nd);
        }
        E.events.pinchMove++;
        if (e.cancelable && e.preventDefault) {
          e.preventDefault();
          E.events.preventedPageZoom++;
        }
      }
      if (nd > 0) E.pinchD = nd;
    } catch (err) { note(err); }
  }
  function onUp(e) {
    try {
      if (!E.ptrs[e.pointerId]) return;
      delete E.ptrs[e.pointerId];
      if (e.type === 'pointercancel') E.events.cancel++;
      else E.events.up++;
      if (Object.keys(E.ptrs).length < 2 && E.pinchMode) {
        E.pinchMode = null;
        E.pinchD = 0;
        E.events.pinchEnd++;
      }
    } catch (err) { note(err); }
  }
  function onGesture(e) {
    /* iOS Safari page-zoom gestures over the game surface only */
    try {
      if (!E.enabled) return;
      var t = e.target;
      var onGame = surfaceOf(t) ||
        (t && t.closest && t.closest('#game,#nr98Room'));
      if (onGame && e.cancelable && e.preventDefault) {
        e.preventDefault();
        E.events.preventedPageZoom++;
      }
    } catch (err) { note(err); }
  }
  function onTouchMove(e) {
    try {
      if (!E.enabled || !e.touches || e.touches.length < 2) return;
      var t = e.target;
      var onGame = surfaceOf(t) ||
        (t && t.closest && t.closest('#game,#nr98Room'));
      if (onGame && e.cancelable && e.preventDefault) {
        e.preventDefault();
        E.events.preventedPageZoom++;
      }
    } catch (err) { note(err); }
  }
  function onWheel(e) {
    /* ctrl/cmd-wheel is browser page zoom; over the canvas it zooms
       the game instead. Plain wheel is left alone. */
    try {
      if (!E.enabled || !(e.ctrlKey || e.metaKey)) return;
      if (!surfaceOf(e.target)) return;
      var mode = detectMode();
      if (!mode || mode === 'free' || mode === 'chase') return;
      if (e.cancelable && e.preventDefault) {
        e.preventDefault();
        E.events.preventedPageZoom++;
      }
      E.target[mode] = pinchTarget(mode, E.target[mode], 100,
        e.deltaY < 0 ? 112 : 89);
    } catch (err) { note(err); }
  }

  /* ---------- install / stand down ---------- */
  function cssText() {
    return '#game canvas{touch-action:none!important}' +
      '#nr98Room{touch-action:none!important}';
  }
  function listen(target, type, fn, opts) {
    if (!target || !target.addEventListener) return;
    target.addEventListener(type, fn, opts);
    E.listeners.push({ target: target, type: type, fn: fn, opts: opts });
  }
  function install() {
    if (!E.enabled || E.installed) return false;
    if (typeof document === 'undefined') return false;
    try {
      var style = document.createElement('style');
      style.id = 'nrMd5PinchCss';
      style.textContent = cssText();
      (document.head || document.documentElement).appendChild(style);
      E.styleEl = style;
      /* capture on document so surface pointers are seen before any
         stopPropagation downstream, but we never stop them ourselves */
      listen(document, 'pointerdown', onDown, true);
      listen(root, 'pointermove', onMove, true);
      listen(root, 'pointerup', onUp, true);
      listen(root, 'pointercancel', onUp, true);
      listen(document, 'gesturestart', onGesture, { passive: false });
      listen(document, 'gesturechange', onGesture, { passive: false });
      listen(document, 'gestureend', onGesture, { passive: false });
      listen(document, 'touchmove', onTouchMove, { passive: false });
      listen(document, 'wheel', onWheel, { passive: false });
      /* outermost camPlace wrap */
      var orig = host('camPlace');
      if (typeof orig === 'function') {
        E.origCamPlace = orig;
        var wrapped = function (cx, cz, h, tilt, hMin, hMax) {
          var r = orig(cx, cz, h, tilt, hMin, hMax);
          try {
            if (E.enabled) {
              var now = (typeof performance !== 'undefined' &&
                performance.now) ? performance.now() : Date.now();
              var dt = E.lastTickMs ? (now - E.lastTickMs) / 1000 : 0.016;
              E.lastTickMs = now;
              E.events.wraps++;
              applyAfterPlace(clamp(dt, 0, 0.05));
            }
          } catch (e) { note(e); }
          return r;
        };
        wrapped.__nrMd5Pinch = 1;
        E.wrapped = wrapped;
        root.camPlace = wrapped;
        try { eval('camPlace = root.__NRMd5PinchWrapped'); } catch (e2) {}
        root.__NRMd5PinchWrapped = wrapped;
        try { eval('camPlace = root.__NRMd5PinchWrapped'); } catch (e3) {}
      }
      /* interior tick (NR98 bypasses camPlace) */
      if (typeof requestAnimationFrame === 'function') {
        var last = 0;
        var loop = function (now) {
          if (!E.enabled || !E.installed) return;
          var dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0.016;
          last = now;
          try { if (!document.hidden) tickInterior(dt); } catch (e) { note(e); }
          E.rafId = requestAnimationFrame(loop);
        };
        E.rafId = requestAnimationFrame(loop);
      }
      E.installed = true;
      return true;
    } catch (e) { note(e); return false; }
  }
  function standDown(reason) {
    E.enabled = false;
    E.installed = false;
    E.ptrs = {}; E.pinchMode = null; E.pinchD = 0;
    try {
      if (E.wrapped && host('camPlace') === E.wrapped && E.origCamPlace) {
        root.camPlace = E.origCamPlace;
        root.__NRMd5PinchWrapped = E.origCamPlace;
        try { eval('camPlace = root.__NRMd5PinchWrapped'); } catch (e) {}
      }
    } catch (e2) { note(e2); }
    E.listeners.forEach(function (l) {
      try { l.target.removeEventListener(l.type, l.fn, l.opts); }
      catch (e) {}
    });
    E.listeners = [];
    if (E.styleEl && E.styleEl.remove) E.styleEl.remove();
    E.styleEl = null;
    if (E.rafId && typeof cancelAnimationFrame === 'function')
      cancelAnimationFrame(E.rafId);
    E.rafId = 0;
    restoreFov();
    MODES.forEach(function (m) { E.target[m] = 1; E.current[m] = 1; });
    E.chaseSmoothK = null;
    try { localStorage.setItem(KILL, '0'); } catch (e3) {}
    return { ok: true, enabled: false, reason: reason || 'runtime-off' };
  }

  /* ---------- census / metrics / probe ---------- */
  function zoomOf(mode) {
    return Math.round((E.current[mode] || 1) * 1000) / 1000;
  }
  function census() {
    var t0 = (typeof performance !== 'undefined' && performance.now)
      ? performance.now() : Date.now();
    var mode = detectMode();
    var zooms = {}, targets = {};
    MODES.forEach(function (m) {
      zooms[m] = zoomOf(m);
      targets[m] = Math.round(E.target[m] * 1000) / 1000;
    });
    var camera = host('camera');
    var nr98 = host('NR98');
    var out = {
      version: VERSION, enabled: E.enabled, installed: E.installed,
      killKey: KILL, baseMd5: BASE_MD5,
      mode: mode,
      zoom: mode && LIMITS[mode] ? zooms[mode] : 1,
      limits: mode && LIMITS[mode] ? LIMITS[mode] : null,
      allLimits: LIMITS, zooms: zooms, targets: targets,
      fov: camera && fin(camera.fov) ? Math.round(camera.fov * 10) / 10
        : null,
      baseFov: E.baseFov,
      interiorFov: nr98 && nr98.cam && fin(nr98.cam.fov)
        ? Math.round(nr98.cam.fov * 10) / 10 : null,
      pointers: Object.keys(E.ptrs).length,
      pinching: !!E.pinchMode, pinchMode: E.pinchMode,
      events: JSON.parse(JSON.stringify(E.events)),
      counts: { modes: MODES.length, views: ANCHOR_LIMITS.views,
        surfaces: ANCHOR_LIMITS.surfaces,
        pointers: Object.keys(E.ptrs).length,
        errors: E.errors },
      anchorLimits: ANCHOR_LIMITS, error: E.error
    };
    var t1 = (typeof performance !== 'undefined' && performance.now)
      ? performance.now() : Date.now();
    out.censusMs = Math.round((t1 - t0) * 100) / 100;
    return out;
  }
  function simulatePinch(mode, d0, d1, steps) {
    /* probe door: run a synthetic pinch + damping settle for one mode,
       return metrics; restores the mode's factors afterwards */
    if (!LIMITS[mode]) return { ok: false, refused: 'bad-mode' };
    var saveT = E.target[mode], saveC = E.current[mode];
    var n = Math.max(1, Math.min(120, steps || 30));
    var z = 1, cur = 1, trace = [];
    for (var i = 1; i <= n; i++) {
      var d = d0 + (d1 - d0) * (i / n);
      var prevD = d0 + (d1 - d0) * ((i - 1) / n);
      z = pinchTarget(mode, z, prevD, d);
      cur = damp(cur, z, 1 / 60);
      if (i === 1 || i === n || i === Math.ceil(n / 2))
        trace.push({ step: i, target: Math.round(z * 1000) / 1000,
          current: Math.round(cur * 1000) / 1000 });
    }
    for (var j = 0; j < 90; j++) cur = damp(cur, z, 1 / 60);
    var L = LIMITS[mode];
    var metrics = { ok: true, mode: mode, d0: d0, d1: d1, steps: n,
      target: Math.round(z * 1000) / 1000,
      settled: Math.round(cur * 1000) / 1000,
      limits: { zMin: L.zMin, zMax: L.zMax },
      withinLimits: z >= L.zMin && z <= L.zMax,
      settledToTarget: Math.abs(cur - z) < 0.001, trace: trace };
    if (L.kind === 'fov') {
      var base = mode === 'interior' ? L.baseFov : 55;
      metrics.fov = Math.round(fovFor(mode, base, cur) * 10) / 10;
      metrics.fovWithin = metrics.fov >= L.fovMin &&
        metrics.fov <= L.fovMax;
    } else {
      metrics.heightScale = Math.round(
        heightScaleFor(mode, 228, cur) * 1000) / 1000;
    }
    E.target[mode] = saveT; E.current[mode] = saveC;
    return metrics;
  }
  function setZoom(mode, z) {
    if (!LIMITS[mode]) return { refused: 'bad-mode' };
    if (mode === 'chase' && root.__IF60 && root.__IF60.setZoom) {
      /* delegate so settled chase zoom stays __IF60-owned */
      var sub = host('footMode') ? 'foot' : 'drive';
      root.__IF60.setZoom(sub, 1 / clampZoom('chase', z));
    }
    E.target[mode] = clampZoom(mode, z);
    return { mode: mode, target: E.target[mode] };
  }
  function reset() {
    MODES.forEach(function (m) { E.target[m] = 1; });
    if (root.__IF60 && root.__IF60.setZoom) {
      try {
        root.__IF60.setZoom('foot', 1);
        root.__IF60.setZoom('drive', 1);
      } catch (e) {}
    }
    return census();
  }

  function selfTest() {
    var checks = [], fails = 0;
    function ck(name, cond) {
      checks.push({ name: name, ok: !!cond });
      if (!cond) fails++;
    }
    ck('kill key declared', KILL === 'dale.md5PinchEnabled.v1');
    ck('five modes', MODES.length === 5 &&
      MODES.join() === 'bird,chase,first,interior,vehicle');
    ck('anchor views=7 modes=5 surfaces=2',
      ANCHOR_LIMITS.views === 7 && ANCHOR_LIMITS.modes === 5 &&
      ANCHOR_LIMITS.surfaces === 2);
    MODES.forEach(function (m) {
      var L = LIMITS[m];
      ck(m + ' limits sane', L.zMin < 1 && L.zMax > 1 &&
        L.zMin >= 0.4 && L.zMax <= 2.6);
      var inn = simulatePinch(m, 100, 200, 30);
      ck(m + ' pinch-out zooms in within limits',
        inn.ok && inn.target > 1.9 && inn.withinLimits &&
        inn.settledToTarget);
      var out = simulatePinch(m, 200, 60, 30);
      ck(m + ' pinch-in zooms out, clamps at zMin',
        out.ok && Math.abs(out.target - L.zMin) < 0.001 &&
        out.withinLimits);
      var huge = simulatePinch(m, 50, 5000, 30);
      ck(m + ' huge pinch clamps at zMax',
        Math.abs(huge.target - L.zMax) < 0.001);
    });
    ck('first fov narrows on zoom-in',
      fovFor('first', 55, 2) < 55 && fovFor('first', 55, 2) >= 28);
    ck('interior fov base 43 clamp 22-62',
      fovFor('interior', 43, 1) === 43 &&
      fovFor('interior', 43, 2.4) >= 22 &&
      fovFor('interior', 43, 0.7) <= 62);
    ck('bird height scale inverts zoom',
      Math.abs(heightScaleFor('bird', 228, 2) - 0.5) < 0.001);
    ck('bird height clamp caps zoom-out',
      heightScaleFor('bird', 456, 0.55) <= 780 / 456 + 0.001);
    ck('vehicle height clamp caps zoom-in',
      heightScaleFor('vehicle', 114, 2.2) >= 80 / 114 - 0.001);
    ck('damp settles, no overshoot',
      damp(1, 2, 1 / 60) > 1 && damp(1, 2, 1 / 60) < 2 &&
      Math.abs(damp(1.9999, 2, 1 / 60) - 2) < 0.001);
    ck('css touch-action none canvas+interior',
      cssText().indexOf('#game canvas{touch-action:none') >= 0 &&
      cssText().indexOf('#nr98Room{touch-action:none') >= 0);
    ck('control targets recognised',
      isControlTarget({ closest: function (s) {
        return s.indexOf('#stick') >= 0 ? {} : null; } }) === true);
    ck('surface canvas recognised',
      surfaceOf({ tagName: 'CANVAS', parentNode: { id: 'game' } }) ===
        'canvas');
    ck('surface interior recognised',
      surfaceOf({ id: 'nr98Room' }) === 'interior');
    ck('non-surface rejected', surfaceOf({ id: 'hud' }) === null);
    var c = census();
    ck('census shape {mode,zoom,limits,events}',
      'mode' in c && 'zoom' in c && 'limits' in c && 'events' in c &&
      c.counts.modes === 5 && c.counts.views === 7);
    return { ok: fails === 0, version: VERSION, checks: checks,
      counts: { checks: checks.length, fails: fails } };
  }

  var api = {
    version: VERSION, killKey: KILL, baseMd5: BASE_MD5,
    limits: LIMITS, modes: MODES.slice(), anchorLimits: ANCHOR_LIMITS,
    isOn: function () { return E.enabled; },
    state: census, census: census, metrics: census,
    selfTest: selfTest, simulatePinch: simulatePinch,
    setZoom: setZoom, reset: reset, detectMode: detectMode,
    tick: function (dt) { /* probe door: one damped apply step */
      if (!E.enabled) return { refused: 'kill-switch-off' };
      var mode = applyAfterPlace(clamp(fin(dt) ? dt : 1 / 60, 0, 0.05));
      tickInterior(clamp(fin(dt) ? dt : 1 / 60, 0, 0.05));
      return { mode: mode, census: census() };
    },
    css: cssText,
    _maths: { clampZoom: clampZoom, pinchTarget: pinchTarget,
      damp: damp, fovFor: fovFor, heightScaleFor: heightScaleFor,
      surfaceOf: surfaceOf, isControlTarget: isControlTarget },
    off: function () {
      if (!E.enabled && !E.installed) return 'already off';
      return standDown('runtime-off');
    },
    on: function () {
      if (E.enabled && E.installed) return 'already on';
      if (killed())
        return 'kill switch set in storage; clear ' + KILL +
          ' and reload';
      E.enabled = true;
      install();
      return { on: true, installed: E.installed };
    }
  };
  root.__NRMd5Pinch = api;
  if (E.enabled) install();
  if (typeof module !== 'undefined' && module.exports)
    module.exports = api;
})();

