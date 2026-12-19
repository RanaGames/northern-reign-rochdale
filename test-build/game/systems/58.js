/*NR-MD5-cast*/
/* ============================================================================
   NORTHERN REIGN — MASTER WAVE 5: CAST closeup/label/pose polish
   (additive lane, test-build only, 2026-12-18). Module only: base
   1f5d9f9452bb8b6315029c1ef2ea7a53 (wave4 candidate, md4-cast-1
   integrated) NOT edited, nothing published. HQ splices on the
   owner's word (see NOTES.md), AFTER md4-cast.

   ALREADY ON THE BASE (audited, not rebuilt): cast-integration,
   cast-anim-2, md-cast-1, md2-cast-1, md2-removals-1, md3-cast-1,
   md4-cast-1 (__NRMd4Cast: measured vertical+horizontal framing,
   pull-back <=1.65x md3, nested named-label hide, caption wrap +
   rect band, Sunny exact, confront brace/settle/turn/idle pose).
   This is the layer on top; closeups delegate to md4 (md3, then
   md2, if a layer above is killed/absent).

   GAPS THIS LANE CLOSES (md4 honest limits + fresh audit)
   1. ANCHOR LIMITS, horizontal centre: md4 measures centreX and
      fails frame().ok when it drifts, but its solver only pulls
      back — pull-back cannot re-centre a subject the camera is
      aimed beside. Here the look point is shifted along the
      camera-right axis (bounded, <=4u) until the centre anchor
      sits at 0.5 +/- 0.02.
   2. ANCHOR LIMITS, extent floor: md4 only ever pulls back, so a
      shot that starts too far (or was pulled back for a caption
      that then shrank) leaves a tiny subject and still reads ok.
      Here a measured extent below 0.42 of the visible band pushes
      in, bounded at 0.72x the md4 distance, never past the point
      where head/feet/width anchors would break their limits.
      frame() reports every anchor plus a named violations list.
   3. PLACE/PIN LABELS STAY IN THE SHOT: md4 hides cast name
      sprites only. Place labels (96x24 pill, y=58, depthTest
      false) and the objective pin label overlay a verdict shot,
      and updateMarkers() rewrites their .visible every frame from
      opacity — visible=false alone does not hold. The shipped
      hide seam is userData.nr23Hidden (updateMarkers and the
      labels layer both respect it). Here place/pin/__nrLabel
      sprites near the subject are hidden via nr23Hidden+visible,
      prior flag+visibility captured and restored exact.
   4. POSE: no vertical life. Group-level capped terms on top of
      md4 (bones untouched, stands down in closeup): stride bob
      synced to cast-anim phase (<=0.05u, scaled by walk blend),
      idle breath bob (<=0.02u), confront crouch dip (<=0.06u).
      Tinder: nothing (feet planted, bind arms/legs). Sunny: no
      pose, placeholder confirmation only.
   5. CENSUS VISIBLE-0: removals were honoured by refusal, but
      nothing counted what is actually visible in the scene.
      census() now scans the scene graph for objects named for
      Master Self / Kobe / Ily / BT / Panda and reports visible
      counts (must be 0 for all); any visible offender for a
      currently-removed person is hidden on the tick (enforced,
      counted in stats.censusHidden) — Ily/BT only while removed,
      never when restored.

   REMOVALS (live, every surface): Master Self / Kobe permanent-
   absent, Panda owner-excluded — no storage key is read for them,
   ever. Ily / BT default-removed via existing
   dale.md2IlyRemoved.v1 / dale.md2BtRemoved.v1 (read-only here;
   absent/anything-but-'0' = removed, '0' = restored). A subject
   becoming removed mid-closeup ends the shot. Sunny label
   EXACTLY 'SUNNY (placeholder model - full-body pending)' —
   owner judged the graft bad, full-body model pending — on
   label, caption prefix and people-registry reads (normalised
   copy, seed untouched, pass-through when killed; holds even if
   md4/md3 are killed, this lane wraps independently).

   KILL SWITCH: localStorage dale.md5CastEnabled.v1, default ON,
   '0' = inert at call time: label flags + visibility restored,
   wraps pass through, closeup() refuses and points at
   __NRMd4Cast, census enforcement stops (md2-removals and md4
   still in force — killing this lane resurrects nobody). No save
   data, no combat/speed/spot/HP/Heat change. Camera moves only
   inside an explicit closeup.
   Census: 0 rAF, 0 timers, 0 listeners; 1 camPlace wrap (splice
   AFTER md4-cast so orig runs rig -> pose -> md-cast -> md2 ->
   md3 -> md4, then this layer anchors/labels/poses); method
   wraps on __NRPeople records/get (idempotent, kill pass-through).
   One scene-object variable name throughout: grp.
   Debug surface: window.__NRMd5Cast
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'md5-cast-1';
  var KEY = 'dale.md5CastEnabled.v1';
  var ILY_KEY = 'dale.md2IlyRemoved.v1';
  var BT_KEY = 'dale.md2BtRemoved.v1';
  var SUNNY_LABEL = 'SUNNY (placeholder model - full-body pending)';
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (root.__NRMd5Cast) return;

  var FIG_H = 15.6, HEAD_Y = 14.35, NAME_Y = 23;
  /* Anchor limits: every closeup anchor must sit inside these or
     frame().violations names the breach. Fractions of frame. */
  var LIMITS = {
    headTopMin: 0.03,    /* head anchor no higher than this */
    feetBandMax: 1.0,    /* feet anchor <= caption band bottom */
    centreXTol: 0.02,    /* centre anchor 0.5 +/- this */
    centreYTol: 0.02,    /* centre anchor vs band centre */
    widthMax: 0.86,      /* left..right anchors span <= this */
    extentFloor: 0.42,   /* extent >= this * visible band height */
    extentCeil: 0.94,    /* extent <= this * visible band height */
    maxPullBack: 1.35,   /* vs md4 shot distance */
    maxPushIn: 0.72,     /* vs md4 shot distance */
    maxCentreShift: 4,   /* world u look shift along camera-right */
    labelRadius: 170,    /* place/pin label hide radius (world u) */
    strideBob: 0.05,     /* world u phase-synced vertical bob */
    breathBob: 0.02,     /* world u idle breath bob */
    confrontDip: 0.06    /* world u confront crouch dip */
  };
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
  /* Census subjects: scene-object name tokens per removed person.
     Exact label/tag prefixes + bare-id names only, so 'bt' can
     never match an unrelated substring. */
  var CENSUS_IDS = ['master-self', 'kobe', 'ily', 'bt', 'panda'];
  var stats = { ticks: 0, posed: 0, closeups: 0, adopted: 0,
    corrections: 0, recentres: 0, pushIns: 0, labelsHidden: 0,
    restores: 0, removalEnds: 0, captionFixes: 0, normalised: 0,
    censusScans: 0, censusHidden: 0, errors: 0 };
  var runtimeOn = true;
  var session = null; /* {id,view,own,hidden:[],frame} */
  var recs = {};
  ORDER.forEach(function (id) {
    recs[id] = { grp: null, applied: false, dy: 0 };
  });

  function fin(v) { return typeof v === 'number' && isFinite(v); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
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
  function delegate() { /* md4 preferred; md3, then md2 */
    try {
      var a = root.__NRMd4Cast;
      if (a && a.closeup && a.state &&
          (!a.enabled || a.enabled())) return a;
      var b = root.__NRMD3Cast;
      if (b && b.closeup && b.state &&
          (!b.enabled || b.enabled())) return b;
      var c = root.__NRMD2Cast;
      return (c && c.closeup && c.state) ? c : null;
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

  /* ---------- pure projection + anchor solver ----------
     Anchors: head, feet, left, right, centre. Limits in LIMITS.
     Solver: re-centre look along camera-right, pull back if an
     anchor overflows, push in if extent is under the floor —
     each move bounded, convergent, violations reported plainly
     when a cap stops the fix. */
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
      depth: depth, rightX: rx, rightZ: rz, tanH: tanH };
  }
  function measureAnchors(cam, look, o) {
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
    var bandTop = LIMITS.headTopMin;
    var bandBot = 1 - clamp(fin(o.captionFrac) ? o.captionFrac : 0,
      0, 0.5);
    var bandH = Math.max(0.1, bandBot - bandTop);
    var a = { headY: top.y, feetY: bot.y,
      centreY: (top.y + bot.y) / 2,
      centreX: (left.x + right.x) / 2,
      width: Math.abs(right.x - left.x),
      leftX: Math.min(left.x, right.x),
      rightX: Math.max(left.x, right.x),
      extent: bot.y - top.y,
      bandTop: bandTop, bandBot: bandBot, bandH: bandH,
      bandCentre: (bandTop + bandBot) / 2,
      depth: top.depth, rightX: top.rightX, rightZ: top.rightZ,
      tanH: top.tanH, behind: !!(top.behind || bot.behind) };
    a.violations = anchorViolations(a);
    a.ok = a.violations.length === 0;
    return a;
  }
  function anchorViolations(a) {
    var v = [];
    if (a.behind) { v.push('behind-camera'); return v; }
    if (a.headY < LIMITS.headTopMin - 0.005) v.push('head-above-limit');
    if (a.feetY > a.bandBot + 0.005) v.push('feet-under-caption');
    if (Math.abs(a.centreX - 0.5) > LIMITS.centreXTol + 0.005)
      v.push('centre-x-off');
    if (Math.abs(a.centreY - a.bandCentre) > LIMITS.centreYTol + 0.005)
      v.push('centre-y-off');
    if (a.width > LIMITS.widthMax + 0.005) v.push('width-over-limit');
    if (a.extent > a.bandH * LIMITS.extentCeil + 0.005)
      v.push('extent-over-ceiling');
    if (a.extent < a.bandH * LIMITS.extentFloor - 0.005)
      v.push('extent-under-floor');
    return v;
  }
  function solveAnchors(o) {
    var cam = { x: o.cam.x, y: o.cam.y, z: o.cam.z };
    var look = { x: o.look.x, y: o.look.y, z: o.look.z };
    var startDist = Math.hypot(cam.x - look.x, cam.y - look.y,
      cam.z - look.z) || 1;
    var m = measureAnchors(cam, look, o), iters = 0;
    var shifted = 0, pushedIn = false;
    for (var i = 0; i < 6 && !m.behind; i++) {
      iters++;
      var changed = false;
      /* 1. re-centre: shift look (and cam with it, keeping the
         shot direction) along camera-right toward the subject */
      var errX = m.centreX - 0.5;
      if (Math.abs(errX) > 0.004 && fin(m.depth)) {
        var want = clamp(errX * 2 * m.depth * m.tanH,
          -LIMITS.maxCentreShift, LIMITS.maxCentreShift);
        var room = LIMITS.maxCentreShift - Math.abs(shifted);
        var step = clamp(want, -room, room);
        if (Math.abs(step) > 0.01) {
          cam.x += m.rightX * step; cam.z += m.rightZ * step;
          look.x += m.rightX * step; look.z += m.rightZ * step;
          shifted += step; changed = true;
          m = measureAnchors(cam, look, o);
        }
      }
      /* 2. distance: pull back on overflow, push in under floor */
      var scale = 1;
      if (m.extent > m.bandH * LIMITS.extentCeil)
        scale = Math.max(scale,
          m.extent / (m.bandH * LIMITS.extentCeil));
      if (m.width > LIMITS.widthMax)
        scale = Math.max(scale, m.width / LIMITS.widthMax);
      if (scale <= 1.001 &&
          m.extent < m.bandH * LIMITS.extentFloor) {
        scale = Math.max(LIMITS.maxPushIn,
          m.extent / (m.bandH * LIMITS.extentFloor));
        if (scale < 0.999) pushedIn = true;
      }
      if (Math.abs(scale - 1) > 0.001) {
        var cur = Math.hypot(cam.x - look.x, cam.y - look.y,
          cam.z - look.z) || 1;
        var next = clamp(cur * clamp(scale, 0.8, 1.4),
          startDist * LIMITS.maxPushIn,
          startDist * LIMITS.maxPullBack);
        if (Math.abs(next - cur) > 0.01) {
          var s = next / cur;
          cam.x = look.x + (cam.x - look.x) * s;
          cam.y = look.y + (cam.y - look.y) * s;
          cam.z = look.z + (cam.z - look.z) * s;
          changed = true;
          m = measureAnchors(cam, look, o);
        }
      }
      /* 3. vertical centre on the band */
      var errY = m.centreY - m.bandCentre;
      if (Math.abs(errY) > 0.004) {
        var dist = Math.hypot(cam.x - look.x, cam.y - look.y,
          cam.z - look.z) || 1;
        var tanV = Math.tan((fin(o.fovDeg) ? o.fovDeg : 55) *
          Math.PI / 360);
        look.y -= errY * 2 * dist * tanV;
        changed = true;
        m = measureAnchors(cam, look, o);
      }
      if (!changed) break;
    }
    return { cam: cam, look: look, measure: m, iters: iters,
      centreShift: Math.round(shifted * 100) / 100,
      pushedIn: pushedIn,
      distScale: Math.round((Math.hypot(cam.x - look.x,
        cam.y - look.y, cam.z - look.z) / startDist) * 1000) / 1000 };
  }

  /* ---------- label sprites during a closeup ----------
     Cast name sprites (md4's set, repeated so the shot is clean
     even with md4 killed) PLUS place/pin/__nrLabel pills, which
     updateMarkers re-shows every frame unless nr23Hidden is set.
     World position accumulates parent offsets (pin label is
     nested in pinGroup). Prior visible + nr23Hidden restored
     exact on off/kill. */
  function isShotLabel(grp, wx, wy, wz, subject) {
    if (!grp || !grp.isSprite || !grp.scale) return false;
    var name = String(grp.name || '');
    if (name.indexOf('NRCastIntegrationLabel_') === 0) return true;
    if (name.indexOf('NRMDCastVerdictTag_') === 0) return true;
    if (!subject) return false;
    var d = Math.hypot(wx - subject.x, wz - subject.z);
    var ud = grp.userData || {};
    /* place/pin pill: baseW 96 (or __nrLabel restyle), y~58 */
    if ((fin(ud.baseW) && ud.baseW >= 90) || ud.__nrLabel)
      return d <= LIMITS.labelRadius && wy > 40;
    /* unnamed cast name sprite at name height, near subject */
    if (Math.abs(grp.scale.x - 12) <= 0.6 &&
        Math.abs(grp.scale.y - 3) <= 0.4 &&
        wy >= NAME_Y - 5 && wy <= NAME_Y + 5)
      return d <= 34;
    return false;
  }
  function walkScene(fn) {
    var sc = sceneRef();
    if (!sc) return 0;
    var stack = sc.children.map(function (grp) {
      return { grp: grp, px: 0, py: 0, pz: 0 };
    });
    var guard = 0, seen = 0;
    while (stack.length && guard++ < 20000) {
      var node = stack.pop(), grp = node.grp;
      if (!grp) continue;
      var wx = node.px + (grp.position ? grp.position.x || 0 : 0);
      var wy = node.py + (grp.position ? grp.position.y || 0 : 0);
      var wz = node.pz + (grp.position ? grp.position.z || 0 : 0);
      seen++;
      fn(grp, wx, wy, wz);
      if (grp.children && grp.children.length)
        for (var i = 0; i < grp.children.length; i++)
          stack.push({ grp: grp.children[i], px: wx, py: wy, pz: wz });
    }
    return seen;
  }
  function hideLabels(subject) {
    if (!session) return;
    walkScene(function (grp, wx, wy, wz) {
      if (!isShotLabel(grp, wx, wy, wz, subject)) return;
      var known = false;
      for (var j = 0; j < session.hidden.length; j++)
        if (session.hidden[j].grp === grp) { known = true; break; }
      if (!known) {
        session.hidden.push({ grp: grp,
          was: grp.visible !== false,
          wasFlag: !!(grp.userData && grp.userData.nr23Hidden) });
        stats.labelsHidden++;
      }
      grp.visible = false;
      if (grp.userData) grp.userData.nr23Hidden = true;
    });
  }
  function restoreLabels() {
    if (!session) return;
    session.hidden.forEach(function (rec) {
      try {
        var cid = censusIdOf(rec.grp);
        rec.grp.visible = (cid && isRemoved(cid)) ? false : rec.was;
        if (rec.grp.userData)
          rec.grp.userData.nr23Hidden = rec.wasFlag;
      } catch (e) { note(e); }
    });
    if (session.hidden.length) stats.restores++;
    session.hidden = [];
  }

  /* ---------- census visible-0 (removed people) ---------- */
  function censusIdOf(grp) {
    var name = String((grp && grp.name) || '').toLowerCase();
    for (var i = 0; i < CENSUS_IDS.length; i++) {
      var id = CENSUS_IDS[i];
      if (name === id ||
          name === 'nrcastintegrationlabel_' + id ||
          name === 'nrmdcastverdicttag_' + id ||
          name === 'nrcastmodel_' + id)
        return id;
      if (id === 'master-self' &&
          (name === 'master' ||
           name === 'nrcastintegrationlabel_master'))
        return id;
    }
    return null;
  }
  function visibleCensus(enforce) {
    var counts = {};
    CENSUS_IDS.forEach(function (id) { counts[id] = 0; });
    stats.censusScans++;
    walkScene(function (grp) {
      var id = censusIdOf(grp);
      if (!id || grp.visible === false) return;
      if (!isRemoved(id)) return; /* restored Ily/BT may show */
      if (enforce && enabled()) {
        grp.visible = false;
        if (grp.userData) grp.userData.nr23Hidden = true;
        stats.censusHidden++;
      } else {
        counts[id]++;
      }
    });
    return counts;
  }

  /* ---------- caption: exact prefix, measured band ---------- */
  function captionEl() { return el('nrCastAnimCaption'); }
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

  /* ---------- anchor framing correction (after md4) ---------- */
  function applyAnchorFrame() {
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
    /* live subject position when cast-anim has it: in a walk
       shot the captured frame look point goes stale as the
       subject moves, which is exactly how centreX drifts */
    var subj = (st.people && st.people[session.id] &&
      st.people[session.id].pos) || null;
    var o = { cam: { x: cam.position.x, y: cam.position.y,
        z: cam.position.z },
      look: { x: fr.lookX, y: lookY, z: fr.lookZ },
      x: subj ? subj.x : fr.lookX, z: subj ? subj.z : fr.lookZ,
      topY: head ? HEAD_Y + 2.6 : FIG_H,
      botY: head ? HEAD_Y - 2.6 : 0,
      halfW: HALF_W[session.view] || 2.6,
      fovDeg: fin(cam.fov) ? cam.fov : 55,
      aspect: fin(cam.aspect) && cam.aspect > 0 ? cam.aspect
        : ((typeof window !== 'undefined' && fin(window.innerWidth) &&
            fin(window.innerHeight) && window.innerHeight > 0)
          ? window.innerWidth / window.innerHeight : 1.6),
      captionFrac: captionFrac() };
    var before = measureAnchors(o.cam, o.look, o);
    var solved = solveAnchors(o);
    if (!before.ok) {
      cam.position.set(solved.cam.x, solved.cam.y, solved.cam.z);
      cam.lookAt(solved.look.x, solved.look.y, solved.look.z);
      stats.corrections++;
      if (Math.abs(solved.centreShift) > 0.01) stats.recentres++;
      if (solved.pushedIn) stats.pushIns++;
    }
    var m = solved.measure;
    function r3(v) { return Math.round(v * 1000) / 1000; }
    session.frame = { id: session.id, view: session.view,
      measured: true,
      anchors: { headY: r3(m.headY), feetY: r3(m.feetY),
        centreX: r3(m.centreX), centreY: r3(m.centreY),
        leftX: r3(m.leftX), rightX: r3(m.rightX),
        width: r3(m.width), extent: r3(m.extent),
        bandTop: m.bandTop, bandBot: r3(m.bandBot) },
      limits: LIMITS, violations: m.violations, ok: m.ok,
      corrected: !before.ok, centreShift: solved.centreShift,
      distScale: solved.distScale, pushedIn: solved.pushedIn,
      iters: solved.iters,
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
      killKey: KEY, hint: "shipped API __NRMd4Cast.closeup('" + id +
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
    if (session && session.id !== id) restoreLabels();
    session = { id: id, view: view, own: true,
      hidden: session ? session.hidden : [], frame: null };
    stats.closeups++;
    fixCaption();
    var st = animState();
    var fr = st && st.closeup && st.closeup.frame;
    hideLabels(fr ? { x: fr.lookX, z: fr.lookZ } : null);
    var frame = applyAnchorFrame();
    return { ok: true, id: id, view: view, label: labelText(id),
      placeholder: id === 'sunny' ? true : undefined,
      caption: captionFor(id, view), frame: frame,
      labelsHidden: session.hidden.length,
      release: '__NRMd5Cast.closeupOff()' };
  }
  function endSession() {
    restoreLabels();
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
            call: "__NRMd5Cast.closeup('" + id + "','" + v + "')" });
        });
      if (PROFILES[id] && PROFILES[id].walk)
        shots.push({ id: id, view: 'walk',
          call: "__NRMd5Cast.closeup('" + id + "','walk')" });
      if (PROFILES[id])
        shots.push({ id: id, view: 'confront',
          call: "__NRMd5Cast.closeup('" + id + "','confront')" });
    });
    return { ok: true, shots: shots,
      excluded: { 'master-self': removalState('master-self'),
        kobe: removalState('kobe'), panda: removalState('panda'),
        bt: removalState('bt'), ily: removalState('ily') },
      visible: visibleCensus(false),
      note: 'anchor-limit framing (centre/extent/width), place/pin ' +
        'labels hidden via nr23Hidden, caption exact; sunny = ' +
        'placeholder confirmation only; wait ~1s, screenshot, ' +
        'closeupOff()' };
  }

  /* ---------- pose polish (group level, capped) ----------
     Vertical terms only, stacked on md4: stride bob synced to
     cast-anim phase, idle breath, confront dip. Position is
     reset upstream every frame (same contract md4's lateral
     shift relies on), so the offset is applied fresh and never
     subtracted on restore. */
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
  function poseDy(p, def, t) {
    var blend = clamp(fin(p.blend) ? p.blend : 0, 0, 1);
    var conf = clamp(fin(p.confrontBlend) ? p.confrontBlend : 0, 0, 1);
    var phase = fin(p.phase) ? p.phase : 0;
    var stride = Math.abs(Math.sin(phase)) * LIMITS.strideBob *
      blend * (1 - conf);
    var breath = Math.sin(t * 1.35 + def.seed * 3.1) *
      LIMITS.breathBob * (1 - blend) * (1 - conf);
    var dip = -LIMITS.confrontDip * conf;
    return clamp(stride + breath + dip,
      -LIMITS.confrontDip, LIMITS.strideBob + LIMITS.breathBob);
  }
  function restorePose(id) {
    var rec = recs[id];
    rec.applied = false; rec.dy = 0;
  }
  function restoreAllPose() { ORDER.forEach(restorePose); }
  function poseTick(st, t) {
    if (!st || !st.people) return 0;
    if (st.closeup) { restoreAllPose(); return 0; }
    var claimed = [], done = 0;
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
        rec.grp = grp; claimed.push(grp);
        var dy = poseDy(p, def, t);
        grp.position.y += dy;
        rec.dy = dy; rec.applied = true;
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
        dy: Math.round(rec.dy * 1000) / 1000 } };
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
        if (typeof ppl[m] !== 'function' || ppl[m].__md5Cast) return;
        var orig = ppl[m];
        var wrapped = function () {
          var r = orig.apply(this, arguments);
          if (!enabled()) return r;
          if (Array.isArray(r)) return r.map(normaliseRecord);
          return normaliseRecord(r);
        };
        wrapped.__md5Cast = 1;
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
      'sunny: placeholder graft judged bad by owner, full-body ' +
        'model pending owner supply; never approval-grade',
      'camera obstacle collision unchanged: a wall behind the ' +
        'camera can still block a closeup',
      'anchor caps (pull-back 1.35x / push-in 0.72x / centre ' +
        'shift 4u over md4): an extreme shot can still breach a ' +
        'limit; frame().violations names it plainly',
      'marker pin cones/rings near the subject are unnamed ' +
        'meshes and stay in shot; only their labels hide'
    ];
    if (removalState('ily') === 'removed-default')
      gaps.push('ily: removed for now (default)');
    return { version: VERSION, enabled: enabled(),
      people: people, sunnyLabel: SUNNY_LABEL, gaps: gaps,
      visible: visibleCensus(false) };
  }

  /* ---------- per-frame tick (camPlace wrap, after md4) -------- */
  function tick(dt, t) {
    if (!enabled()) {
      if (session) endSession();
      restoreAllPose();
      return 0;
    }
    t = fin(t) ? t : Date.now() / 1000;
    stats.ticks++;
    installPeopleWraps();
    visibleCensus(true); /* visible-0 enforcement, removed only */
    var st = animState();
    var cu = st && st.closeup;
    if (cu && isRemoved(cu.id)) {
      stats.removalEnds++;
      closeupOff();
      cu = null;
    }
    if (cu && !session) {
      session = { id: cu.id, view: cu.view, own: false,
        hidden: [], frame: null };
      stats.adopted++;
    } else if (cu && session &&
        (session.id !== cu.id || session.view !== cu.view)) {
      session.id = cu.id; session.view = cu.view;
    }
    if (!cu && session) endSession();
    if (session) {
      fixCaption();
      var fr = cu && cu.frame;
      hideLabels(fr ? { x: fr.lookX, z: fr.lookZ } : null);
      applyAnchorFrame();
    }
    return poseTick(st, t);
  }

  function state() {
    return { version: VERSION, enabled: enabled(), killKey: KEY,
      people: ORDER.filter(function (id) { return !isRemoved(id); }),
      removal: { 'master-self': removalState('master-self'),
        kobe: removalState('kobe'), panda: removalState('panda'),
        ily: removalState('ily'), bt: removalState('bt') },
      sunnyLabel: SUNNY_LABEL, limits: LIMITS,
      visible: visibleCensus(false),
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
    /* anchor limits are the contract: counts + values */
    check('anchor limits pinned',
      LIMITS.centreXTol === 0.02 && LIMITS.widthMax === 0.86 &&
      LIMITS.extentFloor === 0.42 && LIMITS.extentCeil === 0.94 &&
      LIMITS.maxPullBack === 1.35 && LIMITS.maxPushIn === 0.72 &&
      LIMITS.maxCentreShift === 4,
      Object.keys(LIMITS).length + ' limits');
    /* off-centre shot: camera aimed 2.2u beside the subject;
       pull-back alone cannot fix centreX, re-centre must */
    var oc = { cam: { x: 2.2, y: 7.7 + 16.8 * 0.16, z: 16.8 },
      look: { x: 2.2, y: 7.7, z: 0 }, x: 0, z: 0,
      topY: FIG_H, botY: 0, halfW: 2.6, fovDeg: 55,
      aspect: 390 / 844, captionFrac: 0.12 };
    var beforeC = measureAnchors(oc.cam, oc.look, oc);
    var solvedC = solveAnchors(oc);
    check('centre anchor re-centred within limit',
      beforeC.violations.indexOf('centre-x-off') >= 0 &&
      solvedC.measure.ok &&
      Math.abs(solvedC.measure.centreX - 0.5) <=
        LIMITS.centreXTol + 0.005 &&
      Math.abs(solvedC.centreShift) <= LIMITS.maxCentreShift,
      'centreX ' + beforeC.centreX.toFixed(3) + ' -> ' +
      solvedC.measure.centreX.toFixed(3) + ' shift ' +
      solvedC.centreShift);
    /* too-far shot: extent under floor, bounded push-in */
    var of = { cam: { x: 0, y: 7.7 + 48 * 0.16, z: 48 },
      look: { x: 0, y: 7.7, z: 0 }, x: 0, z: 0,
      topY: FIG_H, botY: 0, halfW: 2.6, fovDeg: 55,
      aspect: 390 / 844, captionFrac: 0.12 };
    var beforeF = measureAnchors(of.cam, of.look, of);
    var solvedF = solveAnchors(of);
    check('extent floor: bounded push-in, anchors hold',
      beforeF.violations.indexOf('extent-under-floor') >= 0 &&
      solvedF.measure.ok && solvedF.pushedIn &&
      solvedF.distScale >= LIMITS.maxPushIn - 0.001 &&
      solvedF.distScale < 1,
      'extent ' + beforeF.extent.toFixed(3) + ' -> ' +
      solvedF.measure.extent.toFixed(3) + ' scale ' +
      solvedF.distScale);
    /* extreme caption: cap stops the fix, violation named */
    var ox = { cam: { x: 0, y: 7.7 + 16.8 * 0.16, z: 16.8 },
      look: { x: 0, y: 7.7, z: 0 }, x: 0, z: 0,
      topY: FIG_H, botY: 0, halfW: 2.6, fovDeg: 55,
      aspect: 390 / 844, captionFrac: 0.5 };
    var solvedX = solveAnchors(ox);
    check('extreme caption: capped, violation named not hidden',
      solvedX.distScale <= LIMITS.maxPullBack + 0.001 &&
      (!solvedX.measure.ok
        ? solvedX.measure.violations.length > 0 : true),
      'scale ' + solvedX.distScale + ' violations ' +
      solvedX.measure.violations.join(','));
    var again = solveAnchors({ cam: solvedC.cam, look: solvedC.look,
      x: 0, z: 0, topY: FIG_H, botY: 0, halfW: 2.6, fovDeg: 55,
      aspect: 390 / 844, captionFrac: 0.12 });
    check('solver convergent', again.measure.ok &&
      Math.abs(again.centreShift) < 0.05 &&
      Math.abs(again.distScale - 1) < 0.01);
    /* pose dy bounds: stride/breath/dip caps, tinder/sunny none */
    var dyWalk = poseDy({ blend: 1, confrontBlend: 0,
      phase: Math.PI / 2 }, PROFILES.zara, 0);
    var dyConf = poseDy({ blend: 0, confrontBlend: 1, phase: 0 },
      PROFILES.zara, 0);
    var dyIdle = poseDy({ blend: 0, confrontBlend: 0, phase: 0 },
      PROFILES.zara, 1.0);
    check('pose dy capped: stride +, dip -, breath small',
      dyWalk > 0.03 && dyWalk <= LIMITS.strideBob + 0.001 &&
      dyConf === -LIMITS.confrontDip &&
      Math.abs(dyIdle) <= LIMITS.breathBob + 0.001,
      'walk ' + dyWalk.toFixed(3) + ' conf ' + dyConf.toFixed(3) +
      ' idle ' + dyIdle.toFixed(3));
    check('shot plan excludes permanent + default-removed',
      shotPlan().shots.every(function (s) {
        return !isRemoved(s.id) && s.id !== 'kobe' &&
          s.id !== 'panda' && s.id !== 'master-self';
      }));
    var vis = visibleCensus(false);
    check('census visible counts present for all four + panda',
      ['master-self', 'kobe', 'ily', 'bt', 'panda'].every(
        function (id) { return fin(vis[id]); }),
      JSON.stringify(vis));
    check('kill key', KEY === 'dale.md5CastEnabled.v1');
    return { ok: fails === 0, version: VERSION, checks: checks,
      counts: { checks: checks.length, fails: fails,
        limits: Object.keys(LIMITS).length } };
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
    camPlace.__md5Cast = 1;
  }
  installPeopleWraps();

  root.__NRMd5Cast = {
    version: VERSION, killKey: KEY, enabled: enabled,
    state: state, probe: probe, census: census,
    selfTest: selfTest, labelText: labelText,
    captionFor: captionFor, removalState: removalState,
    closeup: closeup, closeupOff: closeupOff, frame: frame,
    shotPlan: shotPlan, poseState: poseState,
    profiles: function () { return PROFILES; },
    limits: function () { return LIMITS; },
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
      measureAnchors: measureAnchors, solveAnchors: solveAnchors,
      poseDy: poseDy }
  };
})();

