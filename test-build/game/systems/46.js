/*NR-MD4-ui-audio*/
/* =====================================================================
   NORTHERN REIGN — MASTER WAVE 4 / UI-AUDIO-ACCESSIBILITY depth layer
   (master-wave4/ui-audio/module.js, test-only, additive)
   ---------------------------------------------------------------------
   Already in base c1ec7ce8 and NOT redone here:
   - Wave 1 (__NRUiAudio): objective kind colour + hint chip, identical
     toast coalescing, UI-cue variation, duck HOOKS (onDuck /
     registerDuckTarget / duck), positional hits, RUN/ENTER lane,
     most 44px floors, contrast + reduced-motion classes.
   - Wave 2 (__NRMd2Ui): cash/rep words, HP/ST %, objective meta chips
     (kind/timer/payout), heat % + segments + aria bucket, meaning
     coalescing (money/rep/afford/weapon/police/area/template),
     feed-full shed, screen-pan balanceFor + class ceilings + playAt,
     Nokia/LCD/slider/pause 44px, card safe-area, #root reduced-motion.
   - Wave 3 Edit HUD: 52px+ editable clusters, RUN/ENTER lane solver.

   Gaps this layer closes (audited in c1ec7ce8):
   1. OBJECTIVE NAV READABILITY. Meta chips say kind/timer/payout but
      never how far / which way. #nrMd4Nav chip (pointer-events:none,
      aria-hidden) shows distance + 8-wind bearing + arrow when a
      target is registered via setObjectiveTarget(x,z,label), else a
      distance parsed from the objective line itself if it carries
      one. Objective words are never written. Urgency transitions
      (none->warn->urgent) are announced once via a polite live
      region; no per-second SR spam.
   2. WANTED TREND. Heat %/segments exist; direction does not. The
      shipped bar width is sampled on the poll (never written) and a
      trend word (rising/falling, arrow + text, colour-blind safe)
      sits beside the state word. Level rises announce politely.
      No Heat value, search timer or police behaviour is touched.
   3. TOAST BURST GOVERNOR (outermost feedPush wrap, after wave 2).
      Wave 2 coalesces by meaning but a burst of distinct low-value
      toasts still floods the 5-slot feed and evicts useful ones.
      Low-priority arrivals beyond 3 new in 2 s queue (max 4, 6 s
      expiry) and drain one per poll when the window clears; queued
      items with the same digit-stripped template coalesce to the
      latest with a xN suffix. Urgent/police/money/rep/dialogue/
      ANPR/pinned are never queued. Queued calls return null
      (counted); expired queue items are counted, never shown late.
   4. DUCK ARBITRATION. Wave-1 duck hooks fire into the void: no
      duck target is registered anywhere in the base and overlapping
      duck() calls have no priority/envelope discipline. This bus
      arbitrates requests by priority, computes an attack/release
      envelope gain, forwards to __NRUiAudio.duck only when the
      effective level actually changes, notifies registerDuckTarget
      subscribers on gain change, and applies the envelope to this
      layer's own playAt power for music/ambience/world classes.
      No shipped gain node is grabbed (owners rewrite them).
      Police/urgent toasts and objective-urgent transitions request
      a duck automatically.
   5. POSITIONAL BALANCE DEPTH. playAt delegates pan/gain to wave-2
      balanceFor when present (screen pan, ceilings, rear muffle),
      then adds: occlusion (0..1 -> gain dip + lowpass ceiling),
      mono-speaker fold-down (pan compressed, centre gain kept),
      and a per-class voice budget (siren 2, dialogue 2, combat 6,
      vehicle/pickup/ui 4, world 6, ambience 3, music 1 concurrent)
      so a pile-up sheds low classes instead of clipping. Shed
      plays return the balance with shed:true and make no sound.
   6. 44PX / SAFE-AREA / MOTION / FOCUS audit leftovers: race action
      buttons are 36px (40px columns <=520px), race feed/timing text
      floors at 8-10px, turn chip 10px, WORLD MAP + map-modal buttons
      ~28-32px, social chips ~38px, race item/handbrake height is a
      variable that can sit under 44px. All floored at 44px / 12px
      text with safe-area caps. :focus-visible outlines and a
      forced-colors block are new (keyboard / Windows HC users had
      neither). Reduced-motion extended to race overlay + feed.
   7. RETIRED + RACE-MENU-ONLY GUARDS. PHONE / GET IN / BUY BAT
      (#shopBtn, the Buy Bat button; the Clothes Shop button has no
      id and is untouched) / WALK stay hidden. Race stays menu-only:
      race-labelled pills outside the race overlay and menus (e.g.
      the in-world "Challenge X to a race" chip) are hidden in
      normal play and counted in state(). No button is created.
      RUN + small ENTER are never hidden/moved/resized; reported.

   INTEGRATION: splice as its own <script type="text/nr-deferred"> AFTER the wave-2 UI script
   (__NRMd2Ui, ends ~L134355 in c1ec7ce8) so this feedPush wrap is
   outermost. feedPush/player/footMode/nr62Effect are globals; every
   read is typeof/try guarded, bare Node load is inert-but-readable.
   No index.html edit is made by this lane; nothing is published.

   KILL SWITCH: localStorage 'dale.md4UiAudioEnabled.v1' === '0' ->
   inert (no CSS/wrap/poll; state/selfTest still readable). Runtime
   __NRMd4UiAudio.off() removes CSS/chips/live region, clears the
   poll and restores feedPush exactly where our wrap is still current.

   Census cost: +1 interval (500 ms), 0 listeners, 0 rAF, 0 geometry,
   0 save keys, 1 style element, <=3 small div/span chips + 1 live
   region. Nothing persists across reloads.
   ===================================================================== */
(function () {
  'use strict';

  var VERSION = 'md4-ui-audio-1';
  var KEY = 'dale.md4UiAudioEnabled.v1';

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
  function stripHtml(s) {
    return String(s == null ? '' : s)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ').trim();
  }

  /* ---------- objective readability (pure) ---------- */
  function objectiveRead(text) {
    var t = stripHtml(text);
    var out = { text: t, kind: 'free', seconds: null, payout: null,
      distanceM: null, urgency: 'none', bucket: '' };
    if (!t) { out.kind = 'none'; out.bucket = 'none'; return out; }
    var sm = t.match(/(\d+)\s*s\b/);
    if (sm) out.seconds = parseInt(sm[1], 10);
    var pm = t.match(/£\s*([\d,]+)/);
    if (pm) out.payout = parseInt(pm[1].replace(/,/g, ''), 10);
    var dm = t.match(/(\d+(?:\.\d+)?)\s*m\b/);
    if (dm) out.distanceM = Math.round(parseFloat(dm[1]));
    if (/RINGING/i.test(t)) out.kind = 'ringing';
    else if (/\bDROP:/i.test(t)) out.kind = 'drop';
    else if (/\bJOB:/i.test(t)) out.kind = 'job';
    else if (/PICK ?UP|COLLECT/i.test(t)) out.kind = 'pickup';
    else if (/ESCAPE|LOSE|SHAKE/i.test(t)) out.kind = 'escape';
    if (out.seconds != null) {
      out.urgency = out.seconds <= 15 ? 'urgent'
        : (out.seconds <= 30 ? 'warn' : 'none');
    }
    /* aria bucket: changes on kind/urgency/30s step only */
    out.bucket = out.kind + ':' + out.urgency + ':' +
      (out.seconds == null ? '-' : Math.ceil(out.seconds / 30));
    return out;
  }

  /* Screen bearing: camera looks north, so -z is up-screen (N),
     +x is right-screen (E). Matches wave-2 screen pan. */
  var WINDS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  var ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  function bearing(dx, dz) {
    if (!isFinite(dx) || !isFinite(dz)) return null;
    var dist = Math.hypot(dx, dz);
    if (dist < 12) return { wind: '', arrow: '●', dist: dist, here: true };
    var ang = Math.atan2(dx, -dz); /* 0 = north, clockwise */
    var idx = Math.round(ang / (Math.PI / 4)) % 8;
    if (idx < 0) idx += 8;
    return { wind: WINDS[idx], arrow: ARROWS[idx], dist: dist, here: false };
  }
  function roundDist(d) {
    if (!isFinite(d)) return null;
    if (d < 100) return Math.round(d / 5) * 5;
    if (d < 1000) return Math.round(d / 10) * 10;
    return Math.round(d / 50) * 50;
  }
  function navChip(from, to, label) {
    if (!from || !to || !isFinite(from.x) || !isFinite(to.x)) return null;
    var b = bearing(to.x - from.x, to.z - from.z);
    if (!b) return null;
    var d = roundDist(b.dist);
    var text = b.here ? '● HERE'
      : b.arrow + ' ' + d + 'm ' + b.wind;
    if (label) text += ' · ' + label;
    return { text: text, dist: d, wind: b.wind, arrow: b.arrow,
      here: b.here };
  }

  /* ---------- wanted trend (pure; restates shipped heat %) ---------- */
  function heatTrend(samples) {
    var s = (samples || []).filter(function (v) { return isFinite(v); });
    if (s.length < 3) return { trend: 'steady', delta: 0, word: '' };
    var first = s.slice(0, Math.ceil(s.length / 2));
    var last = s.slice(-Math.ceil(s.length / 2));
    function avg(a) {
      return a.reduce(function (x, y) { return x + y; }, 0) / a.length;
    }
    var delta = Math.round(avg(last) - avg(first));
    if (delta >= 3) return { trend: 'rising', delta: delta, word: '▲ rising' };
    if (delta <= -3) return { trend: 'falling', delta: delta, word: '▼ falling' };
    return { trend: 'steady', delta: delta, word: '' };
  }
  function heatLevel(stateWord, pct) {
    var w = String(stateWord || '').toUpperCase();
    var p = clamp(Number(pct) || 0, 0, 100);
    if (/PURSUIT|BUSTED|ARREST/.test(w)) return 5;
    if (/PULL|CHASE|WANTED/.test(w)) return Math.max(4, Math.ceil(p / 20));
    if (p <= 0 && /QUIET|CLEAR|NONE/.test(w)) return 0;
    return clamp(Math.ceil(p / 20), p > 0 ? 1 : 0, 5);
  }

  /* ---------- toast burst governor (pure) ---------- */
  function toastPriority(text, cls) {
    var t = stripHtml(text), c = String(cls || '');
    if (/\b(say|anpr|pin)\b/.test(c)) return 'never';
    if (/\b(urgent|bad|police|danger)\b/.test(c) ||
        /police|pursuit|pull over|robbed|busted|wasted/i.test(t)) {
      return 'urgent';
    }
    if (/[£]\s*[\d,]+|\brep\b/i.test(t) ||
        /\b(good|money|reward)\b/.test(c)) return 'medium';
    return 'low';
  }
  function templateOf(text) {
    return stripHtml(text).toLowerCase()
      .replace(/[\d,]+/g, '#').slice(0, 70);
  }
  function makeGovernor(opts) {
    var o = opts || {};
    var windowMs = o.windowMs || 2000;
    var maxNew = o.maxNew || 3;
    var maxQueue = o.maxQueue || 4;
    var expiryMs = o.expiryMs || 6000;
    var shownAt = [], queue = [];
    var stats = { shown: 0, queued: 0, drained: 0, expired: 0,
      coalesced: 0, dropped: 0 };
    function prune(now) {
      shownAt = shownAt.filter(function (t) { return now - t < windowMs; });
    }
    return {
      stats: stats,
      queueLength: function () { return queue.length; },
      offer: function (item, now) {
        prune(now);
        if (item.priority !== 'low') {
          shownAt.push(now); stats.shown++;
          return { action: 'show' };
        }
        if (shownAt.length < maxNew && queue.length === 0) {
          shownAt.push(now); stats.shown++;
          return { action: 'show' };
        }
        var tpl = templateOf(item.text);
        for (var i = 0; i < queue.length; i++) {
          if (queue[i].tpl === tpl) {
            queue[i].item = item;
            queue[i].count++;
            queue[i].at = now;
            stats.coalesced++;
            return { action: 'coalesce', count: queue[i].count };
          }
        }
        if (queue.length >= maxQueue) {
          stats.dropped++;
          return { action: 'drop' };
        }
        queue.push({ item: item, tpl: tpl, count: 1, at: now });
        stats.queued++;
        return { action: 'queue', position: queue.length };
      },
      drain: function (now) {
        prune(now);
        while (queue.length && now - queue[0].at > expiryMs) {
          queue.shift(); stats.expired++;
        }
        if (!queue.length || shownAt.length >= maxNew) return null;
        var head = queue.shift();
        shownAt.push(now); stats.shown++; stats.drained++;
        return head;
      },
      reset: function () { shownAt = []; queue = []; }
    };
  }

  /* ---------- duck arbitration (pure) ---------- */
  function makeDuckBus() {
    var active = []; /* {level,until,reason,priority,started} */
    var lastForwarded = 1;
    var stats = { requests: 0, forwarded: 0, suppressed: 0 };
    function effective(now) {
      active = active.filter(function (a) { return a.until > now; });
      var level = 1, reason = null, priority = -1;
      active.forEach(function (a) {
        if (a.level < level ||
            (a.level === level && a.priority > priority)) {
          level = a.level; reason = a.reason; priority = a.priority;
        }
      });
      return { level: level, reason: reason, priority: priority,
        count: active.length };
    }
    return {
      stats: stats,
      request: function (level, ms, reason, priority, now) {
        stats.requests++;
        var lv = clamp(Number(level) || 1, 0.05, 1);
        var dur = clamp(Number(ms) || 1000, 100, 8000);
        var before = effective(now).level;
        active.push({ level: lv, until: now + dur,
          reason: String(reason || 'md4'), priority: priority || 0,
          started: now });
        var eff = effective(now);
        var forward = Math.abs(eff.level - lastForwarded) > 0.01 ||
          eff.level < before - 0.01;
        if (forward) { lastForwarded = eff.level; stats.forwarded++; }
        else stats.suppressed++;
        return { level: eff.level, reason: eff.reason, ms: dur,
          forward: forward, active: eff.count };
      },
      /* attack 80ms / release 350ms smooth envelope toward level */
      gainAt: function (now, prevGain, prevAt) {
        var target = effective(now).level;
        var g = isFinite(prevGain) ? prevGain : 1;
        var dt = Math.max(0, now - (prevAt || now));
        var tau = target < g ? 80 : 350;
        var k = 1 - Math.exp(-dt / tau);
        return g + (target - g) * k;
      },
      effective: effective,
      reset: function () { active = []; lastForwarded = 1; }
    };
  }

  /* ---------- voice budget (pure) ---------- */
  var VOICE_CAPS = { siren: 2, dialogue: 2, combat: 6, vehicle: 4,
    pickup: 4, ui: 4, world: 6, ambience: 3, music: 1 };
  function makeVoiceBudget(caps) {
    var cap = caps || VOICE_CAPS;
    var live = []; /* {cls,until} */
    var stats = { admitted: 0, shed: 0 };
    return {
      stats: stats,
      admit: function (cls, now, durMs) {
        live = live.filter(function (v) { return v.until > now; });
        var n = live.filter(function (v) { return v.cls === cls; }).length;
        var limit = cap[cls] != null ? cap[cls] : 4;
        if (n >= limit) { stats.shed++; return false; }
        live.push({ cls: cls, until: now + (durMs || 900) });
        stats.admitted++;
        return true;
      },
      liveCount: function (now) {
        live = live.filter(function (v) { return v.until > now; });
        return live.length;
      },
      reset: function () { live = []; }
    };
  }

  /* ---------- balance depth (pure) ---------- */
  var CLASS_CEIL = { ui: 0.5, dialogue: 1, siren: 0.9, combat: 0.85,
    vehicle: 0.8, pickup: 0.8, world: 0.75, music: 0.7, ambience: 0.45 };
  function classOf(name) {
    var n = String(name || '').toLowerCase();
    if (/siren|police|anpr/.test(n)) return 'siren';
    if (/say|voice|talk|ring|call|dialogue/.test(n)) return 'dialogue';
    if (/hit|punch|kick|bat|gun|shot|fight|hurt/.test(n)) return 'combat';
    if (/car|engine|horn|tyre|tire|brake|door|vehicle/.test(n)) return 'vehicle';
    if (/cash|coin|pickup|collect|reward|good|level/.test(n)) return 'pickup';
    if (/music|radio|song|theme/.test(n)) return 'music';
    if (/rain|wind|bird|ambience|street|passing/.test(n)) return 'ambience';
    if (/click|ui|menu|select|back|confirm|deny/.test(n)) return 'ui';
    return 'world';
  }
  function baseBalance(name, x, z, listener) {
    var md2 = root.__NRMd2Ui;
    if (md2 && typeof md2.balanceFor === 'function') {
      try { return md2.balanceFor(name, x, z, listener); } catch (e) {}
    }
    var cls = classOf(name);
    var L = listener || { x: 0, z: 0 };
    var dx = (Number(x) || 0) - (Number(L.x) || 0);
    var dz = (Number(z) || 0) - (Number(L.z) || 0);
    var dist = Math.hypot(dx, dz);
    var pan = cls === 'ui' ? 0 : clamp(dx / 100, -0.85, 0.85);
    var gain = Math.pow(Math.max(0, 1 - dist / 450), 1.65);
    var rear = dz > 20;
    if (rear) gain *= 0.78;
    return { cls: cls, ceil: CLASS_CEIL[cls], pan: pan, gain: gain,
      distance: dist, rear: rear,
      side: pan < -0.08 ? 'left' : (pan > 0.08 ? 'right' : 'centre'),
      lowpassHz: rear ? 5200 : 16000 };
  }
  function balanceFor(name, x, z, listener, opts) {
    var o = opts || {};
    var bal = baseBalance(name, x, z, listener);
    var occ = clamp(Number(o.occlusion) || 0, 0, 1);
    var mono = !!o.mono;
    var pan = bal.pan * (mono ? 0.55 : 1);
    var gain = bal.gain * (1 - 0.45 * occ);
    if (mono) gain *= 1.06; /* fold-down centre compensation, capped below */
    var lowpass = Math.min(bal.lowpassHz || 16000,
      Math.round(16000 * Math.pow(0.12, occ)));
    var ang = (pan + 1) * Math.PI / 4;
    return { cls: bal.cls, ceil: bal.ceil, pan: pan, gain: clamp(gain, 0, 1),
      left: Math.cos(ang), right: Math.sin(ang),
      distance: bal.distance, rear: !!bal.rear, side: bal.side,
      lowpassHz: lowpass, occlusion: occ, mono: mono };
  }

  /* ---------- target audit + race pill classifier (pure) ---------- */
  function auditTargets(list) {
    var undersized = [];
    (list || []).forEach(function (t) {
      if (!t || t.visible === false) return;
      if ((t.w != null && t.w < 44) || (t.h != null && t.h < 44)) {
        undersized.push({ id: t.id || '?', w: t.w, h: t.h });
      }
    });
    return { total: (list || []).length, undersized: undersized };
  }
  function isRacePill(info) {
    if (!info) return false;
    if (info.inRaceOverlay || info.inMenu) return false;
    var id = String(info.id || ''), text = String(info.text || '');
    if (/racePill|race-pill/i.test(id)) return true;
    if (/challenge .* to a race/i.test(text)) return true;
    /* race-labelled pill: button/chip-like only, so an objective
       line starting "Race to..." is never hidden */
    if (/^\s*(🏁\s*)?race\b/i.test(text) && info.inHud &&
        info.buttonLike) return true;
    return false;
  }

  /* ---------- CSS ---------- */
  var CSS = [
    /* retired stay retired, BUY BAT included; RUN/ENTER untouched */
    '#h24PhoneBtn,#nr30DrivePhone,#h24GetInBtn,#nr30ModeBtn,#shopBtn{display:none!important}',
    /* objective nav chip + heat trend */
    '#nrMd4Nav{display:flex;gap:5px;flex-wrap:wrap;margin:0 10px 7px 18px;pointer-events:none}',
    '#nrMd4Nav:empty{display:none}',
    'body.tasks-collapsed #nrMd4Nav{display:none}',
    '#nrMd4Nav .md4chip{font-family:"Barlow Condensed",sans-serif;font-size:12.5px;font-weight:700;letter-spacing:.06em;padding:1px 9px;border-radius:999px;border:1px solid rgba(120,200,255,.55);color:#d6ecff;background:rgba(10,18,28,.72);font-variant-numeric:tabular-nums;text-shadow:0 1px 2px rgba(0,0,0,.7)}',
    '#nrMd4HeatTrend{font-family:"Barlow Condensed",sans-serif;font-size:12px;font-weight:700;color:#ffd9ae;margin-left:6px;white-space:nowrap}',
    '#nrMd4HeatTrend:empty{display:none}',
    '#h24ObjLine{font-size:max(13.5px,calc(13.5px * var(--hudF,1)))!important;line-height:1.45!important}',
    /* live region, visually hidden */
    '#nrMd4Live{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
    /* 44px leftovers: race actions / map / social chips / race keys */
    '#root #nr31RaceActions button{min-height:44px!important;min-width:44px!important;font-size:11px!important}',
    '@media(max-width:520px){#root #dscOverlay #nr31RaceActions{grid-template-columns:repeat(3,minmax(44px,auto))!important}}',
    '#dscOverlay.nr86-roam #nr86MapButton{min-height:44px!important;min-width:44px!important;font-size:11px!important;padding:8px 12px!important}',
    '#nr86MapModal button{min-height:44px!important;min-width:44px!important;padding:8px 14px!important}',
    '#chip_chat,#chip_bigup,#chip_swear,#chip_threaten,#chip_ctx,#chip_steal{min-height:44px!important}',
    '#root #dscOverlay #dscItem,#root #dscOverlay #dscDrift{min-height:44px!important}',
    /* race text floors (was 8-10px) + safe-area caps */
    '#nr81RaceFeed,#nr81RaceTiming{font-size:max(12px,clamp(12px,1.45vw,13px))!important;max-width:calc(100% - var(--sal,0px) - var(--sar,0px) - 16px)!important}',
    '#root #dscOverlay #nr54Turn{font-size:12px!important}',
    '@media(max-width:560px){#nr81RaceFeed,#nr81RaceTiming{font-size:12px!important;max-width:calc(100% - var(--sal,0px) - var(--sar,0px) - 16px)!important}#root #dscOverlay #nr54Turn{font-size:12px!important}}',
    '#nr86MapModal{padding:calc(8px + var(--sat,0px)) calc(8px + var(--sar,0px)) calc(8px + var(--sab,0px)) calc(8px + var(--sal,0px))!important}',
    '#dscOverlay #dscFinish{padding-bottom:calc(8px + var(--sab,0px))!important}',
    '#nrMd4Nav{max-width:calc(100% - var(--sal,0px) - var(--sar,0px) - 16px)}',
    /* keyboard focus + forced colours (new) */
    '#root button:focus-visible,#root [tabindex]:focus-visible{outline:3px solid #ffd76a!important;outline-offset:2px!important}',
    '@media (forced-colors:active){#nrMd4Nav .md4chip,#nrMd2ObjMeta .md2chip{border:1px solid ButtonText!important;color:ButtonText!important;background:Canvas!important}#h24Heat{border:1px solid ButtonText!important}#root button:focus-visible{outline:3px solid Highlight!important}}',
    /* reduced motion: race overlay + feed joins the blanket */
    '@media (prefers-reduced-motion:reduce){#dscOverlay *,#sideFeed .feedItem{animation:none!important;transition:none!important}}',
    'body.nr-access-reduced #dscOverlay *,body.nr-access-reduced #sideFeed .feedItem{animation:none!important;transition:none!important}'
  ].join('\n');

  /* ---------- runtime state ---------- */
  var E = { installed: false, ticks: 0, errors: 0,
    wrapped: { feedPush: false }, mono: false,
    objective: null, nav: null, heat: null, target: null,
    plays: 0, shedPlays: 0, lastBalance: null, duckGain: 1,
    duckGainAt: 0, racePillsHidden: 0, announcements: 0 };
  var governor = makeGovernor();
  var duckBus = makeDuckBus();
  var voices = makeVoiceBudget();
  var duckTargets = [], balanceListeners = [];
  var orig = { feedPush: null }, wrap = { feedPush: null };
  var styleEl = null, navEl = null, trendEl = null, liveEl = null;
  var pollTimer = null;
  var heatSamples = [], lastObjBucket = '', lastHeatLevel = -1;
  var lastTrendWord = null, lastNavText = null, lastDuckSent = 1;

  function err() { E.errors++; }
  function $(id) {
    try { return document.getElementById(id); } catch (e) { return null; }
  }
  function visible(el) {
    if (!el) return false;
    try {
      var cs = window.getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden' &&
        el.offsetParent !== null;
    } catch (e) { return false; }
  }
  function reducedMotion() {
    try {
      if (document.body.classList.contains('nr-access-reduced')) return true;
      return !!(window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  }
  function announce(msg) {
    if (!liveEl || !msg) return;
    try {
      liveEl.textContent = '';
      liveEl.textContent = msg;
      E.announcements++;
    } catch (e) { err(); }
  }

  /* ---------- duck forwarding ---------- */
  function requestDuck(level, ms, reason, priority) {
    var r = duckBus.request(level, ms, reason, priority, nowMs());
    if (r.forward && root.__NRUiAudio &&
        typeof root.__NRUiAudio.duck === 'function') {
      try { root.__NRUiAudio.duck(r.level, r.ms, 'md4-' + r.reason); }
      catch (e) { err(); }
    }
    return r;
  }
  function duckGainNow() {
    var now = nowMs();
    E.duckGain = duckBus.gainAt(now, E.duckGain, E.duckGainAt || now);
    E.duckGainAt = now;
    if (Math.abs(E.duckGain - lastDuckSent) > 0.02) {
      lastDuckSent = E.duckGain;
      duckTargets.slice().forEach(function (fn) {
        try { fn(E.duckGain); } catch (e) { err(); }
      });
    }
    return E.duckGain;
  }

  /* ---------- feedPush governor wrap ---------- */
  function installWrap() {
    try {
      if (typeof feedPush !== 'function') return;
      orig.feedPush = feedPush;
      wrap.feedPush = function (text, cls, ms, isHTML) {
        var priority = toastPriority(text, cls);
        var verdict = governor.offer(
          { text: text, cls: cls, ms: ms, isHTML: isHTML,
            priority: priority }, nowMs());
        if (priority === 'urgent') {
          requestDuck(0.55, 1600, 'urgent-toast', 3);
        }
        if (verdict.action === 'show') {
          return orig.feedPush(text, cls, ms, isHTML);
        }
        return null; /* queued / coalesced / dropped: counted */
      };
      feedPush = wrap.feedPush;
      E.wrapped.feedPush = true;
    } catch (e) { err(); }
  }
  function drainQueue() {
    var head = governor.drain(nowMs());
    if (!head || !orig.feedPush) return;
    var item = head.item;
    var text = item.text;
    if (head.count > 1 && !item.isHTML) text = text + ' ×' + head.count;
    try { orig.feedPush(text, item.cls, item.ms, item.isHTML); }
    catch (e) { err(); }
  }

  /* ---------- positional play ---------- */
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
  function playAt(name, x, z, power, opts) {
    var o = opts || {};
    var bal = balanceFor(name, x, z, o.listener || currentListener(),
      { occlusion: o.occlusion, mono: o.mono != null ? o.mono : E.mono });
    E.plays++;
    E.lastBalance = bal;
    balanceListeners.slice().forEach(function (fn) {
      try { fn(bal); } catch (e) { err(); }
    });
    if (!voices.admit(bal.cls, nowMs(), o.durMs)) {
      E.shedPlays++;
      bal.shed = true;
      return bal;
    }
    if (bal.cls === 'siren') requestDuck(0.5, 1400, 'siren', 3);
    else if (bal.cls === 'dialogue') requestDuck(0.45, 1400, 'dialogue', 4);
    var p = clamp((Number(power) || 1) * bal.ceil, 0.1, 1.3);
    if (bal.cls === 'music' || bal.cls === 'ambience' ||
        bal.cls === 'world') {
      p *= duckGainNow();
    }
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

  /* ---------- DOM poll ---------- */
  function ensureChips() {
    var line = $('h24ObjLine');
    if (line && !navEl) {
      navEl = document.createElement('div');
      navEl.id = 'nrMd4Nav';
      navEl.setAttribute('aria-hidden', 'true');
      var meta = $('nrMd2ObjMeta');
      var anchor = meta || line;
      if (anchor.parentNode) {
        anchor.parentNode.insertBefore(navEl, anchor.nextSibling);
      }
    }
    var heat = $('h24Heat');
    if (heat && !trendEl) {
      trendEl = document.createElement('span');
      trendEl.id = 'nrMd4HeatTrend';
      trendEl.setAttribute('aria-hidden', 'true');
      var top = heat.querySelector('.hh-top') || heat;
      top.appendChild(trendEl);
    }
    if (!liveEl && document.body) {
      liveEl = document.createElement('div');
      liveEl.id = 'nrMd4Live';
      liveEl.setAttribute('aria-live', 'polite');
      liveEl.setAttribute('role', 'status');
      document.body.appendChild(liveEl);
    }
  }
  function sweepRacePills() {
    var hidden = 0;
    try {
      var nodes = document.querySelectorAll('#hud *, #sideBtns *');
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if (!el || el.children.length > 0) continue;
        var info = { id: el.id || '', text: el.textContent || '',
          inHud: true,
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
    if (!hasDoc) return state();
    try {
      ensureChips();
      drainQueue();
      duckGainNow();
      /* objective */
      var line = $('h24ObjLine');
      var read = objectiveRead(line ? line.textContent : '');
      E.objective = read;
      if (read.bucket !== lastObjBucket) {
        var wasUrgent = /:urgent:/.test(lastObjBucket);
        lastObjBucket = read.bucket;
        if (read.urgency === 'urgent' && !wasUrgent && read.kind !== 'none') {
          announce('Objective urgent: ' + read.seconds + ' seconds left');
          requestDuck(0.7, 1200, 'objective-urgent', 2);
        } else if (read.urgency === 'warn' && read.kind !== 'none') {
          announce('Objective: ' + read.seconds + ' seconds left');
        }
      }
      /* nav chip */
      var nav = null;
      if (E.target) {
        nav = navChip(currentListener(), E.target, E.target.label);
      } else if (read.distanceM != null && read.kind !== 'none') {
        nav = { text: roundDist(read.distanceM) + 'm to go',
          dist: read.distanceM, wind: '', arrow: '', here: false };
      }
      E.nav = nav;
      var navText = nav ? nav.text : '';
      if (navEl && navText !== lastNavText) {
        lastNavText = navText;
        navEl.innerHTML = navText
          ? '<span class="md4chip"></span>' : '';
        if (navText) navEl.firstChild.textContent = navText;
      }
      /* heat trend: sample shipped bar width, never write it */
      var bar = $('h24HeatBar'), stateEl = $('h24HeatState');
      var pct = null;
      if (bar && bar.style && /%$/.test(bar.style.width || '')) {
        pct = parseFloat(bar.style.width);
      }
      if (pct != null && isFinite(pct)) {
        heatSamples.push(pct);
        if (heatSamples.length > 12) heatSamples.shift();
      }
      var trend = heatTrend(heatSamples);
      var level = heatLevel(stateEl ? stateEl.textContent : '', pct);
      E.heat = { pct: pct, level: level, trend: trend.trend,
        delta: trend.delta };
      if (trendEl && trend.word !== lastTrendWord) {
        lastTrendWord = trend.word;
        trendEl.textContent = trend.word;
      }
      if (level > lastHeatLevel && lastHeatLevel >= 0 && level >= 3) {
        announce('Heat rising: level ' + level + ' of 5');
      }
      if (level !== lastHeatLevel) lastHeatLevel = level;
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
        list.push({ id: el.id || (el.textContent || '').trim().slice(0, 24),
          w: Math.round(r.width), h: Math.round(r.height),
          visible: true });
      }
    } catch (e) { err(); }
    return auditTargets(list);
  }

  function install() {
    if (!enabled || E.installed) return false;
    E.installed = true;
    if (hasDoc) {
      try {
        styleEl = document.createElement('style');
        styleEl.id = 'nrMd4UiAudioCss';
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
    [styleEl, navEl, trendEl, liveEl].forEach(function (el) {
      try {
        if (el && el.parentNode) el.parentNode.removeChild(el);
      } catch (e) { err(); }
    });
    styleEl = null; navEl = null; trendEl = null; liveEl = null;
    governor.reset(); duckBus.reset(); voices.reset();
    heatSamples = []; lastObjBucket = ''; lastHeatLevel = -1;
    lastTrendWord = null; lastNavText = null;
    E.installed = false;
    return state();
  }

  function state() {
    var retired = null, runBtn = null, enterSign = null;
    if (hasDoc) {
      retired = ['h24PhoneBtn', 'nr30DrivePhone', 'h24GetInBtn',
        'nr30ModeBtn', 'shopBtn']
        .filter(function (id) { return visible($(id)); }).length;
      runBtn = !!$('nrRunBtn');
      enterSign = !!$('nrEnterSign2');
    }
    return {
      version: VERSION, enabled: enabled, installed: E.installed,
      ticks: E.ticks, errors: E.errors,
      objective: E.objective, nav: E.nav, heat: E.heat,
      toast: { shown: governor.stats.shown, queued: governor.stats.queued,
        drained: governor.stats.drained, expired: governor.stats.expired,
        coalesced: governor.stats.coalesced,
        dropped: governor.stats.dropped,
        queueLength: governor.queueLength() },
      duck: { gain: Math.round(E.duckGain * 1000) / 1000,
        requests: duckBus.stats.requests,
        forwarded: duckBus.stats.forwarded,
        suppressed: duckBus.stats.suppressed },
      plays: E.plays, shedPlays: E.shedPlays,
      voicesLive: voices.liveCount(nowMs()),
      lastBalance: E.lastBalance, mono: E.mono,
      announcements: E.announcements,
      racePillsHidden: E.racePillsHidden,
      reducedMotion: reducedMotion(),
      motionScale: reducedMotion() ? 0.25 : 1,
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
    var drop = objectiveRead('📍 DROP: Crack ×3 → Milkstone Rd · 42s · £120 · 180m');
    check('objective parse', drop.kind === 'drop' && drop.seconds === 42 &&
      drop.payout === 120 && drop.distanceM === 180, JSON.stringify(drop));
    check('objective urgent', objectiveRead('DROP: x · 9s').urgency === 'urgent');
    check('objective bucket stable within 30s step',
      objectiveRead('DROP: x · 44s').bucket ===
      objectiveRead('DROP: x · 41s').bucket);
    check('bearing north', bearing(0, -100).wind === 'N');
    check('bearing east', bearing(100, 0).wind === 'E');
    check('bearing south-west', bearing(-100, 100).wind === 'SW');
    check('bearing here', bearing(3, -4).here === true);
    var nav = navChip({ x: 0, z: 0 }, { x: 120, z: -160 }, 'Deeplish');
    check('nav chip', nav.dist === 200 && nav.wind === 'NE' &&
      /200m NE/.test(nav.text), nav.text);
    check('heat trend rising',
      heatTrend([10, 12, 20, 30, 40, 50]).trend === 'rising');
    check('heat trend falling',
      heatTrend([60, 55, 45, 35, 25, 15]).trend === 'falling');
    check('heat trend steady', heatTrend([30, 31, 30, 31]).trend === 'steady');
    check('heat level pursuit', heatLevel('PURSUIT', 62) === 5);
    check('heat level quiet', heatLevel('QUIET', 0) === 0);
    check('priority police urgent',
      toastPriority('Police pursuit', '') === 'urgent');
    check('priority say never', toastPriority('Nice one', 'say') === 'never');
    check('priority money medium',
      toastPriority('Sold +£240', '') === 'medium');
    check('priority plain low', toastPriority('Rain starting', '') === 'low');
    var g = makeGovernor();
    var low = { text: 'a', priority: 'low' };
    check('governor first lows show',
      g.offer(low, 0).action === 'show' &&
      g.offer({ text: 'b', priority: 'low' }, 100).action === 'show' &&
      g.offer({ text: 'c', priority: 'low' }, 200).action === 'show');
    check('governor burst queues',
      g.offer({ text: 'd', priority: 'low' }, 300).action === 'queue');
    check('governor urgent bypasses queue',
      g.offer({ text: 'Police!', priority: 'urgent' }, 400).action === 'show');
    check('governor drain blocked in window', g.drain(500) === null);
    var drained = g.drain(2600);
    check('governor drains after window',
      !!drained && drained.item.text === 'd', JSON.stringify(drained));
    var g2 = makeGovernor();
    g2.offer(low, 0); g2.offer({ text: 'b', priority: 'low' }, 0);
    g2.offer({ text: 'c', priority: 'low' }, 0);
    g2.offer({ text: 'Area: Deeplish 2', priority: 'low' }, 100);
    var coal = g2.offer({ text: 'Area: Deeplish 5', priority: 'low' }, 200);
    check('governor template coalesce in queue',
      coal.action === 'coalesce' && coal.count === 2, JSON.stringify(coal));
    var g3 = makeGovernor();
    g3.offer(low, 0); g3.offer({ text: 'b', priority: 'low' }, 0);
    g3.offer({ text: 'c', priority: 'low' }, 0);
    g3.offer({ text: 'stale', priority: 'low' }, 100);
    check('governor expiry', g3.drain(9000) === null &&
      g3.stats.expired === 1);
    var duck = makeDuckBus();
    var d1 = duck.request(0.5, 1400, 'siren', 3, 1000);
    check('duck forwards first', d1.forward && d1.level === 0.5);
    var d2 = duck.request(0.7, 1000, 'objective', 2, 1100);
    check('duck weaker suppressed', !d2.forward && d2.level === 0.5);
    var d3 = duck.request(0.3, 1000, 'dialogue', 4, 1200);
    check('duck stronger forwards', d3.forward && d3.level === 0.3);
    check('duck envelope attacks fast',
      duck.gainAt(1280, 1, 1200) < 0.75);
    check('duck releases after expiry',
      duck.effective(5000).level === 1);
    var vb = makeVoiceBudget({ siren: 2 });
    check('voice budget admits to cap',
      vb.admit('siren', 0) && vb.admit('siren', 0));
    check('voice budget sheds over cap', vb.admit('siren', 0) === false);
    check('voice budget recovers', vb.admit('siren', 2000) === true);
    var bal = balanceFor('hit', 80, 0, { x: 0, z: 0 });
    check('balance screen pan right', bal.pan > 0.5 && bal.side === 'right');
    var occ = balanceFor('hit', 80, 0, { x: 0, z: 0 }, { occlusion: 1 });
    check('occlusion dips + muffles',
      occ.gain < bal.gain && occ.lowpassHz < bal.lowpassHz,
      occ.gain + '/' + occ.lowpassHz);
    var mono = balanceFor('hit', 80, 0, { x: 0, z: 0 }, { mono: true });
    check('mono compresses pan', Math.abs(mono.pan) < Math.abs(bal.pan));
    check('equal power', Math.abs(
      Math.pow(bal.left, 2) + Math.pow(bal.right, 2) - 1) < 0.01);
    check('class siren/dialogue', classOf('siren') === 'siren' &&
      classOf('ring') === 'dialogue');
    var audit = auditTargets([
      { id: 'a', w: 44, h: 44, visible: true },
      { id: 'b', w: 36, h: 44, visible: true },
      { id: 'c', w: 20, h: 20, visible: false }]);
    check('audit targets', audit.undersized.length === 1 &&
      audit.undersized[0].id === 'b');
    check('race pill challenge chip',
      isRacePill({ text: '🏁 Challenge Sunny to a race', inHud: true }));
    check('objective starting Race not a pill',
      !isRacePill({ text: 'Race to the drop · 42s', inHud: true }) &&
      isRacePill({ text: '🏁 RACE', inHud: true, buttonLike: true }));
    check('race menu entry not a pill',
      !isRacePill({ text: 'RACE', inHud: true, inMenu: true }));
    check('race overlay not a pill',
      !isRacePill({ text: 'RACE AGAIN', inHud: true, inRaceOverlay: true }));
    var pass = checks.filter(function (x) { return x.ok; }).length;
    return { pass: pass, total: checks.length, checks: checks };
  }

  var api = {
    version: VERSION,
    state: state,
    objectiveRead: objectiveRead,
    bearing: bearing,
    navChip: navChip,
    heatTrend: heatTrend,
    heatLevel: heatLevel,
    toastPriority: toastPriority,
    makeGovernor: makeGovernor,
    makeDuckBus: makeDuckBus,
    makeVoiceBudget: makeVoiceBudget,
    balanceFor: balanceFor,
    classOf: classOf,
    auditTargets: auditTargets,
    isRacePill: isRacePill,
    playAt: playAt,
    requestDuck: requestDuck,
    duckGain: duckGainNow,
    registerDuckTarget: function (fn) {
      if (typeof fn !== 'function') return function () {};
      duckTargets.push(fn);
      return function () {
        duckTargets = duckTargets.filter(function (f) { return f !== fn; });
      };
    },
    onBalance: function (fn) {
      if (typeof fn === 'function') balanceListeners.push(fn);
    },
    setMonoSpeaker: function (on) { E.mono = !!on; return E.mono; },
    setObjectiveTarget: function (x, z, label) {
      E.target = (isFinite(x) && isFinite(z))
        ? { x: Number(x), z: Number(z), label: label || '' } : null;
      return E.target;
    },
    clearObjectiveTarget: function () { E.target = null; },
    measureTargets: measureTargets,
    reducedMotion: reducedMotion,
    motionScale: function () { return reducedMotion() ? 0.25 : 1; },
    poll: poll,
    selfTest: selfTest,
    off: off
  };
  root.__NRMd4UiAudio = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  install();
})();

