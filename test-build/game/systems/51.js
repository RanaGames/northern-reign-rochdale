/*NR-MD3-interiors*/
/* ============================================================================
   NORTHERN REIGN — MASTER WAVE 3 / INTERIORS-BUSINESS lane
   Additive presentation-truth layer ONLY. Base ec8028b4 is NOT edited
   by this lane; HQ splices this file in. NO economy numbers are
   changed, added or rebalanced: every £ figure shown is read from the
   shipped business quote()/forecast() (pure) or is display arithmetic
   on shipped constants (trouble cost = multiple of upkeep, lifetime
   trading = lifetime figure + price paid). No cash is moved, no staff
   hired or fired, no host state written by this module.

   SPLICE POINT: inside the main closure AFTER the wave-2 interiors
   block (__NRMd2Interiors, md2-interiors-1), so S / nr15WorldHour are
   in scope and the earlier prompt stacking already runs. Tail splice
   also works: every host read is guarded.

   Base audited: checkpoints/2026-12-17-md2-final-candidate-ec8028b4.html
   md5 ec8028b410c0665ddc81f011041a8be3. Line numbers in NOTES.md are
   that file.

   What earlier waves already do (kept, not duplicated, not fought):
   - Wave 1 (__NRMdInteriors): hero-enter vs ownership-prompt stacking
     (bottom 92px -> 156px) + aria, capped-HP label, closed-counter
     hint/header, panel hours/settle/forecast-average line, E-guard.
   - Wave 2 (__NRMd2Interiors): ownership prompt stacks for ANY enter
     prompt (hero/NR11/Fareed's) + 64px lift per extra enter prompt,
     enter aria "Go inside", flex order -2, legacy menu relabel,
     business depth block (hours countdown, trouble chance, staff
     ladder nets, morale meaning, arrears rule, sell-back 60%,
     catch-up cap), advisory shop enter/leave events.
   This module never writes the ownership prompt's bottom, translate
   or aria while wave 1/2 is enabled, never writes enter-prompt aria
   or flex order while wave 2 is enabled, and never touches the
   wave-1 facts line or the wave-2 depth block. Two 250 ms ticks
   writing different values to one property would flicker-fight;
   every write below is either on a property no earlier tick writes,
   or conditional on that tick being absent/off.

   Gaps this module closes at runtime (all reversible, no wraps):
   1. INSIDE LEAVE-PROMPT STACKING. Inside a room the leave/use
      button (#nr98Use, bottom-right, CSS min-height 44px), the hint
      (#nr98Hint, bottom-centre, max-width 36%) and the back button
      (#nr98Back, top-right) have no stacking plan: on a narrow
      landscape phone the hint wraps tall beside the use button, the
      use target is under the 52px the rest of the HUD now uses, and
      neither leave prompt has an aria purpose — at the door point
      "Back to street" (use) and "← Back to street" (back) are the
      same action twice with nothing saying so (safe house: "House
      menu" twice). This module lifts the hint clear above the use
      button while it shows, widens it, raises the use target to
      52px, and aria-labels both leave prompts by purpose, marking
      the duplicate. Host ticks write hint/use text and hidden only,
      never these style/aria properties, so there is no fight.
      Styles restore when the room hides or the lane is switched off.
   2. DOOR PROMPT DEPTH WHILE THE PANEL IS OPEN. Panel open still
      shows the ownership prompt ("tap to close") at full strength
      beside the enter prompt and the panel's own close button —
      three prompts, no hierarchy. The ownership prompt is dimmed
      (opacity only; wave 1/2 own its position and aria) while its
      panel is open, and restored after. Enter prompts get distinct
      flex orders (hero, then NR11, then Fareed's) and hour-correct
      aria ("24:00" -> "midnight") ONLY when wave 2 is absent/off;
      while wave 2 runs, its order/aria stand untouched.
   3. BUSINESS DOOR DEPTH, SECOND BLOCK (#nrMd3BizDepth, own element
      under the wave-2 block). Shipped facts the panel + wave 2
      still hide:
      - Trouble menu: six kinds, only two (shutters smashed,
        inspector visit) close the shop; the rest cost money while
        trading, and staff-off-sick cuts that period's takings to
        55% and cannot happen with no staff. Trouble costs are
        multiples of upkeep, so the real single-day range (quiet
        £0 to the full fix) is stated from the quoted upkeep —
        the forecast trouble figure is chance x 1.9 x upkeep, an
        average no single day actually pays.
      - Trouble chance by staff count (forecast reads), including
        the shipped 1% floor: trouble never reaches zero.
      - Morale recovery: +2 a clean paid period while staffed, no
        recovery unstaffed; an unpaid period drops morale 15
        (wave 2 states the walk-out rule, not the amounts).
      - First settle: buying pays nothing back on the spot; the
        first trading period settles at the next morning settle.
        Daily takings are per trading period, not scaled by how
        many hours the place opens.
      - Lifetime figure includes the purchase price (it starts at
        minus price), so trading-since-buying is stated separately;
        sell-back is not in either figure until sold.
      - Unsettled items from earlier periods (pending legs, read
        directly and clamped from S.ui.bizOwn so no host
        sanitize-on-read is triggered) retry at each morning
        settle; the panel never mentions them.
      - Fixing closed trouble outside trading hours clears the
        closure but the counter still keeps its hours — "back
        open" is not "trading now" at 07:30 outside a pub.

   NO-FAKE RULES:
   - Hours only from the shipped tables (same as wave 1/2). Legacy
     always-open places get no invented hours.
   - Trouble cost range uses the shipped cost multiples and the
     quoted upkeep; the £10 minimum fix is the shipped floor.
   - Unknown hour -> no open/shut claim. No stock claim anywhere:
     stock is still not modelled.
   - Pending items are claimed only from a shape-validated direct
     read; anything malformed is ignored, never guessed.

   Census cost for HQ: +1 interval site (250 ms, writes only on
   change), 0 listeners, 0 wraps, +1 DOM element created lazily
   (depth block, only while the business panel exists), 0 save
   fields, 0 eval. Kill switch: localStorage
   dale.md3InteriorsEnabled.v1 = '0' -> exact off (no interval, no
   DOM writes; state() still readable). HQ registers the key flag-on
   in SAVE_KEYS at splice. setEnabled(false) at runtime restores
   every style/label this module touched and removes the depth block.
   One figure-variable name rule: no figure variable in this file.
   ============================================================================ */
(function () {
  'use strict';
  var root = (typeof window !== 'undefined' && window) ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});
  if (root.__NRMd3Interiors) return;

  var VERSION = 'md3-interiors-1';
  var KEY = 'dale.md3InteriorsEnabled.v1';
  var enabled = true;
  try {
    if (typeof localStorage !== 'undefined')
      enabled = localStorage.getItem(KEY) !== '0';
  } catch (e) {}

  var st = { version: VERSION, enabled: enabled, ticks: 0, errors: 0,
    lastError: null, depthShown: 0, depthPlace: null, insideStacked: 0,
    dimmed: 0, enterOrdered: 0 };
  function err(where, e) { st.errors++;
    st.lastError = where + ': ' + ((e && e.message) || e); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ---- shipped truth tables (verbatim; sources in NOTES.md) --------- */
  /* Ownable catalogue: econ KIND_DEFS hours by kind (wave-1/2 table). */
  var BIZ_HOURS = {
    'place:h-barbers': [9, 19], 'place:zeeshans': [8, 23],
    'place:chunky-chicken': [8, 23], 'place:ambala': [8, 23],
    'place:white-lion': [12, 24], 'place:hajis': [7, 22]
  };
  /* Shipped trouble table, displayed not changed: cost is a multiple
     of upkeep with a £10 floor; only shutters/inspector close the
     shop; staff-sick is excluded from the pool with no staff and
     cuts that period's takings to 55% when it bites. */
  var TROUBLE_MIN_MUL = 0.8;    /* staff off sick, cheapest trouble */
  var TROUBLE_MAX_MUL = 3.0;    /* shutters smashed, dearest */
  var CLOSED_MIN_MUL = 2.4;     /* inspector visit */
  var CLOSED_MAX_MUL = 3.0;     /* shutters smashed */
  var TROUBLE_FLOOR = 10;       /* shipped minimum trouble cost */
  /* Shipped morale movement, displayed not changed: +2 a clean paid
     period while staffed, -15 an unpaid period. */
  var MORALE_RECOVER = 2, MORALE_ARREARS_DROP = 15;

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
  function signedMoney(n) {
    return (n > 0 ? '+' : '') + money(n);
  }
  /* Real single-day trouble cost range from the quoted upkeep.
     Returns null when upkeep is unknown — claim nothing. */
  function troubleRange(upkeep) {
    if (!isNum(upkeep) || upkeep <= 0) return null;
    return {
      min: Math.max(TROUBLE_FLOOR, Math.round(upkeep * TROUBLE_MIN_MUL)),
      max: Math.max(TROUBLE_FLOOR, Math.round(upkeep * TROUBLE_MAX_MUL)),
      closedMin: Math.max(TROUBLE_FLOOR,
        Math.round(upkeep * CLOSED_MIN_MUL)),
      closedMax: Math.max(TROUBLE_FLOOR,
        Math.round(upkeep * CLOSED_MAX_MUL))
    };
  }
  /* Trouble-menu truth. q = shipped quote() shape. */
  function troubleLines(q) {
    if (!q || !q.forecast) return [];
    var range = troubleRange(q.forecast.upkeep);
    if (!range) return [];
    var lines = [];
    lines.push('Trouble, when it lands, is one of six things. Only ' +
      'shutters smashed and an inspector visit shut the place (' +
      money(range.closedMin) + '–' + money(range.closedMax) +
      ' to fix); the rest — till short, stock spoiled, rival ' +
      'pressure — cost ' + money(range.min) + '–' + money(range.max) +
      ' while you keep trading. A quiet day costs £0: no single ' +
      'day pays the average trouble figure above.');
    if (q.owned && q.staff <= 0)
      lines.push('With no staff on, staff-off-sick trouble cannot ' +
        'happen — but every other kind is at its most likely.');
    else
      lines.push('Staff off sick is in the mix while you have ' +
        'staff: that period\'s takings drop to just over half.');
    return lines;
  }
  /* Trouble chance by staff count. fc = forecast troubleChance reads
     {chanceZero, chanceOne, chanceMax, chanceNext, chancePrev}. */
  function chanceLine(q, fc) {
    if (!q || !fc) return '';
    var parts = [];
    if (!q.owned) {
      if (isNum(fc.chanceZero)) parts.push('0 staff ' + fc.chanceZero + '%');
      if (isNum(fc.chanceOne)) parts.push('1 staff ' + fc.chanceOne + '%');
      if (isNum(fc.chanceMax) && q.maxStaff > 1)
        parts.push('full (' + q.maxStaff + ') ' + fc.chanceMax + '%');
      if (parts.length < 2) return '';
      return 'Trouble chance a day by staffing: ' + parts.join(' · ') +
        '. Staff cut the chance, but it never reaches zero.';
    }
    var now = q.forecast && q.forecast.troubleChance;
    if (!isNum(now)) return '';
    var line = 'Trouble chance about ' + now + '% a day at ' +
      q.staff + ' staff';
    if (isNum(fc.chanceNext))
      line += '; one more hire brings it to about ' + fc.chanceNext + '%';
    if (isNum(fc.chancePrev))
      line += '; letting one go raises it to about ' + fc.chancePrev + '%';
    line += '. It never reaches zero, however settled the staff are.';
    return line;
  }
  /* Morale movement truth (amounts wave 2 does not state). */
  function moraleMoveLine(q) {
    if (!q || !q.owned) return '';
    if (q.staff > 0)
      return 'Morale recovers +' + MORALE_RECOVER + ' each clean ' +
        'paid period while staff are on; an unpaid period drops ' +
        'it ' + MORALE_ARREARS_DROP + '.';
    return 'Morale does not recover with no staff on; an unpaid ' +
      'period drops it ' + MORALE_ARREARS_DROP + '.';
  }
  /* Lifetime figure truth: it starts at minus the purchase price,
     so trading-since-buying is lifetime + price. Sell-back is in
     neither figure until the place is sold. '' when not owned or
     the figure is exactly the untouched purchase. */
  function lifetimeLine(q) {
    if (!q || !q.owned || !isNum(q.lifetimeNet) ||
        !isNum(q.price) || q.price <= 0) return '';
    var trading = q.lifetimeNet + q.price;
    if (trading === 0)
      return 'The lifetime figure starts at minus the ' +
        money(q.price) + ' you paid, so it reads ' +
        money(q.lifetimeNet) + ' before any trading lands.';
    return 'Lifetime ' + signedMoney(q.lifetimeNet) + ' includes ' +
      'the ' + money(q.price) + ' you paid. Trading since buying: ' +
      signedMoney(trading) + ', before any sell-back.';
  }
  /* Unsettled items from earlier periods. pending = shape-validated
     [{amount}] read directly from S.ui.bizOwn (runtime side).
     Amounts are signed legs: negative leaves your pocket, positive
     lands in it. '' when nothing is pending. */
  function pendingLine(pending) {
    if (!pending || !pending.length) return '';
    var net = 0, n = 0;
    pending.forEach(function (l) {
      if (l && isNum(l.amount)) { net += l.amount; n++; }
    });
    if (!n) return '';
    return n + ' unsettled item' + (n === 1 ? '' : 's') +
      ' from earlier periods (' + signedMoney(net) +
      ' net) retry at each morning settle until they go through.';
  }
  /* Depth lines for the second block. q = shipped quote() shape,
     hour = world hour or null, fc = chance reads, pending =
     validated pending legs or null. Pure: figures are passed in. */
  function bizDepth3Lines(q, hour, fc, pending) {
    if (!q || !q.forecast) return [];
    var lines = [];
    troubleLines(q).forEach(function (l) { lines.push(l); });
    var cl = chanceLine(q, fc);
    if (cl) lines.push(cl);
    var ml = moraleMoveLine(q);
    if (ml) lines.push(ml);
    if (!q.owned) {
      lines.push('Buying pays nothing back on the spot: the first ' +
        'trading period settles at the next morning settle. ' +
        'Takings are per trading period — shorter opening hours ' +
        'do not shrink the daily figure.');
    } else {
      var ll = lifetimeLine(q);
      if (ll) lines.push(ll);
      var pl = pendingLine(pending);
      if (pl) lines.push(pl);
      var hours = BIZ_HOURS[q.id];
      if (q.closedTrouble && hours &&
          isOpenAt(hours, hour) === false)
        lines.push('Fixing the trouble clears the closure, but ' +
          'the counter still keeps trading hours ' +
          hoursLabel(hours) + ' — sorted is not the same as ' +
          'trading right now.');
    }
    return lines;
  }
  /* Inside leave-prompt stack plan. Pure.
     vis = {room, use, hint, back} booleans; useText/backText are the
     shipped labels. When the room is hidden the plan restores. */
  function leaveAria(text) {
    var t = String(text || '').replace(/^←\s*/, '').trim();
    if (!t) return null;
    if (/^back to street$/i.test(t)) return 'Leave — back to the street';
    if (/^house menu$/i.test(t)) return 'Leave — house menu';
    if (/£|HP/.test(t)) return 'Use counter: ' + t;
    return t;
  }
  function insideStackPlan(vis, useText, backText) {
    vis = vis || {};
    if (!vis.room)
      return { apply: false, restore: true, useAria: null,
        backAria: null, hintBottom: null, hintMaxWidth: null,
        useMinHeight: null };
    var useAria = vis.use ? leaveAria(useText) : null;
    var backAria = vis.back ? leaveAria(backText) : null;
    /* Same action twice (door point / safe house): say so on the
       use button instead of presenting two different-looking exits. */
    if (useAria && backAria && useAria === backAria)
      useAria += ' (same as the back button)';
    return {
      apply: true, restore: false,
      useAria: useAria, backAria: backAria,
      /* Hint lifted clear above the 52px use button while it shows;
         null = leave the shipped hint position alone. */
      hintBottom: (vis.use && vis.hint)
        ? 'calc(78px + var(--sab,0px))' : null,
      hintMaxWidth: vis.hint ? 'min(460px,58vw)' : null,
      useMinHeight: vis.use ? '52px' : null
    };
  }
  /* Door hierarchy plan. Pure. Opacity is the one ownership-prompt
     property no earlier tick writes. Enter order/aria are claimed
     only when wave 2 is absent/off, so ticks never fight. */
  function doorPlan(panelOpen, bizVisible, wave2Active) {
    return {
      bizOpacity: !bizVisible ? null : (panelOpen ? '0.82' : ''),
      enterOrder: wave2Active ? null
        : { hero: '-5', nr11: '-4', fareed: '-3' },
      correctEnterAria: !wave2Active
    };
  }
  /* Hour-correct enter aria from the shipped label: NR11 prints pub
     hours as 24:00 where hero/wave-1 say midnight. Aria only — the
     button text belongs to nr11Tick and is never rewritten here. */
  function enterAria(text) {
    var t = String(text || '').trim();
    if (!t) return null;
    return t.replace(/24:00/g, 'midnight');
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
  function waveActive(name) {
    try {
      var w = root[name];
      return !!(w && typeof w.enabled === 'function' && w.enabled());
    } catch (e) { return false; }
  }
  /* Shape-validated pending legs for one place. Direct clamped read
     of S.ui.bizOwn so this never triggers quote()'s sanitize write;
     malformed entries are dropped, never guessed. */
  function pendingSnapshot(placeId) {
    try {
      if (typeof S === 'undefined' || !S || !S.ui || !S.ui.bizOwn ||
          !S.ui.bizOwn.owned) return null;
      var o = S.ui.bizOwn.owned[placeId];
      if (!o || typeof o !== 'object' || !Array.isArray(o.pending))
        return null;
      var out = [];
      o.pending.slice(0, 12).forEach(function (l) {
        if (l && typeof l === 'object' && isNum(Number(l.amount)) &&
            typeof l.legId === 'string' &&
            /^bizown:[a-z0-9:._-]{1,70}$/.test(l.legId))
          out.push({ amount: clamp(Math.round(Number(l.amount)),
            -100000, 100000) });
      });
      return out.length ? out : null;
    } catch (e) { return null; }
  }
  function byId(id) {
    try {
      if (typeof document !== 'undefined' && document.getElementById)
        return document.getElementById(id);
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

  /* ---- inside leave-prompt stacking runtime -------------------------- */
  function stackInside() {
    var room = byId('nr98Room');
    var useBtn = byId('nr98Use');
    var hint = byId('nr98Hint');
    var backBtn = byId('nr98Back');
    var plan = insideStackPlan(
      { room: visible(room), use: visible(useBtn),
        hint: visible(hint), back: visible(backBtn) },
      useBtn ? useBtn.textContent : '',
      backBtn ? backBtn.textContent : '');
    if (!plan.apply) {
      /* Room hidden: hand the shipped layout back untouched. */
      restoreStyle(hint, 'bottom');
      restoreStyle(hint, 'maxWidth');
      restoreStyle(useBtn, 'minHeight');
      st.insideStacked = 0;
      return;
    }
    st.insideStacked = 1;
    setStyle(useBtn, 'minHeight', plan.useMinHeight);
    if (plan.hintBottom) setStyle(hint, 'bottom', plan.hintBottom);
    else restoreStyle(hint, 'bottom');
    setStyle(hint, 'maxWidth', plan.hintMaxWidth);
    setAria(useBtn, plan.useAria);
    setAria(backBtn, plan.backAria);
  }

  /* ---- door hierarchy runtime ---------------------------------------- */
  function doorHierarchy() {
    var bizPrompt = byId('nrBizDoorPrompt');
    var bd = hostState('__NRBizDoor');
    var wave2 = waveActive('__NRMd2Interiors');
    var plan = doorPlan(!!(bd && bd.open), visible(bizPrompt), wave2);
    if (bizPrompt && plan.bizOpacity !== null) {
      var wasDimmed = bizPrompt.style.opacity === '0.82';
      setStyle(bizPrompt, 'opacity', plan.bizOpacity);
      if (plan.bizOpacity === '0.82' && !wasDimmed) st.dimmed++;
    }
    if (plan.enterOrder) {
      var pairs = [['nrHeroInteriorsBtn', plan.enterOrder.hero],
        ['nr11VenueBtn', plan.enterOrder.nr11],
        ['nrWave1FareedsBtn', plan.enterOrder.fareed]];
      pairs.forEach(function (pair) {
        var btn = byId(pair[0]);
        if (!btn) return;
        if (btn.style.order !== pair[1]) st.enterOrdered++;
        setStyle(btn, 'order', pair[1]);
        if (plan.correctEnterAria && visible(btn))
          setAria(btn, enterAria(btn.textContent));
      });
    }
  }

  /* ---- business depth block runtime ---------------------------------- */
  var depthEl = null;
  function forecastChance(bizApi, id, staff, morale) {
    try {
      var f = bizApi.forecast(id, staff, morale);
      return f && isNum(f.troubleChance) ? f.troubleChance : null;
    } catch (e) { return null; }
  }
  function depthBlock(hour) {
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
    var morale = q.owned ? q.morale : 70;
    var fc = {
      chanceZero: forecastChance(bizApi, q.id, 0, morale),
      chanceOne: forecastChance(bizApi, q.id,
        Math.min(1, q.maxStaff), morale),
      chanceMax: forecastChance(bizApi, q.id, q.maxStaff, morale),
      chanceNext: q.owned && q.staff < q.maxStaff
        ? forecastChance(bizApi, q.id, q.staff + 1, morale) : null,
      chancePrev: q.owned && q.staff > 0
        ? forecastChance(bizApi, q.id, q.staff - 1, morale) : null
    };
    var lines = bizDepth3Lines(q, hour, fc,
      q.owned ? pendingSnapshot(q.id) : null);
    if (!lines.length) return;
    var text = 'Trouble & staff — the rest of the small print\n' +
      lines.join('\n');
    if (!depthEl) {
      if (typeof document === 'undefined' || !document.createElement)
        return;
      depthEl = document.createElement('div');
      depthEl.id = 'nrMd3BizDepth';
      depthEl.style.cssText =
        'margin-top:10px;padding:8px 10px;border-radius:8px;' +
        'background:rgba(255,255,255,.05);' +
        'border:1px solid rgba(255,255,255,.16);' +
        'font-size:14px;line-height:1.45;white-space:pre-line;' +
        'font-variant-numeric:tabular-nums;';
    }
    if (depthEl.parentNode !== panel) {
      /* Sit under the wave-2 depth block when it exists, else under
         the facts line — never above the decision facts, never
         fighting either earlier block for its slot. */
      var anchor = byId('nrMd2BizDepth') || byId('nrBizDoorFacts');
      var placed = false;
      try {
        if (anchor && anchor.parentNode === panel &&
            panel.insertBefore) {
          panel.insertBefore(depthEl, anchor.nextSibling || null);
          placed = true;
        }
      } catch (e) {}
      if (!placed && panel.appendChild) panel.appendChild(depthEl);
    }
    depthEl.style.display = 'block';
    if (depthEl.textContent !== text) {
      depthEl.textContent = text;
      st.depthShown++;
    }
    st.depthPlace = q.id;
  }

  /* ---- tick ------------------------------------------------------------ */
  function tick(now) {
    if (!enabled) return;
    st.ticks++;
    try {
      stackInside();
      doorHierarchy();
      depthBlock(hostHour());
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
    state: function () {
      return { version: VERSION, key: KEY, enabled: enabled,
        ticks: st.ticks, errors: st.errors, lastError: st.lastError,
        depthShown: st.depthShown, depthPlace: st.depthPlace,
        insideStacked: st.insideStacked, dimmed: st.dimmed,
        enterOrdered: st.enterOrdered, bizHours: BIZ_HOURS };
    },
    selfTest: function () {
      var checks = [], failures = [];
      function ok(n, c) { checks.push(n); if (!c) failures.push(n); }
      var range = troubleRange(30);
      ok('trouble range from upkeep', range.min === 24 &&
        range.max === 90 && range.closedMin === 72 &&
        range.closedMax === 90);
      ok('trouble floor £10', troubleRange(18).min === 14 &&
        troubleRange(5).min === 10);
      ok('unknown upkeep claims nothing', troubleRange(null) === null);
      var q = { id: 'place:zeeshans', price: 4200, sellBack: 2520,
        owned: false, staff: 0, maxStaff: 3, wage: 40, morale: null,
        arrears: 0, closedTrouble: null, lifetimeNet: 0,
        forecast: { takings: 198, wages: 40, upkeep: 30,
          expectedTrouble: 6, net: 122, troubleChance: 10 } };
      var lines = bizDepth3Lines(q, 13,
        { chanceZero: 12, chanceOne: 10, chanceMax: 6 }, null);
      ok('depth: only two troubles shut the place',
        lines.join(' ').indexOf('Only shutters smashed') >= 0);
      ok('depth: chance ladder by staffing',
        lines.join(' ').indexOf('0 staff 12%') > 0 &&
        lines.join(' ').indexOf('full (3) 6%') > 0);
      ok('depth: first settle stated',
        lines.join(' ').indexOf('next morning settle') > 0);
      var owned = { id: 'place:white-lion', price: 9000,
        sellBack: 5400, owned: true, staff: 2, maxStaff: 4,
        wage: 48, morale: 55, arrears: 0,
        closedTrouble: { id: 'shutters', period: 3, cost: 174 },
        lifetimeNet: -8400,
        forecast: { takings: 400, wages: 96, upkeep: 58,
          expectedTrouble: 15, net: 231, troubleChance: 14 } };
      var olines = bizDepth3Lines(owned, 10,
        { chanceNext: 10, chancePrev: 17 },
        [{ amount: -96 }, { amount: 400 }]);
      ok('depth: lifetime includes price, trading separate',
        olines.join(' ').indexOf('Trading since buying: +£600') > 0);
      ok('depth: pending items stated',
        olines.join(' ').indexOf('2 unsettled items') > 0 &&
        olines.join(' ').indexOf('+£304') > 0);
      ok('depth: fix outside hours is not trading now',
        olines.join(' ').indexOf('not the same as trading') > 0);
      ok('depth: morale recovery amount',
        olines.join(' ').indexOf('recovers +2') > 0);
      var plan = insideStackPlan(
        { room: true, use: true, hint: true, back: true },
        'Back to street', '← Back to street');
      ok('inside: hint lifted above use button',
        plan.hintBottom.indexOf('78px') > 0 &&
        plan.useMinHeight === '52px');
      ok('inside: duplicate leave marked',
        plan.useAria.indexOf('same as the back button') > 0 &&
        plan.backAria === 'Leave — back to the street');
      ok('inside: counter aria purpose',
        leaveAria('Large · £32 (+10 HP)') ===
          'Use counter: Large · £32 (+10 HP)');
      ok('inside: hidden room restores',
        insideStackPlan({ room: false }, '', '').restore === true);
      ok('door: panel open dims ownership prompt',
        doorPlan(true, true, true).bizOpacity === '0.82' &&
        doorPlan(false, true, true).bizOpacity === '');
      ok('door: wave2 owns enter order while active',
        doorPlan(false, true, true).enterOrder === null &&
        doorPlan(false, true, false).enterOrder.hero === '-5');
      ok('enter aria midnight not 24:00',
        enterAria('Enter White Lion · Open 12:00–24:00') ===
          'Enter White Lion · Open 12:00–midnight');
      ok('unknown hour claims nothing',
        isOpenAt([12, 24], null) === null);
      return { ok: failures.length === 0, checks: checks.length,
        failures: failures };
    },
    _pure: { BIZ_HOURS: BIZ_HOURS, isOpenAt: isOpenAt,
      hoursLabel: hoursLabel, money: money,
      troubleRange: troubleRange, troubleLines: troubleLines,
      chanceLine: chanceLine, moraleMoveLine: moraleMoveLine,
      lifetimeLine: lifetimeLine, pendingLine: pendingLine,
      bizDepth3Lines: bizDepth3Lines, leaveAria: leaveAria,
      insideStackPlan: insideStackPlan, doorPlan: doorPlan,
      enterAria: enterAria }
  };
  try { root.__NRMd3Interiors = api; } catch (e) {}
  if (enabled) start();
  if (typeof module !== 'undefined' && module.exports)
    module.exports = api;
})();

