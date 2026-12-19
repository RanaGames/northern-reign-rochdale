/*NR-MD2-ui*/
/* =====================================================================
   NORTHERN REIGN — MASTER WAVE 2 / UI-AUDIO-ACCESS depth layer
   (master-wave2/ui/module.js, test-only, additive)
   ---------------------------------------------------------------------
   Wave 1 (master-directive/ui-audio + access + audio, already in the
   base) gave: objective kind colour + hint chip, identical-toast
   coalescing, UI-cue variation + duck hooks, positional hits, RUN /
   ENTER lane, most 44px floors, contrast + reduced-motion classes.
   This layer goes DEEPER on the same surfaces without re-doing them:

   1. HUD CLARITY. Cash/Rep get their words back (shipped CSS hides
      the label text and shows icon + 9px "REP"); tabular numerals on
      cash/rep/clock/speed so values stop jittering; HP/ST rows gain
      a numeric % (read from the shipped fill width, never written);
      location/feed/objective text gets plate shadow + size floors
      that survive small-HUD scaling.
   2. OBJECTIVE READABILITY. A meta chip row under #h24ObjLine
      (#nrMd2ObjMeta, pointer-events:none, aria-hidden) splits the
      dense one-liner into kind / timer / payout chips; timer chip
      turns red at <=15 s, amber at <=30 s. Objective words are
      never written — updateObjective()/nr-ui keep ownership.
   3. WANTED (HEAT) READABILITY. #h24Heat label 12px -> 13.5px,
      bar 5px -> 8px with 5 segment ticks, a numeric heat % beside
      the state word, level 0-5 border/label colour scale, and an
      aria-label that changes only on bucket change (no SR spam).
      No new wanted mechanic: segments are the shipped heat % in
      fifths, the number is the shipped bar width.
   4. TOAST COALESCE DEPTH. Wave 1 coalesces byte-identical repeats
      inside 2.5 s. This wrap sits OUTSIDE it and coalesces by
      MEANING: money in/out aggregates to a running total, Rep
      deltas aggregate, "need £X / not enough cash" collapses to
      the latest amount, weapon/mode flips are latest-wins, police
      warnings coalesce per escalation rank (a higher rank always
      shows and supersedes the lower; a stale lower rank inside
      4 s is shed), re-entering the same area inside 9 s collapses,
      and short numeric-template repeats ("... 12s" -> "... 9s")
      collapse to xN. Dialogue (say), ANPR readouts and pinned
      strips NEVER coalesce. Reading time extends (never shortens)
      with word count. When the feed is full (5), low-priority
      arrivals are shed instead of evicting an urgent item via the
      shipped feedTrim; urgent arrivals pre-evict the oldest
      low-priority item so trim cannot eat a warning.
   5. POSITIONAL AUDIO BALANCE HOOKS. balanceFor(name,x,z,listener)
      returns {gain,pan,left,right,distance,side,rear,lowpassHz,
      cls,ceil} with SCREEN pan by default: the shipped camera
      sits south of the focus looking north (camPlace), so screen
      left/right is world -x/+x, while shipped nr62Space pans by
      player heading (the known wave14 residual). listenerRef()
      returns {x,z,h:0} shaped for nr62Space so an integrator can
      get screen pan from the shipped function unchanged. Class
      ceilings (ui/dialogue/siren/combat/vehicle/ambience/music/
      pickup/world) cap near-source blast; rear sources dip and
      muffle (lowpass hint). playAt() routes through nr62Effect
      with class-ceiling power trim only (distance gain is NOT
      applied twice) and notifies onBalance/registerBalanceTarget
      hooks; siren/dialogue classes forward a duck to wave-1
      __NRUiAudio if present. No shipped gain is grabbed.
   6. 44PX / SAFE-AREA / REDUCED-MOTION AUDIT FIXES (gaps wave 1
      left): #nkClose 30px, Nokia call buttons 30px, keypad hit
      area 34px (expanded by overlay, no layout change), LCD menu
      rows ~25px, volume sliders 34px, pause buttons 38px static,
      compact shop button 38px; #startBtn / call / job / debt
      cards ignore the bottom safe area; reduced-motion blanket
      extended beyond #hud to all of #root (fog, cop flash, glow
      pulses) with static outlines replacing heat/low-HP pulses,
      plus motionScale() hook for camera-shake owners.

   Retired PHONE / GET IN / WALK stay retired (re-hidden here too,
   belt-and-braces if a sibling is kill-switched). No button is
   created. RUN (#nrRunBtn) and ENTER (#nrEnterSign2) are never
   hidden, moved or resized by this layer; state() reports them.

   INTEGRATION: splice raw inside the main closure immediately
   before if(window.__daleBoot)window.__daleBoot.gameReady(); and
   AFTER the wave-1 ui-audio/access/audio layers, so this feedPush
   wrap is outermost and feedPush/nr62Effect/S resolve as closure
   vars (every read typeof/try guarded; bare Node load is
   inert-but-readable). No index.html edit is made by this lane.

   KILL SWITCH: localStorage 'dale.md2UiEnabled.v1' === '0' -> inert
   (no CSS, no wrap, no poll; state/selfTest still readable).
   Runtime __NRMd2Ui.off() removes CSS/chips, clears the poll and
   restores feedPush exactly (only where our wrap is still current).

   Census cost: +1 interval (500 ms poll), 0 listeners, 0 rAF,
   0 geometry/textures, 0 save keys/sections, 1 style element,
   up to 4 small span/div chips. Nothing persists across reloads.

   PROBE HOOKS: window.__NRMd2Ui = { version, state, objectiveMeta,
   heat, classifyFamily, readingMs, balanceFor, listenerRef,
   classOf, playAt, onBalance, registerBalanceTarget, setScreenPan,
   reducedMotion, motionScale, poll, selfTest, off }
   ===================================================================== */
(function () {
  'use strict';

  var VERSION = 'md2-ui-1';
  var KEY = 'dale.md2UiEnabled.v1';
  var URGENT_TIMER_S = 15;
  var WARN_TIMER_S = 30;
  var FEED_CAP = 5;

  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  var hasDoc = (typeof document !== 'undefined' && !!document && !!document.body);

  var enabled = true;
  try {
    enabled = !(typeof localStorage !== 'undefined' &&
      localStorage.getItem(KEY) === '0');
  } catch (e) { enabled = true; }

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function nowMs() {
    return (typeof Date !== 'undefined' && Date.now) ? Date.now() : 0;
  }

  /* ---------- pure core (Node-testable, no DOM, no game globals) ---------- */
  function stripHtml(s) {
    return String(s == null ? '' : s)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ').trim();
  }

  /* Objective meta: same shipped shapes wave 1 parses, split into
     chips. Kind label is display-only; the line itself is untouched. */
  function objectiveMeta(text) {
    var t = stripHtml(text);
    var out = { kind: 'free', label: '', seconds: null, payout: null,
      urgency: 'none', chips: [] };
    if (!t) { out.kind = 'none'; return out; }
    var sm = t.match(/(\d+)\s*s\b/);
    if (sm) out.seconds = parseInt(sm[1], 10);
    var pm = t.match(/£\s*([\d,]+)/);
    if (pm) out.payout = parseInt(pm[1].replace(/,/g, ''), 10);
    if (/RINGING/i.test(t)) { out.kind = 'ringing'; out.label = 'THE LINE'; }
    else if (/\bDROP:/i.test(t)) { out.kind = 'drop'; out.label = 'DROP'; }
    else if (/\bJOB\s*[:·]/i.test(t)) { out.kind = 'job'; out.label = 'JOB'; }
    else if (/\bPROLOGUE\b/i.test(t)) { out.kind = 'prologue'; out.label = 'PROLOGUE'; }
    else if (/\bWAYPOINT\b/i.test(t)) { out.kind = 'waypoint'; out.label = 'WAYPOINT'; }
    else if (/Wait for the Line/i.test(t)) { out.kind = 'free'; out.label = ''; }
    else { out.kind = 'info'; out.label = ''; }
    if (out.seconds !== null &&
        (out.kind === 'drop' || out.kind === 'job' || out.kind === 'ringing')) {
      out.urgency = out.seconds <= URGENT_TIMER_S ? 'urgent'
        : (out.seconds <= WARN_TIMER_S ? 'warn' : 'timed');
    }
    if (out.label) out.chips.push(out.label);
    if (out.seconds !== null && out.urgency !== 'none')
      out.chips.push('⏱ ' + out.seconds + 's');
    if (out.payout !== null) out.chips.push('£' + out.payout);
    return out;
  }

  /* Wanted/heat readout from the shipped state word + bar %.
     Level is heat in fifths (pursuit/arrest floor at 4/5): a visual
     redundancy of shipped state, not a new wanted system. */
  function heatReadout(label, pct) {
    var word = String(label || 'QUIET').toUpperCase();
    var p = clamp(Math.round(Number(pct) || 0), 0, 100);
    var level = Math.round(p / 20);
    if (/ARREST/.test(word)) level = 5;
    else if (/PURSUIT|SEARCH/.test(word)) level = Math.max(level, 4);
    else if (/POLICE INTEREST/.test(word)) level = Math.max(level, 2);
    else if (/HOT/.test(word)) level = Math.max(level, 4);
    else if (/WARM/.test(word)) level = Math.max(level, 2);
    level = clamp(level, 0, 5);
    var seg = '';
    for (var i = 0; i < 5; i++) seg += (i < level ? '●' : '○');
    return { word: word, pct: p, level: level, segments: seg,
      aria: 'Heat ' + p + ' percent, ' + word.toLowerCase() };
  }

  /* Semantic toast family. priority: 3 urgent (police/robbery),
     2 important (money/afford/bad), 1 normal, 0 low (area/info).
     windowMs: coalesce window for the family. rank: police only. */
  function classifyFamily(text, cls) {
    var t = stripHtml(text);
    var c = String(cls || '');
    var base = { family: 'generic', key: '', priority: 1, amount: null,
      rank: 0, latestWins: false, never: false, windowMs: 3500, text: t };
    if (/\b(pin|anpr|say)\b/.test(c)) { base.never = true; base.family = 'never'; return base; }
    var m;
    if (/^(🚨\s*)?(PULL OVER|police|officer|pursuit|chase|arrest|busted|ANPR|heat maxed|maximum response|they'?re coming)/i.test(t) ||
        /\b(pull over|pursuit|arrest in progress|police are|officers? (are|on you))\b/i.test(t)) {
      base.family = 'police'; base.priority = 3; base.windowMs = 4000;
      base.rank = /arrest|busted/i.test(t) ? 4
        : /pursuit|chase|coming for you|maximum response/i.test(t) ? 3
        : /pull over/i.test(t) ? 2 : 1;
      base.key = 'police';
      return base;
    }
    if (/^ROBBED\b/i.test(t) || /\brobbed\b/i.test(t)) {
      base.family = 'money-out'; base.priority = 3; base.windowMs = 4000;
      m = t.match(/£\s*([\d,]+)/);
      base.amount = m ? -parseInt(m[1].replace(/,/g, ''), 10) : null;
      base.key = 'money-out';
      return base;
    }
    if (/not enough|need £|costs £|can'?t afford|no room/i.test(t)) {
      base.family = 'afford'; base.priority = 2; base.windowMs = 4000;
      m = t.match(/£\s*([\d,]+)/);
      base.amount = m ? parseInt(m[1].replace(/,/g, ''), 10) : null;
      base.key = 'afford';
      return base;
    }
    m = t.match(/([+−-])\s*£\s*([\d,]+)/);
    if (m || /\b(sold|earned|payout|paid|fine)\b.*£/i.test(t)) {
      var amt = m ? parseInt(m[2].replace(/,/g, ''), 10)
        : parseInt((t.match(/£\s*([\d,]+)/) || [0, '0'])[1].replace(/,/g, ''), 10);
      var neg = m ? (m[1] !== '+') : /\b(paid|fine)\b/i.test(t);
      base.family = neg ? 'money-out' : 'money-in';
      base.priority = 2; base.windowMs = 4000;
      base.amount = neg ? -amt : amt;
      base.key = base.family;
      return base;
    }
    m = t.match(/\bRep\s*([+−-])\s*(\d+)/i);
    if (m) {
      base.family = 'rep'; base.priority = 1; base.windowMs = 4000;
      base.amount = (m[1] === '+' ? 1 : -1) * parseInt(m[2], 10);
      base.key = 'rep';
      return base;
    }
    if (/^(weapon|changed):/i.test(t)) {
      base.family = 'weapon'; base.latestWins = true; base.windowMs = 3000;
      base.key = 'weapon';
      return base;
    }
    if (/^(back in the car|on foot|get out|in the car)\b/i.test(t)) {
      base.family = 'mode'; base.latestWins = true; base.windowMs = 2500;
      base.key = 'mode';
      return base;
    }
    m = t.match(/^Entering\s+(.+?)(?:\s+turf)?$/i);
    if (m || c === 'area') {
      base.family = 'area'; base.priority = 0; base.windowMs = 9000;
      base.key = 'area:' + (m ? m[1].toLowerCase() : t.toLowerCase());
      return base;
    }
    if (c === 'bad') base.priority = 2;
    if (c === 'good') base.priority = 1;
    /* Generic numeric template: "... 12s" and "... 9s" are one story. */
    var tpl = t.replace(/[\d,]+/g, '#');
    base.key = 'tpl:' + tpl.toLowerCase();
    if (t.length > 70) base.never = true;
    return base;
  }

  /* Reading time: extend only, by word count, capped. Urgent floor
     matches wave 1 so the two layers never fight. */
  function readingMs(text, ms, priority) {
    var words = stripHtml(text).split(/\s+/).filter(Boolean).length;
    var want = clamp(1400 + words * 320, 2600, 7000);
    if (priority >= 3) want = Math.max(want, 4500);
    if (!ms) return ms;
    return Math.max(ms, want);
  }

  /* Pure coalesce decision over a small record map. The DOM wrap
     owns elements; this owns counts/totals/ranks so it is testable. */
  function makeCoalescer() {
    var rec = {};
    return {
      offer: function (info, now) {
        if (!info || info.never || !info.key)
          return { action: 'show', count: 1, total: info ? info.amount : null };
        var r = rec[info.key];
        if (r && now - r.last <= info.windowMs) {
          if (info.family === 'police') {
            if (info.rank > r.rank) {
              r.rank = info.rank; r.last = now; r.count = 1;
              return { action: 'supersede', count: 1, total: null };
            }
            if (info.rank < r.rank)
              return { action: 'shed', count: r.count, total: null };
          }
          r.count++; r.last = now;
          if (info.amount !== null && r.total !== null &&
              (info.family === 'money-in' || info.family === 'money-out' ||
               info.family === 'rep'))
            r.total += info.amount;
          else if (info.amount !== null) r.total = info.amount;
          return { action: 'coalesce', count: r.count, total: r.total };
        }
        rec[info.key] = { count: 1, last: now, rank: info.rank || 0,
          total: info.amount };
        return { action: 'show', count: 1, total: info.amount };
      },
      reset: function () { rec = {}; }
    };
  }

  function shouldShed(priority, feedCount, hasUrgent) {
    return feedCount >= FEED_CAP && priority <= 1 && !!hasUrgent;
  }

  /* ---------- positional audio balance (pure) ---------- */
  var CLASS_CEIL = { ui: 0.5, dialogue: 1, siren: 0.9, combat: 0.85,
    vehicle: 0.8, ambience: 0.45, music: 0.7, pickup: 0.8, world: 0.75 };
  function classOf(name) {
    var n = String(name || '').toLowerCase();
    if (/^(good|bad|objective|checkpoint|ring|click|ui|menu|confirm|deny)/.test(n)) return 'ui';
    if (/siren|two_tone|police/.test(n)) return 'siren';
    if (/hit|bat|knife|strike|grab|guard|parry|block|dodge/.test(n)) return 'combat';
    if (/engine|skid|crash|horn|door|handbrake|ignition|gear|kerb/.test(n)) return 'vehicle';
    if (/bird|chatter|murmur|rain|wind|passing_car|ambience|ring_road/.test(n)) return 'ambience';
    if (/radio|music|station/.test(n)) return 'music';
    if (/cash|coin|pickup|collect|buy|sell/.test(n)) return 'pickup';
    if (/voice|bark|shout|talk|parley/.test(n)) return 'dialogue';
    return 'world';
  }

  /* Screen pan default (camera south of focus, looking north):
     pan from dx alone; rear = source south of listener (bottom of
     screen / behind camera). Heading mode reproduces shipped
     nr62Space pan for owners that want it. Distance curve matches
     shipped (1-d/450)^1.65 so balance numbers compose with it. */
  function balanceFor(name, x, z, listener, opts) {
    opts = opts || {};
    var cls = opts.cls || classOf(name);
    var ceil = CLASS_CEIL[cls] != null ? CLASS_CEIL[cls] : 0.75;
    var L = listener || { x: 0, z: 0, h: 0 };
    var hasPos = Number.isFinite(x) && Number.isFinite(z) &&
      Number.isFinite(L.x) && Number.isFinite(L.z);
    if (!hasPos || cls === 'ui') {
      return { name: String(name || ''), cls: cls, ceil: ceil, gain: ceil,
        pan: 0, left: Math.SQRT1_2, right: Math.SQRT1_2, distance: 0,
        side: 'centre', rear: false, lowpassHz: 16000, screenPan: true };
    }
    var dx = x - L.x, dz = z - L.z;
    var d = Math.hypot(dx, dz);
    var screen = opts.screenPan !== false && L.screenPan !== false;
    var pan, rear;
    if (screen) {
      pan = clamp(dx / 100, -0.85, 0.85);
      rear = dz > 18;
    } else {
      var h = Number.isFinite(L.h) ? L.h : 0;
      pan = clamp((dx * Math.cos(h) + dz * Math.sin(h)) / 100, -0.85, 0.85);
      rear = (dx * Math.sin(h) - dz * Math.cos(h)) < -18;
    }
    var gain = Math.pow(Math.max(0, 1 - d / 450), 1.65) * ceil;
    if (rear) gain *= 0.78;
    var ang = (pan + 1) * Math.PI / 4;
    return { name: String(name || ''), cls: cls, ceil: ceil,
      gain: Math.round(gain * 1000) / 1000,
      pan: Math.round(pan * 1000) / 1000,
      left: Math.round(Math.cos(ang) * 1000) / 1000,
      right: Math.round(Math.sin(ang) * 1000) / 1000,
      distance: Math.round(d),
      side: pan < -0.12 ? 'left' : (pan > 0.12 ? 'right' : 'centre'),
      rear: rear, lowpassHz: rear ? 5200 : (d > 220 ? 8000 : 16000),
      screenPan: screen };
  }

  /* Ref shaped for shipped nr62Space(x,z,ref): h=0 makes its pan
     formula (dx*cos h + dz*sin h)/100 equal screen pan dx/100. */
  function listenerRef(listener, screenPan) {
    var L = listener || {};
    return { x: Number.isFinite(L.x) ? L.x : 0,
      z: Number.isFinite(L.z) ? L.z : 0,
      h: screenPan === false ? (Number.isFinite(L.h) ? L.h : 0) : 0 };
  }

  /* ---------- CSS ---------- */
  var CSS = [
    /* retired stay retired; RUN/ENTER untouched */
    '#h24PhoneBtn,#nr30DrivePhone,#h24GetInBtn,#nr30ModeBtn{display:none!important}',
    /* HUD clarity: words back on cash/rep, tabular numerals */
    '#cashPill .k,#repPill .k{font-size:10.5px!important;letter-spacing:.12em}',
    '#cashPill .k::before,#repPill .k::before{font-size:12px!important}',
    '#repPill::after{content:none!important}',
    '#hCash,#hRep,#hClock,#spdVal,#h24HeatState{font-variant-numeric:tabular-nums}',
    '#hud .pill .v{text-shadow:0 1px 2px rgba(0,0,0,.7)}',
    '#h24LocName{text-shadow:0 1px 3px rgba(0,0,0,.85)}',
    '#h24LocSub{font-size:12px!important;color:#c7d2dd!important}',
    '#sideFeed .feedItem{font-size:max(12.5px,calc(12.5px * var(--hudF,1)));text-shadow:0 1px 2px rgba(0,0,0,.65)}',
    '#sideFeed .feedItem .nrmd2-agg{font-weight:700;color:var(--gold,#e8b33a);white-space:nowrap}',
    '#sideFeed .feedItem.nrmd2-superseded{opacity:.45}',
    /* objective meta chips */
    '#h24ObjLine{font-size:max(13px,calc(13px * var(--hudF,1)))!important;line-height:1.4!important;overflow-wrap:break-word}',
    '#nrMd2ObjMeta{display:flex;gap:5px;flex-wrap:wrap;margin:0 10px 7px 18px;pointer-events:none;min-height:0}',
    '#nrMd2ObjMeta:empty{display:none}',
    'body.tasks-collapsed #nrMd2ObjMeta{display:none}',
    '#nrMd2ObjMeta .md2chip{font-family:"Barlow Condensed",sans-serif;font-size:12px;font-weight:700;letter-spacing:.08em;padding:1px 8px;border-radius:999px;border:1px solid rgba(232,179,58,.55);color:#f2ead2;background:rgba(10,12,15,.72);font-variant-numeric:tabular-nums}',
    '#nrMd2ObjMeta .md2chip.warn{border-color:rgba(244,162,89,.8);color:#ffd9ae}',
    '#nrMd2ObjMeta .md2chip.urgent{border-color:rgba(229,72,77,.9);color:#ffb3b8;background:rgba(46,10,12,.85)}',
    /* wanted/heat readability */
    '#h24Heat{opacity:.94!important}',
    '#h24Heat .hh-k{font-size:11.5px!important;color:#c7d2dd!important}',
    '#h24Heat .hh-s{font-size:13.5px!important}',
    '#nrMd2HeatNum{font-family:"Barlow Condensed",sans-serif;font-size:13px;font-weight:700;color:#f2ead2;font-variant-numeric:tabular-nums;margin-left:auto}',
    '#h24HeatBarO{height:8px!important;position:relative}',
    '#h24HeatBarO::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(20% - 2px),rgba(7,11,15,.85) calc(20% - 2px),rgba(7,11,15,.85) 20%)}',
    '#h24Heat[data-md2-level="3"]{border-color:rgba(244,162,89,.65)!important}',
    '#h24Heat[data-md2-level="4"],#h24Heat[data-md2-level="5"]{border-color:rgba(229,72,77,.8)!important;background:rgba(46,10,12,.82)!important}',
    '#h24Heat[data-md2-level="4"] .hh-s,#h24Heat[data-md2-level="5"] .hh-s{color:#ffb3b8!important}',
    /* HP/ST numeric */
    '#hpDock .md2num{font-family:"Barlow Condensed",sans-serif;font-size:12px;font-weight:700;color:#fff;font-variant-numeric:tabular-nums;min-width:38px;text-align:right}',
    '#hpDock.lowhp .md2num{color:#ffb3b8}',
    /* 44px audit fixes (wave-1 gaps) */
    '#nkClose{width:44px!important;height:44px!important;top:4px!important;right:6px!important}',
    '.nk-callbtn{min-height:44px;min-width:64px}',
    '.nk-pad button{position:relative}',
    '.nk-pad button::after{content:"";position:absolute;inset:-5px 0}',
    '#bigMain .mi{min-height:44px;display:flex!important;align-items:center;padding:3px 6px!important}',
    '.volRow input[type=range]{height:44px!important}',
    '#pauseScreen .panel .btn{min-height:44px}',
    '#fightBtns #shopBtn{min-height:44px}',
    '.screen summary,#pauseScreen summary{min-height:44px;display:flex;align-items:center;cursor:pointer}',
    '#nokiaBig{max-height:calc(100% - var(--sat,0px) - var(--sab,0px) - 12px);overflow-y:auto;overscroll-behavior:contain}',
    /* safe-area audit fixes */
    '#startBtn{bottom:calc(16px + var(--sab,0px))!important;width:min(580px,calc(100% - var(--sal,0px) - var(--sar,0px) - 24px))!important}',
    '#callCard{bottom:calc(108px + var(--sab,0px))!important;width:min(430px,calc(100% - var(--sal,0px) - var(--sar,0px) - 16px))!important}',
    '#jobCard,#debtCard{bottom:calc(108px + var(--sab,0px))!important;width:min(430px,calc(100% - var(--sal,0px) - var(--sar,0px) - 16px))!important}',
    '#toast{max-width:calc(100% - var(--sal,0px) - var(--sar,0px) - 24px)!important}',
    '#sideFeed{max-width:calc(100% - var(--sal,0px) - var(--sar,0px) - 16px)}',
    'html:not(.dale-rot) #nrMd2ObjMeta{max-width:calc(100vw - 44px)}',
    '@media (orientation:landscape) and (max-height:540px){#nrMd2ObjMeta .md2chip{font-size:11px;padding:0 7px}#h24Heat .hh-s{font-size:12.5px!important}}',
    '@media (max-width:540px){html.dale-rot #nrMd2ObjMeta .md2chip{font-size:11px;padding:0 7px}html.dale-rot #h24Heat .hh-s{font-size:12.5px!important}}',
    /* reduced motion: blanket beyond #hud, static emphasis instead */
    '@media (prefers-reduced-motion:reduce){#root *,#root *::before,#root *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}' +
      '#h24Heat.hot,#hpDock.lowhp .hpRow:first-child{outline:2px solid rgba(229,72,77,.8);outline-offset:1px}' +
      '#callBanner.on,#callCard.on{outline:2px solid var(--gold,#e8b33a);outline-offset:2px}}',
    'body.nr-access-reduced #root *,body.nr-access-reduced #root *::before,body.nr-access-reduced #root *::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}',
    'body.nr-access-reduced #h24Heat.hot,body.nr-access-reduced #hpDock.lowhp .hpRow:first-child{outline:2px solid rgba(229,72,77,.8);outline-offset:1px}'
  ].join('\n');

  /* ---------- state ---------- */
  var E = { installed: false, ticks: 0, errors: 0,
    meta: objectiveMeta(''), heat: heatReadout('QUIET', 0),
    shown: 0, coalesced: 0, shed: 0, superseded: 0, evictedLow: 0,
    plays: 0, lastBalance: null, screenPan: true,
    wrapped: { feedPush: false } };
  var orig = { feedPush: null };
  var wrap = { feedPush: null };
  var coalescer = makeCoalescer();
  var elByKey = {};
  var balanceListeners = [];
  var balanceTargets = [];
  var styleEl = null, metaEl = null, heatNumEl = null;
  var pollTimer = null;
  var lastMetaKey = '', lastHeatAria = '', lastHp = '', lastSt = '';

  function err() { E.errors++; }
  function $(id) {
    try { return hasDoc ? document.getElementById(id) : null; }
    catch (e) { return null; }
  }
  function visible(el) {
    if (!el) return false;
    try {
      var s = (typeof getComputedStyle === 'function')
        ? getComputedStyle(el) : el.style;
      return !!s && s.display !== 'none' && s.visibility !== 'hidden';
    } catch (e) { return false; }
  }
  function reducedMotion() {
    try {
      return !!(typeof matchMedia === 'function' &&
        matchMedia('(prefers-reduced-motion: reduce)').matches) ||
        !!(hasDoc && document.body.classList &&
          document.body.classList.contains('nr-access-reduced'));
    } catch (e) { return false; }
  }

  /* ---------- HUD poll (objective chips / heat / HP numeric) ---------- */
  function ensureMeta() {
    if (metaEl && metaEl.parentNode) return metaEl;
    var line = $('h24ObjLine');
    if (!line || !line.parentNode) return null;
    metaEl = document.createElement('div');
    metaEl.id = 'nrMd2ObjMeta';
    metaEl.setAttribute('aria-hidden', 'true');
    var hint = $('nrMdObjHint');
    if (hint && hint.parentNode === line.parentNode)
      line.parentNode.insertBefore(metaEl, hint);
    else if (line.nextSibling)
      line.parentNode.insertBefore(metaEl, line.nextSibling);
    else line.parentNode.appendChild(metaEl);
    return metaEl;
  }

  function pollObjective() {
    var line = $('h24ObjLine') || $('objLine');
    if (!line) return;
    var meta = objectiveMeta(line.textContent || '');
    E.meta = meta;
    var key = meta.chips.join('|') + '|' + meta.urgency;
    if (key === lastMetaKey) return;
    lastMetaKey = key;
    var box = ensureMeta();
    if (!box) return;
    box.textContent = '';
    meta.chips.forEach(function (chip, i) {
      var s = document.createElement('span');
      s.className = 'md2chip' +
        (i > 0 && meta.urgency === 'urgent' ? ' urgent'
          : i > 0 && meta.urgency === 'warn' ? ' warn' : '');
      s.textContent = chip;
      box.appendChild(s);
    });
  }

  function pollHeat() {
    var hw = $('h24Heat'), hs = $('h24HeatState'), hb = $('h24HeatBar');
    if (!hw || !hs) return;
    var pct = hb ? parseFloat(hb.style && hb.style.width) : NaN;
    if (isNaN(pct)) {
      try {
        if (typeof S !== 'undefined' && S) pct = S.heat || 0;
      } catch (e) { pct = 0; }
    }
    var read = heatReadout(hs.textContent || '', pct || 0);
    E.heat = read;
    if (!heatNumEl || !heatNumEl.parentNode) {
      var top = hw.querySelector ? hw.querySelector('.hh-top') : null;
      if (top) {
        heatNumEl = document.createElement('span');
        heatNumEl.id = 'nrMd2HeatNum';
        heatNumEl.setAttribute('aria-hidden', 'true');
        top.appendChild(heatNumEl);
      }
    }
    var txt = read.pct + '% ' + read.segments;
    if (heatNumEl && heatNumEl.textContent !== txt)
      heatNumEl.textContent = txt;
    var lvl = String(read.level);
    if (hw.getAttribute('data-md2-level') !== lvl)
      hw.setAttribute('data-md2-level', lvl);
    if (read.aria !== lastHeatAria) {
      lastHeatAria = read.aria;
      hw.setAttribute('role', 'status');
      hw.setAttribute('aria-label', read.aria);
    }
  }

  function pollBars() {
    var pairs = [['hpFill', 'lastHp'], ['stamFill', 'lastSt']];
    pairs.forEach(function (pair) {
      var fill = $(pair[0]);
      if (!fill || !fill.parentNode || !fill.parentNode.parentNode) return;
      var pct = parseFloat(fill.style && fill.style.width);
      if (isNaN(pct)) return;
      pct = clamp(Math.round(pct), 0, 100);
      var row = fill.parentNode.parentNode;
      var num = row.querySelector ? row.querySelector('.md2num') : null;
      if (!num) {
        num = document.createElement('span');
        num.className = 'md2num';
        num.setAttribute('aria-hidden', 'true');
        row.appendChild(num);
      }
      var txt = pct + '%';
      if (num.textContent !== txt) num.textContent = txt;
      if (pair[0] === 'hpFill') lastHp = txt; else lastSt = txt;
    });
  }

  function poll() {
    if (!E.installed) return state();
    if (hasDoc && document.hidden) return state();
    E.ticks++;
    try { pollObjective(); } catch (e) { err(); }
    try { pollHeat(); } catch (e) { err(); }
    try { pollBars(); } catch (e) { err(); }
    return state();
  }

  /* ---------- toast coalesce depth (outermost feedPush wrap) ---------- */
  function feedItems() {
    var feed = $('sideFeed');
    if (!feed || !feed.children) return [];
    var out = [];
    for (var i = 0; i < feed.children.length; i++) {
      var c = feed.children[i];
      if (c.classList && c.classList.contains('feedItem') &&
          !c.classList.contains('pin') && !c.classList.contains('out'))
        out.push(c);
    }
    return out;
  }
  function aggSuffix(info, offer) {
    if (info.family === 'money-in' || info.family === 'money-out') {
      var tot = offer.total;
      if (tot === null || tot === undefined) return ' ×' + offer.count;
      return ' · total ' + (tot < 0 ? '−£' + Math.abs(tot) : '+£' + tot) +
        ' ×' + offer.count;
    }
    if (info.family === 'rep' && offer.total !== null)
      return ' · Rep ' + (offer.total < 0 ? '−' : '+') +
        Math.abs(offer.total) + ' ×' + offer.count;
    if (info.family === 'afford' && offer.total !== null)
      return ' · latest £' + offer.total + ' ×' + offer.count;
    return ' ×' + offer.count;
  }
  function setAgg(el, info, offer) {
    try {
      var agg = el.querySelector ? el.querySelector('.nrmd2-agg') : null;
      if (!agg) {
        agg = document.createElement('span');
        agg.className = 'nrmd2-agg';
        el.appendChild(agg);
      }
      agg.textContent = aggSuffix(info, offer);
    } catch (e) { err(); }
  }

  function installWrap() {
    try {
      if (typeof feedPush !== 'function') return;
      orig.feedPush = feedPush;
      wrap.feedPush = function (text, cls, ms, isHTML) {
        var info = classifyFamily(text, cls);
        var offer = coalescer.offer(info, nowMs());
        if (offer.action === 'shed') { E.shed++; return null; }
        if (offer.action === 'coalesce' && hasDoc) {
          var existing = elByKey[info.key];
          if (existing && existing.parentNode &&
              !(existing.classList &&
                existing.classList.contains('out'))) {
            if (info.latestWins) existing.textContent = info.text;
            setAgg(existing, info, offer);
            E.coalesced++;
            return existing;
          }
          /* element already timed out: fall through and show fresh */
        }
        if (hasDoc && !info.never) {
          var items = feedItems();
          var hasUrgent = items.some(function (el) {
            return el.getAttribute &&
              el.getAttribute('data-md2-priority') === '3';
          });
          if (shouldShed(info.priority, items.length, hasUrgent)) {
            E.shed++;
            return null;
          }
          if (info.priority >= 3 && items.length >= FEED_CAP) {
            for (var i = 0; i < items.length; i++) {
              var p = items[i].getAttribute &&
                items[i].getAttribute('data-md2-priority');
              if (p === '0' || p === '1') {
                if (items[i].parentNode)
                  items[i].parentNode.removeChild(items[i]);
                E.evictedLow++;
                break;
              }
            }
          }
        }
        var useMs = info.never ? ms : readingMs(text, ms, info.priority);
        var el = orig.feedPush.call(this, text, cls, useMs, isHTML);
        E.shown++;
        try {
          if (el && el.setAttribute) {
            el.setAttribute('data-md2-priority', String(info.priority));
            el.setAttribute('data-md2-family', info.family);
            if (!info.never && info.key) elByKey[info.key] = el;
            if (offer.action === 'supersede') {
              E.superseded++;
              feedItems().forEach(function (other) {
                if (other !== el && other.getAttribute &&
                    other.getAttribute('data-md2-family') === 'police' &&
                    other.classList)
                  other.classList.add('nrmd2-superseded');
              });
            }
          }
        } catch (e) { err(); }
        return el;
      };
      feedPush = wrap.feedPush;
      E.wrapped.feedPush = true;
    } catch (e) { err(); }
  }

  /* ---------- positional balance hooks ---------- */
  function currentListener() {
    var L = { x: 0, z: 0, h: 0, screenPan: E.screenPan };
    try {
      if (typeof footMode !== 'undefined' && footMode) {
        L.x = footMode.x; L.z = footMode.z; L.h = footMode.h || 0;
      } else if (typeof player !== 'undefined' && player) {
        L.x = player.x; L.z = player.z; L.h = player.h || 0;
      }
    } catch (e) { /* bare mode */ }
    return L;
  }
  function playAt(name, x, z, power) {
    var bal = balanceFor(name, x, z, currentListener(),
      { screenPan: E.screenPan });
    E.plays++;
    E.lastBalance = bal;
    balanceListeners.slice().forEach(function (fn) {
      try { fn(bal); } catch (e) { err(); }
    });
    balanceTargets.slice().forEach(function (fn) {
      try { fn(bal); } catch (e) { err(); }
    });
    if ((bal.cls === 'siren' || bal.cls === 'dialogue') &&
        root.__NRUiAudio && root.__NRUiAudio.duck) {
      try {
        root.__NRUiAudio.duck(bal.cls === 'siren' ? 0.5 : 0.45,
          1200, 'md2-' + bal.cls);
      } catch (e) { err(); }
    }
    var p = clamp((Number(power) || 1) * bal.ceil, 0.1, 1.3);
    try {
      if (typeof nr62Effect === 'function') {
        nr62Effect(name, x, z, p);
        return bal;
      }
    } catch (e) { err(); }
    try {
      if (typeof sfx === 'function') sfx(name);
    } catch (e) { err(); }
    return bal;
  }

  function install() {
    if (!enabled || E.installed) return false;
    E.installed = true;
    if (hasDoc) {
      try {
        styleEl = document.createElement('style');
        styleEl.id = 'nrMd2UiCss';
        styleEl.textContent = CSS;
        (document.head || document.body).appendChild(styleEl);
      } catch (e) { err(); }
      pollTimer = setInterval(poll, 500);
    }
    installWrap();
    try { poll(); } catch (e) { err(); }
    return true;
  }

  function off() {
    try {
      if (wrap.feedPush && typeof feedPush === 'function' &&
          feedPush === wrap.feedPush) feedPush = orig.feedPush;
    } catch (e) { err(); }
    E.wrapped.feedPush = false;
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    [styleEl, metaEl, heatNumEl].forEach(function (el) {
      try {
        if (el && el.parentNode) el.parentNode.removeChild(el);
      } catch (e) { err(); }
    });
    styleEl = null; metaEl = null; heatNumEl = null;
    lastMetaKey = ''; lastHeatAria = '';
    coalescer.reset();
    elByKey = {};
    E.installed = false;
    return state();
  }

  function state() {
    var retired = null, runBtn = null, enterSign = null;
    if (hasDoc) {
      retired = ['h24PhoneBtn', 'nr30DrivePhone', 'h24GetInBtn', 'nr30ModeBtn']
        .filter(function (id) { return visible($(id)); }).length;
      runBtn = !!$('nrRunBtn');
      enterSign = !!$('nrEnterSign2');
    }
    return {
      version: VERSION, enabled: enabled, installed: E.installed,
      ticks: E.ticks, errors: E.errors,
      objective: E.meta, heat: E.heat,
      shown: E.shown, coalesced: E.coalesced, shed: E.shed,
      superseded: E.superseded, evictedLow: E.evictedLow,
      plays: E.plays, lastBalance: E.lastBalance,
      screenPan: E.screenPan, reducedMotion: reducedMotion(),
      wrapped: { feedPush: E.wrapped.feedPush },
      retiredButtonsVisible: retired,
      runButtonPresent: runBtn, enterSignPresent: enterSign
    };
  }

  /* ---------- self test (pure core) ---------- */
  function selfTest() {
    var checks = [];
    function check(name, ok, detail) {
      checks.push({ name: name, ok: !!ok, detail: String(detail || '') });
    }
    var drop = objectiveMeta('📍 DROP: Crack ×3 → Milkstone Rd, Deeplish · 42s · £120');
    check('meta drop chips', drop.kind === 'drop' && drop.seconds === 42 &&
      drop.payout === 120 && drop.chips.length === 3, drop.chips.join('|'));
    check('meta urgent', objectiveMeta('DROP: x · 9s · £80').urgency === 'urgent');
    check('meta warn', objectiveMeta('JOB: Courier · 22s').urgency === 'warn');
    check('meta free no chips',
      objectiveMeta('Wait for the Line to ring…').chips.length === 0);
    var hot = heatReadout('PURSUIT', 62);
    check('heat pursuit level', hot.level >= 4 && hot.segments.length === 5,
      hot.level + ' ' + hot.segments);
    check('heat quiet', heatReadout('QUIET', 0).level === 0);
    check('heat aria bucket', /62 percent/.test(hot.aria), hot.aria);
    check('family money-in', classifyFamily('Sold the lot +£240').family === 'money-in');
    check('family afford', classifyFamily('Need £320').family === 'afford');
    check('family police rank',
      classifyFamily('🚨 PULL OVER — stop the car').rank === 2 &&
      classifyFamily('Police pursuit — they are coming for you').rank === 3);
    check('family say never', classifyFamily('Nice one lad', 'say').never === true);
    check('family anpr never', classifyFamily('ANPR hit', 'anpr').never === true);
    check('family weapon latest', classifyFamily('Weapon: Bat').latestWins === true);
    var c = makeCoalescer();
    var a = classifyFamily('Sold +£100'), b = classifyFamily('Sold +£140');
    check('coalesce money first', c.offer(a, 1000).action === 'show');
    var o2 = c.offer(b, 2000);
    check('coalesce money total', o2.action === 'coalesce' && o2.total === 240,
      JSON.stringify(o2));
    check('coalesce expiry', c.offer(a, 9000).action === 'show');
    var c2 = makeCoalescer();
    c2.offer(classifyFamily('PULL OVER'), 1000);
    check('police escalation supersedes',
      c2.offer(classifyFamily('Police pursuit'), 1500).action === 'supersede');
    check('police stale shed',
      c2.offer(classifyFamily('Police interest'), 1800).action === 'shed');
    check('reading extends long',
      readingMs('one two three four five six seven eight nine ten', 3400, 1) > 3400);
    check('reading never shortens', readingMs('hi', 6000, 1) === 6000);
    check('shed low when full+urgent', shouldShed(0, 5, true) === true &&
      shouldShed(3, 5, true) === false && shouldShed(0, 3, true) === false);
    var L = { x: 0, z: 0, h: Math.PI };
    var right = balanceFor('hit', 80, 0, L);
    check('screen pan ignores heading', right.side === 'right' && right.pan > 0.5,
      JSON.stringify(right));
    var rear = balanceFor('hit', 0, 80, L);
    var front = balanceFor('hit', 0, -80, L);
    check('rear dips+muffles', rear.rear && rear.gain < front.gain &&
      rear.lowpassHz < front.lowpassHz, rear.gain + '<' + front.gain);
    check('ui centred ceiling', balanceFor('good', 500, 500, L).pan === 0);
    check('far gain near zero', balanceFor('hit', 449, 0, L).gain < 0.01);
    check('equal power', Math.abs(
      Math.pow(right.left, 2) + Math.pow(right.right, 2) - 1) < 0.01);
    check('listenerRef screen h=0', listenerRef(L, true).h === 0 &&
      listenerRef(L, false).h === Math.PI);
    check('class siren', classOf('siren') === 'siren' &&
      classOf('passing_car') === 'ambience');
    var pass = checks.filter(function (x) { return x.ok; }).length;
    return { pass: pass, total: checks.length, checks: checks };
  }

  var api = {
    version: VERSION,
    state: state,
    objectiveMeta: objectiveMeta,
    heatReadout: heatReadout,
    classifyFamily: classifyFamily,
    readingMs: readingMs,
    balanceFor: balanceFor,
    listenerRef: listenerRef,
    classOf: classOf,
    playAt: playAt,
    onBalance: function (fn) {
      if (typeof fn === 'function') balanceListeners.push(fn);
    },
    registerBalanceTarget: function (fn) {
      if (typeof fn === 'function') balanceTargets.push(fn);
    },
    setScreenPan: function (on) { E.screenPan = on !== false; return E.screenPan; },
    reducedMotion: reducedMotion,
    motionScale: function () { return reducedMotion() ? 0.25 : 1; },
    poll: poll,
    selfTest: selfTest,
    off: off
  };
  root.__NRMd2Ui = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  install();
})();

