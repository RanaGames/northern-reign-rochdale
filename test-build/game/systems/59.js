/*NR-MD5-ui-audio*/
/* =====================================================================
   NORTHERN REIGN — MASTER WAVE 5 / UI-AUDIO-ACCESS + QA AUDIT lane
   (master-wave5/ui-audio/module.js, test-only, additive)
   ---------------------------------------------------------------------
   Base audited: test-build-dev/index.html (wave-4 candidate, md5
   1f5d9f9452bb8b6315029c1ef2ea7a53, 25,332,581 B). NOT edited here;
   nothing published. HQ splices as its own <script type="text/nr-deferred"> AFTER the wave-4
   UI-audio script (wave-4 marker, L138417 in base) and
   BEFORE the wave-2 edithud script (L139383, anchor exactly once),
   so this feedPush wrap sits OUTSIDE wave 4's burst governor and the
   nr62Effect bridge sees positional plays wave 4 never gets called for.

   Already shipped, NOT redone: wave 1 __NRUiAudio, wave 2 __NRMd2Ui,
   wave 3/4 Edit HUD, wave 4 __NRMd4UiAudio (nav chip, heat trend,
   toast burst governor, duck arbitration, voice budget, race/retired
   guards, focus/forced-colors). Census of base (payload lines >2000
   chars stripped, see NOTES.md): __NRMd4UiAudio.playAt/.duck/
   .setObjectiveTarget callers = 0/0/0 — the wave-4 hooks exist but
   nothing in the shipped game calls them. This lane wires them.

   Gaps closed here:
   1. OBJECTIVE READABILITY. #objLine floors at 11.5px in one shipped
      layer (L617) and long objectives ellipsize with no full-text
      route. CSS floors objective text at 13px/1.35, allows 3-line
      wrap inside a safe-area-capped width, and the poll sets the
      line's title attribute to the full objective text ONLY when it
      is long (>84 chars) or visually truncated — objective words are
      never written (census-checked). Original title restored by off().
   2. WANTED READABILITY. Heat state word floors 12.5px in shipped
      layers; the bar has no meter semantics of its own. Poll mirrors
      the shipped bar % + state word + wave-4 trend word into
      role="meter" aria on #h24Heat (valuenow 0..100, label
      "Heat level N of 5, rising/falling/steady"), updated only on
      >=2pt or state/trend change. No Heat/search/police value is
      written anywhere (census-checked).
   3. TOAST REPEAT COALESCING (outermost feedPush wrap). Wave 2
      coalesces by meaning and wave 4 queues bursts, but an identical
      low-priority toast re-fired inside 5 s still spends a governor
      slot / feed row. Exact-normalised repeats inside 5 s are
      suppressed here (return null, counted) BEFORE wave 4 sees them.
      Urgent/police/money/rep/dialogue/ANPR/pinned are never
      suppressed. Seen-map is capped (40 keys, pruned on poll).
   4. POSITIONAL / DUCK HOOK WIRING. nr62Effect (50 refs in base) is
      the shipped positional seam and is wrapped once: siren/dialogue
      class names request a wave-4 duck, music/ambience/world names
      are power-scaled by wave-4 duckGain(), and every play records
      lastPositional {name,class,dist,side,panEst} from the listener
      (footMode/player globals, typeof-guarded). Public playAt()
      delegates to __NRMd4UiAudio.playAt when present (voice budget,
      occlusion, mono stay wave 4's) with a re-entrancy guard so the
      bridge never double-scales or recurses; without wave 4 it falls
      back to the wrapped nr62Effect / sfx. registerDuckTarget()
      forwards to wave 4 when present, else keeps a local list fed by
      duckGain() polls. No shipped gain node is grabbed.
   5. 44PX / SAFE-AREA / REDUCED-MOTION leftovers audited in base:
      #hud .iconBtn 36-40px (L170/L348/L422), .nr98Move 42px grid at
      <=380px height (L967), #nr216SkipGuide min-height 30px (L996),
      feed ANPR 11px (L731), feed tag 9.5px (L1266), minimised feed
      11px (L1264). All floored (44px targets, >=11.5-12.5px text)
      with safe-area caps on #sideFeed/#objWrap/#h24Heat. Reduced
      motion extended to feed items, heat bar, objective wrap and
      this layer's chip — media query + body.nr-access-reduced twins.
      RUN (#nrRunBtn) + small ENTER (#nrEnterSign2) are never hidden,
      moved or resized (census-checked); presence reported in state().
   6. RETIRED + RACE-MENU-ONLY re-asserted (defence in depth if wave
      4 is killed separately): PHONE / GET IN / BUY BAT (#shopBtn;
      the id-less Clothes Shop button is untouched) / WALK re-hidden;
      race-labelled pills outside menus + the race overlay hidden and
      counted; #nrMenuRaceBtn (sole race door), menu entries,
      race-overlay buttons and objective lines are exempt. No button
      is created by this layer.

   KILL SWITCH: localStorage 'dale.md5UiAudioEnabled.v1' === '0' ->
   inert (no CSS/wraps/poll; state/selfTest still readable). Runtime
   __NRMd5UiAudio.off() removes CSS/chip, restores title/aria it set,
   clears the poll and restores feedPush/nr62Effect exactly where our
   wrap is still current.

   Census cost: +1 interval (600 ms), 0 listeners, 0 rAF, 0 save keys,
   1 style element, <=1 chip. Nothing persists across reloads.
   ===================================================================== */
(function () {
  'use strict';

  var VERSION = 'md5-ui-audio-1';
  var KEY = 'dale.md5UiAudioEnabled.v1';

  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  var hasDoc = (typeof document !== 'undefined' && !!document &&
    !!document.body);

  var enabled = true;
  try {
    enabled = !(typeof localStorage !== 'undefined' &&
      localStorage.getItem(KEY) === '0');
  } catch (e) { enabled = true; }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function nowMs() {
    return (typeof Date !== 'undefined' && Date.now) ? Date.now() : 0;
  }
  function stripHtml(s) {
    return String(s == null ? '' : s)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ').trim();
  }
  function $(id) {
    try { return document.getElementById(id); } catch (e) { return null; }
  }
  function visible(el) {
    if (!el) return false;
    try {
      var r = el.getBoundingClientRect();
      if (!r || r.width <= 0 || r.height <= 0) return false;
      var cs = (typeof getComputedStyle === 'function')
        ? getComputedStyle(el) : null;
      return !cs || (cs.display !== 'none' &&
        cs.visibility !== 'hidden');
    } catch (e) { return false; }
  }
  function reducedMotion() {
    try {
      if (hasDoc && document.body.classList &&
          document.body.classList.contains('nr-access-reduced')) {
        return true;
      }
      return typeof matchMedia === 'function' &&
        matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) { return false; }
  }

  /* ---------- objective readability (pure) ---------- */
  function objectiveReadability(text) {
    var t = stripHtml(text);
    var words = t ? t.split(' ').length : 0;
    return {
      text: t, chars: t.length, words: words,
      long: t.length > 84,
      hasTimer: /\b\d+\s*s\b/.test(t),
      hasDistance: /\b\d+\s*m\b/.test(t),
      grade: !t ? 'none' : (t.length > 120 ? 'very-long'
        : (t.length > 84 ? 'long' : 'ok'))
    };
  }
  /* title is offered only when the full text may not be readable */
  function objectiveTitle(text, truncated) {
    var r = objectiveReadability(text);
    return (r.long || truncated) ? r.text : null;
  }

  /* ---------- wanted / heat meter (pure) ---------- */
  function heatLevelFrom(stateWord, pct) {
    var w = String(stateWord || '').toUpperCase();
    if (/QUIET|CLEAR|NONE/.test(w)) return 0;
    if (/WATCH|NOTICED|LOW/.test(w)) return 1;
    if (/SEARCH|HUNT|MED/.test(w)) return 2;
    if (/CHASE|PURSUIT|HIGH/.test(w)) return 3;
    if (/WANTED|SWARM|MAX/.test(w)) return 4;
    if (pct == null || !isFinite(pct)) return 0;
    return clamp(Math.round(pct / 20), 0, 5);
  }
  function heatAria(stateWord, pct, trendWord) {
    var level = heatLevelFrom(stateWord, pct);
    var trend = /rising/.test(trendWord || '') ? 'rising'
      : (/falling/.test(trendWord || '') ? 'falling' : 'steady');
    var now = (pct == null || !isFinite(pct))
      ? level * 20 : clamp(Math.round(pct), 0, 100);
    return {
      level: level, trend: trend, valueNow: now,
      label: 'Heat level ' + level + ' of 5, ' + trend +
        (stateWord ? ' (' + stripHtml(stateWord) + ')' : '')
    };
  }
  function heatAriaChanged(prev, next) {
    if (!prev) return true;
    return prev.label !== next.label ||
      Math.abs(prev.valueNow - next.valueNow) >= 2;
  }

  /* ---------- toast repeat coalescing (pure) ---------- */
  function toastBypass(text, cls) {
    var t = stripHtml(text), c = String(cls || '');
    if (/urgent|police|anpr|pinned|say|dialogue/i.test(c)) return true;
    if (/£\s?\d|\+ ?rep|police|wanted|arrest|busted/i.test(t)) {
      return true;
    }
    return false;
  }
  function toastKey(text, cls) {
    return String(cls || '') + '|' +
      stripHtml(text).toLowerCase().replace(/\d+/g, '#');
  }
  function makeRepeatGate(windowMs, cap) {
    var seen = {}, order = [];
    var stats = { shown: 0, suppressed: 0, bypassed: 0 };
    return {
      stats: stats,
      offer: function (text, cls, now) {
        if (toastBypass(text, cls)) { stats.bypassed++; return 'show'; }
        var k = toastKey(text, cls);
        if (seen[k] != null && now - seen[k] < windowMs) {
          stats.suppressed++;
          return 'suppress';
        }
        seen[k] = now; order.push(k);
        while (order.length > cap) { delete seen[order.shift()]; }
        stats.shown++;
        return 'show';
      },
      prune: function (now) {
        order = order.filter(function (k) {
          if (seen[k] != null && now - seen[k] >= windowMs) {
            delete seen[k]; return false;
          }
          return true;
        });
      },
      size: function () { return order.length; },
      reset: function () {
        seen = {}; order = [];
        stats.shown = 0; stats.suppressed = 0; stats.bypassed = 0;
      }
    };
  }

  /* ---------- positional class + pan estimate (pure) ---------- */
  function soundClass(name) {
    var n = String(name || '').toLowerCase();
    if (/siren|police|anpr/.test(n)) return 'siren';
    if (/say|voice|dialogue|ring|call/.test(n)) return 'dialogue';
    if (/music|radio|song/.test(n)) return 'music';
    if (/amb|rain|wind|birds|traffic-bed/.test(n)) return 'ambience';
    if (/hit|punch|kick|shot|crash|smash/.test(n)) return 'combat';
    if (/step|door|pickup|coin|cash/.test(n)) return 'world';
    return 'world';
  }
  function duckFor(cls) {
    if (cls === 'siren') return { level: 0.5, ms: 1400, prio: 3 };
    if (cls === 'dialogue') return { level: 0.45, ms: 1400, prio: 4 };
    return null;
  }
  function duckScaled(cls) {
    return cls === 'music' || cls === 'ambience' || cls === 'world';
  }
  /* screen-relative pan estimate: +x east of listener pans right,
     distance attenuates; heading rotates when supplied (radians,
     0 = facing -z/north, matching the shipped bearing convention) */
  function panEstimate(listener, x, z) {
    var dx = (Number(x) || 0) - (listener.x || 0);
    var dz = (Number(z) || 0) - (listener.z || 0);
    var dist = Math.hypot(dx, dz);
    var h = Number(listener.h) || 0;
    var right = dx * Math.cos(h) - dz * Math.sin(h);
    var pan = dist > 0 ? clamp(right / Math.max(dist, 1), -1, 1) : 0;
    return {
      dist: Math.round(dist * 10) / 10,
      pan: Math.round(pan * 1000) / 1000,
      side: pan > 0.25 ? 'right' : (pan < -0.25 ? 'left' : 'centre'),
      gain: Math.round(clamp(60 / (60 + dist), 0.05, 1) * 1000) / 1000
    };
  }

  /* ---------- race-menu-only + retired classifier (pure) ---------- */
  function isRacePill(info) {
    info = info || {};
    var id = String(info.id || ''), text = stripHtml(info.text || '');
    if (id === 'nrMenuRaceBtn') return false; /* sole menu door */
    if (info.inMenu || info.inRaceOverlay) return false;
    if (/^race to\b/i.test(text)) return false; /* objective line */
    if (/racePill|race-pill/i.test(id)) return true;
    if (!info.buttonLike) return false;
    return /🏁\s*race\b/i.test(text) ||
      /challenge\b.*\brace\b/i.test(text) ||
      /^race$/i.test(text);
  }
  var RETIRED_IDS = ['h24PhoneBtn', 'nr30DrivePhone', 'h24GetInBtn',
    'nr30ModeBtn', 'shopBtn'];

  /* ---------- CSS floors ---------- */
  var CSS = [
    /* retired stay retired, BUY BAT included; RUN/ENTER untouched */
    '#h24PhoneBtn,#nr30DrivePhone,#h24GetInBtn,#nr30ModeBtn,#shopBtn' +
      '{display:none!important}',
    /* objective readability: 13px floor, wrap not ellipsize, safe cap */
    '#objLine,#h24ObjLine{font-size:max(13px,calc(13px*' +
      'var(--hudF,1)))!important;line-height:1.35!important;' +
      'white-space:normal!important;overflow-wrap:break-word;' +
      'max-width:min(440px,calc(100vw - env(safe-area-inset-left,0px)' +
      ' - env(safe-area-inset-right,0px) - 24px))}',
    '#objWrap{max-width:calc(100vw - env(safe-area-inset-left,0px)' +
      ' - env(safe-area-inset-right,0px) - 16px)}',
    '#objToggle{min-width:44px!important;min-height:44px!important}',
    /* wanted readability */
    '#h24Heat{max-width:calc(100vw - env(safe-area-inset-left,0px)' +
      ' - env(safe-area-inset-right,0px) - 16px)}',
    '#h24HeatState{font-size:max(13px,calc(13px*var(--hudF,1)))' +
      '!important;letter-spacing:.06em}',
    '#h24Heat .hh-k{font-size:11.5px!important}',
    '#h24HeatBarO{min-height:8px}',
    /* 44px leftovers */
    '#hud .iconBtn{min-width:44px!important;min-height:44px!important}',
    '.nr98Move button{min-width:44px;min-height:44px}',
    '#nr216SkipGuide{min-height:44px!important;font-size:12px}',
    /* feed text floors + safe-area cap */
    '#sideFeed{max-width:min(360px,calc(100vw - ' +
      'env(safe-area-inset-left,0px) - ' +
      'env(safe-area-inset-right,0px) - 16px))}',
    '#sideFeed .feedItem{font-size:max(12.5px,calc(12.5px*' +
      'var(--hudF,1)));line-height:1.4}',
    '#sideFeed .feedItem.anpr{font-size:12px!important}',
    '#sideFeed .feedItem.h24-min{font-size:12px!important}',
    '#sideFeed .feedItem .h24-tag{font-size:11.5px!important}',
    '#nrMd5ObjChip{pointer-events:none;font-size:11.5px;' +
      'line-height:1.3;padding:2px 8px;max-width:calc(100vw - ' +
      'env(safe-area-inset-left,0px) - ' +
      'env(safe-area-inset-right,0px) - 24px)}',
    /* reduced motion: media + class twins */
    '@media (prefers-reduced-motion: reduce){' +
      '#sideFeed .feedItem,#h24HeatBar,#objWrap,#nrMd5ObjChip' +
      '{transition:none!important;animation:none!important}}',
    'body.nr-access-reduced #sideFeed .feedItem,' +
      'body.nr-access-reduced #h24HeatBar,' +
      'body.nr-access-reduced #objWrap,' +
      'body.nr-access-reduced #nrMd5ObjChip' +
      '{transition:none!important;animation:none!important}',
    '@media (forced-colors: active){#objLine,#h24ObjLine,' +
      '#sideFeed .feedItem{forced-color-adjust:auto}}'
  ].join('\n');

  /* ---------- runtime state ---------- */
  var E = {
    installed: false, ticks: 0, errors: 0,
    objective: objectiveReadability(''), heat: null,
    plays: 0, bridged: 0, duckRequests: 0, duckScaledPlays: 0,
    lastPositional: null, racePillsHidden: 0,
    ariaUpdates: 0, titleSets: 0,
    wrapped: { feedPush: false, nr62Effect: false }
  };
  var gate = makeRepeatGate(5000, 40);
  var orig = { feedPush: null, nr62Effect: null };
  var wrap = { feedPush: null, nr62Effect: null };
  var styleEl = null, chipEl = null, pollTimer = null;
  var inBridge = false, localDuckTargets = [], lastDuckSent = null;
  var savedTitle = null, titleEl = null, lastHeatAria = null;

  function err() { E.errors++; }
  function md4() {
    try {
      return (root.__NRMd4UiAudio &&
        typeof root.__NRMd4UiAudio === 'object')
        ? root.__NRMd4UiAudio : null;
    } catch (e) { return null; }
  }
  function currentListener() {
    var L = { x: 0, z: 0, h: 0 };
    try {
      if (typeof footMode !== 'undefined' && footMode) {
        L.x = footMode.x; L.z = footMode.z; L.h = footMode.h || 0;
      } else if (typeof player !== 'undefined' && player) {
        L.x = player.x; L.z = player.z; L.h = player.h || 0;
      }
    } catch (e) { /* bare mode */ }
    return L;
  }
  function duckGainNow() {
    var m = md4();
    if (m && typeof m.duckGain === 'function') {
      try { return clamp(Number(m.duckGain()) || 1, 0, 1); }
      catch (e) { err(); }
    }
    return 1;
  }
  function requestDuck(cls) {
    var d = duckFor(cls);
    if (!d) return false;
    var m = md4();
    E.duckRequests++;
    if (m && typeof m.requestDuck === 'function') {
      try { m.requestDuck(d.level, d.ms, 'md5-' + cls, d.prio); }
      catch (e) { err(); }
    } else if (root.__NRUiAudio &&
        typeof root.__NRUiAudio.duck === 'function') {
      try { root.__NRUiAudio.duck(d.level, d.ms, 'md5-' + cls); }
      catch (e) { err(); }
    }
    return true;
  }

  /* ---------- wraps ---------- */
  function installWraps() {
    try {
      if (typeof feedPush === 'function' && !wrap.feedPush) {
        orig.feedPush = feedPush;
        wrap.feedPush = function (text, cls, ms, isHTML) {
          if (gate.offer(text, cls, nowMs()) === 'suppress') {
            return null; /* repeat inside 5 s: counted, not shown */
          }
          return orig.feedPush(text, cls, ms, isHTML);
        };
        feedPush = wrap.feedPush;
        E.wrapped.feedPush = true;
      }
    } catch (e) { err(); }
    try {
      if (typeof nr62Effect === 'function' && !wrap.nr62Effect) {
        orig.nr62Effect = nr62Effect;
        wrap.nr62Effect = function (name, x, z, power) {
          var cls = soundClass(name);
          var p = Number(power) || 1;
          if (!inBridge) {
            requestDuck(cls);
            if (duckScaled(cls)) {
              var g = duckGainNow();
              if (g < 1) { p *= g; E.duckScaledPlays++; }
            }
            var est = panEstimate(currentListener(), x, z);
            E.lastPositional = { name: String(name || ''), cls: cls,
              dist: est.dist, pan: est.pan, side: est.side,
              gain: est.gain };
            E.bridged++;
          }
          return orig.nr62Effect(name, x, z, p);
        };
        nr62Effect = wrap.nr62Effect;
        E.wrapped.nr62Effect = true;
      }
    } catch (e) { err(); }
  }

  /* public positional play: wave 4 owns budget/occlusion/mono */
  function playAt(name, x, z, power, opts) {
    E.plays++;
    var m = md4();
    if (m && typeof m.playAt === 'function') {
      inBridge = true;
      try { return m.playAt(name, x, z, power, opts); }
      catch (e) { err(); } finally { inBridge = false; }
    }
    var cls = soundClass(name);
    requestDuck(cls);
    var est = panEstimate(currentListener(), x, z);
    E.lastPositional = { name: String(name || ''), cls: cls,
      dist: est.dist, pan: est.pan, side: est.side, gain: est.gain };
    try {
      if (typeof nr62Effect === 'function') {
        nr62Effect(name, x, z, power);
        return E.lastPositional;
      }
    } catch (e) { err(); }
    try {
      if (typeof sfx === 'function') sfx(name);
    } catch (e) { err(); }
    return E.lastPositional;
  }
  function registerDuckTarget(fn) {
    if (typeof fn !== 'function') return function () {};
    var m = md4();
    if (m && typeof m.registerDuckTarget === 'function') {
      try { return m.registerDuckTarget(fn); } catch (e) { err(); }
    }
    localDuckTargets.push(fn);
    return function () {
      localDuckTargets = localDuckTargets.filter(function (f) {
        return f !== fn;
      });
    };
  }

  /* ---------- DOM poll ---------- */
  function ensureChip(anchor) {
    if (chipEl || !anchor || !anchor.parentNode) return;
    chipEl = document.createElement('div');
    chipEl.id = 'nrMd5ObjChip';
    chipEl.setAttribute('aria-hidden', 'true');
    anchor.parentNode.insertBefore(chipEl, anchor.nextSibling);
  }
  function sweepRacePills() {
    var hidden = 0;
    try {
      var nodes = document.querySelectorAll('#hud *, #sideBtns *');
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if (!el || el.children.length > 0) continue;
        var info = { id: el.id || '', text: el.textContent || '',
          buttonLike: /^(BUTTON|A)$/.test(el.tagName || '') ||
            /chip|pill|btn|button/i.test(
              (el.id || '') + ' ' + (el.className || '')),
          inRaceOverlay: !!(el.closest && el.closest('#dscOverlay')),
          inMenu: !!(el.closest && el.closest('.screen')) };
        if (isRacePill(info) && visible(el)) {
          el.style.display = 'none';
          hidden++;
        }
      }
    } catch (e) { err(); }
    E.racePillsHidden = hidden;
    return hidden;
  }
  function poll() {
    E.ticks++;
    gate.prune(nowMs());
    /* local duck targets (only when wave 4 absent) */
    if (localDuckTargets.length) {
      var g = duckGainNow();
      if (lastDuckSent == null || Math.abs(g - lastDuckSent) > 0.02) {
        lastDuckSent = g;
        localDuckTargets.slice().forEach(function (fn) {
          try { fn(g); } catch (e) { err(); }
        });
      }
    }
    if (!hasDoc) return state();
    try {
      /* objective: read only, title only */
      var line = $('h24ObjLine') || $('objLine');
      var read = objectiveReadability(line ? line.textContent : '');
      E.objective = read;
      if (line) {
        var truncated = false;
        try {
          truncated = line.scrollWidth > line.clientWidth + 2 ||
            line.scrollHeight > line.clientHeight + 2;
        } catch (e) { truncated = false; }
        var want = objectiveTitle(read.text, truncated);
        if (want && line.getAttribute('title') !== want) {
          if (titleEl !== line) {
            savedTitle = line.getAttribute('title');
            titleEl = line;
          }
          line.setAttribute('title', want);
          E.titleSets++;
        }
        ensureChip($('objWrap') || line);
        if (chipEl) {
          var chipText = read.long
            ? 'Long objective — full text on long-press / Tasks'
            : '';
          if (chipEl.textContent !== chipText) {
            chipEl.textContent = chipText;
            chipEl.style.display = chipText ? '' : 'none';
          }
        }
      }
      /* wanted: mirror shipped bar/state/trend into meter aria */
      var heat = $('h24Heat'), bar = $('h24HeatBar'),
        stateEl = $('h24HeatState'), trendEl = $('nrMd4HeatTrend');
      var pct = null;
      if (bar && bar.style && /%$/.test(bar.style.width || '')) {
        pct = parseFloat(bar.style.width);
      }
      var aria = heatAria(stateEl ? stateEl.textContent : '', pct,
        trendEl ? trendEl.textContent : '');
      E.heat = aria;
      if (heat && heatAriaChanged(lastHeatAria, aria)) {
        lastHeatAria = aria;
        heat.setAttribute('role', 'meter');
        heat.setAttribute('aria-valuemin', '0');
        heat.setAttribute('aria-valuemax', '100');
        heat.setAttribute('aria-valuenow', String(aria.valueNow));
        heat.setAttribute('aria-label', aria.label);
        E.ariaUpdates++;
      }
      sweepRacePills();
    } catch (e) { err(); }
    return state();
  }
  function measureTargets() {
    if (!hasDoc) return { total: 0, undersized: [] };
    var list = [];
    try {
      var nodes = document.querySelectorAll(
        '#hud button, #dscOverlay button, .screen button');
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if (!visible(el)) continue;
        var r = el.getBoundingClientRect();
        list.push({ id: el.id ||
          (el.textContent || '').trim().slice(0, 24),
          w: Math.round(r.width), h: Math.round(r.height) });
      }
    } catch (e) { err(); }
    return { total: list.length,
      undersized: list.filter(function (t) {
        return t.w < 44 || t.h < 44;
      }) };
  }

  function install() {
    if (!enabled || E.installed) return false;
    E.installed = true;
    if (hasDoc) {
      try {
        styleEl = document.createElement('style');
        styleEl.id = 'nrMd5UiAudioCss';
        styleEl.textContent = CSS;
        (document.head || document.body).appendChild(styleEl);
      } catch (e) { err(); }
      pollTimer = setInterval(poll, 600);
    }
    installWraps();
    try { poll(); } catch (e) { err(); }
    return true;
  }
  function off() {
    try {
      if (wrap.feedPush && typeof feedPush === 'function' &&
          feedPush === wrap.feedPush) feedPush = orig.feedPush;
    } catch (e) { err(); }
    try {
      if (wrap.nr62Effect && typeof nr62Effect === 'function' &&
          nr62Effect === wrap.nr62Effect) {
        nr62Effect = orig.nr62Effect;
      }
    } catch (e) { err(); }
    E.wrapped.feedPush = false; E.wrapped.nr62Effect = false;
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    [styleEl, chipEl].forEach(function (el) {
      try {
        if (el && el.parentNode) el.parentNode.removeChild(el);
      } catch (e) { err(); }
    });
    styleEl = null; chipEl = null;
    try {
      if (titleEl) {
        if (savedTitle == null) titleEl.removeAttribute('title');
        else titleEl.setAttribute('title', savedTitle);
      }
      var heat = $('h24Heat');
      if (heat && lastHeatAria) {
        heat.removeAttribute('role');
        heat.removeAttribute('aria-valuemin');
        heat.removeAttribute('aria-valuemax');
        heat.removeAttribute('aria-valuenow');
        heat.removeAttribute('aria-label');
      }
    } catch (e) { err(); }
    titleEl = null; savedTitle = null; lastHeatAria = null;
    gate.reset(); localDuckTargets = []; lastDuckSent = null;
    E.installed = false;
    return state();
  }
  function state() {
    var retired = null, runBtn = null, enterSign = null;
    if (hasDoc) {
      retired = RETIRED_IDS.filter(function (id) {
        return visible($(id));
      }).length;
      runBtn = !!$('nrRunBtn');
      enterSign = !!$('nrEnterSign2');
    }
    return {
      version: VERSION, enabled: enabled, installed: E.installed,
      ticks: E.ticks, errors: E.errors,
      objective: E.objective, heat: E.heat,
      toast: { shown: gate.stats.shown,
        suppressed: gate.stats.suppressed,
        bypassed: gate.stats.bypassed, gateSize: gate.size() },
      plays: E.plays, bridged: E.bridged,
      duckRequests: E.duckRequests,
      duckScaledPlays: E.duckScaledPlays,
      duckGain: Math.round(duckGainNow() * 1000) / 1000,
      lastPositional: E.lastPositional,
      ariaUpdates: E.ariaUpdates, titleSets: E.titleSets,
      racePillsHidden: E.racePillsHidden,
      reducedMotion: reducedMotion(),
      motionScale: reducedMotion() ? 0.25 : 1,
      wrapped: { feedPush: E.wrapped.feedPush,
        nr62Effect: E.wrapped.nr62Effect },
      retiredButtonsVisible: retired,
      runButtonPresent: runBtn, enterSignPresent: enterSign
    };
  }

  /* ---------- self test (pure core) ---------- */
  function selfTest() {
    var checks = [];
    function check(name, ok, detail) {
      checks.push({ name: name, ok: !!ok,
        detail: String(detail || '') });
    }
    var short = objectiveReadability('Meet Sunny at Milkstone Rd');
    check('objective short ok', short.grade === 'ok' && !short.long);
    var longText = 'Drop the package at the lockup behind the market ' +
      'then get back to Deeplish before the Line rings again tonight';
    var long = objectiveReadability(longText + ' · 42s · 180m');
    check('objective long + timer + distance',
      long.long && long.hasTimer && long.hasDistance, long.grade);
    check('objective title only when long/truncated',
      objectiveTitle('Short job', false) === null &&
      objectiveTitle('Short job', true) === 'Short job' &&
      objectiveTitle(longText, false) === longText);
    check('heat level words', heatLevelFrom('QUIET', 0) === 0 &&
      heatLevelFrom('CHASE', 55) === 3 &&
      heatLevelFrom('', 100) === 5);
    var aria = heatAria('CHASE', 62, '▲ rising');
    check('heat aria label + value', aria.valueNow === 62 &&
      /level 3 of 5, rising/.test(aria.label), aria.label);
    check('heat aria change gate',
      heatAriaChanged(aria, heatAria('CHASE', 63, '▲ rising')) ===
        false &&
      heatAriaChanged(aria, heatAria('CHASE', 70, '▲ rising')) ===
        true);
    var g = makeRepeatGate(5000, 40);
    check('toast first shows', g.offer('Area: Deeplish', '', 1000) ===
      'show');
    check('toast repeat suppressed in window',
      g.offer('Area: Deeplish', '', 3000) === 'suppress' &&
      g.stats.suppressed === 1);
    check('toast repeat shows after window',
      g.offer('Area: Deeplish', '', 7000) === 'show');
    check('toast digit-template repeat suppressed',
      g.offer('Crack ×3 sold', '', 8000) === 'show' &&
      g.offer('Crack ×5 sold', '', 9000) === 'suppress');
    check('toast money/police never suppressed',
      g.offer('£120 paid', '', 10000) === 'show' &&
      g.offer('£120 paid', '', 10100) === 'show' &&
      g.offer('Police searching', 'police', 10200) === 'show' &&
      g.offer('Police searching', 'police', 10300) === 'show');
    var g2 = makeRepeatGate(5000, 3);
    ['a', 'b', 'c', 'd'].forEach(function (t, i) {
      g2.offer(t, '', i * 10);
    });
    check('toast gate capped', g2.size() <= 3, String(g2.size()));
    check('sound classes', soundClass('sirenLoop') === 'siren' &&
      soundClass('ringtone') === 'dialogue' &&
      soundClass('radioSong') === 'music' &&
      soundClass('rainBed') === 'ambience' &&
      soundClass('punchHit') === 'combat');
    check('duck map', duckFor('siren').prio === 3 &&
      duckFor('dialogue').prio === 4 && duckFor('world') === null &&
      duckScaled('music') && !duckScaled('combat'));
    var east = panEstimate({ x: 0, z: 0, h: 0 }, 80, 0);
    var west = panEstimate({ x: 0, z: 0, h: 0 }, -80, 0);
    var near = panEstimate({ x: 0, z: 0, h: 0 }, 0, -5);
    check('pan east/west/centre', east.side === 'right' &&
      west.side === 'left' && near.side === 'centre' &&
      east.gain < near.gain, JSON.stringify(east));
    check('race pill classifier',
      isRacePill({ id: 'racePill1', text: 'RACE',
        buttonLike: true }) === true &&
      isRacePill({ id: 'nrMenuRaceBtn', text: 'RACE',
        buttonLike: true }) === false &&
      isRacePill({ id: '', text: 'Race to Deeplish',
        buttonLike: false }) === false &&
      isRacePill({ id: '', text: '🏁 RACE', buttonLike: true,
        inMenu: true }) === false &&
      isRacePill({ id: '', text: 'Challenge Sunny to a race',
        buttonLike: true }) === true);
    var pass = checks.filter(function (c) { return c.ok; }).length;
    return { pass: pass, total: checks.length, checks: checks };
  }

  var api = {
    version: VERSION, killKey: KEY,
    state: state, selfTest: selfTest, poll: poll, off: off,
    playAt: playAt, registerDuckTarget: registerDuckTarget,
    duckGain: duckGainNow, measureTargets: measureTargets,
    motionScale: function () { return reducedMotion() ? 0.25 : 1; },
    /* pure helpers for probes/HQ */
    objectiveReadability: objectiveReadability,
    objectiveTitle: objectiveTitle,
    heatAria: heatAria, toastKey: toastKey,
    soundClass: soundClass, panEstimate: panEstimate,
    isRacePill: isRacePill
  };
  root.__NRMd5UiAudio = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  install();
})();

