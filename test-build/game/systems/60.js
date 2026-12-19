/*NR-MD5-interiors*/
/* ============================================================================
   NORTHERN REIGN — MASTER WAVE 5 / INTERIORS-BUSINESS lane
   Additive read-model + presentation-truth layer ONLY. Base
   1f5d9f94 (wave-4 candidate, waves 1-4 interiors spliced) is NOT
   edited by this lane; HQ splices this file in. NO publish here.
   NO economy numbers are changed, added or rebalanced: every £
   figure is read from the shipped business quote()/forecast(), the
   shipped safehouse state(), or is display arithmetic on those
   quoted figures (short-by = price - cash the panel already shows;
   pending net = sum of validated shipped pending legs; room left
   = quoted cap - quoted stashed). No cash is moved, no staff
   hired or fired, no car stored or taken out, no host state
   written by this module.

   SPLICE POINT (anchor): own script tag immediately AFTER the
   wave-4 interiors block (__NRMd4Interiors, md4-interiors-1,
   L145429-L146366 in base 1f5d9f94, ending `})();` before
   closing script tag at L146368), or inside the main closure after it so
   S / nr15WorldHour / CARS are in scope. Tail splice also works:
   every host read is guarded and the model degrades to the parts
   it can prove from window APIs only (car names fall back to ids).

   What waves 1-4 already do (kept, not duplicated, not fought):
   - Wave 1 (__NRMdInteriors): hero-enter vs ownership stacking +
     aria, capped-HP label, closed-counter hint/header, panel
     hours/settle/forecast-average line, 700 ms E-guard.
   - Wave 2 (__NRMd2Interiors): any-enter stacking + lift, enter
     aria/order, legacy menu relabel, depth #nrMd2BizDepth (hours
     countdown, trouble chance, staff ladder, morale meaning,
     arrears walk-out, sell-back, catch-up cap), advisory
     nr:shop-enter/leave + onShopEvent.
   - Wave 3 (__NRMd3Interiors): inside leave stacking (hint
     lift/widen, use 52px, duplicate-leave aria), panel-open
     prompt dim, depth #nrMd3BizDepth (trouble menu/range, chance
     by staffing, morale +2/-15, first settle, lifetime, pending,
     fix-outside-hours).
   - Wave 4 (__NRMd4Interiors): depth #nrMd4BizDepth at panel end
     (starting state, morale crossings, arrears mechanics, closed
     no-expiry, worst-morning buffer, sell-wipes-pending, stock/
     hours, roll determinism), panel + action-button aria, inside
     second pass (header cap, touch-transparent hint/header, use
     cap/wrap, back 52px), advisory nr:shop-context +
     onShopContext (arrears/pending/stock/figure truth).
   This module never writes the ownership prompt's bottom/
   translate/opacity/aria, enter-prompt order/aria, legacy menu
   text, inside hint bottom/maxWidth/pointer-events, header
   max-width/pointer-events, use min-height/max-width/white-space/
   aria, back min-height/aria, panel/action aria-labels, or any
   wave-1/2/3/4 text block. Every write is on a property no
   earlier tick writes: ownership-prompt max-width, enter-button
   min-height/max-width/white-space, panel overscroll/touch-action
   + role/aria-modal/aria-describedby + data-state, alert/msg
   role/aria-live, inside back max-width/white-space, safe-screen
   button aria-labels, and its own two elements.

   Gaps this module closes (all reversible, no wraps):
   1. READ MODELS, NOT MORE SMALL PRINT. Waves 2-4 state the
      business facts as three prose blocks; nothing exposes them
      as one structured model another lane (phone, NPC, QA probe,
      HQ checklist) can read without scraping text. This module
      publishes businessModel() / portfolio() / safehouseModel()
      / doorModel(): hours (label, open/shut/always-open/unknown,
      minutes to open/close), staff (count, max, vacancies),
      morale band (settled/steady/low/unknown), trouble (closed,
      kind, quoted fix cost, quoted chance), arrears (periods,
      periods to walk-out, pending count/net/due-out/due-in),
      forecast verbatim from the quote, affordability (can-buy /
      can-fix and short-by, cash unknown = claim nothing), and
      which panel actions are available and why not — mirroring
      the shipped panel rules, never re-deciding them. Portfolio
      totals (owned, staff, shut, in-arrears, pending net,
      forecast net) are sums of quoted figures, on demand only:
      quote() runs the host sanitize-on-read, so the tick calls
      it only while the panel is open (as waves 2-4 do) and
      portfolio() is an explicit caller decision, never polled.
   2. DOOR PANEL TRUTH, ONE LINE + MACHINE-READABLE. Three depth
      blocks and no verdict: the player must assemble owned/shut/
      arrears/hours themselves, and a probe cannot tell the panel
      state without reading prose. A single verdict line
      (#nrMd5BizVerdict, own element at the panel END, after wave
      4's block, role=status) synthesises ownership, closure,
      arrears, counter hours and the next action that matters.
      The panel gains role=dialog, aria-modal=false (truthful:
      the panel does not pause the street), aria-describedby
      pointing at whichever depth/verdict blocks exist, and a
      data-state token (unowned / owned-open / owned-shut /
      owned-arrears / owned-shut-arrears) for QA. Alert and
      message gain role=status + aria-live=polite so a shut/
      arrears alert or an action result is announced, not silent.
      Host render writes text/display only on those elements, so
      no tick fight. Button text is never rewritten.
   3. PROMPT STACKING, THIRD PASS. The ownership prompt is capped
      only by 92vw (host cssText) so on a wide landscape it
      stretches far past the 440px panel it opens; enter buttons
      in #sideBtns have no min-height of their own and only a
      fixed 200/210px max-width, so a long "Enter ..." label can
      crowd the ownership prompt wave 2 lifted. While both show:
      ownership prompt capped to the panel width, enter buttons
      raised to 52px and capped/wrapped. Panel scroll is contained
      (overscroll-behavior + touch-action:pan-y) so flicking the
      small print does not chain into the street. Inside, the
      back button gets the width cap/wrap wave 4 gave the use
      button, so a long back label cannot meet the capped header.
      All restored when the prompts/room/panel hide or lane off.
   4. ENTER/LEAVE DOOR TRANSITIONS. Wave-2/4 events fire on
      inside-vs-street only: entering/exiting phases, the panel
      opening/closing, and the prompt being suppressed after a
      tap-close are invisible to other lanes, and there is no
      session tally. This module emits parallel advisory
      nr:door-transition events (+ onDoorTransition, unsubscribe
      returned, ring of 20) for machine phase, panel open/close
      and prompt suppression changes, with place, source and
      dwell, and keeps a session-only entries/exits/last-dwell
      tally per place in state(). Advisory only: dialogue stays
      tap-only, veto always false, nothing auto-pops (parley gate
      untouched). First tick baselines — loading inside, or with
      a panel open, fabricates no transition.
   5. SAFEHOUSE / GARAGE / STASH SURFACING. The safe screen
      splits the truth across three places that never meet: the
      legacy stash buttons + home-cash line (only refreshed on
      tap, stale on open, and the £200 buttons do NOT check the
      safehouse stash cap the upgrades panel advertises), the
      safehouse upgrades panel (caps, stored cars), and the
      garage list (owned / out / impounded / written-off). No
      single line says carried vs at-home vs room left, items
      stashed, or how many cars are owned/stored/impounded/
      written-off. A summary (#nrMd5SafeSummary, own element in
      the safe panel, only while the safe screen is on) states
      all of it from shipped state, names the cap discrepancy
      instead of hiding it, and aria-labels the legacy stash/
      take/patch and explore/end-day/back buttons with their
      shipped consequences. Garage truth distinguishes the safe
      house garage (take out / stored) from the car-lot interior
      (buy / repair): written-off and impounded cars are counted
      as blocked here, with repairs/release at the lot, exactly
      as the shipped garage list behaves. Read-only: this module
      never stashes, patches, stores or retrieves anything.

   NO-FAKE RULES:
   - Hours only from the shipped tables (same as waves 1-4).
     Legacy always-open places get no invented hours; unknown
     hour claims no open/shut and no minutes either way.
   - No stock count, ever. Item-stash counts are the player's own
     stashed units from shipped safehouse state, not shop stock.
   - Pending/arrears/garage claimed only from shape-validated,
     clamped direct reads; malformed entries are dropped.
   - Cash unknown -> affordability unknown, never "can afford".
   - Car names only from the shipped CARS table when in scope;
     otherwise the id is shown, never an invented name.

   Census cost for HQ: +1 interval site (250 ms, writes only on
   change), 0 listeners, 0 wraps, +2 DOM elements created lazily
   (verdict only while the business panel exists; safe summary
   only while the safe screen exists), 0 save fields, 0 eval.
   Kill switch: localStorage dale.md5InteriorsEnabled.v1 = '0'
   -> exact off (no interval, no DOM writes, no events; state()
   and the pure read models still readable). HQ registers the
   key flag-on in SAVE_KEYS at splice. setEnabled(false) at
   runtime restores every style/label/attribute touched, removes
   both elements, and clears the transition baseline.
   One figure-variable name rule: no figure variable in this file.
   ============================================================================ */
(function () {
  'use strict';
  var root = (typeof window !== 'undefined' && window) ? window
    : (typeof globalThis !== 'undefined' ? globalThis : {});
  if (root.__NRMd5Interiors) return;

  var VERSION = 'md5-interiors-1';
  var KEY = 'dale.md5InteriorsEnabled.v1';
  var enabled = true;
  try {
    if (typeof localStorage !== 'undefined')
      enabled = localStorage.getItem(KEY) !== '0';
  } catch (e) {}

  var st = { version: VERSION, enabled: enabled, ticks: 0, errors: 0,
    lastError: null, verdictShown: 0, verdictPlace: null,
    verdictState: null, safeShown: 0, stacked: 0, ariaSet: 0,
    eventsEmitted: 0, subscribers: 0 };
  function err(where, e) { st.errors++;
    st.lastError = where + ': ' + ((e && e.message) || e); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function clampInt(v, a, b) {
    return clamp(Math.floor(Number(v) || 0), a, b);
  }

  /* ---- shipped truth tables (verbatim; sources in NOTES.md) --------- */
  var BIZ_HOURS = {
    'place:h-barbers': [9, 19], 'place:zeeshans': [8, 23],
    'place:chunky-chicken': [8, 23], 'place:ambala': [8, 23],
    'place:white-lion': [12, 24], 'place:hajis': [7, 22]
  };
  var HERO_TO_BIZ = {
    'zeeshans': 'place:zeeshans', 'white-lion': 'place:white-lion'
  };
  /* Shipped constants, displayed not changed: settled morale 70+,
     low under 35, arrears walk-out at 2 periods; legacy safe-screen
     stash/take moves up to £200 with no cap check, patch-up is £20
     to at least 80 HP (host handlers, NOTES.md). */
  var SETTLED_AT = 70, LOW_UNDER = 35, ARREARS_QUIT = 2;
  var LEGACY_STASH_STEP = 200, LEGACY_PATCH_COST = 20;
  var LEGACY_PATCH_HP = 80;
  var ITEM_KEYS = ['cigs', 'alcohol', 'vapes', 'crack', 'heroin'];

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
    return hh(hours[0]) + '–' +
      (hours[1] === 24 ? 'midnight' : hh(hours[1]));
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
  /* Hours read model. Minutes are display arithmetic on the
     shipped table + the host hour; unknown hour claims neither. */
  function hoursModel(id, hour) {
    var hours = BIZ_HOURS[id] || null;
    if (!hours)
      return { label: '', open: true, state: 'always-open',
        minutesToOpen: null, minutesToClose: null };
    var open = isOpenAt(hours, hour);
    if (open === null)
      return { label: hoursLabel(hours), open: null,
        state: 'unknown', minutesToOpen: null,
        minutesToClose: null };
    var h = ((hour % 24) + 24) % 24, toOpen = null, toClose = null;
    if (open) {
      var close = hours[1] <= hours[0] && h >= hours[0]
        ? hours[1] + 24 : hours[1];
      toClose = Math.max(0, Math.round((close - h) * 60));
    } else {
      var openAt = h < hours[0] ? hours[0] : hours[0] + 24;
      toOpen = Math.max(0, Math.round((openAt - h) * 60));
    }
    return { label: hoursLabel(hours), open: open,
      state: open ? 'open' : 'shut',
      minutesToOpen: toOpen, minutesToClose: toClose };
  }
  function moraleBand(morale) {
    if (!isNum(morale)) return 'unknown';
    if (morale >= SETTLED_AT) return 'settled';
    if (morale < LOW_UNDER) return 'low';
    return 'steady';
  }
  /* Pending legs: count/net/due split from validated shipped legs. */
  function pendingModel(pending) {
    var list = Array.isArray(pending) ? pending : [];
    var net = 0, dueOut = 0, dueIn = 0, count = 0;
    list.forEach(function (l) {
      if (!l || !isNum(l.amount)) return;
      count++;
      net += l.amount;
      if (l.amount < 0) dueOut += -l.amount;
      else dueIn += l.amount;
    });
    return { count: count, net: net, dueOut: dueOut, dueIn: dueIn };
  }
  /* Which panel actions the shipped rules allow, and why not.
     Mirrors the biz-door render conditions; decides nothing new.
     cash/econOk unknown (null) -> affordability unknown. */
  function actionModel(q, cash, econOk) {
    function act(available, reason) {
      return { available: available, reason: reason || null };
    }
    if (!q) return null;
    if (!q.owned) {
      if (econOk === false)
        return { buy: act(false, 'payments-unavailable'),
          hire: act(false, 'not-owned'), fire: act(false, 'not-owned'),
          fix: act(false, 'not-owned'), sell: act(false, 'not-owned') };
      if (!isNum(cash))
        return { buy: act(null, 'cash-unknown'),
          hire: act(false, 'not-owned'), fire: act(false, 'not-owned'),
          fix: act(false, 'not-owned'), sell: act(false, 'not-owned') };
      return { buy: cash >= q.price ? act(true)
          : act(false, 'short-by-' + (q.price - cash)),
        hire: act(false, 'not-owned'), fire: act(false, 'not-owned'),
        fix: act(false, 'not-owned'), sell: act(false, 'not-owned') };
    }
    var fix;
    if (!q.closedTrouble) fix = act(false, 'no-open-trouble');
    else if (econOk === false) fix = act(false, 'payments-unavailable');
    else if (!isNum(cash)) fix = act(null, 'cash-unknown');
    else if (isNum(q.closedTrouble.cost) &&
        cash < q.closedTrouble.cost)
      fix = act(false, 'short-by-' + (q.closedTrouble.cost - cash));
    else fix = act(true);
    return {
      buy: act(false, 'already-owned'),
      hire: q.staff < q.maxStaff ? act(true)
        : act(false, 'fully-staffed'),
      fire: q.staff > 0 ? act(true) : act(false, 'no-staff-on'),
      fix: fix,
      sell: q.closedTrouble ? act(false, 'closed-trouble-open')
        : (econOk === false ? act(false, 'payments-unavailable')
          : act(true))
    };
  }
  /* One business, structured. Figures verbatim from the quote. */
  function businessModel(q, hour, pending, cash, econOk) {
    if (!q) return null;
    var pend = pendingModel(pending);
    var arrears = isNum(q.arrears) ? q.arrears : 0;
    var shut = !!(q.owned && q.closedTrouble);
    return {
      id: q.id, name: q.name || q.id, kind: q.kind || null,
      owned: !!q.owned,
      state: !q.owned ? 'unowned'
        : shut && arrears > 0 ? 'owned-shut-arrears'
        : shut ? 'owned-shut'
        : arrears > 0 ? 'owned-arrears' : 'owned-open',
      hours: hoursModel(q.id, hour),
      price: isNum(q.price) ? q.price : null,
      sellBack: isNum(q.sellBack) ? q.sellBack : null,
      staff: { count: isNum(q.staff) ? q.staff : 0,
        max: isNum(q.maxStaff) ? q.maxStaff : null,
        vacancies: isNum(q.maxStaff)
          ? Math.max(0, q.maxStaff - (q.staff || 0)) : null,
        wagePerDay: isNum(q.wage) ? q.wage : null },
      morale: { value: isNum(q.morale) ? q.morale : null,
        band: q.owned ? moraleBand(q.morale) : 'unknown' },
      trouble: { closed: shut,
        id: shut && q.closedTrouble.id ? q.closedTrouble.id : null,
        fixCost: shut && isNum(q.closedTrouble.cost)
          ? q.closedTrouble.cost : null,
        chancePct: q.forecast && isNum(q.forecast.troubleChance)
          ? q.forecast.troubleChance : null },
      arrears: { periods: arrears,
        periodsToWalkOut: q.owned && q.staff > 0
          ? Math.max(0, ARREARS_QUIT - arrears) : null,
        pending: pend },
      forecast: q.forecast ? {
        atStaff: isNum(q.forecastAtStaff) ? q.forecastAtStaff : null,
        takings: q.forecast.takings, wages: q.forecast.wages,
        upkeep: q.forecast.upkeep,
        expectedTrouble: q.forecast.expectedTrouble,
        net: q.forecast.net,
        troubleChance: q.forecast.troubleChance,
        paybackDays: isNum(q.forecast.paybackDays)
          ? q.forecast.paybackDays : null } : null,
      lifetimeNet: isNum(q.lifetimeNet) ? q.lifetimeNet : null,
      cash: isNum(cash) ? cash : null,
      shortByBuy: !q.owned && isNum(cash) && isNum(q.price)
        ? Math.max(0, q.price - cash) : null,
      shortByFix: shut && isNum(cash) &&
          isNum(q.closedTrouble.cost)
        ? Math.max(0, q.closedTrouble.cost - cash) : null,
      actions: actionModel(q, cash, econOk)
    };
  }
  /* The one-line verdict: ownership, closure, arrears, counter
     hours, next action that matters. Synthesis, not small print. */
  function verdictLine(m) {
    if (!m) return '';
    var parts = [];
    if (!m.owned) {
      parts.push('For sale · ' + money(m.price));
      if (m.shortByBuy > 0)
        parts.push(money(m.shortByBuy) + ' short');
      else if (m.shortByBuy === 0) parts.push('you can afford it');
    } else {
      parts.push('Yours · ' + m.staff.count + '/' +
        (m.staff.max === null ? '?' : m.staff.max) + ' staff');
      if (m.trouble.closed)
        parts.push('shut by trouble · ' +
          money(m.trouble.fixCost) + ' to fix' +
          (m.shortByFix > 0
            ? ' (' + money(m.shortByFix) + ' short)' : ''));
      if (m.arrears.periods > 0)
        parts.push(m.arrears.periods + ' arrears period' +
          (m.arrears.periods === 1 ? '' : 's') +
          (m.arrears.periodsToWalkOut === 0
            ? ' · staff walk next unpaid period' : ''));
      if (m.arrears.pending.count > 0)
        parts.push(m.arrears.pending.count + ' unsettled (' +
          signedMoney(m.arrears.pending.net) + ' net)');
    }
    if (m.hours.state === 'open')
      parts.push('counter open till ' +
        m.hours.label.split('–')[1]);
    else if (m.hours.state === 'shut')
      parts.push('counter shut · hours ' + m.hours.label);
    else if (m.hours.state === 'always-open')
      parts.push('no trading hours');
    /* Unknown hours: no counter claim at all. */
    return 'Verdict: ' + parts.join(' · ') + '.';
  }
  /* Portfolio totals: sums of quoted figures only. */
  function portfolioModel(models) {
    var list = (models || []).filter(Boolean);
    var owned = list.filter(function (m) { return m.owned; });
    function sum(arr, fn) {
      return arr.reduce(function (a, m) {
        var v = fn(m); return a + (isNum(v) ? v : 0);
      }, 0);
    }
    return {
      places: list.length, owned: owned.length,
      staffTotal: sum(owned, function (m) { return m.staff.count; }),
      shut: owned.filter(function (m) {
        return m.trouble.closed; }).length,
      inArrears: owned.filter(function (m) {
        return m.arrears.periods > 0; }).length,
      pendingCount: sum(owned, function (m) {
        return m.arrears.pending.count; }),
      pendingNet: sum(owned, function (m) {
        return m.arrears.pending.net; }),
      forecastNetOwned: sum(owned, function (m) {
        return m.forecast && m.forecast.net; }),
      models: list
    };
  }
  /* Safehouse/garage/stash read model. Input is plain validated
     data; caps/levels come from shipped safehouse state when the
     caller has it, else null and no cap claim is made. */
  function safehouseModelPure(input) {
    input = input || {};
    var safe = input.safe || null;
    var fx = safe && safe.effects ? safe.effects : null;
    var carried = isNum(input.carried) ? input.carried : null;
    var home = isNum(input.homeCash) ? input.homeCash : null;
    var cashCap = fx && isNum(fx.cashCap) ? fx.cashCap : null;
    var itemCap = fx && isNum(fx.itemCap) ? fx.itemCap : null;
    var slots = fx && isNum(fx.garageSlots) ? fx.garageSlots : null;
    var items = {};
    var itemTotal = 0;
    ITEM_KEYS.forEach(function (k) {
      var n = safe && safe.stashItems
        ? clampInt(safe.stashItems[k], 0, 100000) : 0;
      if (n > 0) items[k] = n;
      itemTotal += n;
    });
    if (safe && isNum(safe.stashedTotal))
      itemTotal = clampInt(safe.stashedTotal, 0, 100000);
    var stored = safe && Array.isArray(safe.storedCars)
      ? safe.storedCars.filter(function (x) {
          return typeof x === 'string' && x.length < 40;
        }).slice(0, 24) : [];
    var cars = (input.cars || []).filter(function (c) {
      return c && typeof c.id === 'string' && c.id.length < 40;
    }).slice(0, 40).map(function (c) {
      var damage = clampInt(c.damage, 0, 100);
      return { id: c.id,
        name: typeof c.name === 'string' && c.name ? c.name : c.id,
        current: !!c.current, impounded: !!c.impounded,
        damage: damage, writtenOff: damage >= 100,
        stored: stored.indexOf(c.id) >= 0,
        blocked: !!c.impounded || damage >= 100 };
    });
    return {
      carried: carried, homeCash: home,
      cashCap: cashCap,
      cashRoom: cashCap !== null && home !== null
        ? cashCap - home : null,
      cashOverCap: cashCap !== null && home !== null && home > cashCap,
      items: items, itemTotal: safe ? itemTotal : null,
      itemCap: itemCap,
      itemRoom: itemCap !== null && safe
        ? itemCap - itemTotal : null,
      levels: safe && safe.levels ? safe.levels : null,
      nextCosts: safe && safe.nextCosts ? safe.nextCosts : null,
      safehouseApi: !!safe,
      garage: {
        owned: cars.length,
        stored: stored.length, slots: slots,
        storedIds: stored,
        impounded: cars.filter(function (c) {
          return c.impounded; }).length,
        writtenOff: cars.filter(function (c) {
          return c.writtenOff; }).length,
        blocked: cars.filter(function (c) {
          return c.blocked; }).length,
        current: input.currentCar || null,
        cars: cars
      }
    };
  }
  function safehouseLines(m) {
    if (!m) return [];
    var lines = [];
    var cash = 'Cash carried ' +
      (m.carried === null ? 'unknown' : money(m.carried)) +
      ' · at home ' +
      (m.homeCash === null ? 'unknown' : money(m.homeCash));
    if (m.cashCap !== null)
      cash += ' / ' + money(m.cashCap) + ' stash cap' +
        (m.cashOverCap
          ? ' — over the cap (the £' + LEGACY_STASH_STEP +
            ' buttons below do not check it)'
          : ' · ' + money(Math.max(0, m.cashRoom)) + ' room');
    lines.push(cash + '.');
    if (m.safehouseApi)
      lines.push('Items stashed ' + m.itemTotal +
        (m.itemCap !== null ? ' / ' + m.itemCap : '') +
        (Object.keys(m.items).length
          ? ' (' + Object.keys(m.items).map(function (k) {
              return k + ' ' + m.items[k];
            }).join(', ') + ')' : ' — nothing stashed') + '.');
    var g = m.garage;
    lines.push('Garage: ' + g.owned + ' owned · ' + g.stored +
      ' stored' + (g.slots !== null ? ' / ' + g.slots + ' slots' : '') +
      (g.impounded ? ' · ' + g.impounded + ' impounded' : '') +
      (g.writtenOff ? ' · ' + g.writtenOff + ' written off' : '') +
      (g.current ? ' · current car ' + g.current : '') +
      '. Take cars out here; buy and repair at the car lot' +
      (g.blocked
        ? ' — blocked cars need the lot first.' : '.'));
    return lines;
  }
  /* Safe-screen button aria from shipped handler consequences. */
  function safeAria() {
    return {
      stashBtn: 'Stash up to £' + LEGACY_STASH_STEP +
        ' at home. This button does not check the safehouse ' +
        'stash cap.',
      unstashBtn: 'Take up to £' + LEGACY_STASH_STEP +
        ' from home cash.',
      patchBtn: 'Patch up for £' + LEGACY_PATCH_COST +
        ', health to at least ' + LEGACY_PATCH_HP + '.',
      nr98Enter: 'Explore the 3D safe house inside.',
      safeEndDay: 'End the day and lay low at the safe house.',
      safeClose: 'Back to the street.'
    };
  }
  /* Prompt stacking, third pass. Pure. Waves 1-4 own bottom/
     translate/opacity/order/aria and the inside properties named
     in the header; none are repeated here. */
  function promptPlan5(vis) {
    vis = vis || {};
    var both = !!(vis.biz && vis.enter);
    return {
      bizMaxWidth: both ? 'min(92vw,440px)' : null,
      bizWhiteSpace: both ? 'normal' : null,
      bizTextAlign: both ? 'center' : null,
      enterMinHeight: vis.enter ? '52px' : null,
      enterMaxWidth: both ? 'min(46vw,210px)' : null,
      enterWhiteSpace: both ? 'normal' : null,
      panelOverscroll: vis.panel ? 'contain' : null,
      panelTouchAction: vis.panel ? 'pan-y' : null,
      backMaxWidth: vis.room ? 'min(42vw,220px)' : null,
      backWhiteSpace: vis.room ? 'normal' : null
    };
  }
  /* Door transition events. Snapshots: {placeId, source, machine,
     panelPlace, suppressedPlace}. Advisory, tap-only, no veto. */
  function doorTransitions(prev, next, now) {
    var out = [];
    if (!prev || !next) return out;
    function pack(kind, phase) {
      return { type: 'door-transition', kind: kind, phase: phase,
        placeId: next.placeId || prev.placeId || null,
        source: next.source || prev.source || null,
        from: prev.machine || null, to: next.machine || null,
        panelPlace: next.panelPlace || null,
        suppressedPlace: next.suppressedPlace || null,
        dwellMs: phase === 'leave' && isNum(prev.since) &&
          isNum(now) ? Math.max(0, now - prev.since) : null,
        advice: { dialogue: 'tap-only', veto: false } };
    }
    if (prev.machine !== next.machine ||
        prev.placeId !== next.placeId) {
      var phase = next.machine === 'inside' ? 'enter'
        : next.machine === 'entering' ? 'entering'
        : next.machine === 'exiting' ? 'exiting'
        : prev.machine === 'inside' ||
            prev.machine === 'entering' ? 'leave' : 'street';
      out.push(pack('interior', phase));
    }
    if (prev.panelPlace !== next.panelPlace)
      out.push(pack('panel',
        next.panelPlace ? 'panel-open' : 'panel-close'));
    if (prev.suppressedPlace !== next.suppressedPlace &&
        next.suppressedPlace)
      out.push(pack('prompt', 'prompt-suppressed'));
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
  function hostS() {
    try {
      if (typeof S !== 'undefined' && S) return S;
    } catch (e) {}
    return null;
  }
  /* Shape-validated pending legs. Direct clamped read of
     S.ui.bizOwn so no host sanitize-on-read is triggered. */
  function pendingSnapshot(placeId) {
    try {
      var s = hostS();
      if (!s || !s.ui || !s.ui.bizOwn || !s.ui.bizOwn.owned)
        return null;
      var o = s.ui.bizOwn.owned[placeId];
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
      return pending;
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
  function safeScreenOn() {
    var scr = byId('safeScreen');
    return !!(scr && scr.classList &&
      typeof scr.classList.contains === 'function' &&
      scr.classList.contains('on'));
  }
  function safePanelEl() {
    try {
      if (typeof document !== 'undefined' && document.querySelector)
        return document.querySelector('#safeScreen .panel');
    } catch (e) {}
    return null;
  }

  /* ---- live read models ---------------------------------------------- */
  function liveBusinessModel(placeId) {
    var bizApi = root.__NRBusinessOwn;
    if (!bizApi || typeof bizApi.quote !== 'function') return null;
    var q = null;
    try { q = bizApi.quote(placeId); } catch (e) { err('quote', e); }
    if (!q) return null;
    var bs = null;
    try {
      if (typeof bizApi.state === 'function') bs = bizApi.state();
    } catch (e) {}
    var cash = bs && isNum(bs.cash) ? bs.cash : null;
    var econOk = bs ? bs.econAvailable !== false : null;
    return businessModel(q, hostHour(),
      q.owned ? pendingSnapshot(q.id) : null, cash, econOk);
  }
  function livePortfolio() {
    var bizApi = root.__NRBusinessOwn;
    if (!bizApi || typeof bizApi.catalogue !== 'function')
      return portfolioModel([]);
    var quotes = null;
    try { quotes = bizApi.catalogue(); } catch (e) {
      err('catalogue', e); return portfolioModel([]);
    }
    var bs = null;
    try {
      if (typeof bizApi.state === 'function') bs = bizApi.state();
    } catch (e) {}
    var cash = bs && isNum(bs.cash) ? bs.cash : null;
    var econOk = bs ? bs.econAvailable !== false : null;
    var hour = hostHour();
    return portfolioModel((quotes || []).map(function (q) {
      return businessModel(q, hour,
        q && q.owned ? pendingSnapshot(q.id) : null, cash, econOk);
    }));
  }
  function liveSafehouseModel() {
    var s = hostS();
    var safe = hostState('__NRSafehouse');
    var cars = [], current = null;
    try {
      if (s && s.ownedCars && typeof s.ownedCars === 'object') {
        Object.keys(s.ownedCars).slice(0, 40).forEach(function (id) {
          if (!s.ownedCars[id] || typeof id !== 'string' ||
              id.length >= 40) return;
          var name = null;
          try {
            if (typeof CARS !== 'undefined' && CARS && CARS[id] &&
                typeof CARS[id].name === 'string')
              name = CARS[id].name;
          } catch (e) {}
          var damage = s.car === id && !s.ride && isNum(s.carDamage)
            ? s.carDamage
            : (s.carDamageBy && isNum(s.carDamageBy[id])
              ? s.carDamageBy[id] : 0);
          cars.push({ id: id, name: name, current: s.car === id,
            impounded: !!(s.impounded && s.impounded[id]),
            damage: damage });
          if (s.car === id) current = name || id;
        });
      }
    } catch (e) { err('garage-read', e); }
    return safehouseModelPure({
      carried: s && isNum(s.cash) ? Math.floor(s.cash) : null,
      homeCash: s && isNum(s.homeCash) ? Math.floor(s.homeCash) : null,
      safe: safe, cars: cars, currentCar: current });
  }
  function doorSnapshot() {
    var bd = hostState('__NRBizDoor');
    var snap = { placeId: null, source: null, machine: 'street',
      panelPlace: bd && bd.open ? bd.open : null,
      suppressedPlace: bd && bd.suppressed ? bd.suppressed : null,
      promptPlace: bd && bd.near ? bd.near : null };
    var hero = hostState('__NRHeroInteriors');
    if (hero && hero.machine && hero.machine !== 'street') {
      snap.placeId = HERO_TO_BIZ[hero.current] || hero.current;
      snap.source = 'hero';
      snap.machine = hero.machine;
      return snap;
    }
    var fareed = hostState('__NRWave1Interior');
    if (fareed && fareed.machine && fareed.machine !== 'street') {
      snap.placeId = 'fareeds';
      snap.source = 'fareed';
      snap.machine = fareed.machine;
      return snap;
    }
    var nr11 = hostState('__NR11');
    if (nr11 && nr11.venue) {
      snap.placeId = nr11.venue;
      snap.source = 'nr11';
      snap.machine = 'inside';
      return snap;
    }
    if (hero && hero.candidate) {
      snap.placeId = HERO_TO_BIZ[hero.candidate] || hero.candidate;
      snap.source = 'hero';
    }
    return snap;
  }

  /* ---- touched bookkeeping (full restore on stop) -------------------- */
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
  function setAttr(el, name, value) {
    if (!el || !value || !el.setAttribute) return;
    if (el.getAttribute && el.getAttribute(name) === value) return;
    remember(el, 'attr.' + name,
      el.getAttribute ? el.getAttribute(name) : null);
    el.setAttribute(name, value);
    if (name === 'aria-label') st.ariaSet++;
  }
  function restoreAttr(el, name) {
    if (!el) return;
    for (var i = 0; i < touched.length; i++) {
      var t = touched[i];
      if (t.el === el && t.prop === 'attr.' + name) {
        try {
          if (t.was === null || t.was === undefined) {
            if (el.removeAttribute) el.removeAttribute(name);
          } else el.setAttribute(name, t.was);
        } catch (e) {}
        return;
      }
    }
  }
  function restoreTouched() {
    touched.forEach(function (t) {
      try {
        if (t.prop.indexOf('style.') === 0)
          t.el.style[t.prop.slice(6)] = t.was || '';
        else if (t.prop.indexOf('attr.') === 0) {
          var name = t.prop.slice(5);
          if (t.was === null || t.was === undefined) {
            if (t.el.removeAttribute) t.el.removeAttribute(name);
          } else t.el.setAttribute(name, t.was);
        }
      } catch (e) {}
    });
    touched = [];
  }

  /* ---- prompt stacking, third pass + panel truth --------------------- */
  var verdictEl = null;
  function stackPrompts5() {
    var bizPrompt = byId('nrBizDoorPrompt');
    var enters = [byId('nrHeroInteriorsBtn'), byId('nr11VenueBtn'),
      byId('nrWave1FareedsBtn')];
    var anyEnter = enters.some(visible);
    var panel = byId('nrBizDoorPanel');
    var room = byId('nr98Room');
    var backBtn = byId('nr98Back');
    var plan = promptPlan5({ biz: visible(bizPrompt),
      enter: anyEnter, panel: visible(panel),
      room: visible(room) });
    st.stacked = plan.bizMaxWidth ? 1 : 0;
    if (plan.bizMaxWidth) {
      setStyle(bizPrompt, 'maxWidth', plan.bizMaxWidth);
      setStyle(bizPrompt, 'whiteSpace', plan.bizWhiteSpace);
      setStyle(bizPrompt, 'textAlign', plan.bizTextAlign);
    } else {
      restoreStyle(bizPrompt, 'maxWidth');
      restoreStyle(bizPrompt, 'whiteSpace');
      restoreStyle(bizPrompt, 'textAlign');
    }
    enters.forEach(function (btn) {
      if (!btn) return;
      if (visible(btn) && plan.enterMinHeight)
        setStyle(btn, 'minHeight', plan.enterMinHeight);
      else restoreStyle(btn, 'minHeight');
      if (visible(btn) && plan.enterMaxWidth) {
        setStyle(btn, 'maxWidth', plan.enterMaxWidth);
        setStyle(btn, 'whiteSpace', plan.enterWhiteSpace);
      } else {
        restoreStyle(btn, 'maxWidth');
        restoreStyle(btn, 'whiteSpace');
      }
    });
    if (plan.panelOverscroll) {
      setStyle(panel, 'overscrollBehavior', plan.panelOverscroll);
      setStyle(panel, 'touchAction', plan.panelTouchAction);
    } else {
      restoreStyle(panel, 'overscrollBehavior');
      restoreStyle(panel, 'touchAction');
    }
    if (plan.backMaxWidth) {
      setStyle(backBtn, 'maxWidth', plan.backMaxWidth);
      setStyle(backBtn, 'whiteSpace', plan.backWhiteSpace);
    } else {
      restoreStyle(backBtn, 'maxWidth');
      restoreStyle(backBtn, 'whiteSpace');
    }
  }
  function panelTruth() {
    var bd = hostState('__NRBizDoor');
    var panel = byId('nrBizDoorPanel');
    if (!bd || !bd.open || !panel || !visible(panel)) {
      if (verdictEl) verdictEl.style.display = 'none';
      st.verdictPlace = null;
      st.verdictState = null;
      return;
    }
    var m = liveBusinessModel(bd.open);
    if (!m) return;
    setAttr(panel, 'role', 'dialog');
    setAttr(panel, 'aria-modal', 'false');
    setAttr(panel, 'data-state', m.state);
    var described = ['nrMd2BizDepth', 'nrMd3BizDepth',
      'nrMd4BizDepth', 'nrMd5BizVerdict'].filter(function (id) {
        return !!byId(id);
      });
    if (described.length)
      setAttr(panel, 'aria-describedby', described.join(' '));
    ['nrBizDoorAlert', 'nrBizDoorMsg'].forEach(function (id) {
      var el = byId(id);
      if (!el) return;
      setAttr(el, 'role', 'status');
      setAttr(el, 'aria-live', 'polite');
    });
    var text = verdictLine(m);
    if (!verdictEl) {
      if (typeof document === 'undefined' || !document.createElement)
        return;
      verdictEl = document.createElement('div');
      verdictEl.id = 'nrMd5BizVerdict';
      verdictEl.setAttribute('role', 'status');
      verdictEl.style.cssText =
        'margin-top:10px;padding:8px 10px;border-radius:8px;' +
        'background:rgba(232,179,58,.12);' +
        'border:1px solid rgba(232,179,58,.45);' +
        'font-size:15px;font-weight:600;line-height:1.4;' +
        'font-variant-numeric:tabular-nums;';
    }
    if (verdictEl.parentNode !== panel && panel.appendChild)
      panel.appendChild(verdictEl);
    verdictEl.style.display = 'block';
    if (verdictEl.textContent !== text) {
      verdictEl.textContent = text;
      st.verdictShown++;
    }
    st.verdictPlace = m.id;
    st.verdictState = m.state;
    /* aria-describedby can now include the verdict itself. */
    var described2 = ['nrMd2BizDepth', 'nrMd3BizDepth',
      'nrMd4BizDepth', 'nrMd5BizVerdict'].filter(function (id) {
        return !!byId(id) || id === 'nrMd5BizVerdict';
      });
    setAttr(panel, 'aria-describedby', described2.join(' '));
  }

  /* ---- safehouse / garage / stash surfacing -------------------------- */
  var safeEl = null;
  var SAFE_ARIA_IDS = ['stashBtn', 'unstashBtn', 'patchBtn',
    'nr98Enter', 'safeEndDay', 'safeClose'];
  function safeLayer() {
    if (!safeScreenOn()) {
      if (safeEl) safeEl.style.display = 'none';
      SAFE_ARIA_IDS.forEach(function (id) {
        restoreAttr(byId(id), 'aria-label');
      });
      return;
    }
    var aria = safeAria();
    SAFE_ARIA_IDS.forEach(function (id) {
      setAttr(byId(id), 'aria-label', aria[id]);
    });
    var host = safePanelEl();
    if (!host) return;
    var lines = safehouseLines(liveSafehouseModel());
    if (!lines.length) return;
    var text = 'Safe house — the whole picture\n' + lines.join('\n');
    if (!safeEl) {
      if (typeof document === 'undefined' || !document.createElement)
        return;
      safeEl = document.createElement('div');
      safeEl.id = 'nrMd5SafeSummary';
      safeEl.setAttribute('role', 'status');
      safeEl.style.cssText =
        'margin-top:12px;padding:8px 10px;border-radius:8px;' +
        'background:rgba(255,255,255,.05);' +
        'border:1px solid rgba(255,255,255,.16);' +
        'font-size:14px;line-height:1.45;white-space:pre-line;' +
        'font-variant-numeric:tabular-nums;';
    }
    if (safeEl.parentNode !== host && host.appendChild)
      host.appendChild(safeEl);
    safeEl.style.display = 'block';
    if (safeEl.textContent !== text) {
      safeEl.textContent = text;
      st.safeShown++;
    }
  }

  /* ---- enter/leave door transitions (advisory) ----------------------- */
  var subscribers = [];
  var eventRing = [];
  var currentDoor = null;
  var doorPrimed = false;
  var tally = {};   /* placeId -> {entries, exits, lastDwellMs} */
  function emit(ev, now) {
    ev.at = now;
    ev.advisory = true;
    eventRing.push(ev);
    if (eventRing.length > 20) eventRing.shift();
    st.eventsEmitted++;
    if (ev.kind === 'interior' && ev.placeId) {
      var t = tally[ev.placeId] ||
        (tally[ev.placeId] = { entries: 0, exits: 0,
          lastDwellMs: null });
      if (ev.phase === 'enter') t.entries++;
      if (ev.phase === 'leave') {
        t.exits++;
        t.lastDwellMs = ev.dwellMs;
      }
    }
    subscribers.slice().forEach(function (fn) {
      try { fn(ev); } catch (e) { err('subscriber', e); }
    });
    try {
      if (typeof root.dispatchEvent === 'function') {
        var cev = null;
        try {
          cev = new CustomEvent('nr:door-transition',
            { detail: ev });
        } catch (e) {
          cev = { type: 'nr:door-transition', detail: ev };
        }
        root.dispatchEvent(cev);
      }
    } catch (e) { err('dispatch', e); }
  }
  function doorTick(now) {
    var next = doorSnapshot();
    if (!doorPrimed) {
      /* Baseline only: loading inside fabricates no transition. */
      doorPrimed = true;
      currentDoor = next;
      currentDoor.since = now;
      return;
    }
    var evs = doorTransitions(currentDoor, next, now);
    if (evs.length) {
      var since = currentDoor.since;
      currentDoor = next;
      currentDoor.since =
        evs.some(function (e) { return e.phase === 'enter'; })
          ? now : since;
      evs.forEach(function (ev) { emit(ev, now); });
    } else {
      var keepSince = currentDoor.since;
      currentDoor = next;
      currentDoor.since = keepSince;
    }
  }

  /* ---- tick ------------------------------------------------------------ */
  function tick(now) {
    if (!enabled) return;
    st.ticks++;
    now = isNum(now) ? now : Date.now();
    try {
      stackPrompts5();
      panelTruth();
      safeLayer();
      doorTick(now);
    } catch (e) { err('tick', e); }
  }

  var timer = null;
  function start() {
    if (!enabled || timer !== null) return;
    if (typeof document === 'undefined') return;
    timer = setInterval(function () { tick(); }, 250);
  }
  function stop() {
    if (timer !== null) { clearInterval(timer); timer = null; }
    restoreTouched();
    [verdictEl, safeEl].forEach(function (el) {
      if (el && el.parentNode && el.parentNode.removeChild)
        el.parentNode.removeChild(el);
    });
    verdictEl = null;
    safeEl = null;
    st.verdictPlace = null;
    st.verdictState = null;
    st.stacked = 0;
    currentDoor = null;
    doorPrimed = false;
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
    /* Read models. businessModel(placeId) and portfolio() call
       the shipped quote()/catalogue() — explicit caller decision,
       never polled by the tick except for the open panel. */
    businessModel: liveBusinessModel,
    portfolio: livePortfolio,
    safehouseModel: liveSafehouseModel,
    doorModel: function () {
      var snap = doorSnapshot();
      snap.tally = JSON.parse(JSON.stringify(tally));
      return snap;
    },
    /* Advisory subscription. Returns an unsubscribe function.
       Return values are ignored — a subscriber can never veto
       entry, exit or the panel, and dialogue stays tap-only. */
    onDoorTransition: function (fn) {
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
        verdictShown: st.verdictShown,
        verdictPlace: st.verdictPlace,
        verdictState: st.verdictState, safeShown: st.safeShown,
        stacked: st.stacked, ariaSet: st.ariaSet,
        eventsEmitted: st.eventsEmitted,
        subscribers: subscribers.length,
        door: currentDoor ? {
          placeId: currentDoor.placeId,
          source: currentDoor.source,
          machine: currentDoor.machine,
          panelPlace: currentDoor.panelPlace,
          suppressedPlace: currentDoor.suppressedPlace
        } : null,
        tally: JSON.parse(JSON.stringify(tally)),
        events: eventRing.slice(), bizHours: BIZ_HOURS };
    },
    selfTest: function () {
      var checks = [], failures = [];
      function ok(n, c) { checks.push(n); if (!c) failures.push(n); }
      var q = { id: 'place:zeeshans', name: "Zeeshan's", kind: 'takeaway',
        price: 4200, sellBack: 2520, owned: false, staff: 0,
        maxStaff: 3, wage: 40, morale: null, arrears: 0,
        closedTrouble: null, lifetimeNet: 0, forecastAtStaff: 1,
        forecast: { takings: 198, wages: 40, upkeep: 30,
          expectedTrouble: 6, net: 122, troubleChance: 10,
          paybackDays: 35 } };
      var m = businessModel(q, 13, null, 3000, true);
      ok('model: unowned state + short-by',
        m.state === 'unowned' && m.shortByBuy === 1200 &&
        m.actions.buy.available === false);
      ok('model: hours open + minutes to close',
        m.hours.state === 'open' &&
        m.hours.minutesToClose === 600);
      ok('verdict: for sale, short, counter open',
        verdictLine(m).indexOf('For sale · £4,200') > 0 &&
        verdictLine(m).indexOf('£1,200 short') > 0 &&
        verdictLine(m).indexOf('counter open till 23:00') > 0);
      var owned = { id: 'place:white-lion', name: 'White Lion Hotel',
        kind: 'pub', price: 9000, sellBack: 5400, owned: true,
        staff: 2, maxStaff: 4, wage: 48, morale: 40, arrears: 1,
        closedTrouble: { id: 'shutters', period: 3, cost: 174 },
        lifetimeNet: -8400, forecastAtStaff: 2,
        forecast: { takings: 400, wages: 96, upkeep: 58,
          expectedTrouble: 15, net: 231, troubleChance: 14,
          paybackDays: 39 } };
      var om = businessModel(owned, 10,
        [{ amount: -96 }, { amount: 400 }], 100, true);
      ok('model: owned-shut-arrears + pending split',
        om.state === 'owned-shut-arrears' &&
        om.arrears.pending.net === 304 &&
        om.arrears.pending.dueOut === 96 &&
        om.arrears.periodsToWalkOut === 1);
      ok('model: fix short-by, sell blocked',
        om.shortByFix === 74 &&
        om.actions.fix.available === false &&
        om.actions.sell.reason === 'closed-trouble-open');
      ok('verdict: shut + arrears + counter shut',
        verdictLine(om).indexOf('shut by trouble') > 0 &&
        verdictLine(om).indexOf('1 arrears period') > 0 &&
        verdictLine(om).indexOf('counter shut') > 0);
      ok('unknown hour/cash claim nothing',
        hoursModel('place:white-lion', null).open === null &&
        businessModel(q, null, null, null, null)
          .actions.buy.available === null);
      var pf = portfolioModel([m, om]);
      ok('portfolio totals from quotes',
        pf.places === 2 && pf.owned === 1 && pf.shut === 1 &&
        pf.inArrears === 1 && pf.pendingNet === 304 &&
        pf.forecastNetOwned === 231);
      var sm = safehouseModelPure({
        carried: 500, homeCash: 1200,
        safe: { effects: { cashCap: 1000, itemCap: 20,
            garageSlots: 2 },
          levels: { security: 0 }, nextCosts: { security: 250 },
          stashItems: { cigs: 3 }, stashedTotal: 3,
          storedCars: ['saloon'] },
        cars: [{ id: 'saloon', name: 'Saloon', current: true,
            impounded: false, damage: 20 },
          { id: 'golfb', name: null, current: false,
            impounded: true, damage: 100 }],
        currentCar: 'Saloon' });
      ok('safehouse: over-cap + garage blocked truth',
        sm.cashOverCap === true && sm.garage.owned === 2 &&
        sm.garage.stored === 1 && sm.garage.blocked === 1 &&
        sm.garage.writtenOff === 1);
      ok('safehouse lines name the cap discrepancy',
        safehouseLines(sm).join('\n')
          .indexOf('do not check it') > 0);
      var plan = promptPlan5({ biz: true, enter: true,
        panel: true, room: true });
      ok('stacking third pass',
        plan.bizMaxWidth === 'min(92vw,440px)' &&
        plan.enterMinHeight === '52px' &&
        plan.panelOverscroll === 'contain' &&
        plan.backMaxWidth === 'min(42vw,220px)');
      var evs = doorTransitions(
        { placeId: 'place:zeeshans', source: 'hero',
          machine: 'inside', panelPlace: null,
          suppressedPlace: null, since: 1000 },
        { placeId: null, source: null, machine: 'street',
          panelPlace: 'place:zeeshans',
          suppressedPlace: 'place:zeeshans' }, 4000);
      ok('door transitions leave+panel+suppressed',
        evs.length === 3 && evs[0].phase === 'leave' &&
        evs[0].dwellMs === 3000 &&
        evs[1].phase === 'panel-open' &&
        evs[2].phase === 'prompt-suppressed' &&
        evs[0].advice.veto === false);
      ok('morale bands', moraleBand(70) === 'settled' &&
        moraleBand(34) === 'low' && moraleBand(null) === 'unknown');
      return { ok: failures.length === 0, checks: checks.length,
        failures: failures };
    },
    _pure: { BIZ_HOURS: BIZ_HOURS, HERO_TO_BIZ: HERO_TO_BIZ,
      isOpenAt: isOpenAt, hoursLabel: hoursLabel, money: money,
      hoursModel: hoursModel, moraleBand: moraleBand,
      pendingModel: pendingModel, actionModel: actionModel,
      businessModel: businessModel, verdictLine: verdictLine,
      portfolioModel: portfolioModel,
      safehouseModelPure: safehouseModelPure,
      safehouseLines: safehouseLines, safeAria: safeAria,
      promptPlan5: promptPlan5, doorTransitions: doorTransitions }
  };
  try { root.__NRMd5Interiors = api; } catch (e) {}
  if (enabled) start();
  if (typeof module !== 'undefined' && module.exports)
    module.exports = api;
})();

