/*NR-MD4-missions-coop*/
/* =====================================================================
   NORTHERN REIGN — MASTER WAVE 4 / MISSIONS-FIRSTWEEK + CO-OP
   master-wave4/missions-coop/module.js  (additive; base untouched)

   Base audited: test-build-dev/index.html
   md5 c1ec7ce8024ba503ce2662ebb4c81b6b — wave 3 IS spliced in
   this base: __NRMd3MissionsCoop (L138123, own <script type="text/nr-deferred">),
   __NRMd2Missions, __NRMD2Coop, __NRStoryWeek, __NRMissionsStage,
   __NRCoop, __NRCoopHooks, __MP, and both md3 keys registered
   flag-on in SAVE_KEYS (L135610-11). Wave 4 therefore DELEGATES
   to md3 first and only adds what md3 measurably does not do.
   Kill switch: localStorage 'dale.md4MissionsCoopEnabled.v1'
   absent/'1' = ON, '0' = exact off (no paint, no advance, hooks
   unsubscribed, timer cleared; md3/md2/shipped behaviour exactly
   as before, solo/co-op rooms untouched).
   Own progress key: 'dale.md4MissionsCoop.v1' (HQ registers both
   keys flag-on in SAVE_KEYS at splice). Saves ADDITIVE: never
   writes dale.storyWeek.v1 / dale.md2Missions.v1 /
   dale.md3MissionsCoop.v1 / dale.save.v1 (md3's save is read
   READ-ONLY as a union input); saveSection()/restore() merge
   forward only. No eval, ZERO economy writes, no reward/pay/
   standing change, no new storyline/characters, parley/choice
   never auto-pops, removed cast (Ily/BT out for now, Master
   Self/Kobe permanent, Panda excluded) never pointed at.
   Co-op rides the EXISTING Render /dale relay via __MP /
   __NRMd3MissionsCoop.sendFrame — no new server, no new socket,
   no fetch/WebSocket in this file (asserted in selftest).

   AUDIT of c1ec7ce8 — residual gaps wave 4 closes:
   1. HINTS REPEAT. md3 has 3 hints/beat; pickHint freezes the
      hint for a whole in-game day, then steps (idx+1)%3 — the
      same three lines cycle every 3 days, and a player stuck
      all evening reads one identical objective line. No hint
      history is kept, so nothing can avoid a repeat.
   2. ARRIVED-BUT-UNTICKED IS INVISIBLE. md3 phase 'arrive'
      (nav band arrived) looks identical at 5 s and at 5 min;
      if standing at the anchor does not register (leader moved,
      patch edge, custody), nothing names it or offers the
      fallback route. Wait beats (Third Morning / End of Week)
      get no dawn ETA though S.clock (300->0) is right there;
      approach gives bearing/distance but no closing/drifting
      trend, so walking the wrong way looks like progress.
   3. KILLING MD3 RE-OPENS THE SOFT-LOCK MD3 CLOSED FOR MD2.
      md3 unions story+md2+md3 and advances via the story
      overlay's forward-only restore(). Set
      dale.md3MissionsCoopEnabled.v1='0' and that guard is gone:
      md2 alone still ignores story visited, and if md2 is also
      off, Two Patches / job fallbacks can stall again. Nobody
      reads md3's own save as a union input.
   4. CO-OP LABELS STILL MISS TIME-BASED DEGRADATION. md3
      classifyCoop is instantaneous: 'connecting' at 5 s and at
      5 min (Render relay cold start ~30 s, then it is waking-
      or-down, not merely connecting); 'in-room-live-shaped'
      even when the last 3 sends all failed, when no mate has
      joined for minutes (alone in a room is not co-op), or
      when peers have been silent far past the 3 s stale note.
      Duplicate hello/emote frames are neither rate-limited
      outbound nor deduped inbound, so a double-tap or a relay
      echo repeats toasts/emotes verbatim.

   WHAT THIS MODULE DOES (delegate-first, additive):
   - Anti-repetition hints: 3 tiers x 2 variants per beat
     (variant A = md3's shipped hint verbatim, variant B = same
     facts/streets/cast, different words). Persisted per-beat
     ring history; a hint is stable for 15 min (no poll flicker)
     then rotates to the least-recently-shown variant in tier,
     never repeating the last shown, never cycling a fixed
     3-day loop. Painted secondary segment (hint / criteria /
     fallback / choice warning) rotates on a 25 s cadence,
     never the same segment twice in a row.
   - Beat staging v3 over md3.stage(): arrived-dwell watchdog
     (>=90 s arrived + unticked => phase 'arrived-unregistered',
     blocker named, criteria + fallback shown — never faked),
     approach trend (closing / holding / drifting-away from
     distance samples), dawn ETA for wait beats from S.clock,
     two-patches checklist, whose-side urgency band, first-
     earner wait-offer phase. Paints ONE line (#nrMd4Week,
     top:122px, textContent only) ONLY when it adds information
     md3's line does not carry (arrived-unregistered, drift-
     imminent, md3 off/absent carrying the full step, in-room
     co-op degradation); silent otherwise.
   - Soft-lock guard v2: visited = story ∪ md2 ∪ md3-save
     (read-only) ∪ md4 ∪ live area; lifetime jobs = max(md2,
     md3-save, md4's own monotonic counter). A beat met on
     union inputs advances via story restore(), verified by
     re-read. While md3 is ON, md4 waits one extra poll (md3
     gets first chance; no double-advance race); md3 off/absent
     => md4 advances immediately, so killing md3 (or md2+md3)
     cannot re-soft-lock the week. Story off/absent = paused,
     no paint, no advance. Unmet beats NEVER auto-completed;
     cascade stops at first unmet beat.
   - Co-op honest degraded labels v2 over md3.coopLabel():
     connecting elapsed (>45 s => relay-waking-or-down),
     send-failure streak >=3 => degraded-send-failing
     (canSend/inviteOk false even if socket claims up),
     alone-in-room (>60 s, no peers — invite still ok, not
     called co-op), peer-silent (>15 s no frame from peers).
     Dev + player labels; never 'live', never two-phone proof.
   - send/onMessage hooks: subscribes via md3.onMessage when
     md3 is on (no second __MP handler), direct __MP.onMessage
     only when md3 is off/absent; source is re-checked per
     poll and swapped cleanly. sendFrame() delegates to
     md3.sendFrame (else own gate over __MP.send), adds
     duplicate rate-limiting (emote 1.5 s, hello/drop-in 5 s,
     identical other dale:* 300 ms — refused honestly with
     retryMs, never queued stale). Inbound hello/emote/
     peer-joined/drop-in duplicates inside 500 ms are counted
     and not re-forwarded to subscribers. __MP.send is NOT
     wrapped again (md3 already wraps; double wrap would
     double-count). Exact-off unsubscribes everything.
   Census: +1 interval (1000 ms), 1 message subscription
   (via md3 or __MP, never both), 0 send wraps, 1 lazy DOM
   element, 2 localStorage keys, 0 eval, 0 economy writes,
   0 new sockets. No figure variable in this file.
   SPLICE (HQ only): own <script type="text/nr-deferred"> block at file tail AFTER the
   md3 missions-coop block, so __NRMd3MissionsCoop exists.
   Standalone (node) it is kernel-only and inert.
   API: window.__NRMd4MissionsCoop {version,key,saveKey,kernel,
   isOn,setEnabled,on,off,stage,objective,coopLabel,sendFrame,
   onMessage,onSend,state,saveSection,restore,selfTest,_core}.
   ===================================================================== */
(function () {
  'use strict';
  var VERSION = 'md4-missions-coop-1';
  var KEY = 'dale.md4MissionsCoopEnabled.v1';
  var SAVE_KEY = 'dale.md4MissionsCoop.v1';
  var MD3_SAVE_KEY = 'dale.md3MissionsCoop.v1'; /* read-only union input */
  var POLL_MS = 1000;
  var PATCHES = ['newbold', 'deeplish', 'spotland'];
  var MAX_FRAME_BYTES = 8192;
  var HINT_STABLE_MS = 15 * 60 * 1000;
  var SEGMENT_MS = 25000;
  var ARRIVED_DWELL_MS = 90000;
  var CONNECTING_STUCK_MS = 45000;
  var ALONE_MS = 60000;
  var PEER_SILENT_MS = 15000;
  var SEND_FAIL_STREAK = 3;
  var SERVER_TYPES = { 'dale:welcome': 1, 'dale:peer-joined': 1,
    'dale:peer-left': 1, 'dale:error': 1, 'dale:leave': 1 };
  var DEDUPE_IN_TYPES = { 'dale:hello': 1, 'dale:emote': 1,
    'dale:peer-joined': 1, 'dale:dropin': 1, 'dale:drop-in': 1 };

  /* Shipped 8 beats (ids/titles/dayHints/criteria verbatim from
     md3/__NRStoryWeek). hints[tier] = [md3 verbatim, variant B].
     Existing cast/streets only; nobody removed is pointed at. */
  var BEATS = [
    { id: 'first-morning', dayHint: 1, title: 'First Morning',
      criteria: 'Counts when you stand in Newbold — or Day 2 dawns.',
      hints: [
        ['Head for Moss Street in Newbold.',
         'Newbold first: Moss Street is home turf.'],
        ['Moss Street, Newbold — Sunny and Immy are based there.',
         'Sunny and Immy hold Moss Street. Show your face there.'],
        ['Day 2 dawn counts too, but Moss Street is the proper way.',
         'Sleeping to Day 2 ticks it, but Newbold is where it starts.']] },
    { id: 'first-earner', dayHint: 1, title: 'First Earner',
      criteria: 'Counts when any phone job or Line drop is finished.',
      hints: [
        ['Any phone job counts. Take the first txt that suits.',
         'One finished job, any kind. Check your phone txts.'],
        ['Courier, fraud, swipe, debt, chop — or a Line drop. Any one finishes this.',
         'Pick the shortest job on offer and finish it clean.'],
        ['Offers txt through while you are free. Stay out of custody and wait for the buzz.',
         'No offers while Heat is on you. Lay low, phone out, wait.']] },
    { id: 'word-with-kuzzo', dayHint: 2, title: 'A Word With Kuzzo',
      criteria: 'Counts when you have seen Kuzzo — or 3 jobs finished in total.',
      hints: [
        ['Kuzzo holds Ings Lane, Spotland. Go and see him.',
         'Spotland, Ings Lane: that is where Kuzzo is.'],
        ['Ings Lane, Spotland — talk to Kuzzo in person.',
         'Face to face with Kuzzo on Ings Lane. A txt will not do it.'],
        ['Chain off or stalled? 3 finished jobs in total also opens this.',
         'No Kuzzo? Three finished jobs in total opens the same door.']] },
    { id: 'prove-it', dayHint: 3, title: 'Prove It',
      criteria: 'Counts when Prove It is done — or 4 jobs finished in total.',
      hints: [
        ['Accept Prove It on the phone when Kuzzo txts it.',
         'Watch for Kuzzo txting Prove It, then accept it.'],
        ['Rehan holds the pickup; Spotland Road is the drop. No detours.',
         'Pickup from Rehan, drop on Spotland Road, straight there.'],
        ['Chain off or stalled? 4 finished jobs in total also counts.',
         'Chain stalled? Four finished jobs in total counts instead.']] },
    { id: 'two-patches', dayHint: 4, title: 'Two Patches',
      criteria: 'Counts once you have stood in both Newbold and Deeplish.',
      hints: [
        ['Stand in Newbold and in Deeplish. Order does not matter.',
         'Both patches, either order: Newbold and Deeplish.'],
        ['Moss Street covers Newbold; Tweedale Street covers Deeplish.',
         'Moss Street for one, Tweedale Street for the other.'],
        ['Just passing through counts — cross the patch boundary and it registers.',
         'No need to stop: crossing into the patch registers it.']] },
    { id: 'third-morning', dayHint: 3, title: 'Third Morning',
      criteria: 'Counts at Day 3 dawn. Nothing to fetch.',
      hints: [
        ['Reach Day 3. Graft, explore, keep Heat down.',
         'Last to the third morning. That is the whole job.'],
        ['Nothing to fetch: this one is about lasting to the third morning.',
         'No pickup, no drop. Just still be standing on Day 3.'],
        ['Sleep the days off however you like — Day 3 dawn ticks it.',
         'Day 3 dawn ticks it however you spend the days.']] },
    { id: 'whose-side', dayHint: 5, title: 'Whose Side',
      criteria: 'Counts when you decide — Firm, family, or your own road. Day 6 decides for you.',
      hints: [
        ['Firm, family, or your own road. Your call, whenever you make it.',
         'Three roads: Firm, family, your own. Nobody picks for you — yet.'],
        ['No panel will ambush you: the choice waits until you make it.',
         'The choice waits on you. It will not pop up mid-graft.'],
        ['Leave it to Day 6 and the week decides — your own road.',
         'Day 6 with no call made means your own road by default.']] },
    { id: 'end-of-week', dayHint: 7, title: 'End of the First Week',
      criteria: 'Counts at Day 7 dawn — or Firm done with 6 jobs in total.',
      hints: [
        ['See it through to Day 7.',
         'One week in Rochdale. Reach Day 7.'],
        ['Firm chain finished plus 6 jobs in total can close the week early.',
         'Firm done and six jobs total closes it before Day 7.'],
        ['Day 7 dawn ends the first week either way.',
         'Either way, Day 7 dawn ends the first week.']] }
  ];
  var BEAT_IDS = BEATS.map(function (b) { return b.id; });
  function beatById(id) {
    for (var i = 0; i < BEATS.length; i++) if (BEATS[i].id === id) return BEATS[i];
    return null;
  }

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (e) { return null; } }
  function clampDay(v) { return Math.max(1, Math.min(999, Math.floor(num(v, 1)))); }
  function normalizeArea(a) {
    if (typeof a === 'string') return a || null;
    if (isObj(a) && typeof a.id === 'string') return a.id;
    return null;
  }

  /* ---------- own progress (additive; merge-forward only) ---------- */
  function freshOwn() {
    return { v: 1, visited: {}, lifetimeJobs: 0, lastDay: null,
             lastDayCount: 0, hintHistory: {}, advancedByMd4: 0 };
  }
  function sanitizeOwn(raw) {
    var o = freshOwn();
    if (!isObj(raw)) return o;
    if (isObj(raw.visited)) PATCHES.forEach(function (a) {
      if (raw.visited[a]) o.visited[a] = true;
    });
    o.lifetimeJobs = Math.max(0, Math.floor(num(raw.lifetimeJobs, 0)));
    if (raw.lastDay != null) o.lastDay = clampDay(raw.lastDay);
    o.lastDayCount = Math.max(0, Math.floor(num(raw.lastDayCount, 0)));
    if (isObj(raw.hintHistory)) BEAT_IDS.forEach(function (id) {
      var h = raw.hintHistory[id];
      if (Array.isArray(h)) {
        o.hintHistory[id] = h.filter(function (e) {
          return isObj(e) && typeof e.hid === 'string' &&
                 e.hid.indexOf(id + ':') === 0;
        }).slice(-6).map(function (e) {
          return { hid: e.hid, day: clampDay(e.day),
                   at: Math.max(0, num(e.at, 0)) };
        });
        if (!o.hintHistory[id].length) delete o.hintHistory[id];
      }
    });
    o.advancedByMd4 = Math.max(0, Math.floor(num(raw.advancedByMd4, 0)));
    return o;
  }
  function mergeOwn(base, incoming) {
    var a = sanitizeOwn(base), b = sanitizeOwn(incoming);
    PATCHES.forEach(function (p) { if (b.visited[p]) a.visited[p] = true; });
    a.lifetimeJobs = Math.max(a.lifetimeJobs, b.lifetimeJobs);
    a.advancedByMd4 = Math.max(a.advancedByMd4, b.advancedByMd4);
    if (b.lastDay != null && (a.lastDay == null || b.lastDay > a.lastDay)) {
      a.lastDay = b.lastDay; a.lastDayCount = b.lastDayCount;
    }
    BEAT_IDS.forEach(function (id) {
      var seen = {}, merged = [];
      (a.hintHistory[id] || []).concat(b.hintHistory[id] || [])
        .sort(function (x, y) { return x.at - y.at; })
        .forEach(function (e) {
          var k = e.hid + '@' + e.at;
          if (!seen[k]) { seen[k] = 1; merged.push(e); }
        });
      if (merged.length) a.hintHistory[id] = merged.slice(-6);
    });
    return a;
  }
  /* Monotonic lifetime counter (same proven algorithm as md2/md3;
     independent copy so killing both cannot soft-lock fallbacks). */
  function advanceCounter(own, day, dayCount) {
    day = clampDay(day);
    dayCount = Math.max(0, Math.floor(num(dayCount, 0)));
    if (own.lastDay == null) {
      own.lastDay = day; own.lastDayCount = dayCount;
      own.lifetimeJobs = Math.max(own.lifetimeJobs, dayCount);
      return own;
    }
    if (day === own.lastDay) {
      if (dayCount > own.lastDayCount)
        own.lifetimeJobs += dayCount - own.lastDayCount;
      own.lastDayCount = Math.max(own.lastDayCount, dayCount);
    } else if (day > own.lastDay) {
      own.lifetimeJobs += dayCount;
      own.lastDay = day; own.lastDayCount = dayCount;
    } else {
      own.lastDay = day; own.lastDayCount = dayCount;
    }
    return own;
  }

  /* ---------- beat predicates: shipped rules, union inputs ---------- */
  function beatMet(beat, snap, union) {
    var jobs = Math.max(0, Math.floor(num(union && union.lifetimeJobs, 0)));
    var day = clampDay(snap && snap.day);
    var visited = (union && union.visited) || {};
    switch (beat.id) {
      case 'first-morning': return !!(visited.newbold || day >= 2);
      case 'first-earner': return jobs >= 1;
      case 'word-with-kuzzo': return !!(snap && snap.metKuzzo) || jobs >= 3;
      case 'prove-it': return num(snap && snap.miNext, 0) >= 1 || jobs >= 4;
      case 'two-patches': return !!(visited.newbold && visited.deeplish);
      case 'third-morning': return day >= 3;
      case 'whose-side':
        return !!(snap && snap.choice) || !!(snap && snap.miDone) || day >= 6;
      case 'end-of-week':
        return day >= 7 || (!!(snap && snap.miDone) && jobs >= 6);
      default: return false;
    }
  }
  function howMet(beat, snap, union) {
    var jobs = Math.max(0, Math.floor(num(union && union.lifetimeJobs, 0)));
    if (beat.id === 'whose-side' && !(snap && snap.choice))
      return (snap && snap.miDone) ? 'firm-done' : 'drifted-own';
    if ((beat.id === 'word-with-kuzzo' && !(snap && snap.metKuzzo) && jobs >= 3) ||
        (beat.id === 'prove-it' && num(snap && snap.miNext, 0) < 1 && jobs >= 4) ||
        (beat.id === 'end-of-week' && clampDay(snap && snap.day) < 7))
      return 'fallback-jobs';
    if (beat.id === 'two-patches' || beat.id === 'first-morning')
      return 'patch-visited';
    return 'seen';
  }

  /* ---------- anti-repetition hints ----------
     Tier escalates by days past dayHint AND minutes on beat
     (md3 formula). Within a tier: stable 15 min, then rotate
     to least-recently-shown variant; never repeat last shown.
     history: [{hid,day,at}] oldest..newest for this beat.     */
  function hintTier(beat, day, minutesOnBeat) {
    var stuckDays = Math.max(0, clampDay(day) - beat.dayHint);
    var mins = Math.max(0, num(minutesOnBeat, 0));
    return { tier: Math.min(2, stuckDays + (mins >= 10 ? 1 : 0) +
                             (mins >= 30 ? 1 : 0)),
             stuckDays: stuckDays, minutesOnBeat: Math.floor(mins) };
  }
  function pickHint4(beat, opts) {
    opts = isObj(opts) ? opts : {};
    var day = clampDay(opts.day), nowMs = Math.max(0, num(opts.now, 0));
    var t = hintTier(beat, day, opts.minutesOnBeat);
    var history = Array.isArray(opts.history) ? opts.history : [];
    var last = history.length ? history[history.length - 1] : null;
    function result(variant, rotated, why) {
      return { hid: beat.id + ':' + t.tier + ':' + variant,
               tier: t.tier, variant: variant,
               text: beat.hints[t.tier][variant],
               stuckDays: t.stuckDays, minutesOnBeat: t.minutesOnBeat,
               rotated: !!rotated, why: why };
    }
    /* stability window: same beat+tier+day, shown <15 min ago,
       not forced => keep it (no flicker between 1 s polls) */
    if (last && !opts.force && last.day === day &&
        nowMs - num(last.at, 0) < HINT_STABLE_MS) {
      var parts = String(last.hid).split(':');
      if (parts[0] === beat.id && Number(parts[1]) === t.tier &&
          (parts[2] === '0' || parts[2] === '1'))
        return result(Number(parts[2]), false, 'stable-window');
    }
    /* least-recently-shown variant in this tier; last shown
       overall is excluded unless it is the only candidate
       (it never is: 2 variants per tier) */
    var lastShownAt = [-1, -1];
    history.forEach(function (e, i) {
      var p = String(e.hid).split(':');
      if (p[0] === beat.id && Number(p[1]) === t.tier)
        lastShownAt[Number(p[2])] = i;
    });
    var variant = lastShownAt[0] <= lastShownAt[1] ? 0 : 1;
    if (last && last.hid === beat.id + ':' + t.tier + ':' + variant)
      variant = 1 - variant;
    return result(variant, !!last, last ? 'rotated-lru' : 'first');
  }
  /* Secondary paint segment: rotate on cadence, never repeat
     the previous segment when an alternative exists. */
  function pickSegment(segments, nowMs, lastSegmentId) {
    var list = (segments || []).filter(function (s) {
      return isObj(s) && s.text;
    });
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    var idx = Math.floor(Math.max(0, num(nowMs, 0)) / SEGMENT_MS) % list.length;
    if (list[idx].id === lastSegmentId) idx = (idx + 1) % list.length;
    return list[idx];
  }

  /* ---------- staging v3: enrich md3's staged beat ----------
     base: md3.stage() output (or null if md3 off/absent — then
     a minimal staged shape is built from beat+snap+union).
     session: {arrivedSince, lastNav:{beat,dist,at}, lastSegment}
     mutated by caller-owned core; this fn is pure given inputs
     except it returns session updates in out._session.        */
  function stage4(beat, beatIdx, base, snap, union, session, nowMs) {
    snap = isObj(snap) ? snap : {};
    union = isObj(union) ? union : { visited: {}, lifetimeJobs: 0 };
    session = isObj(session) ? session : {};
    nowMs = Math.max(0, num(nowMs, 0));
    var day = clampDay(snap.day);
    var jobs = Math.max(0, Math.floor(num(union.lifetimeJobs, 0)));
    var visited = union.visited || {};
    var out = {
      beat: beat.id, title: beat.title, beatIdx: beatIdx,
      progress: (beatIdx + 1) + '/8', done: false,
      phase: (base && base.phase) || 'approach',
      step: (base && base.step) || beat.criteria,
      criteria: beat.criteria,
      detail: (base && base.detail) || '',
      blocked: (base && base.blocked) || null,
      nav: (base && base.nav) || null,
      choiceWarning: (base && base.choiceWarning) || null,
      fallback: (base && base.fallback) || null,
      nextBeat: beatIdx + 1 < BEATS.length
        ? { id: BEATS[beatIdx + 1].id, title: BEATS[beatIdx + 1].title } : null,
      stuck: !!(base && base.stuck),
      md3On: !!snap.md3On,
      dawnEtaSec: null, trend: null, urgency: null,
      checklist: null, arrivedDwellMs: 0, addsInfo: false,
      _session: { arrivedSince: session.arrivedSince || null,
                  lastNav: session.lastNav || null,
                  lastSegment: session.lastSegment || null }
    };
    if (!out.fallback) {
      if (beat.id === 'word-with-kuzzo' && !snap.metKuzzo)
        out.fallback = { jobs: Math.min(jobs, 3), need: 3 };
      if (beat.id === 'prove-it' && num(snap.miNext, 0) < 1)
        out.fallback = { jobs: Math.min(jobs, 4), need: 4 };
      if (beat.id === 'end-of-week' && snap.miDone)
        out.fallback = { jobs: Math.min(jobs, 6), need: 6 };
    }
    if (snap.storyOff) { out.phase = 'paused'; out.blocked = 'story-off'; }
    /* wait beats: dawn ETA from shipped day clock (300 -> 0) */
    if ((beat.id === 'third-morning' || beat.id === 'end-of-week' ||
         beat.id === 'first-morning') && isFinite(num(snap.clock, NaN)))
      out.dawnEtaSec = Math.round(clamp(num(snap.clock, 0), 0, 300));
    if (beat.id === 'first-earner' && jobs < 1 && out.phase === 'approach')
      out.phase = 'wait-offer';
    if (beat.id === 'two-patches')
      out.checklist = [
        { patch: 'newbold', label: 'Newbold (Moss Street)', done: !!visited.newbold },
        { patch: 'deeplish', label: 'Deeplish (Tweedale Street)', done: !!visited.deeplish }];
    if (beat.id === 'whose-side' && !snap.choice) {
      out.urgency = day >= 6 ? 'drift-imminent' : day >= 5 ? 'window' : 'calm';
      if (!out.choiceWarning)
        out.choiceWarning = day >= 6
          ? 'Day 6: the week is deciding for you — your own road.'
          : 'Decide before Day 6 or it drifts to your own road (' +
            (6 - day) + (6 - day === 1 ? ' day' : ' days') + ' left).';
      if (out.phase !== 'paused') out.phase = 'choice-window';
    }
    /* approach trend from distance samples (>=5 s apart) */
    if (out.nav && isFinite(num(out.nav.dist, NaN))) {
      var prev = session.lastNav;
      if (prev && prev.beat === beat.id && nowMs - num(prev.at, 0) >= 5000) {
        var delta = num(out.nav.dist, 0) - num(prev.dist, 0);
        out.trend = delta <= -20 ? 'closing' : delta >= 20 ? 'drifting-away' : 'holding';
        out._session.lastNav = { beat: beat.id, dist: out.nav.dist, at: nowMs };
      } else if (!prev || prev.beat !== beat.id) {
        out._session.lastNav = { beat: beat.id, dist: out.nav.dist, at: nowMs };
      }
    }
    /* arrived-dwell watchdog: arrived long enough that the
       tick should have landed — name it, offer fallback,
       NEVER fake the tick */
    var arrived = out.nav && out.nav.band === 'arrived' &&
                  out.phase !== 'paused';
    if (arrived) {
      if (!session.arrivedSince || session.arrivedBeat !== beat.id) {
        out._session.arrivedSince = nowMs;
        out._session.arrivedBeat = beat.id;
      } else {
        out._session.arrivedSince = session.arrivedSince;
        out._session.arrivedBeat = beat.id;
      }
      out.arrivedDwellMs = Math.max(0, nowMs - out._session.arrivedSince);
      if (out.arrivedDwellMs >= ARRIVED_DWELL_MS) {
        out.phase = 'arrived-unregistered';
        out.blocked = out.blocked || 'arrived-not-registering';
        out.stuck = true;
      } else if (out.phase === 'approach') out.phase = 'arrive';
    } else {
      out._session.arrivedSince = null;
      out._session.arrivedBeat = null;
    }
    out.addsInfo = out.phase === 'arrived-unregistered' ||
      out.urgency === 'drift-imminent' || !out.md3On;
    return out;
  }

  /* ---------- co-op honest labels v2 ----------
     inp: md3 classifyCoop input + {md3Label, now,
     connectingSince, inRoomSince, peerCount, lastFrameAt,
     sendFailStreak}. Time-based degradation only ever makes
     the label MORE honest; never claims live/two-phone proof. */
  function classifyCoop4(inp) {
    inp = isObj(inp) ? inp : {};
    var nowMs = Math.max(0, num(inp.now, 0));
    var base = isObj(inp.md3Label) ? inp.md3Label : null;
    function r(mode, label, player, canSend, inviteOk, why) {
      return { mode: mode, label: label, playerLabel: player,
               canSend: !!canSend, inviteOk: !!inviteOk, why: why || null };
    }
    if (inp.killOff)
      return r('kill-switched',
        'kill-switched — ' + KEY + '=0, labels/hooks inert, solo + rooms untouched',
        'Co-op test', false, false, 'kill-switch');
    if (base && (base.mode === 'offline' || base.mode === 'degraded-no-send' ||
                 base.mode === 'socket-down' || base.mode === 'solo'))
      return r(base.mode, base.label, base.playerLabel,
               base.canSend, base.inviteOk, base.why);
    var connecting = (base && base.mode === 'connecting') ||
      /joining|creating|reconnecting/.test(String(inp.mpStatus || ''));
    var inRoom = !!(inp.mpRoom || inp.coopRoom) ||
      (base && base.mode === 'in-room-live-shaped');
    if (connecting && !inRoom) {
      var waited = inp.connectingSince != null
        ? Math.max(0, nowMs - num(inp.connectingSince, nowMs)) : 0;
      if (waited > CONNECTING_STUCK_MS)
        return r('relay-waking-or-down',
          'degraded — connecting for ' + Math.round(waited / 1000) +
          ' s on the /dale relay (cold start is ~30 s): relay waking or down, ' +
          'not in a room, invite will not work yet',
          'Still connecting…', false, false, 'relay-waking-or-down');
      return base ? r(base.mode, base.label, base.playerLabel,
                      base.canSend, base.inviteOk, base.why)
        : r('connecting', 'connecting — not in a room yet',
            'Connecting…', false, false, 'connecting');
    }
    if (!inRoom)
      return base ? r(base.mode, base.label, base.playerLabel,
                      base.canSend, base.inviteOk, base.why)
        : r('solo', 'not in a room — solo (unproven until two phones)',
            'Solo', !!inp.mpSend, false, null);
    var room = inp.mpRoom || inp.coopRoom || 'room';
    if (num(inp.sendFailStreak, 0) >= SEND_FAIL_STREAK)
      return r('degraded-send-failing',
        'degraded — in room ' + room + ' but last ' +
        Math.floor(num(inp.sendFailStreak, 0)) +
        ' sends failed: frames NOT reaching the relay, invite unreliable',
        'Co-op limited — sends failing', false, false, 'send-failing');
    var peerCount = Math.max(0, Math.floor(num(inp.peerCount, 0)));
    var inRoomFor = inp.inRoomSince != null
      ? Math.max(0, nowMs - num(inp.inRoomSince, nowMs)) : 0;
    if (peerCount === 0 && inRoomFor > ALONE_MS)
      return r('alone-in-room',
        'alone in room ' + room + ' for ' + Math.round(inRoomFor / 1000) +
        ' s — no mate yet, this is not co-op yet; invite link is the way in ' +
        '(unproven until a real two-phone test)',
        'In room — waiting for a mate', true, true, 'alone-in-room');
    var silentFor = inp.lastFrameAt
      ? Math.max(0, nowMs - num(inp.lastFrameAt, nowMs)) : 0;
    if (peerCount > 0 && inp.lastFrameAt && silentFor > PEER_SILENT_MS)
      return r('in-room-peer-silent',
        'live-shaped but peer-silent — room ' + room + ', no frame for ' +
        Math.round(silentFor / 1000) + ' s: mate may have dropped or ' +
        'backgrounded; unproven until a real two-phone test',
        'Co-op test — mate quiet', true, true, 'peer-silent');
    if (base) return r(base.mode, base.label, base.playerLabel,
                       base.canSend, base.inviteOk, base.why);
    return r('in-room-live-shaped',
      'live-shaped — room ' + room + ' via the shipped /dale socket; ' +
      'unproven until a real two-phone test',
      'Co-op test — in room', true, true, null);
  }

  /* ---------- send gate v2: md3 gate + duplicate rate-limit ---------- */
  function frameFingerprint(frame) {
    if (!isObj(frame)) return '';
    return String(frame.type || '') + '|' + String(frame.kind || '') +
           '|' + String(frame.from || '') + '|' +
           String(frame.seq != null ? frame.seq : (frame.id || ''));
  }
  function rateWindowMs(frame) {
    var t = frame && frame.type;
    if (t === 'dale:emote') return 1500;
    if (t === 'dale:hello' || t === 'dale:dropin' || t === 'dale:drop-in')
      return 5000;
    return 300;
  }
  function sendGate4(frame, ctx) {
    ctx = isObj(ctx) ? ctx : {};
    if (ctx.killOff) return { ok: false, why: 'kill-switch' };
    if (!isObj(frame) || typeof frame.type !== 'string' ||
        frame.type.indexOf('dale:') !== 0 || frame.type.length <= 5)
      return { ok: false, why: 'not-a-dale-frame' };
    if (SERVER_TYPES[frame.type]) return { ok: false, why: 'server-type-refused' };
    var bytes = 0;
    try { bytes = JSON.stringify(frame).length; } catch (e) { bytes = Infinity; }
    if (bytes > MAX_FRAME_BYTES) return { ok: false, why: 'over-8kib-relay-cap' };
    if (!ctx.hasSend) return { ok: false, why: 'degraded-no-send' };
    if (ctx.socketDown) return { ok: false, why: 'socket-down' };
    var lastAt = ctx.lastSentAt && ctx.lastSentAt[frameFingerprint(frame)];
    if (lastAt != null) {
      var wait = rateWindowMs(frame) - (num(ctx.now, 0) - num(lastAt, 0));
      if (wait > 0)
        return { ok: false, why: 'duplicate-rate-limited',
                 retryMs: Math.ceil(wait) };
    }
    return { ok: true, why: null };
  }

  /* ---------- core (adapters injected; node-testable) ----------
     story: {isOn(),state(),saveSection(),restore(s)}
     md3:   {isOn(),own(),stage(snap),coopLabel(),sendFrame(f)}
     md2:   {isOn(),own()}
     coop:  {readState()->classify input, send(f)->bool}       */
  function createCore(opts) {
    opts = isObj(opts) ? opts : {};
    var store = opts.store || null;
    var story = opts.story || null;
    var md3 = opts.md3 || null;
    var md2 = opts.md2 || null;
    var coop = opts.coop || null;
    var readMd3Save = typeof opts.readMd3Save === 'function'
      ? opts.readMd3Save : null;
    var now = typeof opts.now === 'function' ? opts.now : Date.now;
    var onAdvance = typeof opts.onAdvance === 'function' ? opts.onAdvance : null;
    var own = freshOwn(), errors = 0;
    try {
      var raw = store && store.get(SAVE_KEY);
      own = sanitizeOwn(raw ? JSON.parse(raw) : null);
    } catch (e) { errors++; own = freshOwn(); }
    function persist() {
      try { if (store) store.set(SAVE_KEY, JSON.stringify(own)); }
      catch (e) { errors++; }
    }
    function storyState() {
      try { return story && story.state ? story.state() : null; }
      catch (e) { errors++; return null; }
    }
    function storyOn() {
      try { return !!(story && (!story.isOn || story.isOn())); }
      catch (e) { return false; }
    }
    function md3On() {
      try { return !!(md3 && (!md3.isOn || md3.isOn())); }
      catch (e) { return false; }
    }
    /* union of every recorder: story ∪ md2 ∪ md3-save ∪ md4.
       md3's save is read even when md3 is killed — that is the
       point: killing md3 must not lose its recorded visits.   */
    function unionInputs(snap) {
      var visited = {};
      PATCHES.forEach(function (p) { if (own.visited[p]) visited[p] = true; });
      var jobs = own.lifetimeJobs;
      var st = storyState();
      if (st && isObj(st.visited)) PATCHES.forEach(function (p) {
        if (st.visited[p]) visited[p] = true;
      });
      function absorb(rec) {
        if (!isObj(rec)) return;
        if (isObj(rec.visited)) PATCHES.forEach(function (p) {
          if (rec.visited[p]) visited[p] = true;
        });
        jobs = Math.max(jobs, Math.floor(num(rec.lifetimeJobs, 0)));
      }
      try { absorb(md2 && md2.own ? md2.own() : null); } catch (e) { errors++; }
      try { absorb(md3 && md3.own ? md3.own() : null); } catch (e) { errors++; }
      try { absorb(readMd3Save ? readMd3Save() : null); } catch (e) { errors++; }
      var areaId = normalizeArea(snap && (snap.areaId != null ? snap.areaId : snap.area));
      if (areaId && PATCHES.indexOf(areaId) >= 0) visited[areaId] = true;
      return { visited: visited, lifetimeJobs: jobs };
    }
    function advanceOne(beat, snap, union) {
      if (!story || !story.restore || !story.saveSection || !storyOn())
        return false;
      var st = storyState();
      if (!st || BEAT_IDS[st.beat] !== beat.id) return false;
      var section = null;
      try { section = clone(story.saveSection()); } catch (e) { errors++; }
      if (!isObj(section)) return false;
      section.done = BEAT_IDS.slice(0, st.beat).concat([beat.id]);
      if (!isObj(section.visited)) section.visited = {};
      PATCHES.forEach(function (p) {
        if (union.visited[p]) section.visited[p] = true;
      });
      if (!isObj(section.choices)) section.choices = {};
      var how = howMet(beat, snap, union);
      if (beat.id === 'whose-side' && !section.choices['whose-side'])
        section.choices['whose-side'] =
          (how === 'firm-done') ? 'firm' : (snap.choice || 'own');
      if (!Array.isArray(section.history)) section.history = [];
      section.history.push({ id: beat.id, day: clampDay(snap.day), how: how });
      try { story.restore(section); } catch (e) { errors++; return false; }
      var after = storyState();
      if (!after || after.beat !== st.beat + 1) return false;
      own.advancedByMd4++;
      if (onAdvance) { try { onAdvance(clone(beat), how); } catch (e) { errors++; } }
      return true;
    }
    var pendingMet = null; /* {beat,count} md3-first-chance grace */
    var session = { arrivedSince: null, arrivedBeat: null,
                    lastNav: null, lastSegment: null,
                    connectingSince: null, inRoomSince: null,
                    lastFrameAt: null, sendFailStreak: 0 };
    function sync(snap) {
      snap = isObj(snap) ? snap : {};
      var advanced = [], deferred = null;
      try {
        var areaId = normalizeArea(snap.areaId != null ? snap.areaId : snap.area);
        if (areaId && PATCHES.indexOf(areaId) >= 0) own.visited[areaId] = true;
        advanceCounter(own, snap.day, num(snap.sideDone, 0) + num(snap.drops, 0));
        var union = unionInputs(snap);
        PATCHES.forEach(function (p) { if (union.visited[p]) own.visited[p] = true; });
        own.lifetimeJobs = Math.max(own.lifetimeJobs, union.lifetimeJobs);
        if (storyOn()) {
          for (var guard = 0; guard < BEATS.length; guard++) {
            var st = storyState();
            if (!st || st.beat >= BEATS.length) { pendingMet = null; break; }
            var beat = BEATS[st.beat];
            if (!beatMet(beat, snap, union)) { pendingMet = null; break; }
            /* md3 on: it polls the same union and gets first
               chance — md4 advances only if still unticked on
               the next sync. md3 off/absent: advance now.     */
            if (md3On() && !(pendingMet && pendingMet.beat === beat.id)) {
              pendingMet = { beat: beat.id, count: 1 };
              deferred = beat.id;
              break;
            }
            pendingMet = null;
            if (!advanceOne(beat, snap, union)) break;
            advanced.push(beat.id);
          }
        } else pendingMet = null;
        persist();
      } catch (e) { errors++; }
      return { advanced: advanced, deferred: deferred, own: clone(own) };
    }
    function stage(snap, forceHint) {
      snap = isObj(snap) ? snap : {};
      var st = storyState();
      var idx = st ? clamp(Math.floor(num(st.beat, 0)), 0, BEATS.length)
                   : clamp(Math.floor(num(snap.beatIdx, 0)), 0, BEATS.length);
      if (idx >= BEATS.length)
        return { done: true, progress: '8/8', phase: 'done',
                 step: 'First Week done. Rochdale is yours.',
                 criteria: '', blocked: null, choiceWarning: null,
                 hint: null, segment: null, nextBeat: null,
                 stuck: false, addsInfo: false };
      var beat = BEATS[idx];
      var union = unionInputs(snap);
      var base = null;
      if (md3On() && md3.stage) {
        try { base = md3.stage(snap); } catch (e) { errors++; }
        if (base && base.done) base = null;
        if (base && base.beat !== beat.id) base = null; /* stale md3 stage */
      }
      snap.md3On = md3On();
      var staged = stage4(beat, idx, base, snap, union, session, now());
      session.arrivedSince = staged._session.arrivedSince;
      session.arrivedBeat = staged._session.arrivedBeat;
      session.lastNav = staged._session.lastNav;
      delete staged._session;
      /* hint: minutes-on-beat from md3 stage if present */
      var minutes = base && base.hint ? num(base.hint.minutesOnBeat, 0)
                                      : num(snap.minutesOnBeat, 0);
      var hint = pickHint4(beat, { day: snap.day, minutesOnBeat: minutes,
        history: own.hintHistory[beat.id] || [], now: now(),
        force: !!forceHint });
      staged.hint = hint;
      /* long-stuck (tier 2): the rotating hint is new information
         md3's frozen line does not carry, so it may paint */
      if (hint.tier >= 2 && staged.phase !== 'paused')
        staged.addsInfo = true;
      if (hint.rotated || forceHint) {
        var hist = (own.hintHistory[beat.id] || []).concat(
          [{ hid: hint.hid, day: clampDay(snap.day), at: now() }]);
        own.hintHistory[beat.id] = hist.slice(-6);
        persist();
      }
      /* rotating secondary segment (anti-repetition paint) */
      var segments = [{ id: 'hint', text: hint.text },
                      { id: 'criteria', text: staged.criteria }];
      if (staged.fallback)
        segments.push({ id: 'fallback', text: 'or ' + staged.fallback.jobs +
                        '/' + staged.fallback.need + ' jobs' });
      if (staged.choiceWarning)
        segments.push({ id: 'choice', text: staged.choiceWarning });
      if (staged.phase === 'arrived-unregistered')
        segments.unshift({ id: 'arrived', text:
          'You are here but it has not registered — ' + staged.criteria });
      var seg = pickSegment(segments, now(), session.lastSegment);
      staged.segment = seg;
      if (seg) session.lastSegment = seg.id;
      staged.union = union;
      return staged;
    }

    /* ----- co-op hooks core ----- */
    var census = { sent: {}, recv: {}, dropped: 0, rateLimited: 0,
                   dupInbound: 0, sendFailures: 0, peers: {} };
    var msgSubs = [], sendSubs = [];
    var lastSentAt = {}, lastInboundAt = {};
    function coopInput() {
      var inp = {};
      try { inp = (coop && coop.readState && coop.readState()) || {}; }
      catch (e) { errors++; }
      inp.now = now();
      inp.sendFailStreak = session.sendFailStreak;
      inp.lastFrameAt = session.lastFrameAt;
      inp.peerCount = Object.keys(census.peers).length;
      /* connecting / in-room clocks (session; reset on change) */
      var connecting = /joining|creating|reconnecting/.test(
        String(inp.mpStatus || ''));
      if (connecting && !session.connectingSince)
        session.connectingSince = now();
      if (!connecting) session.connectingSince = null;
      inp.connectingSince = session.connectingSince;
      var inRoom = !!(inp.mpRoom || inp.coopRoom);
      if (inRoom && !session.inRoomSince) session.inRoomSince = now();
      if (!inRoom) session.inRoomSince = null;
      inp.inRoomSince = session.inRoomSince;
      if (md3 && md3.coopLabel) {
        try { inp.md3Label = md3.coopLabel(); } catch (e) { errors++; }
      }
      return inp;
    }
    function coopLabel() { return classifyCoop4(coopInput()); }
    function sendFrame(frame) {
      var inp = coopInput();
      var gate = sendGate4(frame, { killOff: !!inp.killOff,
        hasSend: !!inp.mpSend, socketDown: !!inp.socketDown,
        now: now(), lastSentAt: lastSentAt });
      if (!gate.ok) {
        census.dropped++;
        if (gate.why === 'duplicate-rate-limited') census.rateLimited++;
        return gate;
      }
      var res = null;
      if (md3On() && md3.sendFrame) {
        try { res = md3.sendFrame(frame); } catch (e) { res = null; }
        if (!isObj(res)) res = { ok: false, why: 'transport-refused' };
      } else {
        var ok = false;
        try { ok = !!(coop && coop.send && coop.send(frame)); }
        catch (e) { ok = false; }
        res = { ok: ok, why: ok ? null : 'transport-refused' };
      }
      if (res.ok) {
        census.sent[frame.type] = (census.sent[frame.type] || 0) + 1;
        lastSentAt[frameFingerprint(frame)] = now();
        session.sendFailStreak = 0;
      } else {
        census.sendFailures++;
        session.sendFailStreak++;
      }
      sendSubs.slice().forEach(function (fn) {
        try { fn(frame, res.ok); } catch (e) {}
      });
      return res;
    }
    function handleFrame(msg) {
      if (!isObj(msg) || typeof msg.type !== 'string') {
        census.dropped++; return false;
      }
      census.recv[msg.type] = (census.recv[msg.type] || 0) + 1;
      session.lastFrameAt = now();
      if (msg.type === 'dale:hello' && msg.from)
        census.peers[msg.from] = { ver: msg.ver, host: !!msg.host, seen: now() };
      if (msg.type === 'dale:peer-left' && msg.id) delete census.peers[msg.id];
      /* inbound duplicate suppression (relay echo / double-tap):
         counted, not re-forwarded to subscribers */
      if (DEDUPE_IN_TYPES[msg.type]) {
        var fp = frameFingerprint(msg);
        var lastAt = lastInboundAt[fp];
        lastInboundAt[fp] = now();
        if (lastAt != null && now() - lastAt < 500) {
          census.dupInbound++;
          return true;
        }
      }
      msgSubs.slice().forEach(function (fn) {
        try { fn(msg); } catch (e) {}
      });
      return true;
    }
    return {
      sync: sync, stage: stage,
      own: function () { return clone(own); },
      errors: function () { return errors; },
      saveSection: function () { return clone(own); },
      restore: function (data) {
        own = mergeOwn(own, data); persist(); return clone(own);
      },
      resetForTest: function () { own = freshOwn(); persist(); return clone(own); },
      coopLabel: coopLabel, sendFrame: sendFrame, handleFrame: handleFrame,
      census: function () { return clone(census); },
      session: function () { return clone(session); },
      onMessage: function (fn) {
        if (typeof fn === 'function') msgSubs.push(fn);
        return function () {
          var i = msgSubs.indexOf(fn); if (i >= 0) msgSubs.splice(i, 1);
        };
      },
      onSend: function (fn) {
        if (typeof fn === 'function') sendSubs.push(fn);
        return function () {
          var i = sendSubs.indexOf(fn); if (i >= 0) sendSubs.splice(i, 1);
        };
      }
    };
  }

  var kernel = {
    BEATS: clone(BEATS), BEAT_IDS: BEAT_IDS.slice(), beatById: beatById,
    normalizeArea: normalizeArea, sanitizeOwn: sanitizeOwn,
    mergeOwn: mergeOwn, advanceCounter: advanceCounter,
    beatMet: beatMet, howMet: howMet, hintTier: hintTier,
    pickHint4: pickHint4, pickSegment: pickSegment, stage4: stage4,
    classifyCoop4: classifyCoop4, sendGate4: sendGate4,
    frameFingerprint: frameFingerprint, createCore: createCore
  };

  /* ---------- host binding (browser splice; inert in node) ---------- */
  var root = typeof window !== 'undefined' ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (root.__NRMd4MissionsCoop) {
    if (typeof module !== 'undefined' && module && module.exports)
      module.exports = root.__NRMd4MissionsCoop;
    return;
  }
  function lsStore() {
    return {
      get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
      set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    };
  }
  var enabled = true;
  try {
    if (typeof localStorage !== 'undefined' &&
        localStorage.getItem(KEY) === '0') enabled = false;
  } catch (e) {}
  var stats = { err: null, ticks: 0, lastText: '', hooks: 'none' };
  var toastQueue = [];

  function adapter(name, methods) {
    /* never null: re-reads root per call, so load order or a
       later splice cannot strand this module with a dead adapter */
    var a = {};
    methods.forEach(function (m) {
      a[m] = function () {
        var cur = root[name];
        return cur && cur[m] ? cur[m].apply(cur, arguments) : null;
      };
    });
    a.isOn = function () {
      var cur = root[name];
      return !!(cur && (!cur.isOn || cur.isOn()));
    };
    return a;
  }
  function coopReadState() {
    var mp = root.__MP || null, ms = null;
    try { ms = mp && mp.state && mp.state(); } catch (e) {}
    var coop = root.__NRCoop || null, cs = null;
    try { cs = coop && coop.state && coop.state(); } catch (e) {}
    var status = (ms && ms.status) || (cs && cs.mpStatus) || 'off';
    return {
      killOff: !enabled,
      hasMP: !!mp,
      mpSend: !!(mp && typeof mp.send === 'function'),
      mpStatus: status,
      mpRoom: (ms && ms.room) || null,
      coopRoom: (cs && cs.room) || null,
      socketDown: /reconnecting|connect failed/.test(String(status))
    };
  }
  var core = createCore({
    store: (typeof localStorage !== 'undefined') ? lsStore() : null,
    story: adapter('__NRStoryWeek', ['state', 'saveSection', 'restore']),
    md3: adapter('__NRMd3MissionsCoop',
                 ['own', 'stage', 'coopLabel', 'sendFrame']),
    md2: adapter('__NRMd2Missions', ['own']),
    coop: {
      readState: coopReadState,
      send: function (frame) {
        var mp = root.__MP;
        return !!(mp && typeof mp.send === 'function' && mp.send(frame));
      }
    },
    readMd3Save: function () {
      try {
        var raw = localStorage.getItem(MD3_SAVE_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) { return null; }
    },
    onAdvance: function (beat) { toastQueue.push(beat); }
  });

  function hostSnap() {
    var snap = { anchors: {} };
    try {
      var s = (typeof S !== 'undefined' && S) ? S : (root.S || null);
      if (s) {
        snap.day = s.day; snap.sideDone = s.sideDone; snap.drops = s.drops;
        snap.clock = s.clock;
        snap.playing = !!s.playing; snap.paused = !!s.paused;
      }
    } catch (e) {}
    try { snap.custody = !!(typeof custody !== 'undefined' && custody); } catch (e) {}
    try {
      var mi = root.__MI94 && root.__MI94.state && root.__MI94.state();
      if (mi) {
        snap.metKuzzo = !!mi.metKuzzo; snap.miNext = num(mi.next, 0);
        snap.miDone = !!mi.done;
      }
    } catch (e) {}
    try {
      var sw = root.__NRStoryWeek;
      snap.storyOff = !sw || (sw.isOn && !sw.isOn());
      if (sw && sw.state) {
        var st = sw.state();
        snap.beatIdx = st ? st.beat : 0;
        snap.choice = (st && st.choices && st.choices['whose-side']) || null;
      }
    } catch (e) { snap.storyOff = true; }
    try {
      var p = (typeof player !== 'undefined' && player) ? player : root.player;
      var areaFn = (typeof areaOf === 'function') ? areaOf : root.areaOf;
      if (p && typeof areaFn === 'function')
        snap.areaId = normalizeArea(areaFn(p.x, p.z));
    } catch (e) {}
    try {
      var ms = root.__NRMissionsStage;
      if (ms && ms.stage) snap.primarySource = ms.stage().primary.source;
    } catch (e) {}
    return snap;
  }

  function paint(snap, staged, coop) {
    if (typeof document === 'undefined') return;
    try {
      var el = document.getElementById('nrMd4Week');
      var primaryOk = !snap.primarySource ||
        snap.primarySource === 'story' || snap.primarySource === 'free-roam';
      var coopDegraded = coop && (coop.mode === 'degraded-send-failing' ||
        coop.mode === 'in-room-peer-silent' ||
        coop.mode === 'relay-waking-or-down');
      /* silent unless md4 adds information md3's line lacks */
      var show = enabled && snap.playing && !snap.paused && primaryOk &&
        ((staged && !staged.done && staged.phase !== 'paused' &&
          staged.addsInfo) || coopDegraded);
      if (!show) { if (el) el.style.display = 'none'; stats.lastText = ''; return; }
      var parts = [];
      if (staged && staged.addsInfo && staged.phase !== 'paused') {
        if (!staged.md3On)
          parts.push('First Week ' + staged.progress + ' · ' + staged.title +
                     ' — ' + staged.step);
        if (staged.segment) parts.push(staged.segment.text);
        if (staged.trend === 'drifting-away')
          parts.push('drifting away from it');
      }
      if (coopDegraded) parts.push(coop.playerLabel);
      var text = parts.join(' · ');
      if (!text) { if (el) el.style.display = 'none'; return; }
      if (!el) {
        el = document.createElement('div');
        el.id = 'nrMd4Week';
        el.setAttribute('role', 'status');
        el.style.cssText = 'position:absolute;left:50%;top:122px;' +
          'transform:translateX(-50%);max-width:88%;z-index:34;' +
          'pointer-events:none;text-align:center;font-size:11px;' +
          'color:#cfe8ff;text-shadow:0 1px 3px #000;opacity:.92';
        (document.getElementById('hud') || document.body).appendChild(el);
      }
      if (text !== stats.lastText) { el.textContent = text; stats.lastText = text; }
      el.style.display = 'block';
    } catch (e) { stats.err = 'paint:' + (e && e.message || e); }
  }
  function flushToasts(snap) {
    if (!enabled || !snap.playing || snap.paused) return;
    var beat = toastQueue.shift();
    if (!beat) return;
    try {
      var fn = (typeof toast === 'function') ? toast : root.toast;
      if (typeof fn === 'function') fn('FIRST WEEK — ' + beat.title + ' ✓');
    } catch (e) {}
  }
  function tick(why) {
    if (!enabled) return { advanced: [], off: true };
    stats.ticks++;
    installHooks(); /* re-check subscription source (md3 toggled?) */
    var snap = hostSnap();
    var r = core.sync(snap);
    var staged = core.stage(snap);
    paint(snap, staged, core.coopLabel());
    flushToasts(snap);
    r.staged = staged; r.why = why || 'poll';
    return r;
  }

  /* ----- hooks: via md3 when on, direct __MP only when md3 off.
     Never both; __MP.send never wrapped by md4. Exact-off
     unsubscribes. ------------------------------------------------ */
  var unsubMessage = null, hookSource = 'none';
  function desiredSource() {
    var m3 = root.__NRMd3MissionsCoop;
    if (m3 && (!m3.isOn || m3.isOn()) && typeof m3.onMessage === 'function')
      return 'md3';
    var mp = root.__MP;
    if (mp && typeof mp.onMessage === 'function') return 'mp';
    return 'none';
  }
  function installHooks() {
    if (!enabled) return false;
    var want = desiredSource();
    if (want === hookSource && (unsubMessage || want === 'none'))
      return hookSource !== 'none';
    removeHooks();
    if (want === 'none') { stats.hooks = 'none'; return false; }
    var host = want === 'md3' ? root.__NRMd3MissionsCoop : root.__MP;
    var un = null;
    try {
      un = host.onMessage(function (msg) {
        if (enabled) core.handleFrame(msg);
      });
    } catch (e) { un = false; }
    unsubMessage = (typeof un === 'function') ? un : null;
    hookSource = unsubMessage ? want : 'none';
    stats.hooks = hookSource;
    return hookSource !== 'none';
  }
  function removeHooks() {
    if (unsubMessage) { try { unsubMessage(); } catch (e) {} unsubMessage = null; }
    hookSource = 'none';
    stats.hooks = 'removed';
  }
  var timer = null;
  function startTimer() {
    if (!timer && typeof setInterval === 'function' &&
        typeof window !== 'undefined')
      timer = setInterval(function () { tick('poll'); }, POLL_MS);
  }
  function setEnabled(v) {
    enabled = !!v;
    try { localStorage.setItem(KEY, enabled ? '1' : '0'); } catch (e) {}
    if (enabled) { installHooks(); startTimer(); tick('enable'); }
    else {
      if (timer) { clearInterval(timer); timer = null; }
      removeHooks();
      paint({ playing: false }, null, null);
    }
    return enabled;
  }

  function selfTest() {
    var checks = [];
    function chk(n, ok) { checks.push({ name: n, ok: !!ok }); }
    chk('kill-key', KEY === 'dale.md4MissionsCoopEnabled.v1');
    chk('save-key', SAVE_KEY === 'dale.md4MissionsCoop.v1');
    chk('eight-shipped-beats', BEAT_IDS.join() ===
      'first-morning,first-earner,word-with-kuzzo,prove-it,two-patches,' +
      'third-morning,whose-side,end-of-week');
    var text = JSON.stringify(BEATS).toLowerCase();
    chk('removed-cast-never-pointed-at',
      !/(^|[^a-z])ily([^a-z]|$)/.test(text) &&
      !/(^|[^a-z])bt([^a-z]|$)/.test(text) &&
      text.indexOf('kobe') < 0 && text.indexOf('master') < 0 &&
      text.indexOf('panda') < 0);
    chk('hint-variants-3x2', BEATS.every(function (b) {
      return b.hints.length === 3 && b.hints.every(function (h) {
        return h.length === 2 && h[0] !== h[1];
      });
    }));
    var h1 = pickHint4(BEATS[0], { day: 1, minutesOnBeat: 0, now: 0, history: [] });
    var h2 = pickHint4(BEATS[0], { day: 1, minutesOnBeat: 0,
      now: HINT_STABLE_MS + 1,
      history: [{ hid: h1.hid, day: 1, at: 0 }] });
    chk('hint-never-repeats-last', h1.hid !== h2.hid && h2.rotated);
    chk('coop-label-never-live',
      classifyCoop4({ mpRoom: 'ABC12', now: 0 })
        .label.indexOf('unproven until a real two-phone test') >= 0);
    chk('send-gate-rate-limits-duplicate', (function () {
      var f = { type: 'dale:emote', kind: 'wave' };
      var ctx = { hasSend: true, now: 1000,
                  lastSentAt: {} };
      ctx.lastSentAt[frameFingerprint(f)] = 900;
      return sendGate4(f, ctx).why === 'duplicate-rate-limited';
    })());
    chk('merge-never-rewinds',
      mergeOwn({ lifetimeJobs: 5, visited: { newbold: 1 } },
               { lifetimeJobs: 2, visited: { deeplish: 1 } })
        .lifetimeJobs === 5);
    chk('no-host-error', !stats.err);
    return { ok: checks.every(function (c) { return c.ok; }),
             version: VERSION, checks: checks };
  }

  var api = {
    version: VERSION, key: KEY, saveKey: SAVE_KEY, kernel: kernel,
    isOn: function () { return enabled; },
    setEnabled: setEnabled,
    on: function () { return setEnabled(true); },
    off: function () { return setEnabled(false); },
    stage: function (snap) { return core.stage(snap || hostSnap()); },
    objective: function () { return core.stage(hostSnap()); },
    nextHint: function () { return core.stage(hostSnap(), true).hint; },
    sync: function () { return tick('api'); },
    coopLabel: function () { return core.coopLabel(); },
    sendFrame: function (frame) {
      if (!enabled) return { ok: false, why: 'kill-switch' };
      return core.sendFrame(frame);
    },
    onMessage: function (fn) { return core.onMessage(fn); },
    onSend: function (fn) { return core.onSend(fn); },
    saveSection: function () { return core.saveSection(); },
    restore: function (data) { return core.restore(data); },
    state: function () {
      var snap = hostSnap();
      return { version: VERSION, key: KEY, saveKey: SAVE_KEY, on: enabled,
               stats: clone(stats), own: core.own(), errors: core.errors(),
               staged: core.stage(snap), coop: core.coopLabel(),
               census: core.census() };
    },
    selfTest: selfTest, _core: createCore
  };
  root.__NRMd4MissionsCoop = api;
  if (typeof module !== 'undefined' && module && module.exports)
    module.exports = api;

  if (enabled && typeof window !== 'undefined') {
    installHooks(); startTimer(); tick('boot');
  }
})();

