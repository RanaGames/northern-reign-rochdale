/*NR-MD3-cast*/
/* ============================================================================
   NORTHERN REIGN — MASTER WAVE 3: CAST closeup truth + pose second stage
   (additive lane, test-build only, 2026-12-18). Module only: base
   ec8028b410c0665ddc81f011041a8be3 NOT edited, nothing published.
   HQ splices on the owner's word (see NOTES.md).

   ALREADY ON THE BASE (audited, not rebuilt): cast-integration
   (__NRCastIntegration: placed bodies, named name-label sprites),
   cast-anim-2 (__NRCastAnim: bone pose idle/walk/turn/confront,
   closeup camera, caption), md-cast-1 (__NRMDCast: group heading
   spring / turn+accel lean / idle bob+sway, stands down in closeup),
   md2-cast-1 (__NRMD2Cast: visible-frame closeup reframing, full
   overlay hide, caption completion, anim hooks), md2-removals-1
   (__NRMD2Removals: Master Self + Kobe permanent, Ily + BT
   default-removed reversible). This lane is the layer on top.

   GAPS THIS LANE CLOSES
   1. Closeup framing is modelled, never measured. md2 frameMath()
      reports fractions from a formula that ignores camera height /
      look-down tilt, so "feet clear the caption" is an estimate.
      Here the subject head/feet/centre are PROJECTED through the
      actual camera (pure projectPoint) and a bounded closed-loop
      correction (solveFrame) re-aims / pulls back only if the
      measured shot breaks the visible band above the caption.
      Convergent: a second tick with no upstream reset corrects ~0.
   2. In-world name labels stay in the verdict shot (wave-2 honest
      limit). Named integration labels + verdict tags, and unnamed
      name sprites (scale 12x3 at name height near the subject —
      leader/player labels incl. Sunny), are hidden for the shot,
      re-hidden if a system re-shows them, exact prior visibility
      restored after. Place labels (96x24, y=58) never match.
   3. Shot plans and pose still list Ily by default although he is
      default-removed, and Kobe is only "unknown-person" in md2.
      Here removal state is read live: Master Self / Kobe / Panda
      permanent-absent on every surface (no key read for them,
      ever); Ily / BT default-removed, included only when their
      existing restore key is exactly '0'. A closeup whose subject
      becomes removed mid-shot is ended, labels restored — the
      camera never photographs an empty spot under a name caption.
   4. Sunny placeholder label is exact in cast layers but the
      people-registry seed carries an em-dash variant
      ('SUNNY (placeholder model — full-body pending)', base
      L57912) and md-cast labelText() appends a suffix. Canonical
      labelText('sunny') here is EXACTLY
      'SUNNY (placeholder model - full-body pending)', captions
      start with it, registry records()/get() are normalised to it
      (copy, original untouched, pass-through when killed), and
      census() reports every variant it can see instead of hiding
      the disagreement. Sunny: no pose, no polish, never approval.
   5. Pose second stage (group level only, bones untouched, stands
      down in closeup): speed lean (forward pitch with walk blend,
      smoothed), sustained-turn roll (small, on top of md-cast),
      heading lead into a turn + idle yaw micro-drift, gait-phase
      lateral sway + bob phase-locked to the SHOWN stride (blended
      cycle maths, so partial-blend foot-slide is at least synced
      and reported via footSlideRatio), idle breathe bob at a
      different frequency from md-cast. Tinder: bob only — no
      lateral sway, no yaw drift, feet planted, bind arms/legs.
      Every term capped (TUNE); owner can strike any of them.

   KILL SWITCH: localStorage dale.md3CastEnabled.v1, default ON,
   '0' = inert at call time: pose deltas restored, label sprites
   restored, wraps pass through, closeup() refuses and points at
   __NRMD2Cast. Killing this lane resurrects NOBODY: removals are
   owned by md2-removals and stay in force. Read-only existing
   keys: dale.md2IlyRemoved.v1 / dale.md2BtRemoved.v1 (already
   registered flag-removed; this lane never writes them).
   No save data, no combat, no speed/spot/HP/Heat change. Camera
   moves only inside an explicitly started closeup.
   Census: 0 rAF, 0 timers, 0 listeners; 1 camPlace wrap (splice
   AFTER md2-cast so orig runs rig -> pose -> md-cast -> md2
   reframe, then this layer measures/corrects + poses); method
   wraps on __NRPeople records/get (idempotent, kill pass-through).
   One scene-object variable name throughout: grp.
   Debug surface: window.__NRMD3Cast
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'md3-cast-1';
  var KEY = 'dale.md3CastEnabled.v1';
  var ILY_KEY = 'dale.md2IlyRemoved.v1';
  var BT_KEY = 'dale.md2BtRemoved.v1';
  var SUNNY_LABEL = 'SUNNY (placeholder model - full-body pending)';
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (root.__NRMD3Cast) return;

  var FIG_H = 15.6;    /* cast body height, world u (cast-anim) */
  var HEAD_Y = 14.35;  /* head centre, world u */
  var MID_Y = 7.7;     /* full-body centre, world u */
  var NAME_Y = 23;     /* name-label height (NR26_NAME_Y) */

  /* Proposed presentation tuning (owner approval; NOTES.md). Group
     offsets only, all capped; none moves a person or a bone. */
  var TUNE = {
    speedLean: 0.03,      /* rad forward pitch at full walk blend */
    turnRoll: 0.018,      /* rad extra roll, sustained turn only */
    turnRollRate: 0.4,    /* rad/s heading rate before roll starts */
    headingLead: 0.02,    /* rad body lead into turn at blend 1 */
    idleYaw: 0.008,       /* rad idle heading micro-drift */
    gaitSway: 0.045,      /* world u lateral, phase-locked */
    gaitBob: 0.03,        /* world u vertical, twice per cycle */
    idleBob: 0.02,        /* world u breathe bob at full idle */
    legLen: 7.4,          /* u, phase sync only (not foot placement) */
    topMargin: 0.03,      /* frame fraction kept clear above head */
    bandUse: 0.94,        /* max subject extent / visible band */
    maxPullBack: 1.25     /* correction distance cap vs md2 shot */
  };

  var PROFILES = {
    zara:   { name: 'ZARA',   walk: true,  arms: 'swing', seed: 3.1,
              tris: 35000, tier: 'LOD2-q (shoes version)' },
    salina: { name: 'SALINA', walk: true,  arms: 'swing', seed: 5.3,
              tris: 10202, tier: 'lod-q (supplied mesh as-is)' },
    tinder: { name: 'TINDER', walk: false, arms: 'bind',  seed: 7.9,
              tris: 34999, tier: 'LOD2-q',
              note: 'idle-only: signs-up bind + fused bottle, ' +
                'no walk/combat; bob only, feet planted' },
    ily:    { name: 'ILY',    walk: true,  arms: 'swing', seed: 1.7,
              tris: 34999, tier: 'LOD2-q (head kept whole, 8,753 tris)',
              note: 'default-removed; pose/closeup only when restored' }
  };
  var ORDER = ['zara', 'salina', 'tinder', 'ily'];
  var CLOSEUP_IDS = { zara: 1, salina: 1, tinder: 1, ily: 1,
    sunny: 1, chiko: 1, you: 1 };
  var VIEWS = { front: 1, side: 1, 'three-quarter': 1, head: 1,
    full: 1, walk: 1, confront: 1 };
  /* Permanent absence: no storage key is read for these, ever.
     Reversal is a code change on the owner's word, not a switch. */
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
  var session = null; /* {id, view, own, hidden:[{grp,was}], frame} */
  var recs = {};
  ORDER.forEach(function (id) {
    recs[id] = { grp: null, phase: 0, lean: 0, roll: 0,
      prevHeading: null, headingRate: 0,
      prevRx: 0, prevRz: 0, applied: false };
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
  /* Removal truth, read live every call. Ily/BT: absent or
     anything-but-'0' = removed (default); '0' = restored. */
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
  function delegate() { /* md2 cast (owns overlay hide + caption) */
    try {
      var a = root.__NRMD2Cast;
      return (a && a.closeup && a.state) ? a : null;
    } catch (e) { return null; }
  }
  function animApi() {
    try {
      var a = root.__NRCastAnim;
      return (a && a.state) ? a : null;
    } catch (e) { return null; }
  }
  function animState() {
    var a = animApi();
    try { return a ? a.state() : null; } catch (e) { note(e); return null; }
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

  /* ---------- labels / captions: Sunny exact, removals silent --- */
  function labelText(id) {
    id = String(id || '').toLowerCase();
    if (isRemoved(id)) return null; /* absent people get no label */
    if (id === 'sunny') return SUNNY_LABEL; /* exact, no suffix */
    if (PROFILES[id]) return PROFILES[id].name;
    if (id === 'chiko') return 'CHIKO';
    if (id === 'you') return 'YOU (player)';
    if (id === 'bt') return 'BT'; /* only reachable when restored */
    return null;
  }
  function captionFor(id, view) {
    id = String(id || '').toLowerCase();
    view = String(view || 'front').toLowerCase();
    if (isRemoved(id)) return null;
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
      return labelText(id) + ' — cast leader/player — ' + view +
        ' — owner verdict pending';
    return null;
  }

  /* ---------- pure projection + closed-loop framing ----------
     Fractions are from the top-left of frame. projectPoint is the
     same maths the renderer does (vertical fov, aspect), written
     out so it is testable without THREE. */
  function projectPoint(cam, look, fovDeg, aspect, pt) {
    var fx = look.x - cam.x, fy = look.y - cam.y, fz = look.z - cam.z;
    var fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;
    /* right = forward x world-up(0,1,0), normalised */
    var rx = -fz, rz = fx;
    var rl = Math.hypot(rx, rz) || 1;
    rx /= rl; rz /= rl;
    /* up = right x forward */
    var ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
    var vx = pt.x - cam.x, vy = pt.y - cam.y, vz = pt.z - cam.z;
    var depth = vx * fx + vy * fy + vz * fz;
    if (!(depth > 0.01)) return { behind: true, x: 0.5, y: 0.5 };
    var tanV = Math.tan((fin(fovDeg) ? fovDeg : 55) *
      Math.PI / 360);
    var tanH = tanV * (fin(aspect) && aspect > 0 ? aspect : 1.6);
    var ndcX = (vx * rx + vz * rz) / (depth * tanH);
    var ndcY = (vx * ux + vy * uy + vz * uz) / (depth * tanV);
    return { behind: false, x: (ndcX + 1) / 2, y: (1 - ndcY) / 2,
      depth: depth };
  }
  function measureFrame(cam, look, o) {
    var top = projectPoint(cam, look, o.fovDeg, o.aspect,
      { x: o.x, y: o.topY, z: o.z });
    var bot = projectPoint(cam, look, o.fovDeg, o.aspect,
      { x: o.x, y: o.botY, z: o.z });
    var ctr = projectPoint(cam, look, o.fovDeg, o.aspect,
      { x: o.x, y: (o.topY + o.botY) / 2, z: o.z });
    /* Subject centre in frame = midpoint of the projected
       extremes, not the projected midpoint: with the camera above
       centre looking down, perspective makes the head margin the
       tight one, and centring the midpoint point crops it. */
    ctr = { x: ctr.x, y: (top.y + bot.y) / 2, behind: ctr.behind };
    var bandTop = TUNE.topMargin;
    var bandBot = 1 - clamp(fin(o.captionFrac) ? o.captionFrac : 0,
      0, 0.35);
    return { headY: top.y, feetY: bot.y, centreY: ctr.y,
      centreX: ctr.x, bandTop: bandTop, bandBot: bandBot,
      bandCentre: (bandTop + bandBot) / 2,
      extent: bot.y - top.y, behind: !!(top.behind || bot.behind),
      ok: !top.behind && !bot.behind &&
        top.y >= bandTop - 0.005 && bot.y <= bandBot + 0.005 &&
        Math.abs(ctr.y - (bandTop + bandBot) / 2) <= 0.02 &&
        Math.abs(ctr.x - 0.5) <= 0.03 };
  }
  /* Bounded solver: re-aim lookY so the measured centre sits at
     the visible-band centre; pull the camera back along its ray
     only if the measured extent overflows the band (never push
     in — md2 shot size is the verdict size). Iterates the pure
     projection, so the result is measured, not modelled. */
  function solveFrame(o) {
    var cam = { x: o.cam.x, y: o.cam.y, z: o.cam.z };
    var look = { x: o.look.x, y: o.look.y, z: o.look.z };
    var startDist = Math.hypot(cam.x - look.x, cam.y - look.y,
      cam.z - look.z) || 1;
    var m = measureFrame(cam, look, o);
    var iters = 0;
    for (var i = 0; i < 4 && !m.behind; i++) {
      iters++;
      var bandH = Math.max(0.1, m.bandBot - m.bandTop);
      var changed = false;
      if (m.extent > bandH * TUNE.bandUse) {
        var want = clamp(m.extent / (bandH * TUNE.bandUse), 1, 1.3);
        var cur = Math.hypot(cam.x - look.x, cam.y - look.y,
          cam.z - look.z) || 1;
        var cap = startDist * TUNE.maxPullBack;
        var next = Math.min(cur * want, cap);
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
        /* subject too low in frame (err>0): aim lower so it rises */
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

  /* ---------- pure gait maths (shown-stride sync) ---------- */
  function swingAmp(speed) {
    return clamp(0.30 + speed / 180, 0, 0.62);
  }
  function shownAmp(speed, blend) {
    return swingAmp(Math.max(speed, clamp(blend, 0, 1) * 16)) *
      clamp(blend, 0, 1);
  }
  function cycleDistBlended(speed, blend) {
    return 4 * TUNE.legLen * Math.sin(shownAmp(speed, blend));
  }
  function phaseAdvance(dist, speed, blend) {
    var c = cycleDistBlended(speed, blend);
    return c > 0.01 ? (Math.PI * 2 * dist) / c : 0;
  }
  /* Shipped cast-anim phase uses the unblended amp: ratio <1 is
     forward skate at partial blend. Reported, not hidden; the
     two-line core fix stays HQ's (md-cast AUDIT). */
  function footSlideRatio(speed, blend) {
    var shown = Math.sin(shownAmp(speed, blend));
    var phase = Math.sin(swingAmp(Math.max(speed, 8)));
    return phase > 0 ? shown / phase : 1;
  }

  /* ---------- in-world label sprites during a closeup ---------- */
  function isLabelSprite(grp, subject) {
    if (!grp || !grp.position || !grp.scale) return false;
    var name = String(grp.name || '');
    if (name.indexOf('NRCastIntegrationLabel_') === 0) return true;
    if (name.indexOf('NRMDCastVerdictTag_') === 0) return true;
    /* unnamed name sprite: 12x3 at name height near the subject.
       Place labels are 96x24 at y=58 and never match. */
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
    for (var i = 0; i < sc.children.length; i++) {
      var grp = sc.children[i];
      if (!isLabelSprite(grp, subject)) continue;
      var known = false;
      for (var j = 0; j < session.hidden.length; j++) {
        if (session.hidden[j].grp === grp) { known = true; break; }
      }
      if (!known) {
        session.hidden.push({ grp: grp, was: grp.visible !== false });
        stats.labelsHidden++;
      }
      grp.visible = false; /* re-hide if a system re-showed it */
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

  /* ---------- caption exactness ---------- */
  function fixCaption() {
    if (!session) return;
    var n = el('nrCastAnimCaption');
    if (!n) return;
    var want = captionFor(session.id, session.view);
    if (!want) return;
    var cur = String(n.textContent || '');
    var prefix = session.id === 'sunny' ? SUNNY_LABEL
      : labelText(session.id);
    if (prefix && cur.indexOf(prefix) !== 0) {
      n.textContent = want;
      stats.captionFixes++;
    }
  }
  function captionFrac() {
    var n = el('nrCastAnimCaption');
    if (!n || n.style.display === 'none') return 0;
    var H = (typeof window !== 'undefined' && fin(window.innerHeight))
      ? window.innerHeight : 390;
    var h = fin(n.offsetHeight) && n.offsetHeight > 0
      ? n.offsetHeight : 44;
    return clamp((h + 28) / H, 0, 0.35);
  }

  /* ---------- measured framing correction ---------- */
  function subjectBox(id, view, fr) {
    if (view === 'head')
      return { x: fr.lookX, z: fr.lookZ,
        topY: HEAD_Y + 2.6, botY: HEAD_Y - 2.6 };
    return { x: fr.lookX, z: fr.lookZ, topY: FIG_H, botY: 0 };
  }
  function applyMeasuredFrame() {
    if (!session) return null;
    var cam = cameraRef();
    var st = animState();
    var cu = st && st.closeup;
    var fr = cu && cu.frame;
    if (!cam || !cam.position || !cam.lookAt || !fr) return null;
    /* current look: md2 frame() reports its adjusted lookY; fall
       back to the shipped frame. Camera pos is read live, after
       md2 has reframed this tick. */
    var lookY = fr.lookY;
    var d = delegate();
    try {
      var df = d && d.frame ? d.frame() : null;
      if (df && df.frame && fin(df.frame.lookY)) lookY = df.frame.lookY;
    } catch (e) { note(e); }
    var box = subjectBox(session.id, session.view, fr);
    var o = { cam: { x: cam.position.x, y: cam.position.y,
        z: cam.position.z },
      look: { x: fr.lookX, y: lookY, z: fr.lookZ },
      x: box.x, z: box.z, topY: box.topY, botY: box.botY,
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
      bandTop: m.bandTop,
      bandBot: Math.round(m.bandBot * 1000) / 1000,
      ok: m.ok, corrected: !before.ok,
      pullBack: solved.pullBack, iters: solved.iters,
      lookY: Math.round(solved.look.y * 100) / 100 };
    return session.frame;
  }

  /* ---------- closeup API (gated, then delegate to md2) ---------- */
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
      killKey: KEY, hint: "shipped API __NRMD2Cast.closeup('" + id +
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
    if (!d) return { ok: false, reason: 'md2-cast-absent' };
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
    var frame = applyMeasuredFrame();
    return { ok: true, id: id, view: view,
      label: labelText(id),
      placeholder: id === 'sunny' ? true : undefined,
      caption: captionFor(id, view),
      frame: frame, labelsHidden: session.hidden.length,
      release: '__NRMD3Cast.closeupOff()' };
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
      if (isRemoved(id)) return; /* Ily only when restored */
      ['front', 'side', 'three-quarter', 'head', 'full'].forEach(
        function (v) {
          shots.push({ id: id, view: v,
            call: "__NRMD3Cast.closeup('" + id + "','" + v + "')" });
        });
      if (PROFILES[id] && PROFILES[id].walk)
        shots.push({ id: id, view: 'walk',
          call: "__NRMD3Cast.closeup('" + id + "','walk')" });
      if (PROFILES[id])
        shots.push({ id: id, view: 'confront',
          call: "__NRMD3Cast.closeup('" + id + "','confront')" });
    });
    return { ok: true, shots: shots,
      excluded: { 'master-self': removalState('master-self'),
        kobe: removalState('kobe'), bt: removalState('bt'),
        ily: removalState('ily') },
      note: 'measured framing, name labels hidden, caption exact; ' +
        'sunny = placeholder confirmation only; wait ~1s after ' +
        'each call, screenshot, then closeupOff()' };
  }

  /* ---------- pose second stage (group level, capped) ---------- */
  function findGroup(pos, claimed) {
    var sc = sceneRef();
    if (!sc || !pos) return null;
    var best = null, bestD = 40; /* cast-anim match range */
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
      /* md-cast reassigns rotation.x/z absolute each tick when on,
         so our delta is already gone; when off, subtract it once.
         Position/rotation.y are reset by cast-anim every frame. */
      try {
        rec.grp.rotation.x -= rec.prevRx;
        rec.grp.rotation.z -= rec.prevRz;
      } catch (e) { note(e); }
      stats.restores++;
    }
    rec.applied = false; rec.prevRx = 0; rec.prevRz = 0;
    rec.lean = 0; rec.roll = 0; rec.prevHeading = null;
    rec.headingRate = 0;
  }
  function restoreAllPose() { ORDER.forEach(restorePose); }
  function poseTick(st, dt, t) {
    if (!st || !st.people) return 0;
    if (st.closeup) { restoreAllPose(); return 0; } /* verdict truth */
    var claimed = [], done = 0, upstreamResets = mdCastOn();
    ORDER.forEach(function (id) {
      try {
        var rec = recs[id], def = PROFILES[id];
        if (isRemoved(id)) { restorePose(id); return; }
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
        var speed = fin(p.speed) ? p.speed : 0;
        var idleAmt = 1 - blend;

        /* heading rate from the heading cast-anim + md-cast set */
        var heading = grp.rotation.y;
        if (rec.prevHeading !== null && dt > 0) {
          var rate = clamp(angDiff(heading, rec.prevHeading) / dt,
            -2.5, 2.5);
          rec.headingRate += (rate - rec.headingRate) *
            Math.min(1, dt * 6);
        }
        rec.prevHeading = heading;

        /* gait phase locked to shown stride (walk-capable only) */
        if (def.walk && blend > 0.03 && speed > 0.1)
          rec.phase += phaseAdvance(speed * dt, speed, blend);

        /* lean: speed pitch + sustained-turn roll, smoothed */
        var leanT = TUNE.speedLean * blend * (def.walk ? 1 : 0);
        var excess = Math.max(0,
          Math.abs(rec.headingRate) - TUNE.turnRollRate);
        var rollT = clamp(-Math.sign(rec.headingRate) * excess * 0.02,
          -TUNE.turnRoll, TUNE.turnRoll) * Math.max(blend, 0.35);
        var k = Math.min(1, dt * 5);
        rec.lean += (leanT - rec.lean) * k;
        rec.roll += (rollT - rec.roll) * k;

        var rx = rec.lean;
        var rz = rec.roll;
        if (!upstreamResets && rec.applied) {
          grp.rotation.x -= rec.prevRx;
          grp.rotation.z -= rec.prevRz;
        }
        grp.rotation.x += rx;
        grp.rotation.z += rz;
        rec.prevRx = rx; rec.prevRz = rz;

        /* heading: lead into turn while walking; idle micro-drift.
           Tinder gets neither (feet planted). cast-anim resets
           rotation.y next frame, so this never accumulates. */
        if (def.walk) {
          var lead = clamp(rec.headingRate * 0.02,
            -TUNE.headingLead, TUNE.headingLead) * blend;
          var drift = Math.sin(t * 0.23 + def.seed * 4) *
            TUNE.idleYaw * idleAmt;
          grp.rotation.y += lead + drift;
        }

        /* bob/sway: gait-locked while walking, breathe while idle.
           Position is reset by cast-anim (+ md-cast sway) before
           us each frame; offsets apply fresh. Tinder bob only. */
        var bob = Math.abs(Math.cos(rec.phase)) * TUNE.gaitBob *
            blend * (def.walk ? 1 : 0) +
          Math.sin(t * 1.13 + def.seed) * TUNE.idleBob * idleAmt *
            (def.walk ? 1 : 0.5);
        grp.position.y += bob;
        if (def.walk) {
          var swayU = Math.sin(rec.phase) * TUNE.gaitSway * blend;
          var perp = heading + Math.PI / 2;
          grp.position.x += Math.sin(perp) * swayU;
          grp.position.z += Math.cos(perp) * swayU;
        }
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
    var st = animState();
    var p = st && st.people ? st.people[id] : null;
    var rec = recs[id];
    return { ok: true, id: id, profile: PROFILES[id],
      removal: removalState(id),
      person: p,
      secondStage: { applied: rec.applied,
        lean: Math.round(rec.lean * 1000) / 1000,
        roll: Math.round(rec.roll * 1000) / 1000,
        headingRate: Math.round(rec.headingRate * 100) / 100,
        phase: Math.round(rec.phase * 100) / 100,
        footSlideRatio: p ? Math.round(footSlideRatio(p.speed || 0,
          p.blend || 0) * 100) / 100 : null } };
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
        if (typeof ppl[m] !== 'function' || ppl[m].__md3Cast) return;
        var orig = ppl[m];
        var wrapped = function () {
          var r = orig.apply(this, arguments);
          if (!enabled()) return r; /* kill = exact prior surface */
          if (Array.isArray(r)) return r.map(normaliseRecord);
          return normaliseRecord(r);
        };
        wrapped.__md3Cast = 1;
        ppl[m] = wrapped;
      } catch (e) { note(e); }
    });
  }

  /* ---------- census: variants reported, never hidden ---------- */
  function census() {
    var people = {};
    ORDER.concat(['sunny', 'bt', 'kobe', 'master-self'])
      .forEach(function (id) {
        people[id] = { removal: removalState(id),
          label: labelText(id),
          placeholder: id === 'sunny' ? true : undefined,
          walk: PROFILES[id] ? PROFILES[id].walk : undefined,
          arms: PROFILES[id] ? PROFILES[id].arms : undefined };
      });
    var variants = { canonical: SUNNY_LABEL };
    try {
      var d = delegate();
      variants.md2 = d && d.labelText ? d.labelText('sunny') : null;
    } catch (e) { variants.md2 = null; }
    try {
      var md = root.__NRMDCast;
      variants.mdCast = md && md.labelText ? md.labelText('sunny')
        : null;
    } catch (e) { variants.mdCast = null; }
    try {
      var ppl = root.__NRPeople;
      var rec = null;
      if (ppl && ppl.records) {
        var all = ppl.records() || [];
        for (var i = 0; i < all.length; i++) {
          var slug = String(all[i].slug || all[i].id || '')
            .toLowerCase();
          if (slug === 'sunny') { rec = all[i]; break; }
        }
      }
      variants.registry = rec ? rec.label : null;
      variants.registryExact = rec ? rec.label === SUNNY_LABEL : null;
    } catch (e) { variants.registry = null; }
    var gaps = [];
    if (variants.mdCast && variants.mdCast !== SUNNY_LABEL)
      gaps.push('md-cast labelText(sunny) carries a suffix variant: ' +
        variants.mdCast);
    if ((variants.registry && !variants.registryExact) ||
        stats.normalised > 0)
      gaps.push('people registry sunny label seed is not exact ' +
        '(em-dash variant; normalised on read by this lane, ' +
        'core seed fix is HQ)');
    gaps.push('sunny: placeholder graft, full-body model owed by ' +
      'owner supply; never approval-grade');
    gaps.push('foot-slide at partial blend is synced + reported, ' +
      'not core-fixed (cast-anim phase is closure-private)');
    if (removalState('ily') === 'removed-default')
      gaps.push('ily: removed for now (default); M5 car remains ' +
        'by md2-removals design');
    return { version: VERSION, enabled: enabled(),
      people: people, sunnyLabelVariants: variants, gaps: gaps };
  }

  /* ---------- per-frame tick (camPlace wrap, after md2) ---------- */
  function tick(dt, t) {
    if (!enabled()) {
      if (session) endSession(); /* our extras off; md2 shot stays */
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
      /* subject removed mid-shot: end it, restore labels */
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
      applyMeasuredFrame();
    }
    return poseTick(st, dt, t);
  }

  function state() {
    return { version: VERSION, enabled: enabled(), killKey: KEY,
      people: ORDER.filter(function (id) { return !isRemoved(id); }),
      removal: { 'master-self': removalState('master-self'),
        kobe: removalState('kobe'), ily: removalState('ily'),
        bt: removalState('bt') },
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
    check('master/kobe permanent-absent, no label/caption',
      removalState('master-self') === 'permanent-absent' &&
      removalState('kobe') === 'permanent-absent' &&
      labelText('kobe') === null && captionFor('kobe', 'front') === null &&
      closeup('kobe', 'front').reason === 'permanent-absent' &&
      closeup('master-self', 'front').reason === 'permanent-absent');
    check('ily/bt default-removed unless restored',
      (storeGet(ILY_KEY) === '0' ||
        closeup('ily', 'front').reason === 'removed') &&
      (storeGet(BT_KEY) === '0' || labelText('bt') === null));
    check('tinder idle-only, sunny confirmation-only',
      PROFILES.tinder.walk === false && PROFILES.tinder.arms === 'bind' &&
      closeup('tinder', 'walk').reason === 'tinder-idle-only' &&
      closeup('sunny', 'walk').reason === 'placeholder');
    /* measured framing: landscape, caption band 72/390, shipped
       geometric shot -> solver centres in visible band, feet clear */
    var o = { cam: { x: 0, y: MID_Y + 16.8 * 0.16, z: 16.8 },
      look: { x: 0, y: MID_Y, z: 0 }, x: 0, z: 0,
      topY: FIG_H, botY: 0, fovDeg: 55, aspect: 844 / 390,
      captionFrac: 72 / 390 };
    var solved = solveFrame(o);
    var again = solveFrame({ cam: solved.cam, look: solved.look,
      x: 0, z: 0, topY: FIG_H, botY: 0, fovDeg: 55,
      aspect: 844 / 390, captionFrac: 72 / 390 });
    check('measured frame: feet clear caption, head in frame, ' +
      'convergent', solved.measure.ok &&
      solved.measure.feetY <= solved.measure.bandBot + 0.005 &&
      solved.measure.headY >= TUNE.topMargin - 0.005 &&
      Math.abs(again.look.y - solved.look.y) < 0.05,
      'centre ' + solved.measure.centreY.toFixed(3) + ' feet ' +
      solved.measure.feetY.toFixed(3) + ' bandBot ' +
      solved.measure.bandBot.toFixed(3));
    var o0 = { cam: o.cam, look: o.look, x: 0, z: 0, topY: FIG_H,
      botY: 0, fovDeg: 55, aspect: 844 / 390, captionFrac: 0 };
    check('no caption = centre of geometric frame',
      Math.abs(solveFrame(o0).measure.centreY - 0.5) < 0.02);
    check('gait phase locked to shown stride + slide reported',
      Math.abs(phaseAdvance(cycleDistBlended(12, 0.75), 12, 0.75) -
        Math.PI * 2) < 1e-9 &&
      footSlideRatio(8, 0.5) > 0.45 && footSlideRatio(8, 0.5) < 0.56 &&
      Math.abs(footSlideRatio(20, 1) - 1) < 1e-9);
    check('shot plan excludes permanent + default-removed',
      shotPlan().shots.every(function (s) {
        return !isRemoved(s.id) && s.id !== 'kobe' &&
          s.id !== 'master-self';
      }));
    check('kill key', KEY === 'dale.md3CastEnabled.v1');
    return { ok: fails === 0, version: VERSION, checks: checks };
  }

  /* camPlace wrap: spliced after md2-cast, so orig runs the rig,
     cast pose, md-cast polish and md2 closeup reframe; then this
     layer measures/corrects the shot and poses the second stage. */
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
    camPlace.__md3Cast = 1;
  }
  installPeopleWraps();

  root.__NRMD3Cast = {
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
      cycleDistBlended: cycleDistBlended,
      phaseAdvance: phaseAdvance, footSlideRatio: footSlideRatio }
  };
})();

