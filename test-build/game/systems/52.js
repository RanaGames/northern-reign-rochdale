/*NR-MD3-missions-coop*/
/* =====================================================================
   NORTHERN REIGN — MASTER WAVE 3 / FIRSTWEEK-MISSIONS + COOP
   master-wave3/missions-coop/module.js  (additive; base untouched)

   Base audited: test-build-dev/index.html
   md5 ec8028b410c0665ddc81f011041a8be3 (24,626,595 B) — wave 2
   spliced: __NRMd2Missions + __NRMD2Coop are IN this base, as are
   __NRStoryWeek, __NRMissionsStage, __NRCoop, __NRCoopHooks, __MP.
   Kill switch: localStorage 'dale.md3MissionsCoopEnabled.v1'
   absent/'1' = ON, '0' = exact off (no paint, no advance, onMessage
   unsubscribed, __MP.send unwrap-restored, timers cleared; shipped
   + wave-2 behaviour restored, solo/co-op rooms untouched).
   Own progress key: 'dale.md3MissionsCoop.v1' (HQ registers both
   keys flag-on in SAVE_KEYS at splice). Saves are ADDITIVE: this
   module never writes dale.storyWeek.v1 / dale.md2Missions.v1 /
   dale.save.v1; its saveSection()/restore() merge forward only
   (union visited, max counters), so an older save can never rewind
   it and it can never rewind anyone else. No eval, ZERO economy
   writes, no reward/pay/standing change, no new storyline, no new
   named characters, parley/choice never auto-pops.

   AUDIT of ec8028b4 — what wave 3 adds over wave 2 (all measured
   in this base, not assumed):
   1. WAVE-2 WRAPS NEVER ATTACHED. __NRMd2Missions spliced as its
      own <script type="text/nr-deferred"> block (L126935); startDay/jobDone/jobDoneDebt
      are main-IIFE closure-private, so probe stats.wraps =
      {startDay:false, jobDone:false, jobDoneDebt:false}. Its 1 s
      poll still detects beats, but the dawn pre-capture never
      runs: jobs finished after the last poll before startDay()
      zeroes S.sideDone/S.drops are lost from lifetimeJobs, and a
      backgrounded/locked phone across dawn loses the whole tail
      of the day. Fallback thresholds (3/4/6 jobs) can therefore
      stall a beat that was genuinely earned.
   2. VISITED IS NEVER UNIONED. md2 hostSnap reads
      snap.storyVisited (L127609) and sync() ignores it. If the
      md2 own-save is cleared/corrupt (or predates a patch visit
      the story overlay recorded), Two Patches demands a revisit
      the player already made; conversely story visited{} is
      still never recorded by the shipped overlay (area-object
      bug, wave-2 NOTES) so md2 is the only recorder — kill md2
      (dale.md2MissionsEnabled.v1='0') and the week soft-locks at
      Two Patches again, with the objective line gone too.
   3. STORY-OFF STILL PAINTS. If dale.storyWeekEnabled.v1='0',
      md2 correctly never advances the overlay — but its paint()
      still shows "First Week n/8 …" forever: an objective that
      cannot tick. Same shape if __NRStoryWeek is absent.
   4. HINTS ESCALATE BY DAY ONLY. md2 hint tier = days past
      dayHint; a player stuck 40 minutes on Day 1 sees the same
      plain hint, and no "counts when…" criteria, bearing, or
      arrival staging is ever shown. Whose Side drift warning
      only appears once that beat is current at Day 5+; reach it
      late (Day 6+) and the cascade drifts it to 'own' before
      the player ever sees a choice exists.
   5. CO-OP LABELS OVERSELL BY OMISSION. __NRCoop.state() gives
      transport/mpStatus but no honest label: inviteLink() is
      handed out even when transport='mp' (no send export —
      drop-in/emote/hello frames silently never sent),
      applyWorld is record-only in __NRCoopHooks (clock/weather
      NOT applied) with nothing saying so, __MP.send returning
      false (socket closed/reconnecting) is indistinguishable
      from success to callers that ignore the boolean, and
      __NRCoop.onFrame drops every frame without msg.from
      (welcome/peer-joined/error), so the host-hello-on-join fix
      exists only inside the md2 core — which nobody drives
      (no create/join/tick call sites in base) and whose
      singleton nevertheless answers peer-joined with a hello.
   6. CAST REMOVALS. Ily/BT are out for now, Master Self/Kobe
      permanently (md2 removals). Shipped beat text still names
      Ily in cast/outro; staging/hints here never direct the
      player to a removed person (asserted in selfTest).

   WHAT THIS MODULE DOES (delegate-first, additive):
   - First Week staging v2: phase (approach/arrive/blocked/wait/
     choice-window/done/paused), compass bearing + distance band
     to the live leader anchor, one "counts when…" criteria line
     per beat, next-beat preview, choice-window warning already
     during Third Morning, drift countdown on Whose Side.
     Paints ONE small line (#nrMd3Week, top:104px) only when
     blocked, stuck, in the choice window, or md2 is absent/off
     (then it carries the full step) — silent otherwise so it
     never competes with md2's line or a live mission objective.
   - Objective hints: tier escalates by minutes-on-beat AND days
     past dayHint (plain -> street anchor -> fallback route),
     stable within a sitting, never repeats the last hint shown
     for that beat. Existing cast/streets only.
   - Soft-lock guards: visited = story ∪ md2 ∪ md3; lifetime
     jobs = max(md2, md3's own monotonic counter — independent,
     so killing md2 cannot soft-lock the fallbacks); a beat met
     on union inputs but not ticked advances through the story
     overlay's own forward-only restore(), verified by re-read
     (md2 gets first chance in normal play; the restore seam
     makes a double attempt a no-op, never a double tick).
     Story overlay off/absent = paused label, no paint, no
     advance. Unmet beats are NEVER auto-completed: the watchdog
     only names the blocker + fallback progress.
   - Co-op honest labels: classify() over __MP/__NRCoop/md2-coop
     state into solo/offline/no-transport/degraded-no-send/
     socket-down/connecting/in-room-live-shaped/version-
     mismatch/world-record-only/stale-peers, each with a dev
     label (never "live", never "two-phone proven") and a short
     player label. Invite/drop-in availability is reported as
     actually-sendable or not, with the reason.
   - send/onMessage hooks: ONE __MP.onMessage registration
     (unsubscribe returned by __MP is kept and used on off),
     frame census + last-seen per type, peer hello/version/host
     tracking, subscriber hooks onMessage(fn)/onSend(fn), and a
     delegate-first __MP.send census wrap (original restored
     byte-identical on off; frames pass through untouched).
     sendFrame() returns {ok,why} — dale:* client frames only,
     server types refused, 8 KiB relay cap, kill/degraded named.
     Hello-on-peer-joined is re-sent ONLY if the md2 core is
     absent/off (it already does it; a second hello would spam
     version-mismatch toasts in __NRCoop).
   Census: +1 interval (1000 ms), 1 onMessage handler, 1 send
   wrap, 1 lazy DOM element, 2 localStorage keys, 0 eval,
   0 save sections written, 0 economy writes, 0 new sockets.
   SPLICE (HQ only): own <script type="text/nr-deferred"> block at file tail AFTER the
   md2 missions/coop blocks (L126935/L128535 in this base), so
   __NRStoryWeek/__NRMd2Missions/__NRCoop/__NRMD2Coop/__MP all
   exist. Standalone (node) it is kernel-only and inert.
   API: window.__NRMd3MissionsCoop {version,key,saveKey,kernel,
   isOn,setEnabled,on,off,stage,objective,coopLabel,sendFrame,
   onMessage,onSend,state,saveSection,restore,selfTest,_core}.
   ===================================================================== */
(function () {
  'use strict';
  var VERSION = 'md3-missions-coop-1';
  var KEY = 'dale.md3MissionsCoopEnabled.v1';
  var SAVE_KEY = 'dale.md3MissionsCoop.v1';
  var POLL_MS = 1000;
  var PATCHES = ['newbold', 'deeplish', 'spotland'];
  var REMOVED_CAST = ['ily', 'bt', 'kobe', 'master-self', 'master'];
  var MAX_FRAME_BYTES = 8192;
  var STALE_MS = 3000;
  var SERVER_TYPES = { 'dale:welcome': 1, 'dale:peer-joined': 1,
    'dale:peer-left': 1, 'dale:error': 1, 'dale:leave': 1 };

  /* Shipped 8 beats (ids/titles/dayHints verbatim from
     __NRStoryWeek). criteria = what actually ticks it, in plain
     words, incl. the fallback route. Hints: existing cast and
     streets only; nobody removed is ever pointed at. */
  var BEATS = [
    { id: 'first-morning', dayHint: 1, title: 'First Morning', anchor: 'sunny',
      criteria: 'Counts when you stand in Newbold — or Day 2 dawns.',
      hints: ['Head for Moss Street in Newbold.',
              'Moss Street, Newbold — Sunny and Immy are based there.',
              'Day 2 dawn counts too, but Moss Street is the proper way.'] },
    { id: 'first-earner', dayHint: 1, title: 'First Earner', anchor: null,
      criteria: 'Counts when any phone job or Line drop is finished.',
      hints: ['Any phone job counts. Take the first txt that suits.',
              'Courier, fraud, swipe, debt, chop — or a Line drop. Any one finishes this.',
              'Offers txt through while you are free. Stay out of custody and wait for the buzz.'] },
    { id: 'word-with-kuzzo', dayHint: 2, title: 'A Word With Kuzzo', anchor: 'kuzzo',
      criteria: 'Counts when you have seen Kuzzo — or 3 jobs finished in total.',
      hints: ['Kuzzo holds Ings Lane, Spotland. Go and see him.',
              'Ings Lane, Spotland — talk to Kuzzo in person.',
              'Chain off or stalled? 3 finished jobs in total also opens this.'] },
    { id: 'prove-it', dayHint: 3, title: 'Prove It', anchor: 'kuzzo',
      criteria: 'Counts when Prove It is done — or 4 jobs finished in total.',
      hints: ['Accept Prove It on the phone when Kuzzo txts it.',
              'Rehan holds the pickup; Spotland Road is the drop. No detours.',
              'Chain off or stalled? 4 finished jobs in total also counts.'] },
    { id: 'two-patches', dayHint: 4, title: 'Two Patches', anchor: null,
      criteria: 'Counts once you have stood in both Newbold and Deeplish.',
      hints: ['Stand in Newbold and in Deeplish. Order does not matter.',
              'Moss Street covers Newbold; Tweedale Street covers Deeplish.',
              'Just passing through counts — cross the patch boundary and it registers.'] },
    { id: 'third-morning', dayHint: 3, title: 'Third Morning', anchor: null,
      criteria: 'Counts at Day 3 dawn. Nothing to fetch.',
      hints: ['Reach Day 3. Graft, explore, keep Heat down.',
              'Nothing to fetch: this one is about lasting to the third morning.',
              'Sleep the days off however you like — Day 3 dawn ticks it.'] },
    { id: 'whose-side', dayHint: 5, title: 'Whose Side', anchor: null,
      criteria: 'Counts when you decide — Firm, family, or your own road. Day 6 decides for you.',
      hints: ['Firm, family, or your own road. Your call, whenever you make it.',
              'No panel will ambush you: the choice waits until you make it.',
              'Leave it to Day 6 and the week decides — your own road.'] },
    { id: 'end-of-week', dayHint: 7, title: 'End of the First Week', anchor: null,
      criteria: 'Counts at Day 7 dawn — or Firm done with 6 jobs in total.',
      hints: ['See it through to Day 7.',
              'Firm chain finished plus 6 jobs in total can close the week early.',
              'Day 7 dawn ends the first week either way.'] }
  ];
  var BEAT_IDS = BEATS.map(function (b) { return b.id; });

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (e) { return null; } }
  function clampDay(v) { return Math.max(1, Math.min(999, Math.floor(num(v, 1)))); }
  function ptOf(p) {
    if (!isObj(p) || !isFinite(num(p.x, NaN)) || !isFinite(num(p.z, NaN))) return null;
    return { x: num(p.x, 0), z: num(p.z, 0) };
  }
  function normalizeArea(a) {
    if (typeof a === 'string') return a || null;
    if (isObj(a) && typeof a.id === 'string') return a.id;
    return null;
  }
  /* Compass bearing player->anchor. World +x = east, +z = south
     (screen-down in the shipped minimap transform), so north=-z. */
  function bearingOf(from, to) {
    if (!from || !to) return null;
    var dx = to.x - from.x, dz = to.z - from.z;
    var d = Math.hypot(dx, dz);
    if (d < 1) return { dist: Math.round(d), compass: 'here', band: 'arrived' };
    var ang = Math.atan2(dx, -dz) * 180 / Math.PI; /* 0=N, 90=E */
    var dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    var compass = dirs[Math.round(((ang + 360) % 360) / 45) % 8];
    var band = d <= 60 ? 'arrived' : d <= 250 ? 'close' :
               d <= 900 ? 'a walk' : d <= 2500 ? 'a drive' : 'across town';
    return { dist: Math.round(d), compass: compass, band: band };
  }

  /* ---------- own progress (additive; merge-forward only) ---------- */
  function freshOwn() {
    return { v: 1, visited: {}, lifetimeJobs: 0, lastDay: null,
             lastDayCount: 0, lastHint: {}, beatSince: null,
             advancedByMd3: 0, driftWarned: false };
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
    if (isObj(raw.lastHint)) BEAT_IDS.forEach(function (id) {
      var h = raw.lastHint[id];
      if (isObj(h)) {
        var hi = Math.floor(num(h.idx, -1));
        if (hi >= 0 && hi < 3) o.lastHint[id] = { idx: hi, day: clampDay(h.day) };
      }
    });
    if (isObj(raw.beatSince) && BEAT_IDS.indexOf(raw.beatSince.id) >= 0)
      o.beatSince = { id: raw.beatSince.id,
                      at: Math.max(0, num(raw.beatSince.at, 0)),
                      day: clampDay(raw.beatSince.day) };
    o.advancedByMd3 = Math.max(0, Math.floor(num(raw.advancedByMd3, 0)));
    o.driftWarned = !!raw.driftWarned;
    return o;
  }
  /* Forward-only merge: union visited, max counters. Never rewinds. */
  function mergeOwn(base, incoming) {
    var a = sanitizeOwn(base), b = sanitizeOwn(incoming);
    PATCHES.forEach(function (p) { if (b.visited[p]) a.visited[p] = true; });
    a.lifetimeJobs = Math.max(a.lifetimeJobs, b.lifetimeJobs);
    a.advancedByMd3 = Math.max(a.advancedByMd3, b.advancedByMd3);
    a.driftWarned = a.driftWarned || b.driftWarned;
    if (b.lastDay != null && (a.lastDay == null || b.lastDay > a.lastDay)) {
      a.lastDay = b.lastDay; a.lastDayCount = b.lastDayCount;
    }
    BEAT_IDS.forEach(function (id) {
      if (b.lastHint[id] && !a.lastHint[id]) a.lastHint[id] = b.lastHint[id];
    });
    if (!a.beatSince && b.beatSince) a.beatSince = b.beatSince;
    return a;
  }
  /* Monotonic lifetime counter over per-day shipped counters
     (same proven algorithm as md2; independent copy so killing
     md2 cannot soft-lock the job fallbacks). Day jump adds only
     today's count — earlier days were delta-counted as they ran,
     and lastDayCount is persisted so a locked phone across dawn
     loses at most the jobs after the final poll, never a day
     already counted. Backwards day (older save): rebaseline. */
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

  /* ---------- beat predicates: shipped rules, union inputs ----------
     snap: {day, metKuzzo, miNext, miDone, choice}
     union: {visited:{}, lifetimeJobs}  (story ∪ md2 ∪ md3)     */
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
  function anchorFor(beat, snap, union) {
    var anchors = (snap && snap.anchors) || {};
    var visited = (union && union.visited) || {};
    switch (beat.id) {
      case 'first-morning': return ptOf(anchors.sunny) || ptOf(anchors.immy);
      case 'word-with-kuzzo':
      case 'prove-it': return ptOf(anchors.kuzzo);
      case 'two-patches':
        if (!visited.newbold) return ptOf(anchors.sunny) || ptOf(anchors.immy);
        if (!visited.deeplish) return ptOf(anchors.chico);
        return null;
      default: return null;
    }
  }

  /* ---------- hints: minutes-on-beat AND days escalation ---------- */
  function pickHint(beat, day, minutesOnBeat, lastHint) {
    day = clampDay(day);
    var stuckDays = Math.max(0, day - beat.dayHint);
    var mins = Math.max(0, num(minutesOnBeat, 0));
    var tier = Math.min(2, stuckDays + (mins >= 10 ? 1 : 0) + (mins >= 30 ? 1 : 0));
    if (isObj(lastHint) && lastHint.day === day &&
        lastHint.idx >= 0 && lastHint.idx < 3 && tier <= lastHint.idx)
      return { idx: lastHint.idx, tier: tier, stuckDays: stuckDays,
               minutesOnBeat: Math.floor(mins), text: beat.hints[lastHint.idx] };
    var idx = tier;
    if (isObj(lastHint) && idx === lastHint.idx && lastHint.day !== day)
      idx = (idx + 1) % 3; /* never repeat yesterday's hint */
    return { idx: idx, tier: tier, stuckDays: stuckDays,
             minutesOnBeat: Math.floor(mins), text: beat.hints[idx] };
  }

  /* ---------- staging v2: one beat, honestly phased ---------- */
  function stageBeat(beat, beatIdx, snap, union, own, nowMs) {
    snap = isObj(snap) ? snap : {};
    union = isObj(union) ? union : { visited: {}, lifetimeJobs: 0 };
    own = isObj(own) ? own : freshOwn();
    var day = clampDay(snap.day);
    var jobs = Math.max(0, Math.floor(num(union.lifetimeJobs, 0)));
    var visited = union.visited || {};
    var anchor = anchorFor(beat, snap, union);
    var player = ptOf(snap.player);
    var nav = (anchor && player) ? bearingOf(player, anchor) : null;
    var since = (own.beatSince && own.beatSince.id === beat.id)
      ? own.beatSince : null;
    var minutes = since ? Math.max(0, (num(nowMs, 0) - since.at) / 60000) : 0;
    var hint = pickHint(beat, day, minutes, own.lastHint[beat.id]);
    var out = {
      beat: beat.id, title: beat.title, progress: (beatIdx + 1) + '/8',
      beatIdx: beatIdx, done: false, phase: 'approach',
      step: snap.md2Step || beat.criteria, criteria: beat.criteria,
      detail: snap.md2Detail || '', blocked: snap.md2Blocked || null,
      anchor: anchor, nav: nav, hint: hint,
      stuck: hint.tier >= 1 || !!snap.md2Blocked,
      choiceWarning: null,
      nextBeat: beatIdx + 1 < BEATS.length
        ? { id: BEATS[beatIdx + 1].id, title: BEATS[beatIdx + 1].title } : null,
      fallback: null
    };
    /* fallback progress where a job route exists */
    if (beat.id === 'word-with-kuzzo' && !snap.metKuzzo)
      out.fallback = { jobs: Math.min(jobs, 3), need: 3 };
    if (beat.id === 'prove-it' && num(snap.miNext, 0) < 1)
      out.fallback = { jobs: Math.min(jobs, 4), need: 4 };
    if (beat.id === 'end-of-week' && snap.miDone)
      out.fallback = { jobs: Math.min(jobs, 6), need: 6 };
    /* phase + blockers the md2 line does not name */
    if (snap.storyOff) { out.phase = 'paused'; out.blocked = 'story-off'; }
    else if (beat.id === 'whose-side' && !snap.choice) {
      out.phase = 'choice-window';
      out.choiceWarning = day >= 6
        ? 'Day 6: the week is deciding for you — your own road.'
        : 'Decide before Day 6 or it drifts to your own road (' +
          (6 - day) + (6 - day === 1 ? ' day' : ' days') + ' left).';
      if (day >= 5) out.blocked = out.blocked || 'choice-drifting';
    } else if (beat.id === 'third-morning' && !snap.choice) {
      /* warn BEFORE the choice beat is current, so a late cascade
         can never drift it unseen */
      out.choiceWarning = 'Whose Side is next: Firm, family, or your own ' +
        'road — Day 6 decides if you do not.';
      out.phase = 'wait';
    } else if (beat.id === 'third-morning' || beat.id === 'end-of-week') {
      out.phase = 'wait';
    } else if (out.blocked) {
      out.phase = 'blocked';
    } else if (nav && nav.band === 'arrived') {
      out.phase = 'arrive';
    } else if (beat.id === 'two-patches') {
      var missing = [];
      if (!visited.newbold) missing.push('Newbold (Moss Street)');
      if (!visited.deeplish) missing.push('Deeplish (Tweedale Street)');
      out.step = snap.md2Step || (missing.length
        ? 'Show your face in ' + missing.join(' and ') : 'Both patches seen');
      out.detail = snap.md2Detail ||
        ((visited.newbold ? 1 : 0) + (visited.deeplish ? 1 : 0)) + '/2 patches';
      out.phase = missing.length ? 'approach' : 'arrive';
    }
    if (snap.custody && out.phase !== 'paused') {
      out.blocked = out.blocked || 'custody';
      if (out.phase === 'approach') out.phase = 'blocked';
    }
    return out;
  }

  /* ---------- co-op honest classification ----------
     input: {killOff, hasMP, mpSend, mpStatus, mpRoom, mpPeers,
             coopMode, coopTransport, coopRoom, worldRecordOnly,
             versionMismatch, stalePeers, socketDown}
     Never returns a label claiming live/two-phone proof.       */
  function classifyCoop(inp) {
    inp = isObj(inp) ? inp : {};
    function r(mode, label, player, canSend, inviteOk, why) {
      return { mode: mode, label: label, playerLabel: player,
               canSend: !!canSend, inviteOk: !!inviteOk, why: why || null };
    }
    if (inp.killOff)
      return r('kill-switched',
        'kill-switched — ' + KEY + '=0, labels/hooks inert, solo + rooms untouched',
        'Co-op test', false, false, 'kill-switch');
    if (!inp.hasMP)
      return r('offline', 'offline — no __MP transport, solo only',
        'Solo', false, false, 'no-transport');
    if (!inp.mpSend)
      return r('degraded-no-send',
        'degraded — __MP present but no send export: presence only, ' +
        'hello/drop-in/emote frames NOT sent, invite will not work',
        'Co-op limited — invites off', false, false, 'no-send-export');
    var inRoom = !!(inp.mpRoom || inp.coopRoom);
    if (inp.socketDown && inRoom)
      return r('socket-down',
        'degraded — in room ' + (inp.mpRoom || inp.coopRoom) +
        ' but socket down/reconnecting: sends failing, peers may be stale',
        'Reconnecting…', false, false, 'socket-down');
    if (!inRoom) {
      var st = String(inp.mpStatus || 'off');
      if (/joining|creating|connected|reconnecting/.test(st))
        return r('connecting',
          'connecting — ' + st + ' (relay cold start can take ~30 s; not in a room yet)',
          'Connecting…', false, false, 'connecting');
      return r('solo', 'not in a room — solo (send path present, unproven until two phones)',
        'Solo', true, false, null);
    }
    var notes = [];
    if (inp.versionMismatch) notes.push('a mate is on a different build — co-op limited');
    if (inp.worldRecordOnly) notes.push('host clock/weather recorded only, NOT applied');
    if (inp.stalePeers > 0) notes.push(inp.stalePeers + ' peer(s) stale >3 s');
    return r('in-room-live-shaped',
      'live-shaped — room ' + (inp.mpRoom || inp.coopRoom) + ' via __MP.send ' +
      'on the shipped /dale socket; unproven until a real two-phone test' +
      (notes.length ? '; ' + notes.join('; ') : ''),
      inp.versionMismatch ? 'Co-op limited — different build' : 'Co-op test — in room',
      true, true, notes.length ? notes.join('; ') : null);
  }
  /* Outbound gate: honest {ok,why}, mirrors __MP.send refusals. */
  function sendGate(frame, ctx) {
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
    return { ok: true, why: null };
  }

  /* ---------- core (storage + adapters injected; node-testable) ----------
     story: {isOn(),state(),saveSection(),restore(s)}  __NRStoryWeek
     md2:   {isOn(),own()->{visited,lifetimeJobs},stage()->{step,...}}
     coop:  {send(frame)->bool, onMessage(fn)->unsub|false,
             readState()->classifyCoop input, helloFrame()->frame|null,
             md2CoopActive()->bool}                              */
  function createCore(opts) {
    opts = isObj(opts) ? opts : {};
    var store = opts.store || null;
    var story = opts.story || null;
    var md2 = opts.md2 || null;
    var coop = opts.coop || null;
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
    /* union of every recorder: story ∪ md2 ∪ md3 (+ live area) */
    function unionInputs(snap) {
      var visited = {};
      PATCHES.forEach(function (p) { if (own.visited[p]) visited[p] = true; });
      var st = storyState();
      if (st && isObj(st.visited)) PATCHES.forEach(function (p) {
        if (st.visited[p]) visited[p] = true;
      });
      var jobs = own.lifetimeJobs;
      try {
        var m2 = md2 && md2.own ? md2.own() : null;
        if (isObj(m2)) {
          if (isObj(m2.visited)) PATCHES.forEach(function (p) {
            if (m2.visited[p]) visited[p] = true;
          });
          jobs = Math.max(jobs, Math.floor(num(m2.lifetimeJobs, 0)));
        }
      } catch (e) { errors++; }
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
      if (!after || after.beat !== st.beat + 1) return false; /* never claim a tick that did not land */
      own.advancedByMd3++;
      if (onAdvance) { try { onAdvance(clone(beat), how); } catch (e) { errors++; } }
      return true;
    }
    function sync(snap) {
      snap = isObj(snap) ? snap : {};
      var advanced = [];
      try {
        var areaId = normalizeArea(snap.areaId != null ? snap.areaId : snap.area);
        if (areaId && PATCHES.indexOf(areaId) >= 0) own.visited[areaId] = true;
        advanceCounter(own, snap.day, num(snap.sideDone, 0) + num(snap.drops, 0));
        var union = unionInputs(snap);
        /* seed own visited from the union so a cleared md2/story
           save can never demand a revisit already made */
        PATCHES.forEach(function (p) { if (union.visited[p]) own.visited[p] = true; });
        own.lifetimeJobs = Math.max(own.lifetimeJobs, union.lifetimeJobs);
        if (storyOn()) {
          for (var guard = 0; guard < BEATS.length; guard++) {
            var st = storyState();
            if (!st || st.beat >= BEATS.length) break;
            var beat = BEATS[st.beat];
            if (!beatMet(beat, snap, union)) break;
            if (!advanceOne(beat, snap, union)) break;
            advanced.push(beat.id);
          }
        }
        /* beat-since bookkeeping for hint escalation */
        var st2 = storyState();
        var curId = st2 && st2.beat < BEATS.length ? BEAT_IDS[st2.beat] : null;
        if (curId && (!own.beatSince || own.beatSince.id !== curId))
          own.beatSince = { id: curId, at: now(), day: clampDay(snap.day) };
        if (!curId) own.beatSince = null;
        persist();
      } catch (e) { errors++; }
      return { advanced: advanced, own: clone(own) };
    }
    function stage(snap) {
      snap = isObj(snap) ? snap : {};
      var st = storyState();
      var idx = st ? clamp(Math.floor(num(st.beat, 0)), 0, BEATS.length)
                   : clamp(Math.floor(num(snap.beatIdx, 0)), 0, BEATS.length);
      if (idx >= BEATS.length)
        return { done: true, progress: '8/8', phase: 'done',
                 step: 'First Week done. Rochdale is yours.',
                 criteria: '', blocked: null, choiceWarning: null,
                 hint: null, nextBeat: null, stuck: false };
      var union = unionInputs(snap);
      var staged = stageBeat(BEATS[idx], idx, snap, union, own, now());
      var prev = own.lastHint[BEATS[idx].id];
      if (!isObj(prev) || prev.idx !== staged.hint.idx ||
          prev.day !== clampDay(snap.day)) {
        own.lastHint[BEATS[idx].id] =
          { idx: staged.hint.idx, day: clampDay(snap.day) };
        persist();
      }
      return staged;
    }

    /* ----- co-op hooks core ----- */
    var census = { sent: {}, recv: {}, dropped: 0, lastFrameAt: null,
                   peers: {}, hostId: null, versionMismatch: false,
                   helloResent: 0, sendFailures: 0 };
    var msgSubs = [], sendSubs = [];
    function coopLabel() {
      var inp = {};
      try { inp = (coop && coop.readState && coop.readState()) || {}; }
      catch (e) { errors++; }
      inp.versionMismatch = inp.versionMismatch || census.versionMismatch;
      return classifyCoop(inp);
    }
    function sendFrame(frame) {
      var inp = {};
      try { inp = (coop && coop.readState && coop.readState()) || {}; }
      catch (e) { errors++; }
      var gate = sendGate(frame, { killOff: !!inp.killOff,
        hasSend: !!inp.mpSend, socketDown: !!inp.socketDown });
      if (!gate.ok) { census.dropped++; return gate; }
      var ok = false;
      try { ok = !!(coop && coop.send && coop.send(frame)); }
      catch (e) { ok = false; }
      if (ok) census.sent[frame.type] = (census.sent[frame.type] || 0) + 1;
      else census.sendFailures++;
      sendSubs.slice().forEach(function (fn) {
        try { fn(frame, ok); } catch (e) {}
      });
      return { ok: ok, why: ok ? null : 'transport-refused' };
    }
    function handleFrame(msg) {
      if (!isObj(msg) || typeof msg.type !== 'string') {
        census.dropped++; return false;
      }
      census.recv[msg.type] = (census.recv[msg.type] || 0) + 1;
      census.lastFrameAt = now();
      if (msg.type === 'dale:hello' && msg.from) {
        census.peers[msg.from] = { ver: msg.ver, host: !!msg.host, seen: now() };
        if (msg.host) census.hostId = msg.from;
        if (msg.ver !== 1) census.versionMismatch = true;
      }
      if (msg.type === 'dale:peer-left' && msg.id) delete census.peers[msg.id];
      if (msg.type === 'dale:peer-joined') {
        /* host hello never reached a joiner if it was sent to an
           empty room. md2 core already re-sends it; only fill the
           gap when md2 coop is absent/off, else double hello. */
        var md2Active = false;
        try { md2Active = !!(coop && coop.md2CoopActive && coop.md2CoopActive()); }
        catch (e) {}
        if (!md2Active && coop && coop.helloFrame) {
          var hello = null;
          try { hello = coop.helloFrame(); } catch (e) {}
          if (hello && sendFrame(hello).ok) census.helloResent++;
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
    BEATS: clone(BEATS), BEAT_IDS: BEAT_IDS.slice(),
    REMOVED_CAST: REMOVED_CAST.slice(),
    normalizeArea: normalizeArea, bearingOf: bearingOf,
    sanitizeOwn: sanitizeOwn, mergeOwn: mergeOwn,
    advanceCounter: advanceCounter, beatMet: beatMet, howMet: howMet,
    anchorFor: anchorFor, pickHint: pickHint, stageBeat: stageBeat,
    classifyCoop: classifyCoop, sendGate: sendGate,
    createCore: createCore
  };

  /* ---------- host binding (browser splice; inert in node) ---------- */
  var root = typeof window !== 'undefined' ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (root.__NRMd3MissionsCoop) {
    if (typeof module !== 'undefined' && module && module.exports)
      module.exports = root.__NRMd3MissionsCoop;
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

  function storyAdapter() {
    var sw = root.__NRStoryWeek;
    if (!sw) return null;
    return {
      isOn: function () { return !sw.isOn || sw.isOn(); },
      state: function () { return sw.state(); },
      saveSection: function () { return sw.saveSection(); },
      restore: function (s) { return sw.restore(s); }
    };
  }
  function md2Adapter() {
    var m = root.__NRMd2Missions;
    if (!m) return null;
    return {
      isOn: function () { return !m.isOn || m.isOn(); },
      own: function () { return (m.isOn && !m.isOn()) ? null : m.own && m.own(); }
    };
  }
  function coopReadState() {
    var mp = root.__MP || null, ms = null;
    try { ms = mp && mp.state && mp.state(); } catch (e) {}
    var coop = root.__NRCoop || null, cs = null;
    try { cs = coop && coop.state && coop.state(); } catch (e) {}
    var hooks = root.__NRCoopHooks || null, hs = null;
    try { hs = hooks && hooks.state && hooks.state(); } catch (e) {}
    var md2c = root.__NRMD2Coop || null, ds = null;
    try { ds = md2c && md2c.state && md2c.state(); } catch (e) {}
    var stale = 0;
    try {
      if (md2c && md2c.peers) md2c.peers().forEach(function (p) {
        if (p && p.stale) stale++;
      });
    } catch (e) {}
    var status = (ms && ms.status) || (cs && cs.mpStatus) || 'off';
    return {
      killOff: !enabled,
      hasMP: !!mp,
      mpSend: !!(mp && typeof mp.send === 'function'),
      mpStatus: status,
      mpRoom: (ms && ms.room) || null,
      coopRoom: (cs && cs.room) || null,
      socketDown: /reconnecting|connect failed/.test(String(status)),
      worldRecordOnly: !!(hs && hs.lastWorld && !hs.lastWorldApplied),
      stalePeers: stale,
      md2CoopMode: ds ? ds.mode : null
    };
  }
  var core = createCore({
    store: (typeof localStorage !== 'undefined') ? lsStore() : null,
    story: {
      isOn: function () { var a = storyAdapter(); return a ? a.isOn() : false; },
      state: function () { var a = storyAdapter(); return a ? a.state() : null; },
      saveSection: function () { var a = storyAdapter(); return a ? a.saveSection() : null; },
      restore: function (s) { var a = storyAdapter(); return a ? a.restore(s) : null; }
    },
    md2: {
      isOn: function () { var a = md2Adapter(); return a ? a.isOn() : false; },
      own: function () { var a = md2Adapter(); return a ? a.own() : null; }
    },
    coop: {
      readState: coopReadState,
      send: function (frame) {
        var mp = root.__MP;
        return !!(mp && typeof mp.send === 'function' && mp.send(frame));
      },
      md2CoopActive: function () {
        var m = root.__NRMD2Coop;
        return !!(m && (!m.enabled || m.enabled()));
      },
      helloFrame: function () {
        var cs = null;
        try { cs = root.__NRCoop && root.__NRCoop.state(); } catch (e) {}
        if (!cs || !cs.room) return null; /* only re-hello from inside a room */
        return { type: 'dale:hello', ver: 1, host: !!cs.isHost,
                 build: null, mapVer: null };
      }
    },
    onAdvance: function (beat) { toastQueue.push(beat); }
  });

  function hostSnap() {
    var snap = { anchors: {} };
    try {
      var s = (typeof S !== 'undefined' && S) ? S : (root.S || null);
      if (s) {
        snap.day = s.day; snap.sideDone = s.sideDone; snap.drops = s.drops;
        snap.heat = s.heat; snap.playing = !!s.playing; snap.paused = !!s.paused;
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
      var m2 = root.__NRMd2Missions;
      snap.md2On = !!(m2 && (!m2.isOn || m2.isOn()));
      if (snap.md2On && m2.stage) {
        var staged2 = m2.stage();
        if (staged2 && !staged2.done) {
          snap.md2Step = staged2.step;
          snap.md2Detail = staged2.detail;
          snap.md2Blocked = staged2.blocked;
        }
      }
    } catch (e) {}
    try {
      var p = (typeof player !== 'undefined' && player) ? player : root.player;
      var areaFn = (typeof areaOf === 'function') ? areaOf : root.areaOf;
      if (p) {
        snap.player = { x: p.x, z: p.z };
        if (typeof areaFn === 'function')
          snap.areaId = normalizeArea(areaFn(p.x, p.z));
      }
    } catch (e) {}
    try {
      var defs = (root.__LEADERS && root.__LEADERS.defs) || [];
      defs.forEach(function (d) {
        if (d && d.id) snap.anchors[d.id] = { x: d.x, z: d.z };
      });
    } catch (e) {}
    try {
      var ms = root.__NRMissionsStage;
      if (ms && ms.stage) snap.primarySource = ms.stage().primary.source;
    } catch (e) {}
    return snap;
  }

  function paint(snap, staged) {
    if (typeof document === 'undefined') return;
    try {
      var el = document.getElementById('nrMd3Week');
      var primaryOk = !snap.primarySource ||
        snap.primarySource === 'story' || snap.primarySource === 'free-roam';
      /* silent unless: blocked, stuck, choice window, or md2
         absent/off (then this line carries the full step).
         Story-off paints nothing — no objective that cannot tick. */
      var show = enabled && snap.playing && !snap.paused &&
        !staged.done && staged.phase !== 'paused' && primaryOk &&
        (!!staged.blocked || staged.stuck || !!staged.choiceWarning ||
         !snap.md2On);
      if (!show) { if (el) el.style.display = 'none'; stats.lastText = ''; return; }
      var parts = [];
      if (!snap.md2On)
        parts.push('First Week ' + staged.progress + ' · ' + staged.title +
                   ' — ' + staged.step);
      if (staged.nav && staged.phase === 'approach')
        parts.push(staged.nav.compass + ' ' + staged.nav.dist + 'u (' +
                   staged.nav.band + ')');
      if (staged.choiceWarning) parts.push(staged.choiceWarning);
      else if (staged.blocked || staged.stuck) parts.push(staged.criteria);
      if (staged.fallback)
        parts.push('or ' + staged.fallback.jobs + '/' + staged.fallback.need + ' jobs');
      if (staged.hint && (staged.stuck || staged.blocked))
        parts.push(staged.hint.text);
      var text = parts.join(' · ');
      if (!text) { if (el) el.style.display = 'none'; return; }
      if (!el) {
        el = document.createElement('div');
        el.id = 'nrMd3Week';
        el.setAttribute('role', 'status');
        el.style.cssText = 'position:absolute;left:50%;top:104px;' +
          'transform:translateX(-50%);max-width:88%;z-index:34;' +
          'pointer-events:none;text-align:center;font-size:11px;' +
          'color:#ffe9b8;text-shadow:0 1px 3px #000;opacity:.92';
        (document.getElementById('hud') || document.body).appendChild(el);
      }
      if (text !== stats.lastText) { el.textContent = text; stats.lastText = text; }
      el.style.display = 'block';
    } catch (e) { stats.err = 'paint:' + (e && e.message || e); }
  }
  function flushToasts(snap) {
    if (!enabled || !snap.playing || snap.paused) return; /* defer, never drop */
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
    var snap = hostSnap();
    var r = core.sync(snap);
    var staged = core.stage(snap);
    paint(snap, staged);
    flushToasts(snap);
    r.staged = staged; r.why = why || 'poll';
    return r;
  }

  /* ----- send/onMessage hooks: delegate-first, exact-off restore ----- */
  var unsubMessage = null, origSend = null, wrappedSend = null;
  function installHooks() {
    var mp = root.__MP;
    if (!mp) { stats.hooks = 'no-mp'; return false; }
    if (!unsubMessage && typeof mp.onMessage === 'function') {
      var un = null;
      try {
        un = mp.onMessage(function (msg) {
          if (enabled) core.handleFrame(msg);
        });
      } catch (e) { un = false; }
      unsubMessage = (typeof un === 'function') ? un : null;
    }
    if (!wrappedSend && typeof mp.send === 'function' &&
        !mp.send.__nrMd3Wrapped) {
      origSend = mp.send;
      wrappedSend = function (frame) {
        var ok = origSend.apply(this, arguments); /* shipped first, untouched */
        if (enabled && isObj(frame) && typeof frame.type === 'string' && !ok)
          stats.sendRefused = (stats.sendRefused || 0) + 1;
        return ok;
      };
      wrappedSend.__nrMd3Wrapped = true;
      try { mp.send = wrappedSend; } catch (e) { wrappedSend = null; origSend = null; }
    }
    stats.hooks = (unsubMessage || wrappedSend) ? 'installed' : 'degraded';
    return stats.hooks === 'installed';
  }
  function removeHooks() {
    if (unsubMessage) { try { unsubMessage(); } catch (e) {} unsubMessage = null; }
    var mp = root.__MP;
    if (mp && wrappedSend && mp.send === wrappedSend && origSend) {
      try { mp.send = origSend; } catch (e) {}
    }
    wrappedSend = null; origSend = null;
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
      paint({ playing: false }, { done: true, phase: 'done' });
    }
    return enabled;
  }

  function selfTest() {
    var checks = [];
    function chk(n, ok) { checks.push({ name: n, ok: !!ok }); }
    chk('kill-key', KEY === 'dale.md3MissionsCoopEnabled.v1');
    chk('save-key', SAVE_KEY === 'dale.md3MissionsCoop.v1');
    chk('eight-shipped-beats', BEAT_IDS.join() ===
      'first-morning,first-earner,word-with-kuzzo,prove-it,two-patches,' +
      'third-morning,whose-side,end-of-week');
    var text = JSON.stringify(BEATS).toLowerCase();
    chk('removed-cast-never-pointed-at',
      /* word-ish match: 'family' must not trip the Ily check */
      !/(^|[^a-z])ily([^a-z]|$)/.test(text) &&
      !/(^|[^a-z])bt([^a-z]|$)/.test(text) &&
      text.indexOf('kobe') < 0 && text.indexOf('master') < 0 &&
      text.indexOf('panda') < 0);
    chk('no-reward-fields', BEATS.every(function (b) {
      return !('cash' in b) && !('rep' in b) && !('heat' in b) && !('pay' in b);
    }));
    chk('union-two-patches', beatMet(BEATS[4], { day: 4 },
      { visited: { newbold: 1, deeplish: 1 }, lifetimeJobs: 0 }));
    chk('hint-escalates-by-minutes',
      pickHint(BEATS[0], 1, 0, null).idx === 0 &&
      pickHint(BEATS[0], 1, 35, null).idx === 2);
    chk('coop-label-never-live',
      classifyCoop({ hasMP: true, mpSend: true, mpRoom: 'ABC12' })
        .label.indexOf('unproven until a real two-phone test') >= 0);
    chk('send-gate-refuses-server-type',
      !sendGate({ type: 'dale:welcome' }, { hasSend: true }).ok);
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
  root.__NRMd3MissionsCoop = api;
  if (typeof module !== 'undefined' && module && module.exports)
    module.exports = api;

  if (enabled && typeof window !== 'undefined') {
    installHooks(); startTimer(); tick('boot');
  }
})();

