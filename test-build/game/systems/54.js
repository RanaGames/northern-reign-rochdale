/*NR-MD4-interiors*/
/* ============================================================================
   NORTHERN REIGN — MASTER WAVE 4 / INTERIORS-BUSINESS lane
   Additive presentation-truth layer ONLY. Base c1ec7ce8 is NOT edited
   by this lane; HQ splices this file in. NO economy numbers are
   changed, added or rebalanced: every £ figure shown is read from the
   shipped business quote()/forecast() (pure) or is display arithmetic
   on shipped constants (worst-morning buffer = quoted wages + quoted
   upkeep + dearest trouble multiple of quoted upkeep; morale after
   an action = quoted morale + shipped delta, clamped as shipped).
   No cash is moved, no staff hired or fired, no host state written.

   SPLICE POINT: inside the main closure AFTER the wave-3 interiors
   block (__NRMd3Interiors, md3-interiors-1, ~L137397 in base
   c1ec7ce8), so S / nr15WorldHour are in scope and waves 1-3 prompt
   stacking already runs. Tail splice also works: host reads guarded.

   What earlier waves already do (kept, not duplicated, not fought):
   - Wave 1 (__NRMdInteriors): hero-enter vs ownership stacking, aria,
     capped-HP label, closed-counter hint/header, panel truth line.
   - Wave 2 (__NRMd2Interiors): any-enter stacking + lift, enter aria,
     depth block #nrMd2BizDepth (hours countdown, trouble chance,
     staff-ladder nets, morale meaning, arrears walk-out rule,
     sell-back 60%, catch-up cap), advisory shop enter/leave events
     (nr:shop-enter/leave, onShopEvent, tap-only, no veto).
   - Wave 3 (__NRMd3Interiors): inside leave-prompt stacking (hint
     lift/widen, use 52px, duplicate-leave aria), panel-open prompt
     dim, depth block #nrMd3BizDepth (trouble menu/range, chance by
     staffing, morale +2/-15, first settle, lifetime-includes-price,
     pending items, fix-outside-hours).
   This module never writes the ownership prompt's bottom/translate/
   opacity/aria, enter-prompt order/aria, inside hint bottom/maxWidth,
   use minHeight, or use/back aria, and never touches the wave-1/2/3
   text blocks. Every write is on a property no earlier tick writes:
   panel action-button aria-labels (host render writes text/display/
   disabled/opacity only, L111805-L111811), panel aria-label, inside
   header max-width / hint+header pointer-events / use max-width /
   back min-height, and its own depth element.

   Gaps this module closes at runtime (all reversible, no wraps):
   1. STAFF/TROUBLE/ARREARS TRUTH, THIRD BLOCK (#nrMd4BizDepth, own
      element appended at the panel END so buy/hire/fix stay reachable
      above the small print instead of being pushed further down):
      - Starting state: buying starts at 0 staff, morale 70 — the
        panel forecast is at 1 staff hired, not the starting state.
      - Morale threshold crossings for the NEXT action: hire +4 /
        let-go -8 / unpaid period -15 applied to quoted morale,
        naming when one tap crosses 70 (settled, trouble cut) or
        drops under 35 (takings cut, trouble up), and the distance
        to each threshold. Waves 2/3 state the deltas; neither says
        what the next tap does to THIS place's morale.
      - Arrears mechanics: the counter counts unpaid PERIODS, not
        pounds; one fully clean period resets it to zero; a walk-out
        resets it too; with no staff nobody walks but morale still
        drops each unpaid period; clearing every pending item at a
        morning settle resets it before that day's period runs.
      - Closed trouble never expires and never re-rolls: no new
        trouble is rolled while shut, the fix cost does not grow,
        takings stay £0 and wages+upkeep still fall due each period
        until the fix is paid (wave 2 states the bleed, not this).
      - Worst-morning cash buffer: quoted wages + upkeep + dearest
        trouble, the cash that keeps one bad morning out of arrears
        (takings settle first, so this is the cautious figure).
      - Selling wipes unsettled items: sell deletes the ownership
        record outright, so pending legs (owed either way), staff,
        morale and arrears all vanish; rebuying starts fresh at
        0 staff / morale 70. Stated only when pending items exist,
        plus in the sell-confirm aria.
      - Trouble is rolled once at the morning settle from a fixed
        seed: entering the shop, waiting, or reloading the morning
        cannot re-roll it, and staff/morale at settle time are what
        that period uses.
   2. HOURS/STOCK TRUTH. Stock is not modelled: shelves are dressing,
      the counter menu never runs out while open, and 'stock spoiled'
      trouble is a money cost, not shelf stock. Hours gate the
      counter and the inside figures (staff/customers vanish at
      closing even while you stay inside; legacy rooms keep theirs),
      but ownership trouble/arrears do not stop the hero counter
      trading in hours, and hired-staff count does not change the
      figure behind the counter. Stated in the depth block and in
      the advisory context (below), never as an invented stock count.
   3. PANEL PROMPT HIERARCHY. The close button is a bare '✕' with no
      aria purpose; buy/hire/let-go/fix/sell/confirm buttons carry
      no consequence in their accessible name. This module aria-
      labels them from the shipped quote (price, wage/day, morale
      delta, fix cost, sell-back + pending wipe) and labels the
      panel itself. Button text is never rewritten.
   4. INSIDE PROMPT STACKING, SECOND PASS. Wave 3 lifted the hint;
      the room header (left) and back button (right) can still meet
      on a narrow portrait screen, a long counter label on the use
      button has no width cap, the back target is still 44px while
      use is 52px, and the hint/header swallow touches meant for
      walking. Header capped clear of the back button, use capped
      and allowed to wrap, back raised to 52px, hint/header made
      touch-transparent. All restored when the room hides/off.
   5. ENTER/LEAVE NPC ADVISORY, ENRICHED. Wave-2 events say open/
      owned/staff/morale/closedTrouble and a greet guess. This lane
      emits a parallel context event (nr:shop-context /
      nr:interior-context, onShopContext) adding what an NPC layer
      actually needs and must not fake: arrears periods, pending
      count, hours label + counter-trades-now (hours only — trouble
      does not shut the hero counter), stockModelled:false, whether
      inside figures are hours-gated dressing vs always-present,
      hired staff vs the figure behind the counter, and refined
      greet advice (arrears/closure may be raised; unstaffed-owned
      gets no hired-staff greet; shut gets none). Advisory only:
      dialogue stays tap-only, veto always false, nothing auto-pops.
      First tick baselines (no fabricated enter), shop-to-shop emits
      leave then enter, dwell stamped on leave.

   NO-FAKE RULES:
   - Hours only from the shipped tables (same as waves 1-3). Legacy
     always-open places get no invented hours; Fareed's label hours
     stay label-only (greet unknown, counter claim none).
   - No stock count, no 'in stock', ever: stockModelled is false.
   - Pending/arrears claimed only from shape-validated direct reads
     of S.ui.bizOwn (clamped), so no host sanitize-on-read runs.
   - Unknown hour -> no open/shut or counter claim.

   Census cost for HQ: +1 interval site (250 ms, writes only on
   change), 0 listeners, 0 wraps, +1 DOM element created lazily
   (depth block, only while the business panel exists), 0 save
   fields, 0 eval. Kill switch: localStorage
   dale.md4InteriorsEnabled.v1 = '0' -> exact off (no interval, no
   DOM writes, no events; state() still readable). HQ registers the
   key flag-on in SAVE_KEYS at splice. setEnabled(false) at runtime
   restores every style/label this module touched, removes the
   depth block, and clears advisory subscribers' baseline.
   One figure-variable name rule: no figure variable in this file.
   ============================================================================ */
(function () {
  'use strict';
  var root = (typeof window !== 'undefined' && window) ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});
  if (root.__NRMd4Interiors) return;

  var VERSION = 'md4-interiors-1';
  var KEY = 'dale.md4InteriorsEnabled.v1';
  var enabled = true;
  try {
    if (typeof localStorage !== 'undefined')
      enabled = localStorage.getItem(KEY) !== '0';
  } catch (e) {}

  var st = { version: VERSION, enabled: enabled, ticks: 0, errors: 0,
    lastError: null, depthShown: 0, depthPlace: null, insideStacked: 0,
    ariaSet: 0, eventsEmitted: 0, subscribers: 0 };
  function err(where, e) { st.errors++;
    st.lastError = where + ': ' + ((e && e.message) || e); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ---- shipped truth tables (verbatim; sources in NOTES.md) --------- */
  var BIZ_HOURS = {
    'place:h-barbers': [9, 19], 'place:zeeshans': [8, 23],
    'place:chunky-chicken': [8, 23], 'place:ambala': [8, 23],
    'place:white-lion': [12, 24], 'place:hajis': [7, 22]
  };
  var HERO_HOURS = {
    'safehouse': null, 'zeeshans': [8, 23], 'white-lion': [12, 24],
    'car-lot': null, 'clothes-shop': null
  };
  var HERO_TO_BIZ = {
    'zeeshans': 'place:zeeshans', 'white-lion': 'place:white-lion'
  };
  var FAREED_HOURS = [8, 21];   /* label only; trade not gated */
  /* Shipped business constants, displayed not changed: buy starts
     staff 0 / morale 70; hire +4, let-go -8, unpaid period -15,
     clean staffed period +2; settled threshold 70, low threshold
     35; arrears walk-out at 2 periods; dearest trouble 3.0x upkeep
     with a £10 floor. */
  var START_STAFF = 0, START_MORALE = 70;
  var HIRE_MORALE = 4, FIRE_MORALE = -8, ARREARS_MORALE = -15;
  var SETTLED_AT = 70, LOW_UNDER = 35, ARREARS_QUIT = 2;
  var TROUBLE_MAX_MUL = 3.0, TROUBLE_FLOOR = 10;

  /* ---- pure kernel --------------------------------------------------- */
  function isOpenAt(hours, hour) {
    if (!hours) return true;               /* legacy always-open */
    if (!isNum(hour)) return null;         /* unknown: claim nothing */
    var h = ((hour % 24) + 24) % 24;
    if (hours[1] <= hours[0]) return h >= hours[0] || h < hours[1];
    return h >= hours[0] && h < hours[1];
  }
  function hh(n) { return (n < 10 ? '0' : '') + n + ':00'; }
  function hoursLabel(hours) {
    if (!hours) return '';
    return hh(hours[0]) + '–' + (hours[1] === 24 ? 'midnight' : hh(hours[1]));
  }
  function money(n) {
    n = Math.round(Number(n) || 0);
    var neg = n < 0, s = String(Math.abs(n)), out = '';
    while (s.length > 3) {
      out = ',' + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    return (neg ? '-£' : '£') + s + out;
  }
  function signedMoney(n) { return (n > 0 ? '+' : '') + money(n); }
  function moraleAfter(morale, delta) {
    if (!isNum(morale)) return null;
    return clamp(Math.round(morale) + delta, 0, 100);
  }
  /* What the next staff/morale action does to THIS place. '' when
     unowned or morale unknown. */
  function moraleCrossLine(q) {
    if (!q || !q.owned || !isNum(q.morale)) return '';
    var m = Math.round(q.morale), parts = [];
    if (m >= SETTLED_AT)
      parts.push('Morale ' + m + ' is settled (' + SETTLED_AT +
        '+ cuts trouble)');
    else if (m < LOW_UNDER)
      parts.push('Morale ' + m + ' is under ' + LOW_UNDER +
        ' (takings cut, trouble up); ' + (SETTLED_AT - m) +
        ' points back to settled');
    else
      parts.push('Morale ' + m + ': ' + (SETTLED_AT - m) +
        ' points to settled (' + SETTLED_AT + '+ cuts trouble), ' +
        (m - LOW_UNDER + 1) + ' points of drop before under ' +
        LOW_UNDER + ' bites');
    if (q.staff < q.maxStaff) {
      var hired = moraleAfter(m, HIRE_MORALE);
      parts.push('one hire takes it to ' + hired +
        (m < SETTLED_AT && hired >= SETTLED_AT
          ? ' — across into settled' : ''));
    }
    if (q.staff > 0) {
      var fired = moraleAfter(m, FIRE_MORALE);
      parts.push('letting one go takes it to ' + fired +
        (m >= LOW_UNDER && fired < LOW_UNDER
          ? ' — under ' + LOW_UNDER + ', where takings drop' : '') +
        (m >= SETTLED_AT && fired < SETTLED_AT
          ? ' — out of settled' : ''));
    }
    var unpaid = moraleAfter(m, ARREARS_MORALE);
    parts.push('one unpaid period takes it to ' + unpaid +
      (m >= LOW_UNDER && unpaid < LOW_UNDER
        ? ' — under ' + LOW_UNDER : ''));
    return parts.join('; ') + '.';
  }
  /* Arrears counter mechanics waves 2/3 do not state. */
  function arrearsMechanicsLine(q, pending) {
    if (!q) return '';
    var n = pending ? pending.length : 0;
    if (!(q.arrears > 0) && !n)
      return 'Arrears count unpaid periods, not pounds: one fully ' +
        'clean period resets the count to zero.';
    var line = 'Arrears count unpaid periods, not pounds, and one ' +
      'fully clean period resets the count to zero';
    if (q.staff > 0)
      line += '; a walk-out at ' + ARREARS_QUIT +
        ' unpaid periods resets it too';
    else
      line += '; with no staff on nobody walks, but morale still ' +
        'drops ' + Math.abs(ARREARS_MORALE) +
        ' each unpaid period and the count keeps rising';
    if (n)
      line += '. Clearing every unsettled item at a morning ' +
        'settle resets the count before that day\'s trading runs';
    return line + '.';
  }
  /* Closed trouble duration truth. '' when not shut by trouble. */
  function closedLine(q) {
    if (!q || !q.owned || !q.closedTrouble) return '';
    var cost = isNum(q.closedTrouble.cost)
      ? money(q.closedTrouble.cost) : 'the fix';
    return 'Shut by trouble does not expire: no new trouble is ' +
      'rolled while shut and the ' + cost + ' fix does not grow, ' +
      'but takings stay £0 and wages + upkeep still fall due ' +
      'every period until it is paid.';
  }
  /* Worst-morning cash buffer from quoted forecast figures. */
  function bufferLine(q) {
    if (!q || !q.forecast || !isNum(q.forecast.wages) ||
        !isNum(q.forecast.upkeep) || q.forecast.upkeep <= 0)
      return '';
    var worst = q.forecast.wages + q.forecast.upkeep +
      Math.max(TROUBLE_FLOOR,
        Math.round(q.forecast.upkeep * TROUBLE_MAX_MUL));
    var who = q.owned
      ? 'at ' + q.staff + ' staff'
      : 'with ' + (isNum(q.forecastAtStaff) ? q.forecastAtStaff : 1) +
        ' staff hired';
    return 'Worst morning ' + who + ' — wages, upkeep and the ' +
      'dearest trouble together — is ' + money(worst) +
      ' out before takings. Keeping that much spare keeps one ' +
      'bad morning out of arrears.';
  }
  /* Starting state vs the panel forecast. Unowned only. */
  function startLine(q) {
    if (!q || q.owned) return '';
    return 'Buying starts you with ' + START_STAFF + ' staff and ' +
      'morale ' + START_MORALE + ' (settled, but nobody on). The ' +
      'forecast above is with staff hired, not the starting state.';
  }
  /* Selling wipes the record, pending included. '' unless pending. */
  function sellWipeLine(q, pending) {
    if (!q || !q.owned || !pending || !pending.length) return '';
    var net = 0;
    pending.forEach(function (l) {
      if (l && isNum(l.amount)) net += l.amount;
    });
    return 'Selling now wipes the ' + pending.length +
      ' unsettled item' + (pending.length === 1 ? '' : 's') +
      ' (' + signedMoney(net) + ' net) along with staff, morale ' +
      'and arrears — they are not settled first. Rebuying starts ' +
      'fresh at ' + START_STAFF + ' staff, morale ' + START_MORALE + '.';
  }
  /* Hours/stock truth: no stock model, counter gated by hours only. */
  function stockHoursLine(q, hour) {
    if (!q) return '';
    var hours = BIZ_HOURS[q.id];
    var line = 'Stock is not modelled: shelves are dressing, the ' +
      'counter menu never runs out while open, and stock-spoiled ' +
      'trouble is a money cost, not empty shelves.';
    if (hours) {
      var open = isOpenAt(hours, hour);
      line += ' Trading hours ' + hoursLabel(hours) +
        ' gate the counter and the people inside';
      if (open === true) line += ' (open now)';
      else if (open === false) line += ' (shut now)';
      line += '; trouble and arrears do not stop the counter ' +
        'trading in hours, and hired staff do not change the ' +
        'figure behind it.';
    }
    return line;
  }
  /* Trouble roll timing/determinism. */
  function rollLine(q) {
    if (!q) return '';
    return 'Trouble is rolled once at the morning settle, fixed ' +
      'for that period: entering, waiting or reloading cannot ' +
      're-roll it, and the staff and morale at settle time are ' +
      'what that period uses.';
  }
  /* Depth lines for the third block. Pure: figures passed in. */
  function bizDepth4Lines(q, hour, pending) {
    if (!q || !q.forecast) return [];
    var lines = [], l;
    l = startLine(q); if (l) lines.push(l);
    l = moraleCrossLine(q); if (l) lines.push(l);
    l = arrearsMechanicsLine(q, pending); if (l) lines.push(l);
    l = closedLine(q); if (l) lines.push(l);
    l = bufferLine(q); if (l) lines.push(l);
    l = sellWipeLine(q, pending); if (l) lines.push(l);
    lines.push(stockHoursLine(q, hour));
    lines.push(rollLine(q));
    return lines;
  }
  /* Panel action aria from the shipped quote. Map id -> label;
     null entries mean leave that button alone. */
  function actionAria(q, pending) {
    var out = { nrBizDoorClose: 'Close the business panel' };
    if (!q) return out;
    var name = q.name || 'this business';
    if (!q.owned) {
      out.nrBizDoorBuy = 'Buy ' + name + ' for ' + money(q.price) +
        '. Starts with ' + START_STAFF + ' staff, morale ' +
        START_MORALE + '; first takings settle next morning.';
      return out;
    }
    if (q.staff < q.maxStaff)
      out.nrBizDoorHire = 'Hire one staff at ' + money(q.wage) +
        ' a day. Morale ' + (isNum(q.morale)
          ? Math.round(q.morale) + ' to ' +
            moraleAfter(q.morale, HIRE_MORALE) : 'rises') + '.';
    else
      out.nrBizDoorHire = 'Fully staffed at ' + q.staff + ' of ' +
        q.maxStaff + '. No more hires fit here.';
    if (q.staff > 0)
      out.nrBizDoorFire = 'Let one staff go. Saves ' +
        money(q.wage) + ' a day; morale ' + (isNum(q.morale)
          ? Math.round(q.morale) + ' to ' +
            moraleAfter(q.morale, FIRE_MORALE) : 'drops') + '.';
    else
      out.nrBizDoorFire = 'No staff on to let go.';
    if (q.closedTrouble)
      out.nrBizDoorFix = 'Pay ' +
        (isNum(q.closedTrouble.cost)
          ? money(q.closedTrouble.cost) : 'the fix') +
        ' to clear the closure. Trading still keeps its hours.';
    var wipe = sellWipeLine(q, pending);
    out.nrBizDoorSell = q.closedTrouble
      ? 'Sell ' + name + ' — sort the trouble first; a shut ' +
        'place cannot be sold.'
      : 'Sell ' + name + ' for ' + money(q.sellBack) +
        '. Staff do not go with it.' + (wipe ? ' ' + wipe : '');
    out.nrBizDoorSellYes = 'Yes, sell ' + name + ' for ' +
      money(q.sellBack) + '.' + (wipe ? ' ' + wipe : '');
    out.nrBizDoorSellNo = 'Keep ' + name + '.';
    return out;
  }
  /* Inside second-pass stack plan. Pure. Wave 3 owns hint bottom/
     maxWidth, use minHeight and use/back aria; none repeated here. */
  function insidePlan4(vis) {
    vis = vis || {};
    if (!vis.room)
      return { apply: false, restore: true, headMaxWidth: null,
        headPointerEvents: null, hintPointerEvents: null,
        useMaxWidth: null, useWhiteSpace: null,
        backMinHeight: null };
    return {
      apply: true, restore: false,
      /* Header stops clear of the back button on narrow screens. */
      headMaxWidth: vis.head ? 'calc(100% - 196px)' : null,
      /* Header/hint are read-only: touches pass through to walking. */
      headPointerEvents: vis.head ? 'none' : null,
      hintPointerEvents: vis.hint ? 'none' : null,
      /* Long counter labels wrap inside a cap instead of covering
         the hint/move pad. */
      useMaxWidth: vis.use ? 'min(46vw,320px)' : null,
      useWhiteSpace: vis.use ? 'normal' : null,
      /* Back target matches the 52px use target wave 3 set. */
      backMinHeight: vis.back ? '52px' : null
    };
  }
  /* Refined greet advice. snap = enriched place snapshot.
     Advisory only: dialogue tap-only, veto always false. */
  function adviceFor4(snap) {
    var greet = 'unknown';
    if (snap && snap.hoursGate !== 'label-only') {
      if (snap.open === false) greet = 'no-staff-while-shut';
      else if (snap.open === true) {
        if (snap.owned && snap.closedTrouble)
          greet = 'staff-may-raise-closure';
        else if (snap.owned && snap.arrears > 0)
          greet = 'staff-may-raise-unpaid-wages';
        else if (snap.owned && snap.staff === 0)
          greet = 'no-hired-staff-to-greet';
        else if (snap.isShop) greet = 'staff-may-greet';
        else greet = 'nobody-to-greet';
      }
    }
    return { greet: greet, dialogue: 'tap-only', veto: false };
  }
  /* Enriched transition events. prev/next snapshots or null. */
  function contextEvents(prev, next, now) {
    var out = [];
    var prevKey = prev ? prev.key : null;
    var nextKey = next ? next.key : null;
    if (prevKey === nextKey) return out;
    function pack(snap, phase) {
      return {
        type: (snap.isShop ? 'shop' : 'interior') + '-context',
        phase: phase, placeId: snap.placeId, source: snap.source,
        isShop: !!snap.isShop, open: snap.open,
        hours: snap.hours || null,
        hoursGate: snap.hoursGate || null,
        counterTrades: snap.counterTrades,
        stockModelled: false,
        figures: snap.figures || 'unknown',
        owned: !!snap.owned, staff: snap.staff,
        morale: isNum(snap.morale) ? snap.morale : null,
        arrears: isNum(snap.arrears) ? snap.arrears : 0,
        pendingCount: isNum(snap.pendingCount)
          ? snap.pendingCount : 0,
        closedTrouble: !!snap.closedTrouble,
        dwellMs: phase === 'leave' && isNum(snap.since) &&
          isNum(now) ? Math.max(0, now - snap.since) : null,
        advice: adviceFor4(snap)
      };
    }
    if (prev) out.push(pack(prev, 'leave'));
    if (next) out.push(pack(next, 'enter'));
    return out;
  }

  /* ---- host reads (guarded; splice-scope first, window APIs second) - */
  function hostHour() {
    try {
      if (typeof nr15WorldHour === 'function' &&
          typeof S !== 'undefined' && S) return nr15WorldHour(S.clock);
    } catch (e) {}
    try {
      var econ = root.__NREconTx;
      if (econ && typeof econ.currentHour === 'function')
        return econ.currentHour();
    } catch (e) {}
    return null;
  }
  function hostState(name) {
    try {
      var api = root[name];
      if (api && typeof api.state === 'function') return api.state();
    } catch (e) {}
    return null;
  }
  /* Shape-validated owned snapshot. Direct clamped read of
     S.ui.bizOwn so no host sanitize-on-read is triggered. */
  function ownedSnapshot(placeId) {
    try {
      if (typeof S === 'undefined' || !S || !S.ui || !S.ui.bizOwn ||
          !S.ui.bizOwn.owned) return null;
      var o = S.ui.bizOwn.owned[placeId];
      if (!o || typeof o !== 'object') return null;
      var pending = [];
      if (Array.isArray(o.pending))
        o.pending.slice(0, 12).forEach(function (l) {
          if (l && typeof l === 'object' &&
              isNum(Number(l.amount)) &&
              typeof l.legId === 'string' &&
              /^bizown:[a-z0-9:._-]{1,70}$/.test(l.legId))
            pending.push({ amount: clamp(
              Math.round(Number(l.amount)), -100000, 100000) });
        });
      return {
        staff: clamp(Math.floor(Number(o.staff) || 0), 0, 99),
        morale: clamp(Math.floor(Number(o.morale) || 0), 0, 100),
        arrears: clamp(Math.floor(Number(o.arrears) || 0), 0, 30),
        closedTrouble: !!o.closedTrouble,
        pending: pending
      };
    } catch (e) { return null; }
  }
  function byId(id) {
    try {
      if (typeof document !== 'undefined' && document.getElementById)
        return document.getElementById(id);
    } catch (e) {}
    return null;
  }
  function headEl() {
    try {
      if (typeof document !== 'undefined' && document.querySelector)
        return document.querySelector('#nr98Room .nr98Head');
    } catch (e) {}
    return null;
  }
  function visible(el) {
    return !!el && el.style && el.style.display !== 'none' && !el.hidden;
  }

  /* ---- touched-style bookkeeping (full restore on stop) ------------- */
  var touched = [];   /* {el, prop, was} */
  function remember(el, prop, was) {
    for (var i = 0; i < touched.length; i++)
      if (touched[i].el === el && touched[i].prop === prop) return;
    touched.push({ el: el, prop: prop, was: was });
  }
  function setStyle(el, prop, value) {
    if (!el || !el.style || value === null || value === undefined)
      return;
    if (el.style[prop] === value) return;
    remember(el, 'style.' + prop, el.style[prop]);
    el.style[prop] = value;
  }
  function restoreStyle(el, prop) {
    if (!el || !el.style) return;
    for (var i = 0; i < touched.length; i++) {
      var t = touched[i];
      if (t.el === el && t.prop === 'style.' + prop) {
        if (el.style[prop] !== (t.was || ''))
          el.style[prop] = t.was || '';
        return;
      }
    }
  }
  function setAria(el, value) {
    if (!el || !value || !el.setAttribute) return;
    if (el.getAttribute && el.getAttribute('aria-label') === value)
      return;
    remember(el, 'aria-label',
      el.getAttribute ? el.getAttribute('aria-label') : null);
    el.setAttribute('aria-label', value);
    st.ariaSet++;
  }
  function restoreTouched() {
    touched.forEach(function (t) {
      try {
        if (t.prop.indexOf('style.') === 0)
          t.el.style[t.prop.slice(6)] = t.was || '';
        else if (t.prop === 'aria-label') {
          if (t.was === null || t.was === undefined) {
            if (t.el.removeAttribute) t.el.removeAttribute('aria-label');
          } else t.el.setAttribute('aria-label', t.was);
        }
      } catch (e) {}
    });
    touched = [];
  }

  /* ---- inside stacking, second pass ---------------------------------- */
  function stackInside4() {
    var room = byId('nr98Room');
    var head = headEl();
    var hint = byId('nr98Hint');
    var useBtn = byId('nr98Use');
    var backBtn = byId('nr98Back');
    var plan = insidePlan4({
      room: visible(room), head: !!head,
      hint: visible(hint), use: visible(useBtn),
      back: visible(backBtn) });
    if (!plan.apply) {
      restoreStyle(head, 'maxWidth');
      restoreStyle(head, 'pointerEvents');
      restoreStyle(hint, 'pointerEvents');
      restoreStyle(useBtn, 'maxWidth');
      restoreStyle(useBtn, 'whiteSpace');
      restoreStyle(backBtn, 'minHeight');
      st.insideStacked = 0;
      return;
    }
    st.insideStacked = 1;
    setStyle(head, 'maxWidth', plan.headMaxWidth);
    setStyle(head, 'pointerEvents', plan.headPointerEvents);
    setStyle(hint, 'pointerEvents', plan.hintPointerEvents);
    setStyle(useBtn, 'maxWidth', plan.useMaxWidth);
    setStyle(useBtn, 'whiteSpace', plan.useWhiteSpace);
    setStyle(backBtn, 'minHeight', plan.backMinHeight);
  }

  /* ---- business panel: action aria + third depth block --------------- */
  var depthEl = null;
  function panelLayer(hour) {
    var bd = hostState('__NRBizDoor');
    var panel = byId('nrBizDoorPanel');
    if (!bd || !bd.open || !panel || !visible(panel)) {
      if (depthEl) depthEl.style.display = 'none';
      st.depthPlace = null;
      return;
    }
    var bizApi = root.__NRBusinessOwn;
    if (!bizApi || typeof bizApi.quote !== 'function') return;
    var q = null;
    try { q = bizApi.quote(bd.open); } catch (e) { err('quote', e); }
    if (!q) return;
    var own = q.owned ? ownedSnapshot(q.id) : null;
    var pending = own ? own.pending : null;
    setAria(panel, (q.name || 'Business') + ' — business panel');
    var aria = actionAria(q, pending);
    Object.keys(aria).forEach(function (id) {
      setAria(byId(id), aria[id]);
    });
    var lines = bizDepth4Lines(q, hour, pending);
    if (!lines.length) return;
    var text = 'Staff, arrears & stock — the last of the small ' +
      'print\n' + lines.join('\n');
    if (!depthEl) {
      if (typeof document === 'undefined' || !document.createElement)
        return;
      depthEl = document.createElement('div');
      depthEl.id = 'nrMd4BizDepth';
      depthEl.style.cssText =
        'margin-top:10px;padding:8px 10px;border-radius:8px;' +
        'background:rgba(255,255,255,.05);' +
        'border:1px solid rgba(255,255,255,.16);' +
        'font-size:14px;line-height:1.45;white-space:pre-line;' +
        'font-variant-numeric:tabular-nums;';
    }
    if (depthEl.parentNode !== panel) {
      /* Panel END, after the actions and message: waves 2/3 already
         sit between facts and buttons, so this block must not push
         buy/hire/fix any further from the thumb. */
      if (panel.appendChild) panel.appendChild(depthEl);
    }
    depthEl.style.display = 'block';
    if (depthEl.textContent !== text) {
      depthEl.textContent = text;
      st.depthShown++;
    }
    st.depthPlace = q.id;
  }

  /* ---- enter/leave NPC advisory (enriched context events) ------------ */
  var subscribers = [];
  var eventRing = [];
  var currentPlace = null;
  var placePrimed = false;
  function emit(ev, now) {
    ev.at = now;
    ev.advisory = true;
    eventRing.push(ev);
    if (eventRing.length > 20) eventRing.shift();
    st.eventsEmitted++;
    subscribers.slice().forEach(function (fn) {
      try { fn(ev); } catch (e) { err('subscriber', e); }
    });
    try {
      if (typeof root.dispatchEvent === 'function') {
        var name = 'nr:' + ev.type, cev = null;
        try {
          cev = new CustomEvent(name, { detail: ev });
        } catch (e) { cev = { type: name, detail: ev }; }
        root.dispatchEvent(cev);
      }
    } catch (e) { err('dispatch', e); }
  }
  function snapFor(placeId, source, isShop, hours, hour, hoursGate,
      figures) {
    var own = placeId ? ownedSnapshot(placeId) : null;
    var open = hoursGate === 'label-only'
      ? isOpenAt(hours, hour) : isOpenAt(hours, hour);
    return {
      key: source + ':' + placeId, placeId: placeId, source: source,
      isShop: isShop, open: open,
      hours: hours ? hoursLabel(hours) : null,
      hoursGate: hoursGate || null,
      /* Counter trades on hours alone (hero txPlan); label-only and
         unknown-hour places claim nothing. */
      counterTrades: hoursGate === 'label-only' ? null : open,
      figures: figures,
      owned: !!own, staff: own ? own.staff : null,
      morale: own ? own.morale : null,
      arrears: own ? own.arrears : 0,
      pendingCount: own ? own.pending.length : 0,
      closedTrouble: own ? own.closedTrouble : false
    };
  }
  function placeSnapshot(hour) {
    var hero = hostState('__NRHeroInteriors');
    if (hero && (hero.machine === 'inside' ||
        hero.machine === 'entering') && hero.current) {
      var hours = HERO_HOURS[hero.current];
      return snapFor(HERO_TO_BIZ[hero.current] || hero.current,
        'hero', hero.current !== 'safehouse', hours, hour, null,
        /* Hero staff/customers are openOnly where hours exist
           (hidden at closing); legacy rooms keep theirs. */
        hours ? 'hours-gated-dressing' : 'always-present-dressing');
    }
    var fareed = hostState('__NRWave1Interior');
    if (fareed && (fareed.machine === 'inside' ||
        fareed.machine === 'entering'))
      return snapFor('fareeds', 'fareed', true, FAREED_HOURS, hour,
        'label-only', 'unknown');
    var nr11 = hostState('__NR11');
    if (nr11 && nr11.venue) {
      /* Venue kind/hours are not in __NR11.state(): open and counter
         stay unknown rather than guessed from the venue name. The
         ownable id is the venue key for catalogue places. */
      var own11 = ownedSnapshot(nr11.venue);
      return {
        key: 'nr11:' + nr11.venue, placeId: nr11.venue,
        source: 'nr11', isShop: true, open: null, hours: null,
        hoursGate: null, counterTrades: null, figures: 'unknown',
        owned: !!own11, staff: own11 ? own11.staff : null,
        morale: own11 ? own11.morale : null,
        arrears: own11 ? own11.arrears : 0,
        pendingCount: own11 ? own11.pending.length : 0,
        closedTrouble: own11 ? own11.closedTrouble : false
      };
    }
    return null;
  }
  function advisoryTick(now, hour) {
    var next = placeSnapshot(hour);
    if (!placePrimed) {
      /* Baseline only: loading inside a shop fabricates no enter. */
      placePrimed = true;
      currentPlace = next;
      if (currentPlace) currentPlace.since = now;
      return;
    }
    var evs = contextEvents(currentPlace, next, now);
    if (evs.length) {
      currentPlace = next;
      if (currentPlace) currentPlace.since = now;
      evs.forEach(function (ev) { emit(ev, now); });
    } else if (next && currentPlace) {
      var since = currentPlace.since;
      currentPlace = next;
      currentPlace.since = since;
    }
  }

  /* ---- tick ------------------------------------------------------------ */
  function tick(now) {
    if (!enabled) return;
    st.ticks++;
    now = isNum(now) ? now : Date.now();
    try {
      var hour = hostHour();
      stackInside4();
      panelLayer(hour);
      advisoryTick(now, hour);
    } catch (e) { err('tick', e); }
  }

  var timer = null;
  function start() {
    if (!enabled || timer !== null) return;
    if (typeof document === 'undefined') return;
    timer = (window.nr34InteriorClock || (window.nr34InteriorClock = (function(){
      const jobs=new Set(); let id=null;
      function run(){if(!document.hidden) jobs.forEach(fn=>{try{fn()}catch(e){console.error(e)}})}
      function sync(){if(id!==null)clearInterval(id);id=null;if(jobs.size&&!document.hidden)id=setInterval(run,250)}
      document.addEventListener('visibilitychange',()=>{sync();run()});
      return fn=>{jobs.add(fn);if(jobs.size===1)sync();return ()=>{jobs.delete(fn);if(!jobs.size)sync()}};
    })()))(()=>tick());
  }
  function stop() {
    if (timer !== null) { timer(); timer = null; }
    restoreTouched();
    if (depthEl && depthEl.parentNode &&
        depthEl.parentNode.removeChild)
      depthEl.parentNode.removeChild(depthEl);
    depthEl = null;
    st.depthPlace = null;
    st.insideStacked = 0;
    currentPlace = null;
    placePrimed = false;
  }

  var api = {
    version: VERSION,
    key: KEY,
    enabled: function () { return enabled; },
    tick: tick,
    setEnabled: function (on) {
      enabled = !!on;
      st.enabled = enabled;
      try {
        if (typeof localStorage !== 'undefined')
          localStorage.setItem(KEY, on ? '1' : '0');
      } catch (e) {}
      if (enabled) start(); else stop();
      return enabled;
    },
    /* Advisory subscription. Returns an unsubscribe function.
       Return values are ignored — a subscriber can never veto
       entry or exit, and dialogue stays tap-only. */
    onShopContext: function (fn) {
      if (typeof fn !== 'function') return function () {};
      subscribers.push(fn);
      st.subscribers = subscribers.length;
      return function () {
        var i = subscribers.indexOf(fn);
        if (i >= 0) subscribers.splice(i, 1);
        st.subscribers = subscribers.length;
      };
    },
    state: function () {
      return { version: VERSION, key: KEY, enabled: enabled,
        ticks: st.ticks, errors: st.errors, lastError: st.lastError,
        depthShown: st.depthShown, depthPlace: st.depthPlace,
        insideStacked: st.insideStacked, ariaSet: st.ariaSet,
        eventsEmitted: st.eventsEmitted,
        subscribers: subscribers.length,
        currentPlace: currentPlace ? {
          placeId: currentPlace.placeId,
          source: currentPlace.source,
          isShop: currentPlace.isShop, open: currentPlace.open,
          arrears: currentPlace.arrears,
          pendingCount: currentPlace.pendingCount
        } : null,
        events: eventRing.slice(), bizHours: BIZ_HOURS };
    },
    selfTest: function () {
      var checks = [], failures = [];
      function ok(n, c) { checks.push(n); if (!c) failures.push(n); }
      var q = { id: 'place:zeeshans', name: "Zeeshan's", price: 4200,
        sellBack: 2520, owned: false, staff: 0, maxStaff: 3,
        wage: 40, morale: null, arrears: 0, closedTrouble: null,
        lifetimeNet: 0, forecastAtStaff: 1,
        forecast: { takings: 198, wages: 40, upkeep: 30,
          expectedTrouble: 6, net: 122, troubleChance: 10 } };
      var lines = bizDepth4Lines(q, 13, null).join('\n');
      ok('depth: starting state vs forecast',
        lines.indexOf('starts you with 0 staff and morale 70') > 0);
      ok('depth: worst-morning buffer',
        lines.indexOf('Worst morning') > 0 &&
        lines.indexOf('£160') > 0);
      ok('depth: stock not modelled, no count',
        lines.indexOf('Stock is not modelled') > 0 &&
        lines.indexOf('in stock') < 0);
      ok('depth: trouble roll fixed at settle',
        lines.indexOf('cannot re-roll') > 0);
      var owned = { id: 'place:white-lion', name: 'White Lion Hotel',
        price: 9000, sellBack: 5400, owned: true, staff: 2,
        maxStaff: 4, wage: 48, morale: 40, arrears: 1,
        closedTrouble: { id: 'shutters', period: 3, cost: 174 },
        lifetimeNet: -8400, forecastAtStaff: 2,
        forecast: { takings: 400, wages: 96, upkeep: 58,
          expectedTrouble: 15, net: 231, troubleChance: 14 } };
      var olines = bizDepth4Lines(owned, 10,
        [{ amount: -96 }, { amount: 400 }]).join('\n');
      ok('depth: let-go crosses under 35 named',
        olines.indexOf('letting one go takes it to 32') > 0 &&
        olines.indexOf('under 35, where takings drop') > 0);
      ok('depth: arrears count periods, clean resets',
        olines.indexOf('count unpaid periods, not pounds') > 0 &&
        olines.indexOf('resets the count to zero') > 0);
      ok('depth: closed trouble does not expire or grow',
        olines.indexOf('does not expire') > 0 &&
        olines.indexOf('£174 fix does not grow') > 0);
      ok('depth: selling wipes pending',
        olines.indexOf('Selling now wipes the 2 unsettled') > 0);
      ok('depth: hours gate counter, trouble does not',
        olines.indexOf('trouble and arrears do not stop the ' +
          'counter') > 0);
      var aria = actionAria(owned, [{ amount: -96 }]);
      ok('aria: close purpose', aria.nrBizDoorClose ===
        'Close the business panel');
      ok('aria: hire consequence',
        aria.nrBizDoorHire.indexOf('£48 a day') > 0 &&
        aria.nrBizDoorHire.indexOf('40 to 44') > 0);
      ok('aria: sell blocked while shut',
        aria.nrBizDoorSell.indexOf('cannot be sold') > 0);
      var plan = insidePlan4({ room: true, head: true, hint: true,
        use: true, back: true });
      ok('inside: header capped, touch-transparent',
        plan.headMaxWidth === 'calc(100% - 196px)' &&
        plan.hintPointerEvents === 'none' &&
        plan.backMinHeight === '52px');
      ok('inside: hidden room restores',
        insidePlan4({ room: false }).restore === true);
      var evs = contextEvents(null,
        { key: 'hero:zeeshans', placeId: 'place:zeeshans',
          source: 'hero', isShop: true, open: true,
          hours: '08:00–23:00', counterTrades: true,
          figures: 'hours-gated-dressing', owned: true, staff: 0,
          morale: 70, arrears: 0, pendingCount: 0,
          closedTrouble: false }, 1000);
      ok('advisory: unstaffed-owned greet truth',
        evs.length === 1 && evs[0].phase === 'enter' &&
        evs[0].advice.greet === 'no-hired-staff-to-greet' &&
        evs[0].advice.veto === false &&
        evs[0].stockModelled === false);
      ok('advisory: arrears greet',
        adviceFor4({ open: true, isShop: true, owned: true,
          staff: 2, arrears: 1 }).greet ===
          'staff-may-raise-unpaid-wages');
      ok('advisory: shut greet none',
        adviceFor4({ open: false, isShop: true }).greet ===
          'no-staff-while-shut');
      ok('unknown hour claims nothing',
        isOpenAt([12, 24], null) === null);
      return { ok: failures.length === 0, checks: checks.length,
        failures: failures };
    },
    _pure: { BIZ_HOURS: BIZ_HOURS, HERO_HOURS: HERO_HOURS,
      HERO_TO_BIZ: HERO_TO_BIZ, isOpenAt: isOpenAt,
      hoursLabel: hoursLabel, money: money,
      moraleAfter: moraleAfter, moraleCrossLine: moraleCrossLine,
      arrearsMechanicsLine: arrearsMechanicsLine,
      closedLine: closedLine, bufferLine: bufferLine,
      startLine: startLine, sellWipeLine: sellWipeLine,
      stockHoursLine: stockHoursLine, rollLine: rollLine,
      bizDepth4Lines: bizDepth4Lines, actionAria: actionAria,
      insidePlan4: insidePlan4, adviceFor4: adviceFor4,
      contextEvents: contextEvents }
  };
  try { root.__NRMd4Interiors = api; } catch (e) {}
  if (enabled) start();
  if (typeof module !== 'undefined' && module.exports)
    module.exports = api;
})();

