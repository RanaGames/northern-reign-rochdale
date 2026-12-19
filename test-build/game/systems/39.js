/*NR-MD2-cast*/
/* ============================================================================
   NORTHERN REIGN — MASTER WAVE 2: CAST closeup framing + animation hooks
   (additive lane, test-build only, 2026-12-17). Module only: index.html
   NOT edited by this lane; HQ splices on the owner's word (see NOTES.md).
   Base audited: index.html md5 649c6dbdd2eaf9667631ae394d3c73b0
   (24,222,141 B), master-directive candidate. That base already carries
   cast-integration (__NRCastIntegration), cast-anim-2 (__NRCastAnim:
   closeup/closeupOff/setMode, caption #nrCastAnimCaption, hides #hud +
   #nrEnterSign2) and md-cast-1 (__NRMDCast group polish, stands down in
   closeup). This lane does not rebuild any of them.

   WHAT IT IMPROVES
   1. Closeup framing API (__NRMD2Cast.closeup/closeupOff/frame):
      shipped framing centres the subject in the GEOMETRIC frame, so the
      bottom caption band covers the feet (full view: feet land ~95% down
      a landscape frame, caption occupies the bottom ~15-18%). Here the
      subject is centred in the VISIBLE frame above the caption: camera
      pulled back by viewportH/(viewportH-captionBand) (cap 1.3x) and
      re-aimed below subject centre by the matching angle, so head and
      feet both clear the caption. Pure maths in frameMath(), reported
      by frame(). opts.frame='geometric' keeps shipped framing exactly.
      A closeup started directly on __NRCastAnim is adopted by the tick
      and gets the same framing/overlay treatment.
   2. Hide HUD/sign during closeup, completely: shipped hides #hud and
      #nrEnterSign2 only. Root-level overlays outside #hud stayed up —
      #nrRunBtn (RUN), #nr30ChapterCard, #cr64Chip/#cr64Hud (race), and
      the duplicate integration caption #nrCastCloseupCaption. This lane
      captures each element's prior display/visibility/aria-hidden,
      hides the full set (re-hiding any that a system re-shows mid-shot),
      and restores the exact prior state on closeupOff/timeout/kill.
      For an adopted closeup, #hud/#nrEnterSign2 stay delegate-owned
      (cast-anim captured their true prior state; we never fight it).
   3. Caption: delegate caption kept and completed — person, tier,
      tris, view and owner-verdict-pending are all present, safe-area
      bottom inset, capped width, smaller type on short landscape.
      opts.caption=false removes it (and framing uses the full frame).
   4. Animation polish hooks for Ily/Tinder/Zara/Salina: onAnim(id|'*',
      fn) subscribers (max 8 per id, errors isolated/counted) receive a
      frozen per-frame snapshot {id,pose,mode,speed,blend,turnBlend,
      confrontBlend,distToPlayer,matched,closeup,dt,t} after cast-anim
      + md-cast have posed the frame. A hook may return bounded group
      offsets {bob,sway,yaw} (clamped 0.06u/0.06u/0.03rad, applied to
      the matched group; never bones, never during a closeup — verdict
      shots stay unpolished truth). profiles() exposes the per-person
      animation contract as data; polish(id,mode,seconds) is the guarded
      setMode path (Tinder walk refused, bind arms/legs untouched).

   SUNNY: placeholder only. labelText('sunny') is EXACTLY
   'SUNNY (placeholder model - full-body pending)' — no suffix. Closeup
   allowed for placeholder confirmation, caption carries the exact
   label; polish/setMode/hooks refuse her (nothing to polish, never
   approval-grade). PANDA / MASTER: excluded hard — closeup, polish,
   hooks and probe all refuse 'panda', 'master-self' and 'master'
   (local-woman/-2 likewise: thigh-up/held, never a walking body).
   No combat, no triggerPunch, no save data, no speed/spot/HP/Heat
   value created or changed. Camera moves only inside a closeup the
   owner/probe explicitly started; normal play framing untouched.

   KILL SWITCH: localStorage dale.md2CastEnabled.v1, default ON,
   '0' = inert at call time: tick no-ops, our overlays restored (the
   delegate closeup, if any, continues with shipped behaviour),
   closeup() refuses and points at the shipped API. HQ registers the
   key in SAVE_KEYS as 'flag-on' at splice. No save section.
   Census: 0 rAF, 0 timers, 0 listeners; 1 camPlace wrap (must splice
   AFTER cast-anim + md-cast, last among camera movers — NOTES.md);
   DOM writes only during a closeup. Debug surface: window.__NRMD2Cast
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'md2-cast-1';
  var KEY = 'dale.md2CastEnabled.v1';
  var SUNNY_LABEL = 'SUNNY (placeholder model - full-body pending)';
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (root.__NRMD2Cast) return;

  var FIG_H = 15.6;   /* cast figure height, world u (cast-anim) */
  var HEAD_Y = 14.35; /* head centre, world u */
  var MID_Y = 7.7;    /* full-body centre, world u */

  /* Per-person animation contract (data; mirrors cast-anim PEOPLE).
     Hooks/profile consumers read this; nothing here retunes a pose. */
  var PROFILES = {
    ily:    { name: 'ILY', walk: true, arms: 'swing', tris: 34999,
              tier: 'LOD2-q (head kept whole, 8,753 tris)',
              modes: ['auto', 'idle', 'walk', 'turn', 'confront'],
              note: 'wander tracked live; closeup freezes the wander' },
    zara:   { name: 'ZARA', walk: true, arms: 'swing', tris: 35000,
              tier: 'LOD2-q (shoes version)',
              modes: ['auto', 'idle', 'walk', 'turn', 'confront'],
              note: 'standing presence; face-player up close' },
    salina: { name: 'SALINA', walk: true, arms: 'swing', tris: 10202,
              tier: 'lod-q (supplied mesh as-is)',
              modes: ['auto', 'idle', 'walk', 'turn', 'confront'],
              note: 'standing presence; closeup softness is the asset' },
    tinder: { name: 'TINDER', walk: false, arms: 'bind', tris: 34999,
              tier: 'LOD2-q',
              modes: ['auto', 'idle', 'turn', 'confront'],
              note: 'idle-only: signs-up bind + fused bottle, ' +
                'no walk/combat; hooks get bob only, feet planted' }
  };
  var ORDER = ['ily', 'zara', 'salina', 'tinder'];
  var CLOSEUP_IDS = { ily: 1, zara: 1, salina: 1, tinder: 1,
    sunny: 1, chiko: 1, you: 1 };
  var VIEWS = { front: 1, side: 1, 'three-quarter': 1, head: 1,
    full: 1, walk: 1, confront: 1 };
  var EXCLUDED = {
    panda: 'owner-excluded',
    'master-self': 'excluded by owner; suppressed in play, ' +
      'core removal is a separate lane',
    master: 'excluded by owner (Master Self)',
    'local-woman': 'thigh-up only; never a walking pool body',
    'local-woman-2': 'held, superseded by Zara'
  };
  /* Root overlays hidden for a clean verdict frame. hud/sign are
     delegate-owned for adopted closeups (see header). */
  var OVERLAYS = [
    { id: 'hud', prop: 'visibility', hide: 'hidden', delegateOwned: true },
    { id: 'nrEnterSign2', prop: 'display', hide: 'none', delegateOwned: true },
    { id: 'nrRunBtn', prop: 'display', hide: 'none' },
    { id: 'nr30ChapterCard', prop: 'display', hide: 'none' },
    { id: 'cr64Chip', prop: 'display', hide: 'none' },
    { id: 'cr64Hud', prop: 'display', hide: 'none' },
    { id: 'nrCastCloseupCaption', prop: 'display', hide: 'none' }
  ];
  var HOOK_CAP = 8;
  var OFFSET_CAP = { bob: 0.06, sway: 0.06, yaw: 0.03 };

  var stats = { ticks: 0, closeups: 0, adopted: 0, reframed: 0,
    hookCalls: 0, hookErrors: 0, offsetsApplied: 0, restores: 0,
    errors: 0 };
  var runtimeOn = true;
  var session = null; /* {id,view,own,caption,frameMode,prev:{},lastFrame} */
  var hooks = { '*': [] };
  ORDER.forEach(function (id) { hooks[id] = []; });

  function fin(v) { return typeof v === 'number' && isFinite(v); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function enabled() {
    if (!runtimeOn) return false;
    try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; }
  }
  function note(e) { stats.errors++; }
  function delegate() {
    try {
      var a = root.__NRCastAnim;
      return (a && a.closeup && a.state) ? a : null;
    } catch (e) { return null; }
  }
  function delegateState() {
    var a = delegate();
    try { return a ? a.state() : null; } catch (e) { note(e); return null; }
  }
  function cameraRef() {
    try {
      if (typeof camera !== 'undefined' && camera) return camera;
    } catch (e) {}
    try {
      var s = root.__NRPerfScene && root.__NRPerfScene();
      return s && s.camera ? s.camera : null;
    } catch (e) { return null; }
  }
  function sceneRef() {
    try {
      if (typeof scene !== 'undefined' && scene && scene.children) return scene;
    } catch (e) {}
    try {
      var s = root.__NRPerfScene && root.__NRPerfScene();
      return s && s.scene ? s.scene : null;
    } catch (e) { return null; }
  }
  function el(id) {
    try {
      return (typeof document !== 'undefined' && document.getElementById)
        ? document.getElementById(id) : null;
    } catch (e) { return null; }
  }

  /* ---------- labels / captions ---------- */
  function labelText(id) {
    id = String(id || '').toLowerCase();
    if (id === 'sunny') return SUNNY_LABEL; /* exact, no suffix */
    if (PROFILES[id]) return PROFILES[id].name;
    if (EXCLUDED[id]) return null;
    return null;
  }
  function captionFor(id, view) {
    id = String(id || '').toLowerCase();
    view = String(view || 'front').toLowerCase();
    if (EXCLUDED[id]) return null;
    if (id === 'sunny') return SUNNY_LABEL +
      ' — closeup confirms placeholder state only, not for approval' +
      ' — ' + view + ' — owner verdict pending';
    if (PROFILES[id]) return PROFILES[id].name + ' — cast ' +
      PROFILES[id].tier + ', ' +
      PROFILES[id].tris.toLocaleString('en-GB') +
      ' tris — test-build/models/' + id + '-lod.glb' +
      ' — ' + view + ' — owner verdict pending' +
      (id === 'tinder' ? ' — ' + PROFILES.tinder.note : '');
    if (id === 'chiko' || id === 'you')
      return (id === 'chiko' ? 'CHIKO' : 'YOU (player)') +
        ' — cast leader/player — ' + view + ' — owner verdict pending';
    return null;
  }

  /* ---------- pure framing maths ----------
     Centre the subject in the visible frame above the caption band.
     Inputs: shipped camera distance, viewport height px, caption band
     px (caption + bottom gap), vertical fov deg, subject half-height u.
     Output: pull-back scale, adjusted distance, downward re-aim dy (u,
     subtracted from lookY so the subject rises in frame), and the
     subject centre/head/feet as fractions from the top of frame. */
  function frameMath(o) {
    o = o || {};
    var dist = fin(o.dist) && o.dist > 0 ? o.dist : 17;
    var H = fin(o.viewportH) && o.viewportH > 0 ? o.viewportH : 390;
    var band = clamp(fin(o.captionPx) ? o.captionPx : 0, 0, H * 0.3);
    var fov = (fin(o.fovDeg) ? o.fovDeg : 55) * Math.PI / 180;
    var halfH = fin(o.halfH) && o.halfH > 0 ? o.halfH : FIG_H / 2;
    var scale = clamp(H / Math.max(1, H - band), 1, 1.3);
    var distAdj = dist * scale;
    var shiftFrac = band / (2 * H);
    var dy = Math.min(2.4, distAdj * Math.tan(shiftFrac * fov));
    var centreY = 0.5 - shiftFrac;
    var halfFrac = (halfH / distAdj) / Math.tan(fov / 2) / 2;
    return { dist: dist, distAdj: distAdj, scale: scale, band: band,
      viewportH: H, dy: dy, centreY: centreY,
      headY: centreY - halfFrac, feetY: centreY + halfFrac,
      captionTopY: 1 - band / H };
  }

  /* ---------- overlay hide/restore ---------- */
  function capturePrev(own) {
    var prev = {};
    OVERLAYS.forEach(function (ov) {
      if (!own && ov.delegateOwned) return;
      var n = el(ov.id);
      if (!n) return;
      prev[ov.id] = { value: n.style[ov.prop] || '',
        aria: n.getAttribute ? n.getAttribute('aria-hidden') : null };
    });
    return prev;
  }
  function hideOverlays() {
    if (!session) return;
    OVERLAYS.forEach(function (ov) {
      if (!session.own && ov.delegateOwned) return;
      var n = el(ov.id);
      if (!n) return;
      /* element appeared after session start: capture its true prior
         state before first hide, never the hidden state */
      if (!session.prev[ov.id] && n.style[ov.prop] !== ov.hide) {
        session.prev[ov.id] = { value: n.style[ov.prop] || '',
          aria: n.getAttribute ? n.getAttribute('aria-hidden') : null };
      }
      if (n.style[ov.prop] !== ov.hide) n.style[ov.prop] = ov.hide;
      if (n.setAttribute) n.setAttribute('aria-hidden', 'true');
    });
  }
  function restoreOverlays(skipDelegateOwned) {
    if (!session) return;
    OVERLAYS.forEach(function (ov) {
      if (skipDelegateOwned && ov.delegateOwned) return;
      var p = session.prev[ov.id];
      if (!p) return;
      var n = el(ov.id);
      if (!n) return;
      n.style[ov.prop] = p.value;
      if (n.setAttribute) {
        if (p.aria === null) {
          if (n.removeAttribute) n.removeAttribute('aria-hidden');
        } else n.setAttribute('aria-hidden', p.aria);
      }
    });
    stats.restores++;
  }
  function endSession(skipDelegateOwned) {
    if (!session) return;
    restoreOverlays(skipDelegateOwned);
    session = null;
  }

  /* ---------- caption completion ---------- */
  function captionBandPx() {
    if (!session || !session.caption) return 0;
    var n = el('nrCastAnimCaption');
    var h = n && fin(n.offsetHeight) && n.offsetHeight > 0
      ? n.offsetHeight : 44;
    return h + 28; /* bottom inset + breathing gap */
  }
  function fixCaption() {
    if (!session) return;
    var n = el('nrCastAnimCaption');
    if (!n) return;
    if (!session.caption) { n.style.display = 'none'; return; }
    var text = captionFor(session.id, session.view);
    if (text && n.textContent !== text) n.textContent = text;
    n.style.bottom = 'calc(14px + env(safe-area-inset-bottom, 0px))';
    n.style.maxWidth = 'min(92vw, 640px)';
    n.style.lineHeight = '1.35';
    n.style.fontSize = 'clamp(12px, 2.6vh, 15px)';
    if (n.setAttribute) n.setAttribute('aria-live', 'polite');
  }

  /* ---------- reframing (after delegate applyCloseup) ---------- */
  function applyFrame() {
    if (!session || session.frameMode === 'geometric') return null;
    var st = delegateState();
    var cu = st && st.closeup;
    var fr = cu && cu.frame;
    var cam = cameraRef();
    if (!fr || !cam || !cam.position || !cam.lookAt) return null;
    var H = (typeof window !== 'undefined' && fin(window.innerHeight))
      ? window.innerHeight : 390;
    var m = frameMath({ dist: fr.dist, viewportH: H,
      captionPx: captionBandPx(),
      fovDeg: fin(cam.fov) ? cam.fov : 55,
      halfH: session.view === 'head' ? 2.6 : FIG_H / 2 });
    /* pull back along the shipped camera ray, then re-aim below the
       subject centre so it sits centred above the caption. Shipped
       applyCloseup resets the camera every frame before us, so this
       never accumulates. Horizontal centre is the subject x/z. */
    cam.position.set(
      fr.lookX + (fr.camX - fr.lookX) * m.scale,
      fr.lookY + (fr.camY - fr.lookY) * m.scale,
      fr.lookZ + (fr.camZ - fr.lookZ) * m.scale);
    cam.lookAt(fr.lookX, fr.lookY - m.dy, fr.lookZ);
    session.lastFrame = { id: session.id, view: session.view,
      shipped: fr, scale: Math.round(m.scale * 1000) / 1000,
      distAdj: Math.round(m.distAdj * 10) / 10,
      dy: Math.round(m.dy * 100) / 100,
      centreY: Math.round(m.centreY * 1000) / 1000,
      headY: Math.round(m.headY * 1000) / 1000,
      feetY: Math.round(m.feetY * 1000) / 1000,
      captionTopY: Math.round(m.captionTopY * 1000) / 1000,
      captionPx: Math.round(m.band), viewportH: H,
      lookX: fr.lookX, lookY: Math.round((fr.lookY - m.dy) * 100) / 100,
      lookZ: fr.lookZ, subjectCentred: true };
    stats.reframed++;
    return session.lastFrame;
  }

  /* ---------- closeup API ---------- */
  function closeup(id, view, opts) {
    id = String(id || '').toLowerCase();
    view = String(view || 'front').toLowerCase();
    opts = opts || {};
    if (!enabled()) return { ok: false, reason: 'disabled',
      killKey: KEY, hint: "shipped API __NRCastAnim.closeup('" + id +
        "','" + view + "') still available" };
    if (EXCLUDED[id]) return { ok: false, reason: 'excluded',
      detail: EXCLUDED[id] };
    if (!CLOSEUP_IDS[id]) return { ok: false, reason: 'unknown-person',
      id: id };
    if (!VIEWS[view]) return { ok: false, reason: 'unknown-view',
      view: view, views: Object.keys(VIEWS) };
    if (id === 'tinder' && view === 'walk')
      return { ok: false, reason: 'tinder-idle-only',
        detail: PROFILES.tinder.note };
    var a = delegate();
    if (!a) return { ok: false, reason: 'cast-anim-absent' };
    /* capture true prior overlay state BEFORE the delegate hides
       hud/sign; on a re-closeup keep the original capture */
    var prev = session ? session.prev : capturePrev(true);
    var r;
    try { r = a.closeup(id, view, opts); } catch (e) { note(e); r = null; }
    if (!r || !r.ok) return r || { ok: false, reason: 'delegate-error' };
    session = { id: id, view: view, own: true, prev: prev,
      caption: opts.caption !== false,
      frameMode: opts.frame === 'geometric' ? 'geometric' : 'visible',
      lastFrame: null };
    stats.closeups++;
    hideOverlays();
    fixCaption();
    var frame = applyFrame();
    return { ok: true, id: id, view: view,
      caption: session.caption ? captionFor(id, view) : null,
      label: labelText(id),
      placeholder: id === 'sunny' ? true : undefined,
      centred: 'visible-frame', frame: frame || r.frame || null,
      overlaysHidden: Object.keys(prev),
      holdsMs: r.holdsMs, release: '__NRMD2Cast.closeupOff()' };
  }
  function closeupOff() {
    var a = delegate();
    var r = { ok: true };
    try { if (a && a.closeupOff) r = a.closeupOff() || r; }
    catch (e) { note(e); }
    endSession(false);
    return r;
  }
  function frame() {
    if (!session) return { ok: false, reason: 'no-closeup' };
    return { ok: true, id: session.id, view: session.view,
      own: session.own, caption: session.caption
        ? captionFor(session.id, session.view) : null,
      frame: session.lastFrame,
      overlaysHidden: Object.keys(session.prev) };
  }
  function shotPlan() {
    var shots = [];
    ORDER.concat(['sunny']).forEach(function (id) {
      ['front', 'side', 'three-quarter', 'head', 'full'].forEach(
        function (v) {
          shots.push({ id: id, view: v,
            call: "__NRMD2Cast.closeup('" + id + "','" + v + "')" });
        });
      if (id === 'ily') shots.push({ id: id, view: 'walk',
        call: "__NRMD2Cast.closeup('ily','walk')" });
      if (PROFILES[id]) shots.push({ id: id, view: 'confront',
        call: "__NRMD2Cast.closeup('" + id + "','confront')" });
    });
    return { ok: true, shots: shots,
      note: 'subject centred above caption, HUD/RUN/ENTER hidden; ' +
        'sunny = placeholder confirmation only; wait ~1s after each ' +
        'call for pose blend, screenshot, then closeupOff()' };
  }

  /* ---------- animation polish hooks ---------- */
  function onAnim(id, fn) {
    id = String(id || '').toLowerCase();
    if (EXCLUDED[id]) return { ok: false, reason: 'excluded',
      detail: EXCLUDED[id] };
    if (id === 'sunny') return { ok: false, reason: 'placeholder',
      detail: SUNNY_LABEL + ' — no polish hooks' };
    if (id !== '*' && !PROFILES[id])
      return { ok: false, reason: 'unknown-person', id: id };
    if (typeof fn !== 'function')
      return { ok: false, reason: 'not-a-function' };
    if (hooks[id].length >= HOOK_CAP)
      return { ok: false, reason: 'hook-cap', cap: HOOK_CAP };
    hooks[id].push(fn);
    return { ok: true, id: id, hooks: hooks[id].length,
      off: function () {
        var i = hooks[id].indexOf(fn);
        if (i >= 0) hooks[id].splice(i, 1);
        return { ok: true, hooks: hooks[id].length };
      } };
  }
  function polish(id, mode, seconds) {
    id = String(id || '').toLowerCase();
    mode = String(mode || 'auto').toLowerCase();
    if (!enabled()) return { ok: false, reason: 'disabled', killKey: KEY };
    if (EXCLUDED[id]) return { ok: false, reason: 'excluded',
      detail: EXCLUDED[id] };
    if (id === 'sunny') return { ok: false, reason: 'placeholder',
      detail: SUNNY_LABEL };
    if (!PROFILES[id]) return { ok: false, reason: 'unknown-person',
      id: id };
    if (PROFILES[id].modes.indexOf(mode) < 0)
      return { ok: false, reason: id === 'tinder' && mode === 'walk'
          ? 'tinder-idle-only' : 'unknown-mode',
        mode: mode, modes: PROFILES[id].modes.slice(),
        detail: id === 'tinder' ? PROFILES.tinder.note : undefined };
    var a = delegate();
    if (!a || !a.setMode) return { ok: false, reason: 'cast-anim-absent' };
    try { return a.setMode(id, mode, seconds); }
    catch (e) { note(e); return { ok: false, reason: 'delegate-error' }; }
  }
  function findGroup(pos, claimed) {
    var sc = sceneRef();
    if (!sc || !pos) return null;
    var best = null, bestD = 40; /* cast-anim match range */
    for (var i = 0; i < sc.children.length; i++) {
      var grp = sc.children[i];
      if (!grp || grp.name !== 'NRCastModel' || !grp.position) continue;
      if (claimed.indexOf(grp) >= 0) continue;
      var d = Math.hypot(grp.position.x - pos.x, grp.position.z - pos.z);
      if (d <= bestD) { bestD = d; best = grp; }
    }
    return best;
  }
  function runHooks(st, dt, t) {
    if (!st || !st.people) return;
    var claimed = [];
    ORDER.forEach(function (id) {
      var p = st.people[id];
      if (!p) return;
      var subs = hooks[id].concat(hooks['*']);
      if (!subs.length) return;
      var snap = { id: id, pose: p.pose, mode: p.mode,
        speed: p.speed, blend: p.blend, turnBlend: p.turnBlend,
        confrontBlend: p.confrontBlend, distToPlayer: p.distToPlayer,
        matched: !!p.matched, closeup: !!(st.closeup &&
          st.closeup.id === id), dt: dt, t: t,
        profile: PROFILES[id] };
      if (Object.freeze) Object.freeze(snap);
      var off = null;
      subs.forEach(function (fn) {
        try {
          stats.hookCalls++;
          var r = fn(snap);
          if (r && typeof r === 'object') off = r;
        } catch (e) { stats.hookErrors++; }
      });
      /* bounded group offsets only; never in closeup (verdict truth),
         Tinder sway forced 0 (feet planted, bind legs) */
      if (!off || snap.closeup || !p.matched || !p.pos) return;
      var grp = findGroup(p.pos, claimed);
      if (!grp) return;
      claimed.push(grp);
      try {
        if (fin(off.bob)) grp.position.y += clamp(off.bob,
          -OFFSET_CAP.bob, OFFSET_CAP.bob);
        if (fin(off.sway) && PROFILES[id].walk) {
          var sway = clamp(off.sway, -OFFSET_CAP.sway, OFFSET_CAP.sway);
          var perp = grp.rotation.y + Math.PI / 2;
          grp.position.x += Math.sin(perp) * sway;
          grp.position.z += Math.cos(perp) * sway;
        }
        if (fin(off.yaw)) grp.rotation.y += clamp(off.yaw,
          -OFFSET_CAP.yaw, OFFSET_CAP.yaw);
        stats.offsetsApplied++;
      } catch (e) { note(e); }
    });
  }

  /* ---------- per-frame tick (camPlace wrap, after orig) ---------- */
  function tick(dt, t) {
    if (!enabled()) {
      /* restore our extras; a delegate closeup continues shipped */
      if (session) endSession(true);
      return 0;
    }
    dt = fin(dt) ? clamp(dt, 0, 0.05) : 0.016;
    t = fin(t) ? t : Date.now() / 1000;
    stats.ticks++;
    var st = delegateState();
    var cu = st && st.closeup;
    if (cu && !session) {
      /* adopt a closeup started on the shipped API */
      session = { id: cu.id, view: cu.view, own: false,
        prev: capturePrev(false), caption: true,
        frameMode: 'visible', lastFrame: null };
      stats.adopted++;
    } else if (cu && session &&
        (session.id !== cu.id || session.view !== cu.view)) {
      session.id = cu.id; session.view = cu.view;
    }
    if (!cu && session) endSession(false); /* timeout / delegate off */
    if (session) {
      hideOverlays(); /* re-hide anything a system re-showed */
      fixCaption();
      applyFrame();
    }
    runHooks(st, dt, t);
    return session ? 1 : 0;
  }

  /* ---------- state / probe / self-test ---------- */
  function animState(id) {
    id = String(id || '').toLowerCase();
    if (EXCLUDED[id]) return { ok: false, reason: 'excluded',
      detail: EXCLUDED[id] };
    if (id === 'sunny') return { ok: true, id: id, placeholder: true,
      label: SUNNY_LABEL, polish: false };
    if (!PROFILES[id]) return { ok: false, reason: 'unknown-person',
      id: id };
    var st = delegateState();
    var p = st && st.people ? st.people[id] : null;
    return { ok: true, id: id, profile: PROFILES[id],
      hooks: hooks[id].length + hooks['*'].length,
      person: p, closeup: !!(st && st.closeup && st.closeup.id === id) };
  }
  function state() {
    return { version: VERSION, enabled: enabled(), killKey: KEY,
      people: ORDER.slice(), excluded: EXCLUDED,
      sunnyLabel: SUNNY_LABEL,
      closeup: session ? { id: session.id, view: session.view,
        own: session.own, frame: session.lastFrame } : null,
      hooks: { ily: hooks.ily.length, zara: hooks.zara.length,
        salina: hooks.salina.length, tinder: hooks.tinder.length,
        '*': hooks['*'].length },
      stats: stats };
  }
  function probe(id) {
    if (!id) return { ok: true, state: state() };
    return animState(id);
  }
  function selfTest() {
    var checks = [], fails = 0;
    function check(name, ok, detail) {
      checks.push({ name: name, ok: !!ok, detail: detail || '' });
      if (!ok) fails++;
    }
    check('sunny placeholder label exact',
      labelText('sunny') === SUNNY_LABEL &&
      captionFor('sunny', 'front').indexOf(SUNNY_LABEL) === 0);
    check('panda/master excluded hard',
      !!EXCLUDED.panda && !!EXCLUDED['master-self'] && !!EXCLUDED.master &&
      captionFor('panda', 'front') === null &&
      closeup('panda', 'front').ok === false &&
      closeup('master-self', 'front').ok === false &&
      polish('master', 'idle', 1).ok === false &&
      onAnim('panda', function () {}).ok === false);
    check('tinder idle-only profile + walk refused',
      PROFILES.tinder.walk === false && PROFILES.tinder.arms === 'bind' &&
      polish('tinder', 'walk', 1).reason === 'tinder-idle-only' &&
      closeup('tinder', 'walk').reason === 'tinder-idle-only');
    ORDER.forEach(function (id) {
      check(id + ' caption names tier/view/verdict',
        /owner verdict pending/.test(captionFor(id, 'front')) &&
        captionFor(id, 'head').indexOf(' — head — ') > 0);
    });
    /* landscape phone: shipped feet ~0.95 behind caption; reframed
       feet clear the caption top and centre sits above geometric */
    var m = frameMath({ dist: 16.8, viewportH: 390, captionPx: 72,
      fovDeg: 55, halfH: FIG_H / 2 });
    check('visible-frame maths: feet clear caption, head in frame',
      m.feetY < m.captionTopY && m.headY > 0 && m.centreY < 0.5 &&
      m.scale > 1 && m.dy > 0,
      'centre ' + m.centreY.toFixed(3) + ' feet ' + m.feetY.toFixed(3) +
      ' captionTop ' + m.captionTopY.toFixed(3));
    var m0 = frameMath({ dist: 16.8, viewportH: 390, captionPx: 0,
      fovDeg: 55, halfH: FIG_H / 2 });
    check('no caption = shipped geometric framing',
      m0.scale === 1 && m0.dy === 0 && m0.centreY === 0.5);
    var mh = frameMath({ dist: 5.6, viewportH: 844, captionPx: 72,
      fovDeg: 55, halfH: 2.6 });
    check('portrait head shot stays judgeable',
      mh.distAdj < 8 && mh.feetY < mh.captionTopY,
      'distAdj ' + mh.distAdj.toFixed(1) + 'u');
    check('kill key', KEY === 'dale.md2CastEnabled.v1');
    check('hook caps + sunny hook refused',
      HOOK_CAP === 8 && onAnim('sunny', function () {}).ok === false);
    return { ok: fails === 0, version: VERSION, checks: checks };
  }

  /* camPlace wrap: spliced after cast-anim + md-cast, so orig runs the
     shipped rig, cast posing, md-cast polish and delegate closeup
     camera; then we reframe + run hooks for the frame that renders. */
  if (typeof camPlace === 'function') {
    var origCamPlace = camPlace;
    var lastNow = 0;
    camPlace = function (cx, cz, h, tilt, hMin, hMax) {
      var r = origCamPlace(cx, cz, h, tilt, hMin, hMax);
      try {
        var now = (typeof performance !== 'undefined' && performance.now)
          ? performance.now() : Date.now();
        var dt = lastNow ? clamp((now - lastNow) / 1000, 0, 0.05) : 0.016;
        lastNow = now;
        tick(dt, now / 1000);
      } catch (e) { note(e); }
      return r;
    };
    camPlace.__md2Cast = 1;
  }

  root.__NRMD2Cast = {
    version: VERSION, killKey: KEY, enabled: enabled,
    state: state, probe: probe, selfTest: selfTest,
    labelText: labelText, captionFor: captionFor,
    closeup: closeup, closeupOff: closeupOff, frame: frame,
    shotPlan: shotPlan, onAnim: onAnim, polish: polish,
    animState: animState,
    profiles: function () { return PROFILES; },
    tick: tick, stats: stats,
    off: function () { runtimeOn = false; endSession(true);
      return { ok: true, enabled: false }; },
    on: function () { runtimeOn = true;
      return { ok: true, enabled: enabled() }; },
    _maths: { frameMath: frameMath }
  };
})();

