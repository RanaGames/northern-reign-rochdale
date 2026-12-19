/*NR-MD4-cast*/
/* ============================================================================
   NORTHERN REIGN — MASTER WAVE 4: CAST closeup/label/pose polish
   (additive lane, test-build only, 2026-12-18). Module only: base
   c1ec7ce8024ba503ce2662ebb4c81b6b NOT edited, nothing published.
   HQ splices on the owner's word (see NOTES.md), AFTER md3-cast.

   ALREADY ON THE BASE (audited, not rebuilt): cast-integration,
   cast-anim-2, md-cast-1, md2-cast-1, md2-removals-1, md3-cast-1
   (__NRMD3Cast: measured vertical framing, top-level label hide,
   Sunny exact label, speed lean / gait sway pose). This is the
   layer on top; it delegates closeups to md3 (md2 if md3 killed).

   GAPS THIS LANE CLOSES (md3 honest limits + audit)
   1. md3 pull-back cap is 1.25x: a tall wrapped caption (portrait)
      can still leave feet under it, reported but not fixed. Here a
      second measured pass pulls back further ONLY as far as the
      measured shot needs (hard cap 1.65x the md3 distance), and
      the caption band is measured from the caption element rect
      (getBoundingClientRect) instead of an offsetHeight estimate.
   2. Horizontal extent is never measured: md3 projects a vertical
      line, so shoulders/arms (front) or a head shot in portrait can
      crop sideways while frame().ok says clean. Here left/right
      subject points (per-view half-width) are projected too and
      the same bounded pull-back fixes a sideways crop.
   3. md3 label hiding walks scene.children only: a named label
      nested inside a group stays in the verdict shot. Here the
      scene graph is walked recursively (named cast labels/tags +
      unnamed 12x3 name sprites near the subject; place labels
      96x24 at y=58 never match), prior visibility restored exact.
   4. Caption text can overflow the viewport width unwrapped.
      During a closeup the caption gets max-width/overflow-wrap
      (prior inline style captured, restored exact on off/kill);
      the taller wrapped band is then measured (gap 1) and framed.
   5. Pose has no confront brace, no stop/start settle, no
      turn-in-place weight shift, no idle weight shift. Group-level
      capped terms added on top of md3 (bones untouched, stands
      down in closeup): confront pitch + planted weight shift,
      blend-change settle spring (stop overshoot / start counter-
      lean, capped), turn weight shift from measured heading rate,
      slow idle lateral shift. Tinder: nothing (feet planted, bind
      arms/legs). Sunny: no pose, placeholder confirmation only.

   REMOVALS (live, every surface): Master Self / Kobe / Panda
   permanent-absent — no storage key is read for them, ever.
   Ily / BT default-removed via existing dale.md2IlyRemoved.v1 /
   dale.md2BtRemoved.v1 (read-only here; absent/anything-but-'0'
   = removed, '0' = restored, never resurrected by this lane or
   its kill switch). A subject becoming removed mid-closeup ends
   the shot. Sunny label EXACTLY
   'SUNNY (placeholder model - full-body pending)' on label,
   caption prefix and people-registry reads (normalised copy,
   seed untouched, pass-through when killed — holds even if md3
   is killed, since this lane wraps independently).

   KILL SWITCH: localStorage dale.md4CastEnabled.v1, default ON,
   '0' = inert at call time: pose deltas + label sprites + caption
   style restored, wraps pass through, closeup() refuses and
   points at __NRMD3Cast. No save data, no combat/speed/spot/HP/
   Heat change. Camera moves only inside an explicit closeup.
   Census: 0 rAF, 0 timers, 0 listeners; 1 camPlace wrap (splice
   AFTER md3-cast so orig runs rig -> pose -> md-cast -> md2 ->
   md3, then this layer measures/corrects + poses); method wraps
   on __NRPeople records/get (idempotent, kill pass-through).
   One scene-object variable name throughout: grp.
   Debug surface: window.__NRMd4Cast
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'md4-cast-1';
  var KEY = 'dale.md4CastEnabled.v1';
  var ILY_KEY = 'dale.md2IlyRemoved.v1';
  var BT_KEY = 'dale.md2BtRemoved.v1';
  var SUNNY_LABEL = 'SUNNY (placeholder model - full-body pending)';
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (root.__NRMd4Cast) return;

  var FIG_H = 15.6, HEAD_Y = 14.35, NAME_Y = 23;
  var TUNE = {
    topMargin: 0.03,     /* frame fraction kept clear above head */
    bandUse: 0.94,       /* max vertical extent / visible band */
    widthUse: 0.86,      /* max horizontal extent / frame width */
    maxPullBack: 1.65,   /* hard cap vs md3 shot distance */
    confrontPitch: 0.02, /* rad brace pitch at confrontBlend 1 */
    confrontShift: 0.06, /* world u planted weight shift */
    settleCap: 0.015,    /* rad stop/start settle spring cap */
    turnShift: 0.05,     /* world u turn-in-place weight shift */
    idleShift: 0.03      /* world u slow idle weight shift */
  };
  /* Subject half-width (world u) per view: shoulders+arms front,
     body depth side, head+shoulders head shot. */
  var HALF_W = { front: 2.6, full: 2.6, walk: 2.6, confront: 2.6,
    'three-quarter': 2.3, side: 1.4, head: 1.5 };
  var PROFILES = {
    zara:   { name: 'ZARA',   walk: true,  seed: 3.1 },
    salina: { name: 'SALINA', walk: true,  seed: 5.3 },
    tinder: { name: 'TINDER', walk: false, seed: 7.9,
              note: 'idle-only bind; no pose terms, feet planted' },
    ily:    { name: 'ILY',    walk: true,  seed: 1.7,
              note: 'default-removed; only when restored' }
  };
  var ORDER = ['zara', 'salina', 'tinder', 'ily'];
  var CLOSEUP_IDS = { zara: 1, salina: 1, tinder: 1, ily: 1,
    sunny: 1, chiko: 1, you: 1 };
  var VIEWS = { front: 1, side: 1, 'three-quarter': 1, head: 1,
    full: 1, walk: 1, confront: 1 };
  var PERMANENT = {
    'master-self': 'permanent-absent (owner order, no switch)',
    master: 'permanent-absent (Master Self, no switch)',
    kobe: 'permanent-absent (owner order, no switch)',
    panda: 'owner-excluded (no switch)',
    'local-woman': 'thigh-up only; never a walking pool body',
    'local-woman-2': 'held, superseded by Zara'
  };
  var stats = { ticks: 0, posed: 0, closeups: 0, adopted: 0,
    corrections: 0, labelsHidden: 0, restores: 0, removalEnds: 0,
    captionFixes: 0, normalised: 0, errors: 0 };
  var runtimeOn = true;
  var session = null; /* {id,view,own,hidden:[],frame,capStyle} */
  var recs = {};
  ORDER.forEach(function (id) {
    recs[id] = { grp: null, prevRx: 0, applied: false,
      prevBlend: null, settle: 0, settleV: 0,
      prevHeading: null, headingRate: 0 };
  });

  function fin(v) { return typeof v === 'number' && isFinite(v); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function angDiff(a, b) {
    var d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function enabled() {
    if (!runtimeOn) return false;
    try { return localStorage.getItem(KEY) !== '0'; }
    catch (e) { return true; }
  }
  function note(e) { stats.errors++; }
  function storeGet(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function removalState(id) {
    id = String(id || '').toLowerCase();
    if (PERMANENT[id]) return 'permanent-absent';
    if (id === 'ily')
      return storeGet(ILY_KEY) === '0' ? 'restored' : 'removed-default';
    if (id === 'bt')
      return storeGet(BT_KEY) === '0' ? 'restored' : 'removed-default';
    return 'present';
  }
  function isRemoved(id) {
    var s = removalState(id);
    return s === 'permanent-absent' || s === 'removed-default';
  }
  function delegate() { /* md3 preferred; md2 if md3 absent/killed */
    try {
      var a = root.__NRMD3Cast;
      if (a && a.closeup && a.state &&
          (!a.enabled || a.enabled())) return a;
      var b = root.__NRMD2Cast;
      return (b && b.closeup && b.state) ? b : null;
    } catch (e) { return null; }
  }
  function animState() {
    try {
      var a = root.__NRCastAnim;
      return (a && a.state) ? a.state() : null;
    } catch (e) { note(e); return null; }
  }
  function sceneRef() {
    try {
      if (typeof scene !== 'undefined' && scene && scene.children)
        return scene;
    } catch (e) {}
    return null;
  }
  function cameraRef() {
    try {
      if (typeof camera !== 'undefined' && camera) return camera;
    } catch (e) {}
    return null;
  }
  function el(id) {
    try {
      return (typeof document !== 'undefined' && document.getElementById)
        ? document.getElementById(id) : null;
    } catch (e) { return null; }
  }
  function mdCastOn() {
    try {
      var a = root.__NRMDCast;
      return !!(a && a.enabled && a.enabled());
    } catch (e) { return false; }
  }

  /* ---------- labels / captions ---------- */
  function labelText(id) {
    id = String(id || '').toLowerCase();
    if (isRemoved(id)) return null;
    if (id === 'sunny') return SUNNY_LABEL; /* exact, no suffix */
    if (PROFILES[id]) return PROFILES[id].name;
    if (id === 'chiko') return 'CHIKO';
    if (id === 'you') return 'YOU (player)';
    if (id === 'bt') return 'BT'; /* only when restored */
    return null;
  }
  function captionFor(id, view) {
    id = String(id || '').toLowerCase();
    view = String(view || 'front').toLowerCase();
    if (isRemoved(id)) return null;
    if (id === 'sunny') return SUNNY_LABEL +
      ' — closeup confirms placeholder state only, not for approval' +
      ' — ' + view + ' — owner verdict pending';
    if (PROFILES[id]) return PROFILES[id].name + ' — cast — ' +
      view + ' — owner verdict pending' +
      (id === 'tinder' ? ' — ' + PROFILES.tinder.note : '');
    if (id === 'chiko' || id === 'you')
      return labelText(id) + ' — cast leader/player — ' + view +
        ' — owner verdict pending';
    return null;
  }

  /* ---------- pure projection + measured solver ----------
     Fractions from top-left. Vertical band above the caption,
     horizontal width band; pull back only if measured extent
     overflows either, re-aim lookY to band centre. */
  function projectPoint(cam, look, fovDeg, aspect, pt) {
    var fx = look.x - cam.x, fy = look.y - cam.y, fz = look.z - cam.z;
    var fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    var rx = -fz, rz = fx;
    var rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    var ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
    var vx = pt.x - cam.x, vy = pt.y - cam.y, vz = pt.z - cam.z;
    var depth = vx * fx + vy * fy + vz * fz;
    if (!(depth > 0.01)) return { behind: true, x: 0.5, y: 0.5 };
    var tanV = Math.tan((fin(fovDeg) ? fovDeg : 55) * Math.PI / 360);
    var tanH = tanV * (fin(aspect) && aspect > 0 ? aspect : 1.6);
    var ndcX = (vx * rx + vz * rz) / (depth * tanH);
    var ndcY = (vx * ux + vy * uy + vz * uz) / (depth * tanV);
    return { behind: false, x: (ndcX + 1) / 2, y: (1 - ndcY) / 2,
      depth: depth, rightX: rx, rightZ: rz };
  }
  function measureFrame(cam, look, o) {
    var top = projectPoint(cam, look, o.fovDeg, o.aspect,
      { x: o.x, y: o.topY, z: o.z });
    var bot = projectPoint(cam, look, o.fovDeg, o.aspect,
      { x: o.x, y: o.botY, z: o.z });
    var midY = (o.topY + o.botY) / 2;
    var hw = fin(o.halfW) ? o.halfW : 0;
    var left = projectPoint(cam, look, o.fovDeg, o.aspect,
      { x: o.x - top.rightX * hw, y: midY, z: o.z - top.rightZ * hw });
    var right = projectPoint(cam, look, o.fovDeg, o.aspect,
      { x: o.x + top.rightX * hw, y: midY, z: o.z + top.rightZ * hw });
    var bandTop = TUNE.topMargin;
    var bandBot = 1 - clamp(fin(o.captionFrac) ? o.captionFrac : 0,
      0, 0.5);
    var centreY = (top.y + bot.y) / 2;
    var width = Math.abs(right.x - left.x);
    return { headY: top.y, feetY: bot.y, centreY: centreY,
      centreX: (left.x + right.x) / 2, width: width,
      leftX: Math.min(left.x, right.x),
      rightX: Math.max(left.x, right.x),
      bandTop: bandTop, bandBot: bandBot,
      bandCentre: (bandTop + bandBot) / 2,
      extent: bot.y - top.y,
      behind: !!(top.behind || bot.behind),
      ok: !top.behind && !bot.behind &&
        top.y >= bandTop - 0.005 && bot.y <= bandBot + 0.005 &&
        Math.abs(centreY - (bandTop + bandBot) / 2) <= 0.02 &&
        width <= TUNE.widthUse + 0.005 &&
        Math.abs((left.x + right.x) / 2 - 0.5) <= 0.03 };
  }
  function solveFrame(o) {
    var cam = { x: o.cam.x, y: o.cam.y, z: o.cam.z };
    var look = { x: o.look.x, y: o.look.y, z: o.look.z };
    var startDist = Math.hypot(cam.x - look.x, cam.y - look.y,
      cam.z - look.z) || 1;
    var m = measureFrame(cam, look, o), iters = 0;
    for (var i = 0; i < 5 && !m.behind; i++) {
      iters++;
      var bandH = Math.max(0.1, m.bandBot - m.bandTop);
      var want = 1;
      if (m.extent > bandH * TUNE.bandUse)
        want = Math.max(want, m.extent / (bandH * TUNE.bandUse));
      if (m.width > TUNE.widthUse)
        want = Math.max(want, m.width / TUNE.widthUse);
      var changed = false;
      if (want > 1.001) {
        var cur = Math.hypot(cam.x - look.x, cam.y - look.y,
          cam.z - look.z) || 1;
        var next = Math.min(cur * clamp(want, 1, 1.4),
          startDist * TUNE.maxPullBack);
        if (next > cur + 0.01) {
          var s = next / cur;
          cam.x = look.x + (cam.x - look.x) * s;
          cam.y = look.y + (cam.y - look.y) * s;
          cam.z = look.z + (cam.z - look.z) * s;
          changed = true;
        }
      }
      var err = m.centreY - m.bandCentre;
      if (Math.abs(err) > 0.004) {
        var dist = Math.hypot(cam.x - look.x, cam.y - look.y,
          cam.z - look.z) || 1;
        var tanV = Math.tan((fin(o.fovDeg) ? o.fovDeg : 55) *
          Math.PI / 360);
        look.y -= err * 2 * dist * tanV;
        changed = true;
      }
      m = measureFrame(cam, look, o);
      if (!changed) break;
    }
    return { cam: cam, look: look, measure: m, iters: iters,
      pullBack: Math.round((Math.hypot(cam.x - look.x,
        cam.y - look.y, cam.z - look.z) / startDist) * 1000) / 1000 };
  }
  /* Settle spring: blend drop (stop) overshoots forward, blend
     rise (start) counter-leans; damped, capped. Pure step. */
  function settleStep(rec, blend, dt) {
    if (rec.prevBlend !== null && dt > 0) {
      var dBlend = blend - rec.prevBlend;
      if (Math.abs(dBlend) > 0.02)
        rec.settleV += -dBlend * 0.9;
    }
    rec.prevBlend = blend;
    var k = 90, damp = 11; /* stiff, near-critical */
    rec.settleV += (-k * rec.settle - damp * rec.settleV) * dt;
    rec.settle += rec.settleV * dt;
    rec.settle = clamp(rec.settle, -TUNE.settleCap, TUNE.settleCap);
    return rec.settle;
  }

  /* ---------- nested label sprites during a closeup ---------- */
  function isLabelSprite(grp, subject) {
    if (!grp || !grp.position || !grp.scale) return false;
    var name = String(grp.name || '');
    if (name.indexOf('NRCastIntegrationLabel_') === 0) return true;
    if (name.indexOf('NRMDCastVerdictTag_') === 0) return true;
    if (!grp.isSprite) return false;
    if (Math.abs(grp.scale.x - 12) > 0.6 ||
        Math.abs(grp.scale.y - 3) > 0.4) return false;
    if (grp.position.y < NAME_Y - 5 || grp.position.y > NAME_Y + 5)
      return false;
    if (!subject) return false;
    return Math.hypot(grp.position.x - subject.x,
      grp.position.z - subject.z) <= 34;
  }
  function hideLabels(subject) {
    if (!session) return;
    var sc = sceneRef();
    if (!sc) return;
    var stack = sc.children.slice(), guard = 0;
    while (stack.length && guard++ < 20000) {
      var grp = stack.pop();
      if (!grp) continue;
      if (grp.children && grp.children.length)
        for (var i = 0; i < grp.children.length; i++)
          stack.push(grp.children[i]);
      if (!isLabelSprite(grp, subject)) continue;
      var known = false;
      for (var j = 0; j < session.hidden.length; j++)
        if (session.hidden[j].grp === grp) { known = true; break; }
      if (!known) {
        session.hidden.push({ grp: grp, was: grp.visible !== false });
        stats.labelsHidden++;
      }
      grp.visible = false;
    }
  }
  function restoreLabels() {
    if (!session) return;
    session.hidden.forEach(function (rec) {
      try { rec.grp.visible = rec.was; } catch (e) { note(e); }
    });
    if (session.hidden.length) stats.restores++;
    session.hidden = [];
  }

  /* ---------- caption: exact prefix, wrap, measured band ------- */
  function captionEl() { return el('nrCastAnimCaption'); }
  function styleCaption() {
    var n = captionEl();
    if (!n || !n.style || !session || session.capStyle) return;
    session.capStyle = { maxWidth: n.style.maxWidth || '',
      overflowWrap: n.style.overflowWrap || '',
      boxSizing: n.style.boxSizing || '',
      whiteSpace: n.style.whiteSpace || '' };
    n.style.maxWidth = '94vw';
    n.style.overflowWrap = 'break-word';
    n.style.boxSizing = 'border-box';
    n.style.whiteSpace = 'normal';
  }
  function restoreCaptionStyle() {
    var n = captionEl();
    if (!n || !n.style || !session || !session.capStyle) return;
    n.style.maxWidth = session.capStyle.maxWidth;
    n.style.overflowWrap = session.capStyle.overflowWrap;
    n.style.boxSizing = session.capStyle.boxSizing;
    n.style.whiteSpace = session.capStyle.whiteSpace;
    session.capStyle = null;
  }
  function fixCaption() {
    if (!session) return;
    var n = captionEl();
    if (!n) return;
    var cur = String(n.textContent || '');
    if (!cur) return;
    var prefix = session.id === 'sunny' ? SUNNY_LABEL
      : labelText(session.id);
    if (prefix && cur.indexOf(prefix) !== 0) {
      var want = captionFor(session.id, session.view);
      if (want) { n.textContent = want; stats.captionFixes++; }
    }
  }
  function captionFrac() {
    var n = captionEl();
    if (!n || (n.style && n.style.display === 'none')) return 0;
    var H = (typeof window !== 'undefined' && fin(window.innerHeight))
      ? window.innerHeight : 390;
    if (!(H > 0)) return 0;
    /* rect first: exact band top, incl. wrapped multi-line text */
    try {
      if (n.getBoundingClientRect) {
        var r = n.getBoundingClientRect();
        if (r && fin(r.top) && r.height > 0)
          return clamp(1 - r.top / H + 8 / H, 0, 0.5);
      }
    } catch (e) { note(e); }
    var h = fin(n.offsetHeight) && n.offsetHeight > 0
      ? n.offsetHeight : 44;
    return clamp((h + 28) / H, 0, 0.5);
  }

  /* ---------- measured framing correction (after md3) ---------- */
  function applyMeasuredFrame() {
    if (!session) return null;
    var cam = cameraRef();
    var st = animState();
    var cu = st && st.closeup;
    var fr = cu && cu.frame;
    if (!cam || !cam.position || !cam.lookAt || !fr) return null;
    var lookY = fr.lookY;
    var d = delegate();
    try {
      var df = d && d.frame ? d.frame() : null;
      var inner = df && (df.frame || df);
      if (inner && fin(inner.lookY)) lookY = inner.lookY;
    } catch (e) { note(e); }
    var head = session.view === 'head';
    var o = { cam: { x: cam.position.x, y: cam.position.y,
        z: cam.position.z },
      look: { x: fr.lookX, y: lookY, z: fr.lookZ },
      x: fr.lookX, z: fr.lookZ,
      topY: head ? HEAD_Y + 2.6 : FIG_H,
      botY: head ? HEAD_Y - 2.6 : 0,
      halfW: HALF_W[session.view] || 2.6,
      fovDeg: fin(cam.fov) ? cam.fov : 55,
      aspect: fin(cam.aspect) && cam.aspect > 0 ? cam.aspect
        : ((typeof window !== 'undefined' && fin(window.innerWidth) &&
            fin(window.innerHeight) && window.innerHeight > 0)
          ? window.innerWidth / window.innerHeight : 1.6),
      captionFrac: captionFrac() };
    var before = measureFrame(o.cam, o.look, o);
    var solved = solveFrame(o);
    if (!before.ok) {
      cam.position.set(solved.cam.x, solved.cam.y, solved.cam.z);
      cam.lookAt(solved.look.x, solved.look.y, solved.look.z);
      stats.corrections++;
    }
    var m = solved.measure;
    session.frame = { id: session.id, view: session.view,
      measured: true,
      headY: Math.round(m.headY * 1000) / 1000,
      feetY: Math.round(m.feetY * 1000) / 1000,
      centreY: Math.round(m.centreY * 1000) / 1000,
      centreX: Math.round(m.centreX * 1000) / 1000,
      width: Math.round(m.width * 1000) / 1000,
      bandTop: m.bandTop,
      bandBot: Math.round(m.bandBot * 1000) / 1000,
      ok: m.ok, corrected: !before.ok,
      pullBack: solved.pullBack, iters: solved.iters,
      lookY: Math.round(solved.look.y * 100) / 100 };
    return session.frame;
  }

  /* ---------- closeup API (gated, then delegate) ---------- */
  function refuse(id) {
    var s = removalState(id);
    if (s === 'permanent-absent')
      return { ok: false, reason: 'permanent-absent', id: id,
        detail: PERMANENT[id] };
    if (s === 'removed-default')
      return { ok: false, reason: 'removed', id: id,
        detail: id + ' is removed for now (default); restore key ' +
          (id === 'ily' ? ILY_KEY : BT_KEY) + "='0' brings them back" };
    return null;
  }
  function closeup(id, view, opts) {
    id = String(id || '').toLowerCase();
    view = String(view || 'front').toLowerCase();
    opts = opts || {};
    if (!enabled()) return { ok: false, reason: 'disabled',
      killKey: KEY, hint: "shipped API __NRMD3Cast.closeup('" + id +
        "','" + view + "') still available; removals still apply" };
    var r0 = refuse(id);
    if (r0) return r0;
    if (!CLOSEUP_IDS[id]) return { ok: false,
      reason: 'unknown-person', id: id };
    if (!VIEWS[view]) return { ok: false, reason: 'unknown-view',
      view: view, views: Object.keys(VIEWS) };
    if (id === 'tinder' && view === 'walk')
      return { ok: false, reason: 'tinder-idle-only',
        detail: PROFILES.tinder.note };
    if (id === 'sunny' && (view === 'walk' || view === 'confront'))
      return { ok: false, reason: 'placeholder',
        detail: SUNNY_LABEL + ' — confirmation views only' };
    var d = delegate();
    if (!d) return { ok: false, reason: 'delegate-absent' };
    var r;
    try { r = d.closeup(id, view, opts); } catch (e) { note(e); r = null; }
    if (!r || !r.ok) return r || { ok: false, reason: 'delegate-error' };
    if (session && session.id !== id) {
      restoreLabels(); restoreCaptionStyle();
    }
    session = { id: id, view: view, own: true,
      hidden: session ? session.hidden : [],
      capStyle: session ? session.capStyle : null, frame: null };
    stats.closeups++;
    styleCaption();
    fixCaption();
    var st = animState();
    var fr = st && st.closeup && st.closeup.frame;
    hideLabels(fr ? { x: fr.lookX, z: fr.lookZ } : null);
    var frame = applyMeasuredFrame();
    return { ok: true, id: id, view: view, label: labelText(id),
      placeholder: id === 'sunny' ? true : undefined,
      caption: captionFor(id, view), frame: frame,
      labelsHidden: session.hidden.length,
      release: '__NRMd4Cast.closeupOff()' };
  }
  function endSession() {
    restoreLabels();
    restoreCaptionStyle();
    session = null;
  }
  function closeupOff() {
    var d = delegate();
    var r = { ok: true };
    try { if (d && d.closeupOff) r = d.closeupOff() || r; }
    catch (e) { note(e); }
    endSession();
    return r;
  }
  function frame() {
    if (!session) return { ok: false, reason: 'no-closeup' };
    return { ok: true, id: session.id, view: session.view,
      own: session.own, label: labelText(session.id),
      caption: captionFor(session.id, session.view),
      frame: session.frame, labelsHidden: session.hidden.length };
  }
  function shotPlan() {
    var shots = [];
    ORDER.concat(['sunny']).forEach(function (id) {
      if (isRemoved(id)) return;
      ['front', 'side', 'three-quarter', 'head', 'full'].forEach(
        function (v) {
          shots.push({ id: id, view: v,
            call: "__NRMd4Cast.closeup('" + id + "','" + v + "')" });
        });
      if (PROFILES[id] && PROFILES[id].walk)
        shots.push({ id: id, view: 'walk',
          call: "__NRMd4Cast.closeup('" + id + "','walk')" });
      if (PROFILES[id])
        shots.push({ id: id, view: 'confront',
          call: "__NRMd4Cast.closeup('" + id + "','confront')" });
    });
    return { ok: true, shots: shots,
      excluded: { 'master-self': removalState('master-self'),
        kobe: removalState('kobe'), panda: removalState('panda'),
        bt: removalState('bt'), ily: removalState('ily') },
      note: 'measured vertical+horizontal framing, nested labels ' +
        'hidden, caption wrapped + exact; sunny = placeholder ' +
        'confirmation only; wait ~1s, screenshot, closeupOff()' };
  }

  /* ---------- pose polish (group level, capped) ---------- */
  function findGroup(pos, claimed) {
    var sc = sceneRef();
    if (!sc || !pos) return null;
    var best = null, bestD = 40;
    for (var i = 0; i < sc.children.length; i++) {
      var grp = sc.children[i];
      if (!grp || grp.name !== 'NRCastModel' || !grp.position) continue;
      if (claimed.indexOf(grp) >= 0) continue;
      var d = Math.hypot(grp.position.x - pos.x,
        grp.position.z - pos.z);
      if (d <= bestD) { bestD = d; best = grp; }
    }
    return best;
  }
  function restorePose(id) {
    var rec = recs[id];
    if (rec.grp && rec.applied && !mdCastOn()) {
      /* md-cast reassigns rotation.x absolute when on (erasing
         md3+md4 deltas, re-added fresh); when off, subtract ours
         once. Position/rotation.y reset upstream every frame. */
      try { rec.grp.rotation.x -= rec.prevRx; }
      catch (e) { note(e); }
      stats.restores++;
    }
    rec.applied = false; rec.prevRx = 0;
    rec.prevBlend = null; rec.settle = 0; rec.settleV = 0;
    rec.prevHeading = null; rec.headingRate = 0;
  }
  function restoreAllPose() { ORDER.forEach(restorePose); }
  function poseTick(st, dt, t) {
    if (!st || !st.people) return 0;
    if (st.closeup) { restoreAllPose(); return 0; }
    var claimed = [], done = 0, upstreamResets = mdCastOn();
    ORDER.forEach(function (id) {
      try {
        var rec = recs[id], def = PROFILES[id];
        if (isRemoved(id) || !def.walk) { restorePose(id); return; }
        var p = st.people[id];
        if (!p || !p.matched || !p.pos) { restorePose(id); return; }
        var grp = (rec.grp && claimed.indexOf(rec.grp) < 0 &&
          Math.hypot(rec.grp.position.x - p.pos.x,
            rec.grp.position.z - p.pos.z) <= 70)
          ? rec.grp : findGroup(p.pos, claimed);
        if (!grp) { restorePose(id); return; }
        if (rec.grp && rec.grp !== grp) restorePose(id);
        rec.grp = grp; claimed.push(grp);

        var blend = clamp(fin(p.blend) ? p.blend : 0, 0, 1);
        var conf = clamp(fin(p.confrontBlend) ? p.confrontBlend : 0,
          0, 1);
        var turn = clamp(fin(p.turnBlend) ? p.turnBlend : 0, 0, 1);
        var heading = grp.rotation.y;
        if (rec.prevHeading !== null && dt > 0) {
          var rate = clamp(angDiff(heading, rec.prevHeading) / dt,
            -2.5, 2.5);
          rec.headingRate += (rate - rec.headingRate) *
            Math.min(1, dt * 6);
        }
        rec.prevHeading = heading;

        /* pitch: confront brace + stop/start settle spring */
        var rx = TUNE.confrontPitch * conf +
          settleStep(rec, blend, dt) * (1 - conf);
        if (!upstreamResets && rec.applied)
          grp.rotation.x -= rec.prevRx;
        grp.rotation.x += rx;
        rec.prevRx = rx;

        /* lateral weight shift: confront planted shift toward the
           brace side, turn-in-place shift against heading rate,
           slow idle shift. Position reset upstream; fresh offset. */
        var idleAmt = (1 - blend) * (1 - conf) * (1 - turn);
        var shift = TUNE.confrontShift * conf *
            Math.sin(def.seed) +
          clamp(-rec.headingRate * 0.04,
            -TUNE.turnShift, TUNE.turnShift) * turn +
          Math.sin(t * 0.31 + def.seed * 2.7) *
            TUNE.idleShift * idleAmt;
        var perp = heading + Math.PI / 2;
        grp.position.x += Math.sin(perp) * shift;
        grp.position.z += Math.cos(perp) * shift;
        rec.applied = true;
        stats.posed++; done++;
      } catch (e) { note(e); }
    });
    return done;
  }
  function poseState(id) {
    id = String(id || '').toLowerCase();
    var r0 = refuse(id);
    if (r0) return r0;
    if (id === 'sunny') return { ok: true, id: id, placeholder: true,
      label: SUNNY_LABEL, pose: false };
    if (!PROFILES[id]) return { ok: false,
      reason: 'unknown-person', id: id };
    var rec = recs[id];
    return { ok: true, id: id, profile: PROFILES[id],
      removal: removalState(id),
      polish: { applied: rec.applied,
        settle: Math.round(rec.settle * 1000) / 1000,
        headingRate: Math.round(rec.headingRate * 100) / 100 } };
  }

  /* ---------- Sunny registry normalisation (copy, reversible) -- */
  function normaliseRecord(rec) {
    if (!rec || typeof rec !== 'object') return rec;
    var slug = String(rec.slug || rec.id || '').toLowerCase();
    if (slug !== 'sunny') return rec;
    if (rec.label === SUNNY_LABEL && rec.placeholder === true)
      return rec;
    var copy = {};
    Object.keys(rec).forEach(function (k) { copy[k] = rec[k]; });
    copy.label = SUNNY_LABEL;
    copy.placeholder = true;
    stats.normalised++;
    return copy;
  }
  function installPeopleWraps() {
    var ppl = null;
    try { ppl = root.__NRPeople; } catch (e) {}
    if (!ppl) return;
    ['records', 'get'].forEach(function (m) {
      try {
        if (typeof ppl[m] !== 'function' || ppl[m].__md4Cast) return;
        var orig = ppl[m];
        var wrapped = function () {
          var r = orig.apply(this, arguments);
          if (!enabled()) return r;
          if (Array.isArray(r)) return r.map(normaliseRecord);
          return normaliseRecord(r);
        };
        wrapped.__md4Cast = 1;
        ppl[m] = wrapped;
      } catch (e) { note(e); }
    });
  }

  function census() {
    var people = {};
    ORDER.concat(['sunny', 'bt', 'kobe', 'master-self', 'panda'])
      .forEach(function (id) {
        people[id] = { removal: removalState(id),
          label: labelText(id),
          placeholder: id === 'sunny' ? true : undefined,
          walk: PROFILES[id] ? PROFILES[id].walk : undefined };
      });
    var gaps = [
      'sunny: placeholder graft, full-body model owed by owner ' +
        'supply; never approval-grade',
      'camera obstacle collision unchanged: a wall behind the ' +
        'camera can still block a closeup',
      'pull-back hard cap 1.65x: an extreme caption band can ' +
        'still overflow; frame().ok says so plainly'
    ];
    if (removalState('ily') === 'removed-default')
      gaps.push('ily: removed for now (default)');
    return { version: VERSION, enabled: enabled(),
      people: people, sunnyLabel: SUNNY_LABEL, gaps: gaps };
  }

  /* ---------- per-frame tick (camPlace wrap, after md3) -------- */
  function tick(dt, t) {
    if (!enabled()) {
      if (session) endSession();
      restoreAllPose();
      return 0;
    }
    dt = fin(dt) ? clamp(dt, 0, 0.05) : 0.016;
    t = fin(t) ? t : Date.now() / 1000;
    stats.ticks++;
    installPeopleWraps();
    var st = animState();
    var cu = st && st.closeup;
    if (cu && isRemoved(cu.id)) {
      stats.removalEnds++;
      closeupOff();
      cu = null;
    }
    if (cu && !session) {
      session = { id: cu.id, view: cu.view, own: false,
        hidden: [], capStyle: null, frame: null };
      stats.adopted++;
      styleCaption();
    } else if (cu && session &&
        (session.id !== cu.id || session.view !== cu.view)) {
      session.id = cu.id; session.view = cu.view;
    }
    if (!cu && session) endSession();
    if (session) {
      fixCaption();
      var fr = cu && cu.frame;
      hideLabels(fr ? { x: fr.lookX, z: fr.lookZ } : null);
      applyMeasuredFrame();
    }
    return poseTick(st, dt, t);
  }

  function state() {
    return { version: VERSION, enabled: enabled(), killKey: KEY,
      people: ORDER.filter(function (id) { return !isRemoved(id); }),
      removal: { 'master-self': removalState('master-self'),
        kobe: removalState('kobe'), panda: removalState('panda'),
        ily: removalState('ily'), bt: removalState('bt') },
      sunnyLabel: SUNNY_LABEL,
      closeup: session ? { id: session.id, view: session.view,
        own: session.own, frame: session.frame,
        labelsHidden: session.hidden.length } : null,
      stats: stats };
  }
  function probe(id) {
    if (!id) return { ok: true, state: state(), census: census() };
    id = String(id).toLowerCase();
    var r0 = refuse(id);
    if (r0) return r0;
    if (id === 'sunny' || PROFILES[id]) return poseState(id);
    if (id === 'chiko' || id === 'you' || id === 'bt')
      return { ok: true, id: id, label: labelText(id),
        removal: removalState(id) };
    return { ok: false, reason: 'unknown-person', id: id };
  }
  function selfTest() {
    var checks = [], fails = 0;
    function check(name, ok, detail) {
      checks.push({ name: name, ok: !!ok, detail: detail || '' });
      if (!ok) fails++;
    }
    check('sunny placeholder label exact, no suffix',
      labelText('sunny') === SUNNY_LABEL &&
      captionFor('sunny', 'front').indexOf(SUNNY_LABEL) === 0);
    check('master/kobe/panda permanent-absent, no label/caption',
      removalState('master-self') === 'permanent-absent' &&
      removalState('kobe') === 'permanent-absent' &&
      removalState('panda') === 'permanent-absent' &&
      labelText('kobe') === null && labelText('panda') === null &&
      captionFor('kobe', 'front') === null &&
      closeup('kobe', 'front').reason === 'permanent-absent' &&
      closeup('panda', 'front').reason === 'permanent-absent');
    check('ily/bt default-removed unless restored',
      (storeGet(ILY_KEY) === '0' ||
        closeup('ily', 'front').reason === 'removed') &&
      (storeGet(BT_KEY) === '0' || labelText('bt') === null));
    check('tinder idle-only, sunny confirmation-only',
      PROFILES.tinder.walk === false &&
      closeup('tinder', 'walk').reason === 'tinder-idle-only' &&
      closeup('sunny', 'walk').reason === 'placeholder');
    /* tall portrait caption: md3 1.25x cap insufficient, md4
       pulls further but within 1.65x and lands feet clear */
    var o = { cam: { x: 0, y: 7.7 + 16.8 * 0.16, z: 16.8 },
      look: { x: 0, y: 7.7, z: 0 }, x: 0, z: 0,
      topY: FIG_H, botY: 0, halfW: 2.6, fovDeg: 55,
      aspect: 390 / 844, captionFrac: 0.30 };
    var solved = solveFrame(o);
    check('tall caption: feet clear within 1.65x cap',
      solved.measure.ok && solved.pullBack > 1.25 &&
      solved.pullBack <= TUNE.maxPullBack + 0.001,
      'pullBack ' + solved.pullBack + ' feet ' +
      solved.measure.feetY.toFixed(3) + ' bandBot ' +
      solved.measure.bandBot.toFixed(3));
    /* portrait head shot: horizontal crop measured + fixed */
    var oh = { cam: { x: 0, y: HEAD_Y + 5.6 * 0.10, z: 5.6 },
      look: { x: 0, y: HEAD_Y, z: 0 }, x: 0, z: 0,
      topY: HEAD_Y + 2.6, botY: HEAD_Y - 2.6, halfW: 1.5,
      fovDeg: 55, aspect: 390 / 844, captionFrac: 0.12 };
    var beforeH = measureFrame(oh.cam, oh.look, oh);
    var solvedH = solveFrame(oh);
    check('portrait head: width measured, crop fixed',
      beforeH.width > TUNE.widthUse && solvedH.measure.ok &&
      solvedH.measure.width <= TUNE.widthUse + 0.005,
      'width ' + beforeH.width.toFixed(3) + ' -> ' +
      solvedH.measure.width.toFixed(3));
    var again = solveFrame({ cam: solved.cam, look: solved.look,
      x: 0, z: 0, topY: FIG_H, botY: 0, halfW: 2.6, fovDeg: 55,
      aspect: 390 / 844, captionFrac: 0.30 });
    check('solver convergent', Math.abs(again.look.y -
      solved.look.y) < 0.05 && again.pullBack < 1.01);
    /* settle spring: stop overshoots +, start counter-leans -,
       both capped and decaying */
    var rec = { prevBlend: 1, settle: 0, settleV: 0 }, peak = 0;
    for (var i = 0; i < 90; i++)
      peak = Math.max(peak, settleStep(rec, 0, 1 / 60));
    var rec2 = { prevBlend: 0, settle: 0, settleV: 0 }, trough = 0;
    for (var j = 0; j < 90; j++)
      trough = Math.min(trough, settleStep(rec2, 1, 1 / 60));
    check('settle spring capped, signed, decaying',
      peak > 0.003 && peak <= TUNE.settleCap &&
      trough < -0.003 && trough >= -TUNE.settleCap &&
      Math.abs(rec.settle) < 0.002);
    check('shot plan excludes permanent + default-removed',
      shotPlan().shots.every(function (s) {
        return !isRemoved(s.id) && s.id !== 'kobe' &&
          s.id !== 'panda' && s.id !== 'master-self';
      }));
    check('kill key', KEY === 'dale.md4CastEnabled.v1');
    return { ok: fails === 0, version: VERSION, checks: checks };
  }

  if (typeof camPlace === 'function') {
    var origCamPlace = camPlace;
    var lastNow = 0;
    camPlace = function (cx, cz, h, tilt, hMin, hMax) {
      var r = origCamPlace(cx, cz, h, tilt, hMin, hMax);
      try {
        var now = (typeof performance !== 'undefined' &&
          performance.now) ? performance.now() : Date.now();
        var dt = lastNow ? clamp((now - lastNow) / 1000, 0, 0.05)
          : 0.016;
        lastNow = now;
        tick(dt, now / 1000);
      } catch (e) { note(e); }
      return r;
    };
    camPlace.__md4Cast = 1;
  }
  installPeopleWraps();

  root.__NRMd4Cast = {
    version: VERSION, killKey: KEY, enabled: enabled,
    state: state, probe: probe, census: census,
    selfTest: selfTest, labelText: labelText,
    captionFor: captionFor, removalState: removalState,
    closeup: closeup, closeupOff: closeupOff, frame: frame,
    shotPlan: shotPlan, poseState: poseState,
    profiles: function () { return PROFILES; },
    tick: tick, stats: stats,
    off: function () {
      runtimeOn = false;
      if (session) endSession();
      restoreAllPose();
      return { ok: true, enabled: false };
    },
    on: function () { runtimeOn = true;
      return { ok: true, enabled: enabled() }; },
    _maths: { projectPoint: projectPoint,
      measureFrame: measureFrame, solveFrame: solveFrame,
      settleStep: settleStep }
  };
})();

