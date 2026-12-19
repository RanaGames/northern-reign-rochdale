/*NR-MD2-interiors*/
/* ============================================================================
   NORTHERN REIGN — MASTER WAVE 2 / INTERIORS-BUSINESS lane
   Additive presentation + advisory layer ONLY. Base index.html is NOT
   edited by this lane; HQ splices this file in. NO economy numbers are
   changed, added or rebalanced: every £ figure shown is read from the
   shipped __NRBusinessOwn quote()/forecast() (pure) or is arithmetic
   the shipped panel already implies (wages+upkeep bleed while shut,
   sell-back = 60% of price). No cash is moved, no staff hired/fired,
   no host state written by this module.

   SPLICE POINT: inside the main closure AFTER the master-directive
   interiors block (__NRMdInteriors, md-interiors-1) so S /
   nr15WorldHour are in scope and wave-1 prompt stacking already runs.
   Tail splice also works: every host read is guarded and the module
   degrades to the parts it can prove from window APIs only.

   Base audited: test-build-dev/index.html md5
   649c6dbdd2eaf9667631ae394d3c73b0 (master-directive candidate,
   checkpoint 2026-12-17-master-wave2-pre.html, same md5).

   What wave 1 already does (kept, not duplicated, not fought):
   - Hero-enter vs ownership-prompt stacking (bottom 92px -> 156px)
     + aria purpose labels for those two prompts.
   - Capped-HP Use label, closed-counter hint/header, ownership
     panel hours/settle/forecast-average truth line appended to
     #nrBizDoorFacts, 700 ms E-guard on entry.
   This module cooperates with that tick: it writes the SAME stacked
   bottom value wave 1 writes, and it does not touch the ownership
   prompt's aria-label while wave 1 is enabled (wave 1 owns it).

   Gaps this module closes at runtime (all reversible, no wraps):
   1. BUSINESS DOOR DEPTH. The shipped panel (biz-door-1) shows one
      forecast line but hides facts the shipped code already knows:
      troubleChance % is computed and never displayed; the staff
      ladder (forecast net at 0 / 1 / full staff, or next-hire /
      let-one-go delta) is invisible before buying or hiring; morale
      is a bare number with no meaning (70+ cuts trouble, under 35
      cuts takings and raises trouble — and the forecast's trouble
      term does NOT include the low-morale rise, so it understates
      trouble there); arrears says "staff will walk if that carries
      on" without the exact 2-period rule; while closed-trouble
      shuts the place the forecast still reads as if trading (real
      bleed is wages+upkeep with £0 takings); a net<=0 forecast
      silently drops the payback line; sell-back % and the
      7-period settle catch-up cap (older periods written off)
      are nowhere player-facing. A depth block (#nrMd2BizDepth,
      own element inside #nrBizDoorPanel so panel re-renders never
      fight it and the lines stay fresh as hour/staff change)
      states all of it, plus an open/close countdown from the
      shipped hours table. Display only.
   2. INTERIOR PROMPT STACKING beyond wave 1. Ownable NR11 venues
      (Chunky Chicken, Ambala, Haji's, H's Barbers) show the NR11
      "Enter ..." button (#nr11VenueBtn) next to the ownership
      prompt, but wave 1 only stacks for the hero button — so at
      those doors the two gold prompts collide unstacked and the
      NR11 button has no aria purpose. Fareed's enter button is
      the same shape. This module stacks the ownership prompt for
      ANY visible enter prompt (same 156px value as wave 1), adds
      a further 64px lift per extra simultaneous enter prompt via
      the CSS `translate` property (wave 1 never touches it, so
      the two ticks cannot flicker-fight), aria-labels the NR11 /
      Fareed's enter buttons "Go inside", floats enter prompts to
      the top of #sideBtns (flex order, nothing hidden), and
      relabels the legacy duplicate menu buttons ("Clothes Shop"
      -> "Clothes Shop menu", etc.) only while the matching hero
      "Enter ..." prompt is up, restoring the original label
      after. The HUD tick rewrites those buttons' display, never
      their text, so the relabel is stable (wave-1 audit defect 6,
      presentation half; gating them off remains an HQ call).
   3. SHOP ENTER/LEAVE NPC HOOKS — ADVISORY ONLY. No shipped system
      tells NPC/memory/audio lanes that the player went into or
      left a shop (hero/NR11/Fareed's each keep private state).
      This module polls those existing state() APIs on its tick,
      detects transitions, and emits advisory events:
        window CustomEvent 'nr:shop-enter' / 'nr:shop-leave'
        (safe house: 'nr:interior-enter' / 'nr:interior-leave')
        + api.onShopEvent(fn) subscribers + a 20-event ring buffer
        in api.state().events for late consumers.
      Detail: placeId, source (hero|nr11|fareed), isShop, open
      (true|false|null = unknown, never invented), hour, owned /
      staff / morale when the place is ownable (read-only, clamped
      direct read of S.ui.bizOwn — no quote() call, so no host
      sanitize-on-read write is triggered by a hook), dwellMs on
      leave, and advice {greet, dialogue:'tap-only', veto:false}.
      Advisory means advisory: subscribers cannot veto entry/exit,
      nothing here moves an NPC, opens dialogue, or writes memory.
      Parley stays tap-only; an NPC lane may use greet advice to
      decide a wave/line, the player still taps to talk. Fareed's
      hours are label-only in shipped code (fence trade is not
      gated by 08:00-21:00), so its open flag is reported with
      hoursGate:'label-only' and greet advice 'unknown' rather
      than claiming staff are absent while the till works.

   NO-FAKE RULES:
   - Hours only from shipped tables (hero DEFS / econ KIND_DEFS /
     nr15VenueHours, which agree where they overlap; same table as
     wave 1). Legacy always-open places get no invented hours.
   - Forecast comparisons hold morale constant and say so; hiring
     (+4 morale) / letting go (-8) nudges are stated, not folded
     into the compared nets.
   - Unknown hour / unknown NR11 venue kind -> claim nothing
     (open:null), never guess from the venue name.
   - Stock is still not modelled anywhere; no stock claim is made.

   Census cost for HQ: +1 interval site (250 ms, writes only on
   change), 0 listeners, 0 wraps, +1 DOM element created lazily
   (depth block, only while the business panel exists), 0 save
   fields, 0 eval. Kill switch: localStorage
   dale.md2InteriorsEnabled.v1 = '0' -> exact off (no interval, no
   DOM writes, no events; state() still readable). HQ registers the
   key flag-on in SAVE_KEYS at splice. setEnabled(false) at runtime
   restores every style/label this module touched and removes the
   depth block.
   One figure-variable name rule: no figure variable in this file.
   ============================================================================ */
(function () {
  'use strict';
  var root = (typeof window !== 'undefined' && window) ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});
  if (root.__NRMd2Interiors) return;

  var VERSION = 'md2-interiors-1';
  var KEY = 'dale.md2InteriorsEnabled.v1';
  var enabled = true;
  try {
    if (typeof localStorage !== 'undefined')
      enabled = localStorage.getItem(KEY) !== '0';
  } catch (e) {}

  var st = { version: VERSION, enabled: enabled, ticks: 0, errors: 0,
    lastError: null, depthShown: 0, depthPlace: null, stackedFor: 0,
    relabelled: 0, eventsEmitted: 0, subscribers: 0 };
  function err(where, e) { st.errors++;
    st.lastError = where + ': ' + ((e && e.message) || e); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ---- shipped truth tables (verbatim; sources in NOTES.md) --------- */
  /* Hero interiors: DEFS hours. null = legacy always-open menu. */
  var HERO_HOURS = {
    'safehouse': null, 'zeeshans': [8, 23], 'white-lion': [12, 24],
    'car-lot': null, 'clothes-shop': null
  };
  /* Ownable catalogue: econ KIND_DEFS hours by kind (wave-1 table). */
  var BIZ_HOURS = {
    'place:h-barbers': [9, 19], 'place:zeeshans': [8, 23],
    'place:chunky-chicken': [8, 23], 'place:ambala': [8, 23],
    'place:white-lion': [12, 24], 'place:hajis': [7, 22]
  };
  /* Hero room id -> ownable place id, where the same door is both. */
  var HERO_TO_BIZ = {
    'zeeshans': 'place:zeeshans', 'white-lion': 'place:white-lion'
  };
  /* Fareed's prompt label hours; trade is NOT gated by them. */
  var FAREED_HOURS = [8, 21];
  /* Shipped business-own constants, displayed not changed:
     SELL_FRAC 0.6, ARREARS_QUIT 2, CATCHUP_MAX 7,
     morale hire +4 / fire -8, arrears morale -15 a period. */
  var SELL_FRAC = 0.6, ARREARS_QUIT = 2, CATCHUP_MAX = 7;
  /* Legacy side buttons duplicated by a hero enter prompt:
     hero candidate id -> [shipped label, disambiguated label]. */
  var LEGACY_MENU = {
    'clothes-shop': ['Clothes Shop', 'Clothes Shop menu'],
    'car-lot': ['Used Car Lot', 'Used Car Lot menu'],
    'safehouse': ['Safe House', 'Safe House menu']
  };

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
  /* "about 40 min" / "about 2h" / "about 2h 30m"; null if unknown. */
  function durLabel(hoursFloat) {
    if (!isNum(hoursFloat) || hoursFloat < 0) return null;
    var mins = Math.round(hoursFloat * 60);
    if (mins < 60) return 'about ' + Math.max(1, mins) + ' min';
    var h = Math.floor(mins / 60), m = mins % 60;
    return 'about ' + h + 'h' + (m ? ' ' + m + 'm' : '');
  }
  /* Open/close countdown from shipped hours. '' = say nothing. */
  function hoursDepthLine(hours, hour) {
    if (!hours || !isNum(hour)) return '';
    var open = isOpenAt(hours, hour);
    var h = ((hour % 24) + 24) % 24;
    if (open) {
      var closeIn = hours[1] > h ? hours[1] - h : hours[1] + 24 - h;
      return 'Open now · ' + hoursLabel(hours) + ' · shuts in ' +
        durLabel(closeIn) + '.';
    }
    var openIn = hours[0] > h ? hours[0] - h : hours[0] + 24 - h;
    return 'Shut now · ' + hoursLabel(hours) + ' · opens in ' +
      durLabel(openIn) + '. Buying and managing still works.';
  }
  /* Morale meaning, from shipped thresholds (forecast + troubleFor).
     Low morale: takings x0.8 and trouble x1.3 in the real roll, but
     the forecast trouble term omits the x1.3 — say so, don't fix it
     here (no economy numbers changed by this lane). */
  function moraleLine(morale) {
    if (!isNum(morale)) return '';
    if (morale >= 70)
      return 'Morale ' + morale + ': staff are settled — trouble is ' +
        'less likely at 70+.';
    if (morale < 35)
      return 'Morale ' + morale + ': under 35, takings are cut and ' +
        'trouble is more likely than the forecast shows.';
    return 'Morale ' + morale + ': steady. 70+ cuts trouble; under ' +
      '35 cuts takings.';
  }
  function arrearsLine(arrears, staff) {
    if (!isNum(arrears) || arrears <= 0) return '';
    if (staff > 0) {
      var left = ARREARS_QUIT - arrears;
      if (left <= 0)
        return 'Wages unpaid ' + arrears + ' periods — a staffer is ' +
          'about to walk. Each unpaid period also drops morale.';
      return 'Wages unpaid ' + arrears +
        (arrears === 1 ? ' period' : ' periods') + ' — ' +
        (left === 1 ? 'one more unpaid period and a staffer walks.'
          : left + ' more unpaid periods and a staffer walks.') +
        ' Each unpaid period also drops morale.';
    }
    return 'Wages/upkeep unpaid ' + arrears +
      (arrears === 1 ? ' period' : ' periods') +
      ' — no staff to walk, but the debt stays on the books.';
  }
  /* Depth lines for the business panel. q = shipped quote() shape;
     fc = forecast nets read from shipped forecast() at other staff
     counts {zero, one, max, next, prev} (null where not applicable).
     Pure: every figure is passed in, none is computed from a price
     table here, so this lane cannot drift the economy. */
  function bizDepthLines(q, hour, fc) {
    if (!q || !q.forecast) return [];
    fc = fc || {};
    var f = q.forecast, lines = [];
    var hoursLine = hoursDepthLine(BIZ_HOURS[q.id], hour);
    if (hoursLine) lines.push(hoursLine);

    if (q.closedTrouble) {
      lines.push('Shut by trouble: takings are £0 till it is sorted, ' +
        'so the real daily bleed is ' +
        money((f.wages || 0) + (f.upkeep || 0)) +
        ' (wages + upkeep). The forecast above assumes open trading.');
    } else if (isNum(f.net) && f.net <= 0) {
      lines.push('At this forecast it never pays for itself — net ' +
        signedMoney(f.net) + '/day before trouble swings.');
    }
    if (isNum(f.troubleChance)) {
      lines.push('Trouble chance about ' + f.troubleChance +
        '% a day. The ' + money(f.expectedTrouble) +
        ' trouble figure is a rough average: a quiet day costs £0, ' +
        'a bad day the full fix.');
    }
    if (!q.owned) {
      var ladder = [];
      if (isNum(fc.zero)) ladder.push('0 staff ' + signedMoney(fc.zero));
      if (isNum(fc.one)) ladder.push('1 staff ' + signedMoney(fc.one));
      if (isNum(fc.max) && q.maxStaff > 1)
        ladder.push('full (' + q.maxStaff + ') ' + signedMoney(fc.max));
      if (ladder.length > 1)
        lines.push('Staff ladder, forecast net/day (average trouble ' +
          'in, morale held steady): ' + ladder.join(' · ') +
          '. Each hire is ' + money(q.wage) + '/day in wages.');
    } else {
      if (isNum(fc.next))
        lines.push('One more hire: forecast net ' + signedMoney(f.net) +
          ' → ' + signedMoney(fc.next) + '/day at today\'s morale ' +
          '(the ' + money(q.wage) + '/day wage is already counted).');
      else if (q.staff >= q.maxStaff)
        lines.push('Fully staffed at ' + q.staff + '/' + q.maxStaff +
          ' — no more hires fit here.');
      if (isNum(fc.prev))
        lines.push('Letting one go: forecast net ' + signedMoney(f.net) +
          ' → ' + signedMoney(fc.prev) + '/day at today\'s morale.');
      lines.push('Hiring lifts morale a touch (+4); letting someone ' +
        'go drops it (-8). Staff raise takings and cut trouble.');
      var ml = moraleLine(q.morale);
      if (ml) lines.push(ml);
      var al = arrearsLine(q.arrears, q.staff);
      if (al) lines.push(al);
    }
    if (isNum(q.sellBack) && isNum(q.price) && q.price > 0)
      lines.push('Sell-back is ' + money(q.sellBack) + ' — ' +
        Math.round(SELL_FRAC * 100) + '% of the ' + money(q.price) +
        ' price. Staff don\'t transfer to a buyer; selling ends ' +
        'the takings.');
    lines.push('Takings settle each morning. If you are away, at ' +
      'most ' + CATCHUP_MAX + ' missed periods settle — older ones ' +
      'are written off.');
    return lines;
  }
  /* Prompt stacking plan. vis = {hero, nr11, fareed, biz} booleans.
     bizBottom matches wave 1's values exactly (cooperative, no
     flicker); extra lift for 2+ enter prompts rides `translate`,
     which wave 1 never writes. Biz aria is left to wave 1 while it
     is enabled; only claimed here when wave 1 is absent/off. */
  var BIZ_BOTTOM = 'calc(92px + var(--sab,0px))';
  var BIZ_BOTTOM_STACKED = 'calc(156px + var(--sab,0px))';
  function promptStackPlan(vis, panelOpenSameDoor, wave1Active) {
    vis = vis || {};
    var enterCount = (vis.hero ? 1 : 0) + (vis.nr11 ? 1 : 0) +
      (vis.fareed ? 1 : 0);
    return {
      enterCount: enterCount,
      bizBottom: !vis.biz ? null
        : (enterCount > 0 ? BIZ_BOTTOM_STACKED : BIZ_BOTTOM),
      bizLiftPx: vis.biz && enterCount > 1 ? 64 * (enterCount - 1) : 0,
      enterOrder: '-2',
      aria: {
        hero: vis.hero ? 'Go inside' : null,
        nr11: vis.nr11 ? 'Go inside' : null,
        fareed: vis.fareed ? 'Go inside' : null,
        biz: (!vis.biz || wave1Active) ? null
          : (panelOpenSameDoor ? 'Close the business panel'
            : 'Buy or manage this business')
      }
    };
  }
  /* Legacy duplicate label: desired text for a side button, or null
     to leave it alone. Only the matching door is relabelled, only
     while its hero enter prompt shows; originals are restored. */
  function legacyMenuLabel(candidateId, heroVisible, currentText) {
    var pair = LEGACY_MENU[candidateId];
    if (heroVisible && pair) {
      if (currentText === pair[1]) return null;   /* already done */
      if (currentText === pair[0]) return pair[1];
      /* Another door's menu label: fall through and restore it. */
    }
    var ids = Object.keys(LEGACY_MENU);
    for (var i = 0; i < ids.length; i++) {
      var p = LEGACY_MENU[ids[i]];
      if (currentText === p[1]) return p[0];
    }
    return null;
  }
  /* Advisory advice for an enter/leave event. Never a veto, never
     auto-dialogue: parley stays tap-only whatever this says. */
  function adviceFor(place) {
    var greet = 'unknown';
    if (place && place.hoursGate !== 'label-only') {
      if (place.open === true) greet = 'staff-may-greet';
      else if (place.open === false) greet = 'no-staff-while-shut';
    }
    return { greet: greet, dialogue: 'tap-only', veto: false };
  }
  /* Transition detector: prev/next place snapshots (or null).
     Returns advisory event objects without timestamps; the runtime
     stamps `at`. Direct shop-to-shop switches emit leave then enter. */
  function transitionEvents(prev, next, now) {
    var out = [];
    var prevKey = prev ? prev.key : null;
    var nextKey = next ? next.key : null;
    if (prevKey === nextKey) return out;
    if (prev) {
      out.push({ type: prev.isShop ? 'shop-leave' : 'interior-leave',
        placeId: prev.placeId, source: prev.source,
        isShop: !!prev.isShop, open: prev.open,
        owned: !!prev.owned, staff: prev.staff,
        dwellMs: isNum(prev.since) && isNum(now)
          ? Math.max(0, now - prev.since) : null,
        advice: adviceFor(prev) });
    }
    if (next) {
      out.push({ type: next.isShop ? 'shop-enter' : 'interior-enter',
        placeId: next.placeId, source: next.source,
        isShop: !!next.isShop, open: next.open,
        hoursGate: next.hoursGate || null,
        owned: !!next.owned, staff: next.staff,
        morale: isNum(next.morale) ? next.morale : null,
        closedTrouble: !!next.closedTrouble,
        advice: adviceFor(next) });
    }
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
  function wave1Active() {
    try {
      var w = root.__NRMdInteriors;
      return !!(w && typeof w.enabled === 'function' && w.enabled());
    } catch (e) { return false; }
  }
  /* Read-only owned/staff snapshot for hooks. Direct clamped read of
     S.ui.bizOwn so a hook never triggers quote()'s sanitize write. */
  function ownedSnapshot(placeId) {
    try {
      if (typeof S === 'undefined' || !S || !S.ui || !S.ui.bizOwn ||
          !S.ui.bizOwn.owned) return null;
      var o = S.ui.bizOwn.owned[placeId];
      if (!o || typeof o !== 'object') return null;
      return {
        staff: clamp(Math.floor(Number(o.staff) || 0), 0, 99),
        morale: clamp(Math.floor(Number(o.morale) || 0), 0, 100),
        closedTrouble: !!o.closedTrouble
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
  function visible(el) {
    return !!el && el.style && el.style.display !== 'none' && !el.hidden;
  }

  /* ---- advisory event bus -------------------------------------------- */
  var subscribers = [];
  var eventRing = [];
  var currentPlace = null;      /* snapshot incl. since, or null */
  var placePrimed = false;      /* first tick baselines, no fake enter */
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
  function placeSnapshot(hour) {
    var hero = hostState('__NRHeroInteriors');
    if (hero && (hero.machine === 'inside' ||
        hero.machine === 'entering') && hero.current) {
      var bizId = HERO_TO_BIZ[hero.current] || null;
      var own = bizId ? ownedSnapshot(bizId) : null;
      return { key: 'hero:' + hero.current,
        placeId: bizId || hero.current, source: 'hero',
        isShop: hero.current !== 'safehouse',
        open: isOpenAt(HERO_HOURS[hero.current], hour),
        owned: !!own, staff: own ? own.staff : null,
        morale: own ? own.morale : null,
        closedTrouble: own ? own.closedTrouble : false };
    }
    var fareed = hostState('__NRWave1Interior');
    if (fareed && (fareed.machine === 'inside' ||
        fareed.machine === 'entering')) {
      return { key: 'fareed', placeId: 'fareeds', source: 'fareed',
        isShop: true, open: isOpenAt(FAREED_HOURS, hour),
        hoursGate: 'label-only',
        owned: false, staff: null, morale: null,
        closedTrouble: false };
    }
    var nr11 = hostState('__NR11');
    if (nr11 && nr11.venue) {
      /* Venue kind is not in __NR11.state(); open stays unknown
         rather than guessing hours from the venue name. */
      var own11 = ownedSnapshot(nr11.venue);
      return { key: 'nr11:' + nr11.venue, placeId: nr11.venue,
        source: 'nr11', isShop: true, open: null,
        owned: !!own11, staff: own11 ? own11.staff : null,
        morale: own11 ? own11.morale : null,
        closedTrouble: own11 ? own11.closedTrouble : false };
    }
    return null;
  }

  /* ---- prompt stacking runtime --------------------------------------- */
  var touched = [];   /* {el, prop, was} style/attr/label restores */
  function remember(el, prop, was) {
    for (var i = 0; i < touched.length; i++)
      if (touched[i].el === el && touched[i].prop === prop) return;
    touched.push({ el: el, prop: prop, was: was });
  }
  function setStyle(el, prop, value) {
    if (!el || !el.style) return;
    if (el.style[prop] === value) return;
    remember(el, 'style.' + prop, el.style[prop]);
    el.style[prop] = value;
  }
  function setAria(el, value) {
    if (!el || !value || !el.setAttribute) return;
    if (el.getAttribute && el.getAttribute('aria-label') === value)
      return;
    remember(el, 'aria-label',
      el.getAttribute ? el.getAttribute('aria-label') : null);
    el.setAttribute('aria-label', value);
  }
  function stackPrompts() {
    var heroBtn = byId('nrHeroInteriorsBtn');
    var nr11Btn = byId('nr11VenueBtn');
    var fareedBtn = byId('nrWave1FareedsBtn');
    var bizPrompt = byId('nrBizDoorPrompt');
    var bd = hostState('__NRBizDoor');
    var plan = promptStackPlan(
      { hero: visible(heroBtn), nr11: visible(nr11Btn),
        fareed: visible(fareedBtn), biz: visible(bizPrompt) },
      !!(bd && bd.open && bd.open === bd.near),
      wave1Active());
    st.stackedFor = plan.enterCount;
    if (bizPrompt && plan.bizBottom)
      setStyle(bizPrompt, 'bottom', plan.bizBottom);
    if (bizPrompt)
      setStyle(bizPrompt, 'translate',
        plan.bizLiftPx ? '0 -' + plan.bizLiftPx + 'px' : '');
    [[heroBtn, plan.aria.hero], [nr11Btn, plan.aria.nr11],
     [fareedBtn, plan.aria.fareed], [bizPrompt, plan.aria.biz]
    ].forEach(function (pair) { setAria(pair[0], pair[1]); });
    [heroBtn, nr11Btn, fareedBtn].forEach(function (btn) {
      if (btn) setStyle(btn, 'order', plan.enterOrder);
    });
    /* Legacy duplicate menu labels (text only; HUD owns display).
       Clothes/lot buttons live in #sideBtns; the Safe House button
       was relocated to #tasksActions by the Fix-A HUD, so scan both. */
    var hero = hostState('__NRHeroInteriors');
    ['sideBtns', 'tasksActions'].forEach(function (hostId) {
      var host = byId(hostId);
      if (!host || !host.children) return;
      for (var i = 0; i < host.children.length; i++) {
        var child = host.children[i];
        if (!child || typeof child.textContent !== 'string') continue;
        var want = legacyMenuLabel(
          hero ? hero.candidate : null, visible(heroBtn),
          child.textContent);
        if (want && want !== child.textContent) {
          remember(child, 'textContent', child.textContent);
          child.textContent = want;
          st.relabelled++;
        }
      }
    });
  }

  /* ---- business depth block runtime ---------------------------------- */
  var depthEl = null;
  function forecastNet(bizApi, id, staff, morale) {
    try {
      var f = bizApi.forecast(id, staff, morale);
      return f && isNum(f.net) ? f.net : null;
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
      zero: forecastNet(bizApi, q.id, 0, morale),
      one: forecastNet(bizApi, q.id, Math.min(1, q.maxStaff), morale),
      max: forecastNet(bizApi, q.id, q.maxStaff, morale),
      next: q.owned && q.staff < q.maxStaff
        ? forecastNet(bizApi, q.id, q.staff + 1, morale) : null,
      prev: q.owned && q.staff > 0
        ? forecastNet(bizApi, q.id, q.staff - 1, morale) : null
    };
    var lines = bizDepthLines(q, hour, fc);
    if (!lines.length) return;
    var text = 'Staff & income — the small print\n' + lines.join('\n');
    if (!depthEl) {
      if (typeof document === 'undefined' || !document.createElement)
        return;
      depthEl = document.createElement('div');
      depthEl.id = 'nrMd2BizDepth';
      depthEl.style.cssText =
        'margin-top:10px;padding:8px 10px;border-radius:8px;' +
        'background:rgba(255,255,255,.05);' +
        'border:1px solid rgba(255,255,255,.16);' +
        'font-size:14px;line-height:1.45;white-space:pre-line;' +
        'font-variant-numeric:tabular-nums;';
    }
    if (depthEl.parentNode !== panel) {
      /* Sit directly under the facts line, before the buy/hire
         buttons: the small print is decision input, not a footnote
         under the actions. Fall back to append if the panel shape
         ever changes. */
      var facts = byId('nrBizDoorFacts');
      var placed = false;
      try {
        if (facts && facts.parentNode === panel && panel.insertBefore) {
          panel.insertBefore(depthEl, facts.nextSibling || null);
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
    now = isNum(now) ? now : Date.now();
    try {
      var hour = hostHour();
      stackPrompts();
      depthBlock(hour);
      var next = placeSnapshot(hour);
      if (!placePrimed) {
        /* Baseline only: loading the module inside a shop must not
           fabricate an enter the player never made this session. */
        placePrimed = true;
        currentPlace = next;
        if (currentPlace) currentPlace.since = now;
      } else {
        var evs = transitionEvents(currentPlace, next, now);
        if (evs.length) {
          currentPlace = next;
          if (currentPlace) currentPlace.since = now;
          evs.forEach(function (ev) { emit(ev, now); });
        } else if (next && currentPlace) {
          /* Same place: refresh open/owned facts for the leave
             event without emitting anything. */
          var since = currentPlace.since;
          currentPlace = next;
          currentPlace.since = since;
        }
      }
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
  function restoreTouched() {
    touched.forEach(function (t) {
      try {
        if (t.prop.indexOf('style.') === 0)
          t.el.style[t.prop.slice(6)] = t.was || '';
        else if (t.prop === 'aria-label') {
          if (t.was === null || t.was === undefined) {
            if (t.el.removeAttribute) t.el.removeAttribute('aria-label');
          } else t.el.setAttribute('aria-label', t.was);
        } else if (t.prop === 'textContent')
          t.el.textContent = t.was;
      } catch (e) {}
    });
    touched = [];
  }
  function stop() {
    if (timer !== null) { timer(); timer = null; }
    restoreTouched();
    if (depthEl && depthEl.parentNode &&
        depthEl.parentNode.removeChild)
      depthEl.parentNode.removeChild(depthEl);
    depthEl = null;
    st.depthPlace = null;
    st.stackedFor = 0;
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
       Callbacks receive the event object; return values are
       ignored — a subscriber can never veto entry or exit. */
    onShopEvent: function (fn) {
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
        stackedFor: st.stackedFor, relabelled: st.relabelled,
        eventsEmitted: st.eventsEmitted,
        subscribers: subscribers.length,
        currentPlace: currentPlace ? {
          placeId: currentPlace.placeId, source: currentPlace.source,
          isShop: currentPlace.isShop, open: currentPlace.open
        } : null,
        events: eventRing.slice(),
        bizHours: BIZ_HOURS, heroHours: HERO_HOURS };
    },
    selfTest: function () {
      var checks = [], failures = [];
      function ok(n, c) { checks.push(n); if (!c) failures.push(n); }
      ok('hajis open 07:00', isOpenAt(BIZ_HOURS['place:hajis'], 7) === true);
      ok('barbers shut 19:00 sharp',
        isOpenAt(BIZ_HOURS['place:h-barbers'], 19) === false);
      ok('unknown hour claims nothing',
        isOpenAt([8, 23], null) === null);
      ok('countdown to shut',
        hoursDepthLine([8, 23], 21).indexOf('shuts in about 2h') > 0);
      ok('countdown to open',
        hoursDepthLine([12, 24], 10.5).indexOf('opens in about 1h 30m') > 0);
      ok('legacy hours claim nothing', hoursDepthLine(null, 3) === '');
      ok('morale low warns forecast understates',
        moraleLine(20).indexOf('more likely than the forecast') > 0);
      ok('arrears exact walk rule',
        arrearsLine(1, 2).indexOf('one more unpaid period') > 0);
      var lines = bizDepthLines(
        { id: 'place:zeeshans', price: 4200, sellBack: 2520,
          owned: false, staff: 0, maxStaff: 3, wage: 40,
          morale: null, arrears: 0, closedTrouble: null,
          forecast: { takings: 198, wages: 40, upkeep: 30,
            expectedTrouble: 6, net: 122, troubleChance: 10 } },
        13, { zero: 113, one: 122, max: 140 });
      ok('depth: trouble chance shown',
        lines.join(' ').indexOf('Trouble chance about 10%') >= 0);
      ok('depth: staff ladder shown',
        lines.join(' ').indexOf('0 staff +£113') > 0 &&
        lines.join(' ').indexOf('full (3) +£140') > 0);
      ok('depth: sell-back percent shown',
        lines.join(' ').indexOf('60% of the £4,200') > 0);
      ok('depth: catch-up cap shown',
        lines.join(' ').indexOf('at most 7 missed periods') > 0);
      var plan = promptStackPlan(
        { hero: false, nr11: true, fareed: false, biz: true },
        false, true);
      ok('nr11 enter stacks biz prompt (wave-1 gap)',
        plan.bizBottom === BIZ_BOTTOM_STACKED && plan.aria.nr11 ===
          'Go inside');
      ok('wave1 owns biz aria while active', plan.aria.biz === null);
      ok('two enter prompts lift further',
        promptStackPlan({ hero: true, nr11: true, biz: true },
          false, true).bizLiftPx === 64);
      ok('legacy label disambiguated only at its door',
        legacyMenuLabel('clothes-shop', true, 'Clothes Shop') ===
          'Clothes Shop menu' &&
        legacyMenuLabel('car-lot', true, 'Clothes Shop') === null &&
        legacyMenuLabel(null, false, 'Clothes Shop menu') ===
          'Clothes Shop');
      var evs = transitionEvents(null,
        { key: 'hero:zeeshans', placeId: 'place:zeeshans',
          source: 'hero', isShop: true, open: true, owned: false },
        1000);
      ok('enter event advisory, tap-only, no veto',
        evs.length === 1 && evs[0].type === 'shop-enter' &&
        evs[0].advice.dialogue === 'tap-only' &&
        evs[0].advice.veto === false &&
        evs[0].advice.greet === 'staff-may-greet');
      ok('no transition, no event',
        transitionEvents({ key: 'a' }, { key: 'a' }, 1).length === 0);
      ok('fareed label-only hours claim no greet',
        adviceFor({ open: false, hoursGate: 'label-only' }).greet ===
          'unknown');
      return { ok: failures.length === 0, checks: checks.length,
        failures: failures };
    },
    _pure: { HERO_HOURS: HERO_HOURS, BIZ_HOURS: BIZ_HOURS,
      HERO_TO_BIZ: HERO_TO_BIZ, LEGACY_MENU: LEGACY_MENU,
      isOpenAt: isOpenAt, hoursLabel: hoursLabel, money: money,
      durLabel: durLabel, hoursDepthLine: hoursDepthLine,
      moraleLine: moraleLine, arrearsLine: arrearsLine,
      bizDepthLines: bizDepthLines, promptStackPlan: promptStackPlan,
      legacyMenuLabel: legacyMenuLabel, adviceFor: adviceFor,
      transitionEvents: transitionEvents }
  };
  try { root.__NRMd2Interiors = api; } catch (e) {}
  if (enabled) start();
  if (typeof module !== 'undefined' && module.exports)
    module.exports = api;
})();

