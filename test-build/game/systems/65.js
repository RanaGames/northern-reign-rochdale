/*NR-MD5-buttons*/
/* ============================================================================
   NR MASTER WAVE 5 — BUTTONS CONSOLIDATE (additive, test-build only)
   ----------------------------------------------------------------------------
   Base: test-build-dev/index.html md5 a6234845d401768c3b0b9e1548b75dc5
   (wave5 spliced, golden 702). This file does NOT edit the base; HQ
   splices it as its own <script type="text/nr-deferred"> block at the file tail, AFTER
   __NRMd5EditHud and __NRMd5Perf (i.e. immediately before </body>), so
   its CSS wins over the shipped nr30/nr22 grids and the Edit HUD lane
   maths it supersedes. Candidate only: no publish, regular untouched.

   Owner ask: streamline / consolidate the control buttons (run, punch /
   attack, jump, etc.) into ONE clean cluster, context-aware
   (on-foot / combat / vehicle), no duplicates, big targets, Edit HUD
   units updated.

   AUDIT (base a6234845) — what was actually on screen before this lane:
   - RUN existed twice: #sprintBtn in the fight grid AND #nrRunBtn in
     the lane left of the grid (plus analogue full-push). Several older
     layers hide #sprintBtn; nothing owned that decision.
   - ENTER existed four times: #h24GetInBtn (grid), #chip_steal
     (relocated into the grid), the old #nrEnterSign, and the canonical
     #nrEnterSign2 lane button (own / spare / traffic-carjack / scene /
     police-locked scan). 
   - PHONE existed three times: #h24PhoneBtn (grid), #nr30DrivePhone
     (pedals) and the kept Nokia tab #nokiaMini.
   - PUNCH is #attackBtn (no separate punch button; #grabBtn even
     shares its fist glyph). JUMP/CLIMB is one button, #nr43ClimbBtn,
     relabelled by the nr30 controller. INTERACT #h24InteractBtn only
     proxies the parley chip in #interactBar.
   - Fight grid shipped 12 slots (climb, walk-mode, phone, interact,
     get-in, attack, block, dodge, grab, weapon, run, buy-bat) plus
     dynamic #fk95KickBtn / #lockBtn85 / #chip_steal; in calm on-foot
     most cells were retired/hidden, leaving a 4x3 grid of holes with
     RUN/ENTER floating a full grid-width away from the live buttons.
   - Combat (nr22 three-action design): weapon / block / grab / attack
     live; dodge + kick + target-lock deliberately suppressed except
     the v2-hold FINISH kick. This lane preserves that design — it
     does not resurrect dodge/lock as touch buttons.
   - Vehicle: steer arrows (or the sd42 stick alternative) + a 4-col
     pedal grid whose first cell was the duplicate Phone; radio, horn,
     exit, handbrake, brake, gas are the real set.
   - Parley (#interactBar) and side prompts (#sideBtns) are prompts,
     not controls: they stay their own Edit HUD units, untouched,
     and parley never auto-pops (no display writes here).

   CONSOLIDATION (this module): the EXISTING canonical nodes are kept
   (never reparented, never proxied — hold/pointer-capture semantics
   and every shipped handler stay exactly as they are) and governed
   as one cluster:
   - on-foot : RUN + ENTER (lane, ENTER only near a vehicle by its own
               scan) + JUMP/CLIMB + ATTACK. Four buttons, one cluster
               bottom-right, 2-cell grid tight against the lane.
   - combat  : RUN + ENTER (escape) + WEAPON / BLOCK / GRAB row +
               ATTACK spanning two cells (+ FINISH kick cell only in
               the v2-hold finisher state, as shipped).
   - vehicle : steer pair bottom-left + 3-col pedal cluster
               (EXIT/HORN/RADIO over HANDBRAKE/BRAKE/GAS) bottom-right.
               Fight grid, RUN and ENTER are off.
   - menu    : no cluster. edit (Edit HUD session): context hiding is
               suspended, all three containers force-shown by Edit HUD
               in the consolidated geometry, retired/duplicates still
               hidden.
   Duplicates and retired buttons are display:none under this module
   in every context and counted by census() if anything re-shows them:
   retired PHONE #h24PhoneBtn, GET IN #h24GetInBtn, BUY BAT #shopBtn,
   WALK #nr30ModeBtn; duplicates #sprintBtn (RUN), #nr30DrivePhone
   (PHONE), #chip_steal + #nrEnterSign (ENTER), #h24InteractBtn
   (parley proxy). Race stays menu-only: no race button is created,
   and race entries are hidden while in HUD contexts.
   Every canonical target is >= 52px (keys clamp 52..64px, RUN/ENTER
   84x52, steer 72px, gas/brake taller). Portrait (true portrait CSS
   viewport) stacks the RUN/ENTER lane above the combat grid so the
   cluster clears the thumbstick; the phone's rotated presentation
   (dale-rot) is landscape geometry, as shipped.

   Edit HUD integration (declared, not reimplemented): the cluster
   lives in the existing Edit HUD units fight=#fightBtns,
   steer=#steerBtns, pedals=#pedals, with talk=#interactBar and
   side=#sideBtns unchanged; RUN/ENTER remain the Edit HUD solver
   clusters run=#nrRunBtn / enter=#nrEnterSign2. Saved (lay-moved)
   fight positions keep the Edit HUD lane; the tight lane offset here
   applies only while the fight unit is at its default anchor.

   Kill switch: localStorage dale.md5ButtonsEnabled.v1 = '0' before
   load, or __NRMd5Buttons.off() at runtime (removes style, body
   classes, observer and timer; shipped buttons return untouched).
   Global: window.__NRMd5Buttons {version, killKey, state, census,
   selfTest, contextFor, canonicalFor, layoutPlan, refresh, on, off}.
   census() -> {visible, duplicates, overlaps, undersized, context,
   ...counts}. No save data, no gameplay numbers, no new buttons.
   One figure-variable name rule: no figure variable in this file.
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'md5-buttons-1';
  var KILL = 'dale.md5ButtonsEnabled.v1';
  var MIN_TARGET = 52;
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});

  /* Canonical cluster: one node per action. conditional = the shipped
     system that owns its moment-to-moment display (never overridden
     to force-show); this module only decides context membership. */
  var CANONICAL = [
    { id: 'nrRunBtn', action: 'run', contexts: ['onfoot', 'combat'],
      unit: 'run' },
    { id: 'nrEnterSign2', action: 'enter', contexts: ['onfoot', 'combat'],
      unit: 'enter', conditional: 'near-vehicle scan (own display)' },
    { id: 'nr43ClimbBtn', action: 'jump-climb', contexts: ['onfoot'],
      unit: 'fight' },
    { id: 'attackBtn', action: 'attack', contexts: ['onfoot', 'combat'],
      unit: 'fight' },
    { id: 'weaponBtn', action: 'weapon', contexts: ['combat'],
      unit: 'fight' },
    { id: 'blockBtn', action: 'block', contexts: ['combat'],
      unit: 'fight' },
    { id: 'grabBtn', action: 'grab', contexts: ['combat'],
      unit: 'fight', conditional: 'grapple target / hold state' },
    { id: 'fk95KickBtn', action: 'kick-finish', contexts: ['combat'],
      unit: 'fight', conditional: 'v2-hold finisher only (as shipped)' },
    { id: 'steerL', action: 'steer-left', contexts: ['vehicle'],
      unit: 'steer' },
    { id: 'steerR', action: 'steer-right', contexts: ['vehicle'],
      unit: 'steer' },
    { id: 'exitCarBtn', action: 'exit-vehicle', contexts: ['vehicle'],
      unit: 'pedals', conditional: 'driving logic (own display)' },
    { id: 'nr30HornBtn', action: 'horn', contexts: ['vehicle'],
      unit: 'pedals' },
    { id: 'rd69Btn', action: 'radio', contexts: ['vehicle'],
      unit: 'pedals' },
    { id: 'hbBtn', action: 'handbrake', contexts: ['vehicle'],
      unit: 'pedals' },
    { id: 'brakeBtn', action: 'brake', contexts: ['vehicle'],
      unit: 'pedals' },
    { id: 'gasBtn', action: 'gas', contexts: ['vehicle'],
      unit: 'pedals' }
  ];
  /* Retired by owner order: never restored, in any context incl. edit. */
  var RETIRED = [
    { id: 'h24PhoneBtn', label: 'PHONE' },
    { id: 'h24GetInBtn', label: 'GET IN' },
    { id: 'shopBtn', label: 'BUY BAT' },
    { id: 'nr30ModeBtn', label: 'WALK' }
  ];
  /* Duplicates of a canonical action: hidden, census-counted. */
  var DUPLICATES = [
    { id: 'sprintBtn', action: 'run', canonical: 'nrRunBtn' },
    { id: 'nr30DrivePhone', action: 'phone', canonical: 'nokiaMini' },
    { id: 'chip_steal', action: 'enter', canonical: 'nrEnterSign2' },
    { id: 'nrEnterSign', action: 'enter', canonical: 'nrEnterSign2' },
    { id: 'h24InteractBtn', action: 'interact', canonical: 'interactBar' }
  ];
  /* Suppressed by the shipped nr22 three-action combat design; kept
     hidden so no layer resurrects them into the cluster. Dodge stays
     on Space, target-lock stays off the touch cluster. */
  var SUPPRESSED = ['dodgeBtn', 'lockBtn85'];
  var RACE_IDS = ['dscMenuBtn', 'nrMenuRaceBtn'];
  var EDIT_HUD_UNITS = [
    { key: 'fight', id: 'fightBtns', role: 'unit' },
    { key: 'steer', id: 'steerBtns', role: 'unit' },
    { key: 'pedals', id: 'pedals', role: 'unit' },
    { key: 'talk', id: 'interactBar', role: 'unit-unchanged' },
    { key: 'side', id: 'sideBtns', role: 'unit-unchanged' },
    { key: 'run', id: 'nrRunBtn', role: 'solver-cluster' },
    { key: 'enter', id: 'nrEnterSign2', role: 'solver-cluster' }
  ];
  var CONTEXTS = ['onfoot', 'combat', 'vehicle', 'menu', 'edit'];

  function canonicalFor(context) {
    return CANONICAL.filter(function (c) {
      return c.contexts.indexOf(context) >= 0;
    }).map(function (c) { return c.id; });
  }
  /* Pure context decision from body class names (array or Set-like). */
  function contextFor(classes) {
    var has = function (n) {
      if (!classes) return false;
      if (typeof classes.indexOf === 'function')
        return classes.indexOf(n) >= 0;
      return !!classes[n];
    };
    if (has('md5-edit') || has('lay-edit')) return 'edit';
    if (has('driving')) return 'vehicle';
    if (has('onfoot')) {
      return (has('nr30-fight') || has('f3fight') || has('combat') ||
        has('v2-hold')) ? 'combat' : 'onfoot';
    }
    return 'menu';
  }

  /* Pure presented-space geometry mirroring the CSS below, so the
     overlap / undersized census can be proven for landscape and
     portrait without a browser. Rects: cluster buttons + thumbstick.
     opts: {lefty, enter (ENTER shown), finisher (kick cell shown)}. */
  function layoutPlan(w, h, context, opts) {
    opts = opts || {};
    var portrait = h > w;
    var key = Math.max(52, Math.min(64, 0.16 * Math.min(w, h)));
    if (portrait) key = 52;
    var gap = 8, inset = 12, laneW = portrait ? 72 : 84, laneH = 52;
    var rects = {};
    function put(id, x, y, rw, rh) {
      rects[id] = { id: id, x: Math.round(x), y: Math.round(y),
        w: Math.round(rw), h: Math.round(rh) };
    }
    /* thumbstick: bottom-left (mirrored for lefty/joyr), >=112px;
       on-foot/combat only — in a vehicle the steer pair (or the sd42
       stick alternative) owns that corner, never both */
    if (context === 'onfoot' || context === 'combat') {
      var stick = 112;
      put('stick', opts.lefty ? w - inset - stick : inset,
        h - inset - stick, stick, stick);
    }
    if (context === 'onfoot' || context === 'combat') {
      var cols = context === 'combat' ? 3 : 2;
      var rows = context === 'combat' ? 2 : 1;
      var gridW = cols * key + (cols - 1) * gap;
      var gridH = rows * key + (rows - 1) * gap;
      var gx = opts.lefty ? inset : w - inset - gridW;
      var gy = h - inset - gridH;
      var cell = function (col, row, span) {
        var cw = (span || 1) * key + ((span || 1) - 1) * gap;
        return [gx + col * (key + gap), gy + row * (key + gap), cw, key];
      };
      if (context === 'onfoot') {
        var c1 = cell(0, 0), c2 = cell(1, 0);
        put('nr43ClimbBtn', c1[0], c1[1], c1[2], c1[3]);
        put('attackBtn', c2[0], c2[1], c2[2], c2[3]);
      } else {
        var w1 = cell(0, 0), b1 = cell(1, 0), g1 = cell(2, 0);
        var a1 = cell(1, 1, 2);
        put('weaponBtn', w1[0], w1[1], w1[2], w1[3]);
        put('blockBtn', b1[0], b1[1], b1[2], b1[3]);
        put('grabBtn', g1[0], g1[1], g1[2], g1[3]);
        put('attackBtn', a1[0], a1[1], a1[2], a1[3]);
        if (opts.finisher) {
          var k1 = cell(0, 1);
          put('fk95KickBtn', k1[0], k1[1], k1[2], k1[3]);
        }
      }
      /* RUN/ENTER lane: tight against the grid; in true portrait
         combat it stacks above the grid instead (stick clearance). */
      var stackAbove = portrait && context === 'combat';
      var lx, ly;
      if (stackAbove) {
        lx = opts.lefty ? inset : w - inset - laneW;
        ly = gy - gap - laneH;
      } else {
        lx = opts.lefty ? inset + gridW + gap
          : w - inset - gridW - gap - laneW;
        ly = h - inset - laneH;
      }
      put('nrRunBtn', lx, ly, laneW, laneH);
      if (opts.enter) put('nrEnterSign2', lx, ly - gap - laneH,
        laneW, laneH);
    } else if (context === 'vehicle') {
      var steer = 72;
      var sx = opts.lefty ? w - inset - (steer * 2 + 16) : inset;
      put('steerL', sx, h - inset - steer, steer, steer);
      put('steerR', sx + steer + 16, h - inset - steer, steer, steer);
      var pCols = 3, pGridW = pCols * key + (pCols - 1) * gap;
      var row2H = Math.round(key * 1.48);
      var px = opts.lefty ? inset : w - inset - pGridW;
      var py = h - inset - row2H - gap - key;
      var pcell = function (col, row) {
        return [px + col * (key + gap),
          row === 0 ? py : py + key + gap, key,
          row === 0 ? key : row2H];
      };
      [['exitCarBtn', 0, 0], ['nr30HornBtn', 1, 0], ['rd69Btn', 2, 0],
       ['hbBtn', 0, 1], ['brakeBtn', 1, 1], ['gasBtn', 2, 1]
      ].forEach(function (p) {
        var r = pcell(p[1], p[2]);
        put(p[0], r[0], r[1], r[2], r[3]);
      });
    }
    return { w: w, h: h, context: context, portrait: portrait,
      key: Math.round(key), rects: rects,
      overlaps: overlapsOf(rects), undersized: undersizedOf(rects) };
  }
  function overlapsOf(rects) {
    var ids = Object.keys(rects), out = [];
    for (var i = 0; i < ids.length; i++) {
      for (var j = i + 1; j < ids.length; j++) {
        var a = rects[ids[i]], b = rects[ids[j]];
        var ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        var oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ox > 4 && oy > 4) out.push([a.id, b.id]);
      }
    }
    return out;
  }
  function undersizedOf(rects) {
    return Object.keys(rects).filter(function (id) {
      var r = rects[id];
      return r.w < MIN_TARGET || r.h < MIN_TARGET;
    });
  }

  var HIDE_IDS = RETIRED.map(function (r) { return r.id; })
    .concat(DUPLICATES.map(function (d) { return d.id; }))
    .concat(SUPPRESSED);
  var CSS = [
    /* one key size for the whole cluster, floored at 52px */
    'body.md5-buttons{--md5b-key:clamp(52px,16vmin,64px);--md5b-gap:8px;' +
      '--md5b-lane:84px}',
    /* retired + duplicates + suppressed: never shown, any context */
    'body.md5-buttons ' + HIDE_IDS.map(function (id) {
      return '#' + id;
    }).join(',body.md5-buttons ') +
      '{display:none!important;visibility:hidden!important;' +
      'pointer-events:none!important}',
    /* race is menu-only: no race entry inside HUD contexts */
    'body.md5-buttons.md5-ctx-onfoot #dscMenuBtn,' +
      'body.md5-buttons.md5-ctx-combat #dscMenuBtn,' +
      'body.md5-buttons.md5-ctx-vehicle #dscMenuBtn,' +
      'body.md5-buttons.md5-ctx-onfoot #nrMenuRaceBtn,' +
      'body.md5-buttons.md5-ctx-combat #nrMenuRaceBtn,' +
      'body.md5-buttons.md5-ctx-vehicle #nrMenuRaceBtn' +
      '{display:none!important;pointer-events:none!important}',
    /* --- on-foot / combat: one tight grid against the RUN lane --- */
    'body.md5-buttons.md5-ctx-onfoot #hud #fightBtns,' +
      'body.md5-buttons.md5-ctx-combat #hud #fightBtns,' +
      'body.md5-buttons.md5-ctx-edit #hud #fightBtns' +
      '{display:grid!important;gap:var(--md5b-gap)!important;' +
      'width:max-content!important;max-height:none!important;' +
      'align-items:stretch!important;justify-items:stretch!important}',
    'body.md5-buttons.md5-ctx-onfoot #hud #fightBtns' +
      '{grid-template-columns:repeat(2,var(--md5b-key))!important;' +
      'grid-template-rows:var(--md5b-key)!important}',
    'body.md5-buttons.md5-ctx-combat #hud #fightBtns,' +
      'body.md5-buttons.md5-ctx-edit #hud #fightBtns' +
      '{grid-template-columns:repeat(3,var(--md5b-key))!important;' +
      'grid-template-rows:repeat(2,var(--md5b-key))!important}',
    'body.md5-buttons #hud #fightBtns>.btn' +
      '{width:100%!important;height:100%!important;' +
      'min-width:52px!important;min-height:52px!important;' +
      'padding:3px!important;touch-action:manipulation;' +
      '-webkit-tap-highlight-color:transparent;user-select:none;' +
      '-webkit-user-select:none}',
    /* cell assignment (canonical set only; hidden cells take no space
       because every non-canonical slot is display:none above) */
    'body.md5-buttons.md5-ctx-onfoot #hud #fightBtns #nr43ClimbBtn' +
      '{grid-area:1/1!important;display:flex!important}',
    'body.md5-buttons.md5-ctx-onfoot #hud #fightBtns #attackBtn' +
      '{grid-area:1/2!important;display:flex!important}',
    'body.md5-buttons.md5-ctx-combat #hud #fightBtns #weaponBtn,' +
      'body.md5-buttons.md5-ctx-edit #hud #fightBtns #weaponBtn' +
      '{grid-area:1/1!important;display:flex!important}',
    'body.md5-buttons.md5-ctx-combat #hud #fightBtns #blockBtn,' +
      'body.md5-buttons.md5-ctx-edit #hud #fightBtns #blockBtn' +
      '{grid-area:1/2!important;display:flex!important}',
    'body.md5-buttons.md5-ctx-combat #hud #fightBtns #grabBtn,' +
      'body.md5-buttons.md5-ctx-edit #hud #fightBtns #grabBtn' +
      '{grid-area:1/3!important;display:flex!important}',
    'body.md5-buttons.md5-ctx-combat #hud #fightBtns #attackBtn,' +
      'body.md5-buttons.md5-ctx-edit #hud #fightBtns #attackBtn' +
      '{grid-area:2/2/3/4!important;display:flex!important;' +
      'transform:none!important}',
    /* FINISH kick keeps its shipped finisher-only cell */
    'body.md5-buttons.md5-ctx-combat.v2-hold.v2-finready #hud ' +
      '#fightBtns #fk95KickBtn{grid-area:2/1!important;' +
      'display:flex!important}',
    'body.md5-buttons.md5-ctx-combat:not(.v2-hold) #hud #fightBtns ' +
      '#fk95KickBtn,body.md5-buttons.md5-ctx-onfoot #hud #fightBtns ' +
      '#fk95KickBtn{display:none!important}',
    /* calm on-foot: combat-only buttons leave the cluster entirely */
    'body.md5-buttons.md5-ctx-onfoot #hud #fightBtns #weaponBtn,' +
      'body.md5-buttons.md5-ctx-onfoot #hud #fightBtns #blockBtn,' +
      'body.md5-buttons.md5-ctx-onfoot #hud #fightBtns #grabBtn' +
      '{display:none!important}',
    'body.md5-buttons.md5-ctx-combat #hud #fightBtns #nr43ClimbBtn' +
      '{display:none!important}',
    /* RUN/ENTER lane tight against the live grid (default anchor
       only; a saved lay-moved fight unit keeps the Edit HUD lane) */
    'body.md5-buttons #nrRunBtn,body.md5-buttons #nrEnterSign2' +
      '{min-width:var(--md5b-lane)!important;min-height:52px!important;' +
      'padding:14px 12px!important;touch-action:manipulation;' +
      '-webkit-tap-highlight-color:transparent;user-select:none;' +
      '-webkit-user-select:none}',
    'body.md5-buttons.md5-ctx-onfoot:not(:has(#fightBtns.lay-moved)) ' +
      '#nrRunBtn,body.md5-buttons.md5-ctx-onfoot' +
      ':not(:has(#fightBtns.lay-moved)) #nrEnterSign2' +
      '{left:auto!important;right:calc(12px + var(--sar,0px) + ' +
      '(var(--md5b-key) * 2) + var(--md5b-gap) + 12px)!important}',
    'body.md5-buttons.md5-ctx-combat:not(:has(#fightBtns.lay-moved)) ' +
      '#nrRunBtn,body.md5-buttons.md5-ctx-combat' +
      ':not(:has(#fightBtns.lay-moved)) #nrEnterSign2' +
      '{left:auto!important;right:calc(12px + var(--sar,0px) + ' +
      '(var(--md5b-key) * 3) + (var(--md5b-gap) * 2) + 12px)!important}',
    'body.md5-buttons.h24-lefty.md5-ctx-onfoot' +
      ':not(:has(#fightBtns.lay-moved)) #nrRunBtn,' +
      'body.md5-buttons.h24-lefty.md5-ctx-onfoot' +
      ':not(:has(#fightBtns.lay-moved)) #nrEnterSign2,' +
      'body.md5-buttons.h24-joyr.md5-ctx-onfoot' +
      ':not(:has(#fightBtns.lay-moved)) #nrRunBtn,' +
      'body.md5-buttons.h24-joyr.md5-ctx-onfoot' +
      ':not(:has(#fightBtns.lay-moved)) #nrEnterSign2' +
      '{right:auto!important;left:calc(12px + var(--sal,0px) + ' +
      '(var(--md5b-key) * 2) + var(--md5b-gap) + 12px)!important}',
    'body.md5-buttons.h24-lefty.md5-ctx-combat' +
      ':not(:has(#fightBtns.lay-moved)) #nrRunBtn,' +
      'body.md5-buttons.h24-lefty.md5-ctx-combat' +
      ':not(:has(#fightBtns.lay-moved)) #nrEnterSign2,' +
      'body.md5-buttons.h24-joyr.md5-ctx-combat' +
      ':not(:has(#fightBtns.lay-moved)) #nrRunBtn,' +
      'body.md5-buttons.h24-joyr.md5-ctx-combat' +
      ':not(:has(#fightBtns.lay-moved)) #nrEnterSign2' +
      '{right:auto!important;left:calc(12px + var(--sal,0px) + ' +
      '(var(--md5b-key) * 3) + (var(--md5b-gap) * 2) + 12px)!important}',
    'body.md5-buttons #nrRunBtn{bottom:calc(12px + var(--sab,0px))!important}',
    'body.md5-buttons #nrEnterSign2{bottom:calc(72px + var(--sab,0px))!important}',
    /* --- vehicle: steer pair + 3-col pedals, nothing else --- */
    'body.md5-buttons.md5-ctx-vehicle #hud #fightBtns,' +
      'body.md5-buttons.md5-ctx-vehicle #nrRunBtn,' +
      'body.md5-buttons.md5-ctx-vehicle #nrEnterSign2' +
      '{display:none!important;pointer-events:none!important}',
    'body.md5-buttons.md5-ctx-onfoot #hud #pedals,' +
      'body.md5-buttons.md5-ctx-onfoot #hud #steerBtns,' +
      'body.md5-buttons.md5-ctx-combat #hud #pedals,' +
      'body.md5-buttons.md5-ctx-combat #hud #steerBtns,' +
      'body.md5-buttons.md5-ctx-menu #hud #fightBtns,' +
      'body.md5-buttons.md5-ctx-menu #hud #pedals,' +
      'body.md5-buttons.md5-ctx-menu #hud #steerBtns' +
      '{display:none!important;pointer-events:none!important}',
    'body.md5-buttons.md5-ctx-vehicle #hud #pedals,' +
      'body.md5-buttons.md5-ctx-edit #hud #pedals' +
      '{display:grid!important;gap:var(--md5b-gap)!important;' +
      'grid-template-columns:repeat(3,var(--md5b-key))!important;' +
      'grid-template-rows:var(--md5b-key) ' +
      'calc(var(--md5b-key) * 1.48)!important;width:max-content!important}',
    'body.md5-buttons #hud #pedals>.btn' +
      '{width:100%!important;height:100%!important;' +
      'min-width:52px!important;min-height:52px!important;' +
      'touch-action:manipulation;-webkit-tap-highlight-color:transparent;' +
      'user-select:none;-webkit-user-select:none}',
    'body.md5-buttons #hud #pedals #exitCarBtn{grid-area:1/1!important}',
    'body.md5-buttons #hud #pedals #nr30HornBtn{grid-area:1/2!important}',
    'body.md5-buttons #hud #pedals #rd69Btn{grid-area:1/3!important}',
    'body.md5-buttons #hud #pedals #hbBtn{grid-area:2/1!important}',
    'body.md5-buttons #hud #pedals #brakeBtn{grid-area:2/2!important}',
    'body.md5-buttons #hud #pedals #gasBtn{grid-area:2/3!important}',
    'body.md5-buttons.md5-ctx-vehicle #hud #steerBtns,' +
      'body.md5-buttons.md5-ctx-edit #hud #steerBtns' +
      '{display:flex!important;gap:16px!important}',
    'body.md5-buttons #hud #steerBtns .steerBtn' +
      '{min-width:72px!important;min-height:72px!important;' +
      'width:72px!important;height:72px!important;' +
      'touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
    /* sd42 stick steering alternative stays a single steer control */
    'body.md5-buttons.sd42-stick.md5-ctx-vehicle #hud #steerBtns' +
      '{display:none!important}',
    /* clear press feedback on the whole cluster */
    'body.md5-buttons #hud #fightBtns .btn:active,' +
      'body.md5-buttons #hud #pedals .btn:active,' +
      'body.md5-buttons #hud #steerBtns .steerBtn:active,' +
      'body.md5-buttons #nrRunBtn:active,' +
      'body.md5-buttons #nrEnterSign2:active' +
      '{filter:brightness(1.3)!important;' +
      'outline:2px solid rgba(255,255,255,.85)!important;' +
      'outline-offset:-2px}',
    /* true portrait: 52px keys, narrower lane, combat lane stacks
       above the grid so the cluster clears the thumbstick */
    '@media (orientation:portrait){' +
      'body.md5-buttons{--md5b-key:52px;--md5b-lane:72px}' +
      'body.md5-buttons.md5-ctx-combat:not(:has(#fightBtns.lay-moved)) ' +
      '#nrRunBtn{right:calc(12px + var(--sar,0px))!important;' +
      'left:auto!important;bottom:calc(12px + var(--sab,0px) + ' +
      '(var(--md5b-key) * 2) + var(--md5b-gap) + 12px)!important}' +
      'body.md5-buttons.md5-ctx-combat:not(:has(#fightBtns.lay-moved)) ' +
      '#nrEnterSign2{right:calc(12px + var(--sar,0px))!important;' +
      'left:auto!important;bottom:calc(12px + var(--sab,0px) + ' +
      '(var(--md5b-key) * 2) + var(--md5b-gap) + 72px)!important}' +
      'body.md5-buttons.h24-lefty.md5-ctx-combat' +
      ':not(:has(#fightBtns.lay-moved)) #nrRunBtn,' +
      'body.md5-buttons.h24-lefty.md5-ctx-combat' +
      ':not(:has(#fightBtns.lay-moved)) #nrEnterSign2' +
      '{right:auto!important;left:calc(12px + var(--sal,0px))!important}' +
      '}'
  ].join('\n');

  var E = { enabled: true, installed: false, context: 'menu',
    errors: 0, error: null, styleEl: null, observer: null, timer: 0,
    refreshes: 0 };
  function killed() {
    try {
      return typeof localStorage !== 'undefined' &&
        localStorage.getItem(KILL) === '0';
    } catch (e) { return false; }
  }
  function bodyClasses() {
    try {
      return (typeof document !== 'undefined' && document.body &&
        document.body.classList)
        ? Array.from(document.body.classList) : [];
    } catch (e) { return []; }
  }
  function refresh() {
    E.refreshes++;
    var ctx = contextFor(bodyClasses());
    E.context = ctx;
    try {
      if (typeof document === 'undefined' || !document.body) return ctx;
      var cl = document.body.classList;
      CONTEXTS.forEach(function (c) {
        var want = c === ctx;
        if (cl.contains('md5-ctx-' + c) !== want)
          cl.toggle('md5-ctx-' + c, want);
      });
      /* tag canonical nodes for probes / Edit HUD census readers */
      CANONICAL.forEach(function (c) {
        var el = document.getElementById(c.id);
        if (el && el.getAttribute('data-md5-action') !== c.action)
          el.setAttribute('data-md5-action', c.action);
      });
    } catch (e) { E.errors++; E.error = String(e && e.message || e); }
    return ctx;
  }
  function install() {
    if (E.installed) return true;
    if (killed()) { E.enabled = false; return false; }
    E.enabled = true;
    try {
      if (typeof document !== 'undefined' && document.body) {
        if (!E.styleEl) {
          E.styleEl = document.createElement('style');
          E.styleEl.id = 'md5ButtonsStyle';
          E.styleEl.textContent = CSS;
        }
        if (!E.styleEl.isConnected)
          (document.head || document.body).appendChild(E.styleEl);
        document.body.classList.add('md5-buttons');
        if (typeof MutationObserver !== 'undefined' && !E.observer) {
          E.observer = new MutationObserver(function () { refresh(); });
          E.observer.observe(document.body,
            { attributes: true, attributeFilter: ['class'] });
        }
        if (!E.timer && typeof setInterval !== 'undefined')
          E.timer = setInterval(function () {
            if (typeof document === 'undefined' || !document.hidden)
              refresh();
          }, 400);
      }
      E.installed = true;
      refresh();
      return true;
    } catch (e) {
      E.errors++; E.error = String(e && e.message || e);
      return false;
    }
  }
  function standDown() {
    try {
      if (E.observer) { E.observer.disconnect(); E.observer = null; }
      if (E.timer) { clearInterval(E.timer); E.timer = 0; }
      try {
        if (E.styleEl && E.styleEl.parentNode)
          E.styleEl.parentNode.removeChild(E.styleEl);
      } catch (e2) {}
      if (typeof document !== 'undefined' && document.body) {
        document.body.classList.remove('md5-buttons');
        CONTEXTS.forEach(function (c) {
          document.body.classList.remove('md5-ctx-' + c);
        });
      }
    } catch (e) { E.errors++; E.error = String(e && e.message || e); }
    E.installed = false;
    return state();
  }

  function isVisible(el) {
    if (!el || !el.getBoundingClientRect) return null;
    var r = el.getBoundingClientRect();
    if (!r || r.width <= 0 || r.height <= 0) return null;
    try {
      var cs = (typeof getComputedStyle !== 'undefined')
        ? getComputedStyle(el) : null;
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden'))
        return null;
    } catch (e) {}
    return { id: el.id, x: r.left, y: r.top, w: r.width, h: r.height };
  }
  /* Live census. Required shape: {visible, duplicates, overlaps,
     undersized, context}. visible = canonical cluster buttons on
     screen now; duplicates = retired/duplicate/suppressed/race ids
     wrongly visible (want []); overlaps pairwise among visible +
     thumbstick; undersized = visible below 52px either dimension. */
  function census() {
    var ctx = E.installed ? refresh() : contextFor(bodyClasses());
    var rects = {}, visible = [], duplicates = [], raceVisible = [];
    var haveDom = typeof document !== 'undefined' && !!document.body;
    if (haveDom) {
      CANONICAL.forEach(function (c) {
        var r = isVisible(document.getElementById(c.id));
        if (r) { rects[c.id] = r; visible.push(c.id); }
      });
      var stick = isVisible(document.getElementById('stick'));
      if (stick) rects.stick = stick;
      HIDE_IDS.forEach(function (id) {
        if (isVisible(document.getElementById(id))) duplicates.push(id);
      });
      if (ctx === 'onfoot' || ctx === 'combat' || ctx === 'vehicle') {
        RACE_IDS.forEach(function (id) {
          if (isVisible(document.getElementById(id)))
            raceVisible.push(id);
        });
      }
    }
    var overlaps = overlapsOf(rects);
    var undersized = undersizedOf(rects).filter(function (id) {
      return id !== 'stick';
    });
    return {
      version: VERSION, enabled: E.enabled, installed: E.installed,
      context: ctx, visible: visible, duplicates: duplicates,
      overlaps: overlaps, undersized: undersized,
      retiredVisible: duplicates.filter(function (id) {
        return RETIRED.some(function (r) { return r.id === id; });
      }),
      raceVisible: raceVisible, raceMenuOnly: true,
      expected: canonicalFor(ctx),
      counts: { visible: visible.length,
        duplicates: duplicates.length, overlaps: overlaps.length,
        undersized: undersized.length,
        canonical: CANONICAL.length },
      minTargetPx: MIN_TARGET, editHudUnits: EDIT_HUD_UNITS
    };
  }
  function state() {
    return { version: VERSION, killKey: KILL, enabled: E.enabled,
      installed: E.installed, context: E.context, errors: E.errors,
      error: E.error, refreshes: E.refreshes,
      canonical: CANONICAL.map(function (c) { return c.id; }),
      retired: RETIRED.map(function (r) { return r.id; }),
      duplicates: DUPLICATES.map(function (d) { return d.id; }),
      suppressed: SUPPRESSED.slice(), raceMenuOnly: true,
      minTargetPx: MIN_TARGET, editHudUnits: EDIT_HUD_UNITS };
  }
  function selfTest() {
    var checks = [];
    function ck(name, ok, detail) {
      checks.push({ name: name, ok: !!ok, detail: detail || '' });
    }
    ck('kill-key', KILL === 'dale.md5ButtonsEnabled.v1', KILL);
    ck('context-vehicle', contextFor(['driving']) === 'vehicle');
    ck('context-onfoot', contextFor(['onfoot']) === 'onfoot');
    ck('context-combat-fight',
      contextFor(['onfoot', 'nr30-fight']) === 'combat');
    ck('context-combat-hostile',
      contextFor(['onfoot', 'f3fight']) === 'combat');
    ck('context-menu', contextFor([]) === 'menu');
    ck('context-edit-wins',
      contextFor(['onfoot', 'md5-edit']) === 'edit');
    var actions = CANONICAL.map(function (c) { return c.action; });
    ck('one-node-per-action',
      new Set(actions).size === actions.length &&
      new Set(CANONICAL.map(function (c) { return c.id; })).size ===
        CANONICAL.length);
    ck('onfoot-set', canonicalFor('onfoot').join(',') ===
      'nrRunBtn,nrEnterSign2,nr43ClimbBtn,attackBtn',
      canonicalFor('onfoot').join(','));
    ck('combat-set', canonicalFor('combat').join(',') ===
      'nrRunBtn,nrEnterSign2,attackBtn,weaponBtn,blockBtn,grabBtn,' +
      'fk95KickBtn', canonicalFor('combat').join(','));
    ck('vehicle-set', canonicalFor('vehicle').length === 8 &&
      canonicalFor('vehicle').indexOf('gasBtn') >= 0 &&
      canonicalFor('vehicle').indexOf('attackBtn') < 0);
    ck('retired-not-canonical', RETIRED.every(function (r) {
      return CANONICAL.every(function (c) { return c.id !== r.id; });
    }));
    ck('duplicates-not-canonical', DUPLICATES.every(function (d) {
      return CANONICAL.every(function (c) { return c.id !== d.id; });
    }));
    ck('css-hides-retired-duplicates', HIDE_IDS.every(function (id) {
      return CSS.indexOf('#' + id) >= 0;
    }) && CSS.indexOf('display:none!important') >= 0);
    ck('css-52-floor', CSS.indexOf('--md5b-key:clamp(52px,16vmin,64px)') >= 0 &&
      CSS.indexOf('min-height:52px!important') >= 0 &&
      CSS.indexOf('min-width:72px!important') >= 0);
    ck('css-grids', CSS.indexOf('repeat(2,var(--md5b-key))') >= 0 &&
      CSS.indexOf('repeat(3,var(--md5b-key))') >= 0 &&
      CSS.indexOf('grid-area:2/2/3/4!important') >= 0);
    ck('css-lane-tight', CSS.indexOf('(var(--md5b-key) * 2)') >= 0 &&
      CSS.indexOf('(var(--md5b-key) * 3)') >= 0 &&
      CSS.indexOf(':has(#fightBtns.lay-moved)') >= 0);
    ck('css-race-menu-only', CSS.indexOf('#dscMenuBtn') >= 0 &&
      CSS.indexOf('#nrMenuRaceBtn') >= 0);
    ck('css-no-parley-writes', CSS.indexOf('#interactBar') < 0 &&
      CSS.indexOf('#sideBtns') < 0);
    ck('css-portrait-stack',
      CSS.indexOf('@media (orientation:portrait)') >= 0);
    ck('edit-hud-units-declared', EDIT_HUD_UNITS.length === 7 &&
      EDIT_HUD_UNITS[0].id === 'fightBtns' &&
      EDIT_HUD_UNITS[5].id === 'nrRunBtn');
    /* geometry census: landscape, portrait, small landscape, lefty */
    [[844, 390, 'onfoot', { enter: true }],
     [844, 390, 'combat', { enter: true, finisher: true }],
     [844, 390, 'vehicle', {}],
     [390, 844, 'onfoot', { enter: true }],
     [390, 844, 'combat', { enter: true, finisher: true }],
     [390, 844, 'vehicle', {}],
     [740, 360, 'combat', { enter: true }],
     [844, 390, 'combat', { enter: true, lefty: true }],
     [390, 844, 'combat', { enter: true, lefty: true }]
    ].forEach(function (t) {
      var p = layoutPlan(t[0], t[1], t[2], t[3]);
      ck('layout-' + t[2] + '-' + t[0] + 'x' + t[1] +
        (t[3].lefty ? '-lefty' : ''),
        p.overlaps.length === 0 && p.undersized.length === 0,
        'key=' + p.key + ' overlaps=' + JSON.stringify(p.overlaps) +
        ' undersized=' + JSON.stringify(p.undersized));
    });
    var pass = checks.filter(function (c) { return c.ok; }).length;
    return { pass: pass, total: checks.length, checks: checks };
  }

  var api = { version: VERSION, killKey: KILL, state: state,
    census: census, selfTest: selfTest, contextFor: contextFor,
    canonicalFor: canonicalFor, layoutPlan: layoutPlan,
    refresh: refresh,
    on: function () {
      if (killed()) return 'kill switch set in storage; clear ' + KILL +
        ' and reload';
      install(); return state();
    },
    off: function () { E.enabled = false; return standDown(); } };
  root.__NRMd5Buttons = api;
  install();
  if (typeof module !== 'undefined' && module.exports)
    module.exports = api;
})();

