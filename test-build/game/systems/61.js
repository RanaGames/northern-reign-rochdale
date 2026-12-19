/*NR-MD5-missions-coop*/
/* =====================================================================
   NORTHERN REIGN — MASTER WAVE 5 / MISSIONS-FIRSTWEEK + CO-OP
   master-wave5/missions-coop/module.js  (additive; base untouched)

   Base audited: test-build-dev/index.html (wave4 candidate)
   md5 1f5d9f9452bb8b6315029c1ef2ea7a53 — wave 4 IS spliced in
   this base: __NRMd4MissionsCoop (own <script type="text/nr-deferred">, after md3),
   both md4 keys flag-on in SAVE_KEYS, plus __NRMd3MissionsCoop,
   __NRMd2Missions, __NRStoryWeek, __NRMissionsStage, __NRCoop,
   __MP. Wave 5 therefore DELEGATES to md4 first and only adds
   what md4 measurably does not do.
   Kill switch: localStorage 'dale.md5MissionsCoopEnabled.v1'
   absent/'1' = ON, '0' = exact off (no paint, no advance, hooks
   unsubscribed, timer cleared; md4/md3/md2/shipped behaviour
   exactly as before, solo/co-op rooms untouched).
   Own progress key (declared, needed for the hint/clause rings
   and the union counter): 'dale.md5MissionsCoop.v1' (HQ
   registers both keys flag-on in SAVE_KEYS at splice). Saves
   ADDITIVE: never writes dale.storyWeek.v1 / dale.md2Missions.v1
   / dale.md3MissionsCoop.v1 / dale.md4MissionsCoop.v1 /
   dale.save.v1 (md4/md3 saves are read READ-ONLY as union
   inputs); saveSection()/restore() merge forward only. No eval,
   ZERO economy writes, no reward/pay/standing change, no new
   storyline/characters, parley/choice never auto-pops, removed
   cast (Ily/BT out for now, Master Self/Kobe permanent, Panda
   excluded) never pointed at.
   Co-op rides the EXISTING Render /dale relay via __MP /
   __NRMd4MissionsCoop.sendFrame — no new server, no new socket,
   no network call of any kind in this file (asserted in
   selftest). Two-phone co-op remains UNPROVEN; every label
   here says so. Simulated proof lives in selftest.js only.

   AUDIT of 1f5d9f94 — residual gaps wave 5 closes:
   1. KILLING MD4 RE-OPENS THE SOFT-LOCK MD4 CLOSED FOR MD3.
      md4 unions story+md2+md3-save+md4 and advances via the
      story overlay's forward-only restore(). Set
      dale.md4MissionsCoopEnabled.v1='0' and that guard is
      gone; nobody reads md4's own save as a union input, so
      its recorded visits/jobs/hint history are stranded.
   2. HINTS STILL REPEAT ON A SHORT LOOP. md4 has 2 variants
      per tier, so rotation is A-B-A-B; its painted segment is
      picked by wall-clock modulo, so it can bounce
      hint/criteria/hint/criteria. The hint also ignores the
      player's actual situation: custody, Heat, standing in
      the wrong patch, drifting away, dawn minutes off, or
      one job short of a fallback all read identically.
   3. A FAILED ADVANCE RETRIES SILENTLY EVERY POLL. If story
      restore() does not move the beat (overlay off mid-write,
      inconsistent done/beat), md4 retries at 1 Hz forever
      with nothing named and no backoff. A story state whose
      done[] is not a prefix of the beat order is not checked
      at all before advancing.
   4. CO-OP LABELS MISS FLAP / VERSION / FLOOD / GHOSTS.
      md4's connecting clock resets on every status change,
      so a socket flapping in-room<->reconnecting never reads
      as degraded. Peer hello versions are recorded but never
      compared (shipped COOP_VER=1). Inbound dedupe covers
      only hello/emote/peer-joined/drop-in inside 500 ms, so
      a peer flooding varied frames forwards everything.
      Peers are only removed on peer-left, so a ghost peer
      makes alone-in-room unreachable. Outbound, the md4
      fingerprint includes seq/id, so the same emote with a
      fresh seq bypasses the duplicate throttle entirely.

   WHAT THIS MODULE DOES (delegate-first, additive):
   - Soft-lock guard v3: visited = story ∪ md4-own ∪ md4-save
     (read-only, read even when md4 is killed) ∪ md3-save
     (read-only) ∪ md5 ∪ live area; lifetime jobs =
     max(md4, md4-save, md3-save, md5's own monotonic
     counter). Met-but-unticked beats advance via story
     restore(), verified by re-read. While md4 is ON, md5
     waits one extra poll (md4 first chance, no double-
     advance race); md4 off/absent => immediate, so killing
     md4 (or md3+md4) cannot re-soft-lock the week. Story
     off/absent => paused. Unmet beats NEVER auto-completed;
     cascade stops at first unmet beat.
   - Advance ledger: consecutive failed advances back off
     5 s / 15 s / 60 s (cap) instead of retrying every poll;
     after 3 failures the beat stages as 'advance-blocked'
     with the blocker named — never faked, resets on success
     or beat change. Story done[]/beat inconsistency is
     detected and stages as 'story-inconsistent', no advance
     attempted against it.
   - Anti-repetition hints v3: 3 tiers x 3 variants per beat
     (A = md3 verbatim, B = md4 variant, C = same facts/
     streets/cast, different words). Persisted per-beat ring
     (last 12): stable 12 min, then least-recently-shown
     variant in tier, never the last shown, no A-B-A-B loop.
     Painted segment is stateful least-recently-painted on a
     20 s cadence, never the same segment twice consecutively
     and never a wall-clock bounce.
   - Objective context clause: one situational line appended
     only when it is true right now — custody, Heat >= 32,
     wrong/missing patch (named), drifting away (md4 trend),
     dawn close on a wait beat, one job short of a fallback,
     arrived-but-unticked on a patch beat. Two wordings per
     context, never the same wording twice consecutively
     (persisted clause ring, last 8).
   - Paints ONE line (#nrMd5Week, top:140px, textContent
     only) ONLY when it adds information md4's line lacks:
     a true context clause, advance-blocked/story-
     inconsistent, md4 off/absent (then it carries the full
     step), or a wave-5 co-op degradation. Silent otherwise;
     silent in live missions (wave-1 primary gate) and
     story-off.
   - Co-op honest degraded labels v3 over md4.coopLabel():
     version-mismatch (live peer hello ver != 1: frames may
     not parse, canSend/inviteOk false), degraded-flapping
     (>=3 in-room<->connecting transitions in 2 min,
     canSend/inviteOk false), degraded-peer-flooding
     (>=10 inbound frames dropped by the flood cap in 10 s).
     md4's offline/degraded-no-send/socket-down/solo/
     relay-waking/send-failing/alone/peer-silent pass
     through unchanged. Ghost peers (no frame for 60 s)
     expire from the peer count so alone-in-room can fire.
     Dev + player labels; never 'live', never two-phone
     proof.
   - Duplicate throttle v3: outbound fingerprint for
     emote/hello/drop-in is normalised (kind lower-cased,
     whitespace-collapsed) and ignores seq/id/from, so a
     re-stamped duplicate is still throttled (emote 1.5 s,
     hello/drop-in 5 s, identical other 300 ms — refused
     with retryMs, never queued stale); plus a burst cap of
     30 non-state sends per 10 s. Inbound per-peer-per-type
     flood caps (state 25/s — shipped sends 10 Hz — emote
     4/s, hello 2/s, other 10/s): excess counted and NOT
     forwarded to subscribers. Subscribes via md4.onMessage
     when md4 is on (no second __MP handler), direct
     __MP.onMessage only when md4 off/absent; source
     re-checked per poll, exact-off unsubscribes. __MP.send
     is NOT wrapped again (md3 already wraps).
   Anchor limits (asserted in selftest): hint ring 12/beat,
   clause ring 8, segment ring 8, peers 16, flood buckets
   64, sent-fingerprint keys 64, flap ring 16, flood-drop
   ring 64, burst ring 64, frame cap 8 KiB, backoff cap
   60 s. Census: +1 interval (1000 ms), 1 message
   subscription (via md4 or __MP, never both), 0 send wraps,
   1 lazy DOM element, 2 localStorage keys, 0 eval, 0
   economy writes, 0 new sockets. No figure variable here.
   SPLICE (HQ only): own <script type="text/nr-deferred"> block at file tail AFTER
   the md4 missions-coop block, so __NRMd4MissionsCoop
   exists. Standalone (node) it is kernel-only and inert.
   API: window.__NRMd5MissionsCoop {version,key,saveKey,
   kernel,isOn,setEnabled,on,off,stage,objective,nextHint,
   sync,coopLabel,sendFrame,onMessage,onSend,state,
   saveSection,restore,selfTest,_core}.
   ===================================================================== */
(function () {
  'use strict';
  var VERSION = 'md5-missions-coop-1';
  var KEY = 'dale.md5MissionsCoopEnabled.v1';
  var SAVE_KEY = 'dale.md5MissionsCoop.v1';
  var MD4_SAVE_KEY = 'dale.md4MissionsCoop.v1'; /* read-only union input */
  var MD3_SAVE_KEY = 'dale.md3MissionsCoop.v1'; /* read-only union input */
  var POLL_MS = 1000;
  var PATCHES = ['newbold', 'deeplish', 'spotland'];
  var MAX_FRAME_BYTES = 8192;
  var HINT_STABLE_MS = 12 * 60 * 1000;
  var SEGMENT_MS = 20000;
  var HEAT_CLAUSE = 32;          /* shipped S.heat threshold in base */
  var COOP_VER = 1;              /* shipped hello version in base */
  var PEER_EXPIRE_MS = 60000;
  var FLAP_WINDOW_MS = 120000;
  var FLAP_MIN = 3;
  var FLOOD_LABEL_DROPS = 10;
  var FLOOD_LABEL_WINDOW_MS = 10000;
  var BURST_MAX = 30;
  var BURST_WINDOW_MS = 10000;
  var BACKOFF_MS = [5000, 15000, 60000];
  var ADVANCE_BLOCKED_FAILS = 3;
  /* anchor limits */
  var MAX_HINT_RING = 12, MAX_CLAUSE_RING = 8, MAX_SEG_RING = 8;
  var MAX_PEERS = 16, MAX_BUCKETS = 64, MAX_SENT_KEYS = 64;
  var MAX_FLAP_RING = 16, MAX_DROP_RING = 64, MAX_BURST_RING = 64;
  var SERVER_TYPES = { 'dale:welcome': 1, 'dale:peer-joined': 1,
    'dale:peer-left': 1, 'dale:error': 1, 'dale:leave': 1 };
  var NORM_TYPES = { 'dale:emote': 1, 'dale:hello': 1,
    'dale:dropin': 1, 'dale:drop-in': 1 };
  var FLOOD_CAPS = { 'dale:state': 25, 'dale:emote': 4,
    'dale:hello': 2 };
  var FLOOD_CAP_DEFAULT = 10;

  /* Shipped 8 beats (ids/titles/dayHints/criteria verbatim from
     md4/md3/__NRStoryWeek). hints[tier] = [md3 A, md4 B, new C],
     same facts/streets/cast in all three. Nobody removed is
     pointed at. No story change. */
  var BEATS = [
    { id: 'first-morning', dayHint: 1, title: 'First Morning',
      criteria: 'Counts when you stand in Newbold — or Day 2 dawns.',
      hints: [
        ['Head for Moss Street in Newbold.',
         'Newbold first: Moss Street is home turf.',
         'Start where you belong: Moss Street, Newbold.'],
        ['Moss Street, Newbold — Sunny and Immy are based there.',
         'Sunny and Immy hold Moss Street. Show your face there.',
         'The brothers are on Moss Street. Get seen there.'],
        ['Day 2 dawn counts too, but Moss Street is the proper way.',
         'Sleeping to Day 2 ticks it, but Newbold is where it starts.',
         'Dawn will tick it either way; Moss Street is still the move.']] },
    { id: 'first-earner', dayHint: 1, title: 'First Earner',
      criteria: 'Counts when any phone job or Line drop is finished.',
      hints: [
        ['Any phone job counts. Take the first txt that suits.',
         'One finished job, any kind. Check your phone txts.',
         'First pay, any route: finish one job off the phone.'],
        ['Courier, fraud, swipe, debt, chop — or a Line drop. Any one finishes this.',
         'Pick the shortest job on offer and finish it clean.',
         'Shortest offer on the phone, finished clean. That is it.'],
        ['Offers txt through while you are free. Stay out of custody and wait for the buzz.',
         'No offers while Heat is on you. Lay low, phone out, wait.',
         'Free and quiet is when offers land. Keep Heat down and wait.']] },
    { id: 'word-with-kuzzo', dayHint: 2, title: 'A Word With Kuzzo',
      criteria: 'Counts when you have seen Kuzzo — or 3 jobs finished in total.',
      hints: [
        ['Kuzzo holds Ings Lane, Spotland. Go and see him.',
         'Spotland, Ings Lane: that is where Kuzzo is.',
         'Ings Lane is Kuzzo ground. Head Spotland way.'],
        ['Ings Lane, Spotland — talk to Kuzzo in person.',
         'Face to face with Kuzzo on Ings Lane. A txt will not do it.',
         'Kuzzo wants a face, not a txt. Ings Lane, in person.'],
        ['Chain off or stalled? 3 finished jobs in total also opens this.',
         'No Kuzzo? Three finished jobs in total opens the same door.',
         'Three jobs finished in total opens it without Kuzzo.']] },
    { id: 'prove-it', dayHint: 3, title: 'Prove It',
      criteria: 'Counts when Prove It is done — or 4 jobs finished in total.',
      hints: [
        ['Accept Prove It on the phone when Kuzzo txts it.',
         'Watch for Kuzzo txting Prove It, then accept it.',
         'Kuzzo txts Prove It; accept it on the phone.'],
        ['Rehan holds the pickup; Spotland Road is the drop. No detours.',
         'Pickup from Rehan, drop on Spotland Road, straight there.',
         'Rehan to Spotland Road, direct. Nothing in between.'],
        ['Chain off or stalled? 4 finished jobs in total also counts.',
         'Chain stalled? Four finished jobs in total counts instead.',
         'Four jobs in total counts if the chain will not move.']] },
    { id: 'two-patches', dayHint: 4, title: 'Two Patches',
      criteria: 'Counts once you have stood in both Newbold and Deeplish.',
      hints: [
        ['Stand in Newbold and in Deeplish. Order does not matter.',
         'Both patches, either order: Newbold and Deeplish.',
         'Newbold and Deeplish both need your face. Either first.'],
        ['Moss Street covers Newbold; Tweedale Street covers Deeplish.',
         'Moss Street for one, Tweedale Street for the other.',
         'One patch by Moss Street, the other by Tweedale Street.'],
        ['Just passing through counts — cross the patch boundary and it registers.',
         'No need to stop: crossing into the patch registers it.',
         'Crossing the boundary is enough. No stop needed.']] },
    { id: 'third-morning', dayHint: 3, title: 'Third Morning',
      criteria: 'Counts at Day 3 dawn. Nothing to fetch.',
      hints: [
        ['Reach Day 3. Graft, explore, keep Heat down.',
         'Last to the third morning. That is the whole job.',
         'Day 3, still standing. Nothing else is asked.'],
        ['Nothing to fetch: this one is about lasting to the third morning.',
         'No pickup, no drop. Just still be standing on Day 3.',
         'No errand here — lasting is the errand.'],
        ['Sleep the days off however you like — Day 3 dawn ticks it.',
         'Day 3 dawn ticks it however you spend the days.',
         'However the days go, Day 3 dawn settles this one.']] },
    { id: 'whose-side', dayHint: 5, title: 'Whose Side',
      criteria: 'Counts when you decide — Firm, family, or your own road. Day 6 decides for you.',
      hints: [
        ['Firm, family, or your own road. Your call, whenever you make it.',
         'Three roads: Firm, family, your own. Nobody picks for you — yet.',
         'Firm, family, or solo: the call is yours to make.'],
        ['No panel will ambush you: the choice waits until you make it.',
         'The choice waits on you. It will not pop up mid-graft.',
         'Nothing will spring this on you. It waits for your word.'],
        ['Leave it to Day 6 and the week decides — your own road.',
         'Day 6 with no call made means your own road by default.',
         'No call by Day 6 and your own road it is.']] },
    { id: 'end-of-week', dayHint: 7, title: 'End of the First Week',
      criteria: 'Counts at Day 7 dawn — or Firm done with 6 jobs in total.',
      hints: [
        ['See it through to Day 7.',
         'One week in Rochdale. Reach Day 7.',
         'Day 7 closes the first week. See it out.'],
        ['Firm chain finished plus 6 jobs in total can close the week early.',
         'Firm done and six jobs total closes it before Day 7.',
         'Early close: Firm finished, six jobs in total.'],
        ['Day 7 dawn ends the first week either way.',
         'Either way, Day 7 dawn ends the first week.',
         'Day 7 dawn ends it, whichever road you took.']] }
  ];
  var BEAT_IDS = BEATS.map(function (b) { return b.id; });
  function beatById(id) {
    for (var i = 0; i < BEATS.length; i++) if (BEATS[i].id === id) return BEATS[i];
    return null;
  }

  /* Context clauses: 2 wordings each, same fact. {patch} is
     filled with the named missing patch where relevant. */
  var CLAUSES = {
    'custody': [
      'Custody first — the week waits, nothing is lost.',
      'Nothing ticks in custody. The week holds until you are out.'],
    'heat': [
      'Heat is up — offers and talk dry up until it cools.',
      'Cool the Heat first; graft reads better quiet.'],
    'wrong-patch': [
      'You still need {patch} — this patch does not count for it.',
      '{patch} is the missing one. Head that way.'],
    'drifting': [
      'You are drifting away from it — turn back toward the marker.',
      'Distance is growing, not shrinking. Wrong way.'],
    'dawn-soon': [
      'Dawn is close — this one is nearly settled by the clock.',
      'Not long to dawn now. Hold on a bit longer.'],
    'fallback-close': [
      'One more finished job opens this without the chain.',
      'A single job short of the fallback. Finish any one.'],
    'arrived-patch': [
      'Here but not registering — step out and cross back in.',
      'Crossing registers it: out of the patch, then back across.']
  };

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
  function ringPush(ring, item, cap) {
    var out = (Array.isArray(ring) ? ring : []).concat([item]);
    return out.length > cap ? out.slice(out.length - cap) : out;
  }

  /* ---------- own progress (additive; merge-forward only) ---------- */
  function freshOwn() {
    return { v: 1, visited: {}, lifetimeJobs: 0, lastDay: null,
             lastDayCount: 0, hintHistory: {}, clauseRing: [],
             advancedByMd5: 0 };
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
        }).slice(-MAX_HINT_RING).map(function (e) {
          return { hid: e.hid, day: clampDay(e.day),
                   at: Math.max(0, num(e.at, 0)) };
        });
        if (!o.hintHistory[id].length) delete o.hintHistory[id];
      }
    });
    if (Array.isArray(raw.clauseRing))
      o.clauseRing = raw.clauseRing.filter(function (c) {
        return typeof c === 'string' && c.length <= 40;
      }).slice(-MAX_CLAUSE_RING);
    o.advancedByMd5 = Math.max(0, Math.floor(num(raw.advancedByMd5, 0)));
    return o;
  }
  function mergeOwn(base, incoming) {
    var a = sanitizeOwn(base), b = sanitizeOwn(incoming);
    PATCHES.forEach(function (p) { if (b.visited[p]) a.visited[p] = true; });
    a.lifetimeJobs = Math.max(a.lifetimeJobs, b.lifetimeJobs);
    a.advancedByMd5 = Math.max(a.advancedByMd5, b.advancedByMd5);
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
      if (merged.length) a.hintHistory[id] = merged.slice(-MAX_HINT_RING);
    });
    var cSeen = {};
    a.clauseRing = a.clauseRing.concat(b.clauseRing).filter(function (c) {
      if (cSeen[c]) return false; cSeen[c] = 1; return true;
    }).slice(-MAX_CLAUSE_RING);
    return a;
  }
  /* Monotonic lifetime counter (same proven algorithm as
     md2/md3/md4; independent copy so killing all three
     cannot soft-lock the job fallbacks). */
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
  /* Story state sanity: done[] must be a prefix of the beat
     order and beat must equal its length. Anything else is
     named, never advanced against. */
  function storyInconsistent(st) {
    if (!isObj(st)) return 'story-state-missing';
    var done = Array.isArray(st.done) ? st.done : null;
    if (!done) return 'story-done-missing';
    if (done.length > BEAT_IDS.length) return 'story-done-overlong';
    for (var i = 0; i < done.length; i++)
      if (done[i] !== BEAT_IDS[i]) return 'story-done-not-prefix';
    if (Math.floor(num(st.beat, -1)) !== done.length)
      return 'story-beat-mismatch';
    return null;
  }

  /* ---------- anti-repetition hints v3 ----------
     Tier escalates by days past dayHint AND minutes on beat
     (md3 formula, kept). Within a tier: stable 12 min, then
     least-recently-shown of 3 variants; never repeat the
     last shown. history: [{hid,day,at}] oldest..newest.    */
  function hintTier(beat, day, minutesOnBeat) {
    var stuckDays = Math.max(0, clampDay(day) - beat.dayHint);
    var mins = Math.max(0, num(minutesOnBeat, 0));
    return { tier: Math.min(2, stuckDays + (mins >= 10 ? 1 : 0) +
                             (mins >= 30 ? 1 : 0)),
             stuckDays: stuckDays, minutesOnBeat: Math.floor(mins) };
  }
  function pickHint5(beat, opts) {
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
    if (last && !opts.force && last.day === day &&
        nowMs - num(last.at, 0) < HINT_STABLE_MS) {
      var parts = String(last.hid).split(':');
      if (parts[0] === beat.id && Number(parts[1]) === t.tier &&
          ['0', '1', '2'].indexOf(parts[2]) >= 0)
        return result(Number(parts[2]), false, 'stable-window');
    }
    var lastShownAt = [-1, -1, -1];
    history.forEach(function (e, i) {
      var p = String(e.hid).split(':');
      if (p[0] === beat.id && Number(p[1]) === t.tier &&
          ['0', '1', '2'].indexOf(p[2]) >= 0)
        lastShownAt[Number(p[2])] = i;
    });
    var variant = 0;
    for (var v = 1; v < 3; v++)
      if (lastShownAt[v] < lastShownAt[variant]) variant = v;
    if (last && last.hid === beat.id + ':' + t.tier + ':' + variant) {
      /* never repeat last shown: next least-recent alternative */
      var alt = -1;
      for (var w = 0; w < 3; w++) {
        if (w === variant) continue;
        if (alt < 0 || lastShownAt[w] < lastShownAt[alt]) alt = w;
      }
      variant = alt;
    }
    return result(variant, !!last, last ? 'rotated-lru' : 'first');
  }
  /* Stateful segment picker: least-recently-painted segment,
     switching at most once per SEGMENT_MS, never the same
     segment twice consecutively when an alternative exists.
     session: {segId, segAt, segRing[]} — returns pick plus
     the session update in out._session. */
  function pickSegment5(segments, session, nowMs) {
    var list = (segments || []).filter(function (s) {
      return isObj(s) && s.text;
    });
    session = isObj(session) ? session : {};
    nowMs = Math.max(0, num(nowMs, 0));
    if (!list.length) return null;
    var ring = Array.isArray(session.segRing) ? session.segRing : [];
    var current = null;
    list.forEach(function (s) { if (s.id === session.segId) current = s; });
    var due = !current || nowMs - num(session.segAt, 0) >= SEGMENT_MS;
    if (current && !due)
      return { id: current.id, text: current.text,
               _session: { segId: current.id, segAt: session.segAt,
                           segRing: ring.slice(-MAX_SEG_RING) } };
    var pick = null, pickScore = Infinity;
    list.forEach(function (s) {
      if (list.length > 1 && s.id === session.segId) return;
      var idx = ring.lastIndexOf(s.id);
      var score = idx < 0 ? -1 : idx;
      if (score < pickScore) { pickScore = score; pick = s; }
    });
    if (!pick) pick = list[0];
    return { id: pick.id, text: pick.text,
             _session: { segId: pick.id, segAt: nowMs,
                         segRing: ringPush(ring, pick.id, MAX_SEG_RING) } };
  }

  /* ---------- objective context clause ----------
     Exactly one clause, only when true right now. Priority:
     custody > heat > wrong-patch > arrived-patch > drifting
     > fallback-close > dawn-soon. Wording never repeats the
     last clause id shown. */
  function contextClause(beat, snap, staged, union, lastClauseId) {
    snap = isObj(snap) ? snap : {};
    staged = isObj(staged) ? staged : {};
    union = isObj(union) ? union : { visited: {}, lifetimeJobs: 0 };
    var visited = union.visited || {};
    var jobs = Math.max(0, Math.floor(num(union.lifetimeJobs, 0)));
    var kind = null, patchName = null;
    if (snap.custody) kind = 'custody';
    else if (num(snap.heat, 0) >= HEAT_CLAUSE &&
             (beat.id === 'first-earner' || beat.id === 'word-with-kuzzo' ||
              beat.id === 'prove-it' || beat.id === 'third-morning'))
      kind = 'heat';
    else if (beat.id === 'first-morning' && !visited.newbold &&
             snap.areaId && snap.areaId !== 'newbold') {
      kind = 'wrong-patch'; patchName = 'Newbold (Moss Street)';
    } else if (beat.id === 'two-patches' &&
               !(visited.newbold && visited.deeplish) && snap.areaId &&
               ((visited.newbold && snap.areaId !== 'deeplish') ||
                (visited.deeplish && snap.areaId !== 'newbold'))) {
      kind = 'wrong-patch';
      patchName = visited.newbold ? 'Deeplish (Tweedale Street)'
                                  : 'Newbold (Moss Street)';
    } else if (staged.phase === 'arrived-unregistered' &&
               (beat.id === 'first-morning' || beat.id === 'two-patches'))
      kind = 'arrived-patch';
    else if (staged.trend === 'drifting-away') kind = 'drifting';
    else if ((beat.id === 'word-with-kuzzo' && !snap.metKuzzo && jobs === 2) ||
             (beat.id === 'prove-it' && num(snap.miNext, 0) < 1 && jobs === 3) ||
             (beat.id === 'end-of-week' && snap.miDone && jobs === 5))
      kind = 'fallback-close';
    else if ((beat.id === 'third-morning' || beat.id === 'end-of-week' ||
              beat.id === 'first-morning') &&
             isFinite(num(snap.clock, NaN)) &&
             num(snap.clock, 999) <= 60 && num(snap.clock, 999) > 0)
      kind = 'dawn-soon';
    if (!kind) return null;
    var variant = 0;
    if (lastClauseId === kind + ':0') variant = 1;
    var text = CLAUSES[kind][variant];
    if (patchName) text = text.split('{patch}').join(patchName);
    return { id: kind + ':' + variant, kind: kind, text: text };
  }

  /* ---------- staging v4: enrich md4's staged beat ---------- */
  function stage5(beat, beatIdx, base, snap, union, extra) {
    snap = isObj(snap) ? snap : {};
    union = isObj(union) ? union : { visited: {}, lifetimeJobs: 0 };
    extra = isObj(extra) ? extra : {};
    var jobs = Math.max(0, Math.floor(num(union.lifetimeJobs, 0)));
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
      trend: (base && base.trend) || null,
      urgency: (base && base.urgency) || null,
      checklist: (base && base.checklist) || null,
      dawnEtaSec: (base && base.dawnEtaSec != null) ? base.dawnEtaSec : null,
      nextBeat: beatIdx + 1 < BEATS.length
        ? { id: BEATS[beatIdx + 1].id, title: BEATS[beatIdx + 1].title } : null,
      stuck: !!(base && base.stuck),
      md4On: !!snap.md4On,
      advance: extra.advance || { fails: 0, blocked: false, retryInMs: 0 },
      addsInfo: false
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
    else if (extra.inconsistent) {
      out.phase = 'story-inconsistent';
      out.blocked = extra.inconsistent;
      out.stuck = true;
    } else if (out.advance.blocked) {
      out.phase = 'advance-blocked';
      out.blocked = 'advance-not-registering';
      out.stuck = true;
    }
    out.addsInfo = !out.md4On || out.phase === 'advance-blocked' ||
      out.phase === 'story-inconsistent';
    return out;
  }

  /* ---------- co-op honest labels v3 ----------
     inp: {md4Label, now, flapCount, peerVersions, floodDrops,
     killOff}. Wave-5 degradation only ever makes the label
     MORE honest; never claims live/two-phone proof. */
  function classifyCoop5(inp) {
    inp = isObj(inp) ? inp : {};
    var base = isObj(inp.md4Label) ? inp.md4Label : null;
    function r(mode, label, player, canSend, inviteOk, why) {
      return { mode: mode, label: label, playerLabel: player,
               canSend: !!canSend, inviteOk: !!inviteOk, why: why || null };
    }
    if (inp.killOff)
      return r('kill-switched',
        'kill-switched — ' + KEY + '=0, labels/hooks inert, solo + rooms untouched',
        'Co-op test', false, false, 'kill-switch');
    if (base && (base.mode === 'offline' || base.mode === 'degraded-no-send' ||
                 base.mode === 'socket-down' || base.mode === 'solo' ||
                 base.mode === 'kill-switched'))
      return r(base.mode, base.label, base.playerLabel,
               base.canSend, base.inviteOk, base.why);
    var versions = Array.isArray(inp.peerVersions) ? inp.peerVersions : [];
    var mismatch = versions.filter(function (v) {
      return v != null && Math.floor(num(v, COOP_VER)) !== COOP_VER;
    });
    if (mismatch.length)
      return r('degraded-version-mismatch',
        'degraded — mate on co-op version ' + mismatch[0] + ', this build ' +
        COOP_VER + ': frames may not parse, invite unreliable; ' +
        'unproven until a real two-phone test',
        'Co-op limited — version mismatch', false, false,
        'version-mismatch');
    if (Math.floor(num(inp.flapCount, 0)) >= FLAP_MIN)
      return r('degraded-flapping',
        'degraded — connection flapping (' +
        Math.floor(num(inp.flapCount, 0)) +
        ' drops/rejoins in 2 min) on the /dale relay: not steady ' +
        'co-op, invite will not hold; unproven until a real two-phone test',
        'Co-op limited — connection flapping', false, false, 'flapping');
    if (Math.floor(num(inp.floodDrops, 0)) >= FLOOD_LABEL_DROPS)
      return r('degraded-peer-flooding',
        'degraded — mate flooding frames (' +
        Math.floor(num(inp.floodDrops, 0)) +
        ' dropped by the flood cap in 10 s): excess ignored, ' +
        'unproven until a real two-phone test',
        'Co-op test — mate flooding', true, true, 'peer-flooding');
    if (base) return r(base.mode, base.label, base.playerLabel,
                       base.canSend, base.inviteOk, base.why);
    return r('solo', 'not in a room — solo (unproven until two phones)',
             'Solo', false, false, null);
  }

  /* ---------- send gate v3: normalised duplicate throttle ---------- */
  function normKind(k) {
    return String(k == null ? '' : k).toLowerCase()
      .replace(/\s+/g, ' ').trim().slice(0, 24);
  }
  function frameFingerprint5(frame) {
    if (!isObj(frame)) return '';
    var t = String(frame.type || '');
    if (NORM_TYPES[t]) return t + '|' + normKind(frame.kind);
    return t + '|' + normKind(frame.kind) + '|' +
           String(frame.seq != null ? frame.seq : (frame.id || ''));
  }
  function rateWindowMs(frame) {
    var t = frame && frame.type;
    if (t === 'dale:emote') return 1500;
    if (t === 'dale:hello' || t === 'dale:dropin' || t === 'dale:drop-in')
      return 5000;
    return 300;
  }
  function sendGate5(frame, ctx) {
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
    var nowMs = num(ctx.now, 0);
    var lastAt = ctx.lastSentAt && ctx.lastSentAt[frameFingerprint5(frame)];
    if (lastAt != null) {
      var wait = rateWindowMs(frame) - (nowMs - num(lastAt, 0));
      if (wait > 0)
        return { ok: false, why: 'duplicate-rate-limited',
                 retryMs: Math.ceil(wait) };
    }
    if (frame.type !== 'dale:state' && Array.isArray(ctx.burstRing)) {
      var recent = ctx.burstRing.filter(function (at) {
        return nowMs - num(at, 0) < BURST_WINDOW_MS;
      });
      if (recent.length >= BURST_MAX)
        return { ok: false, why: 'burst-rate-limited',
                 retryMs: Math.ceil(BURST_WINDOW_MS -
                   (nowMs - num(recent[0], nowMs))) };
    }
    return { ok: true, why: null };
  }
  function floodCapFor(type) {
    return FLOOD_CAPS[type] != null ? FLOOD_CAPS[type] : FLOOD_CAP_DEFAULT;
  }

  /* ---------- core (adapters injected; node-testable) ----------
     story: {isOn(),state(),saveSection(),restore(s)}
     md4:   {isOn(),own(),stage(snap),coopLabel(),sendFrame(f)}
     coop:  {readState()->classify input, send(f)->bool}       */
  function createCore(opts) {
    opts = isObj(opts) ? opts : {};
    var store = opts.store || null;
    var story = opts.story || null;
    var md4 = opts.md4 || null;
    var coop = opts.coop || null;
    var readMd4Save = typeof opts.readMd4Save === 'function'
      ? opts.readMd4Save : null;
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
    function md4On() {
      try { return !!(md4 && (!md4.isOn || md4.isOn())); }
      catch (e) { return false; }
    }
    /* union of every recorder: story ∪ md4 ∪ md4-save ∪
       md3-save ∪ md5 ∪ live area. The saves are read even
       when their modules are killed — that is the point.    */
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
      try { absorb(md4 && md4.own ? md4.own() : null); } catch (e) { errors++; }
      try { absorb(readMd4Save ? readMd4Save() : null); } catch (e) { errors++; }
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
      if (storyInconsistent(st)) return false;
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
      own.advancedByMd5++;
      if (onAdvance) { try { onAdvance(clone(beat), how); } catch (e) { errors++; } }
      return true;
    }
    var pendingMet = null; /* {beat} md4-first-chance grace */
    var ledger = { beat: null, fails: 0, nextRetryAt: 0 };
    var segSession = { segId: null, segAt: 0, segRing: [] };
    function advanceInfo() {
      return { beat: ledger.beat, fails: ledger.fails,
               blocked: ledger.fails >= ADVANCE_BLOCKED_FAILS,
               retryInMs: Math.max(0, ledger.nextRetryAt - now()) };
    }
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
            if (storyInconsistent(st)) { pendingMet = null; break; }
            var beat = BEATS[st.beat];
            if (ledger.beat !== beat.id) {
              ledger = { beat: beat.id, fails: 0, nextRetryAt: 0 };
            }
            if (!beatMet(beat, snap, union)) { pendingMet = null; break; }
            /* md4 on: it polls the same union and gets first
               chance — md5 advances only if still unticked on
               the next sync. md4 off/absent: advance now.     */
            if (md4On() && !(pendingMet && pendingMet.beat === beat.id)) {
              pendingMet = { beat: beat.id };
              deferred = beat.id;
              break;
            }
            pendingMet = null;
            if (now() < ledger.nextRetryAt) {
              deferred = 'advance-backoff';
              break;
            }
            if (!advanceOne(beat, snap, union)) {
              ledger.fails++;
              ledger.nextRetryAt = now() +
                BACKOFF_MS[Math.min(ledger.fails - 1, BACKOFF_MS.length - 1)];
              deferred = 'advance-failed';
              break;
            }
            ledger = { beat: null, fails: 0, nextRetryAt: 0 };
            advanced.push(beat.id);
          }
        } else pendingMet = null;
        persist();
      } catch (e) { errors++; }
      return { advanced: advanced, deferred: deferred,
               advance: advanceInfo(), own: clone(own) };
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
                 hint: null, clause: null, segment: null, nextBeat: null,
                 stuck: false, addsInfo: false, advance: advanceInfo() };
      var beat = BEATS[idx];
      var union = unionInputs(snap);
      var base = null;
      if (md4On() && md4.stage) {
        try { base = md4.stage(snap); } catch (e) { errors++; }
        if (base && (base.done || base.beat !== beat.id)) base = null;
      }
      snap.md4On = md4On();
      var staged = stage5(beat, idx, base, snap, union, {
        advance: advanceInfo(),
        inconsistent: st ? storyInconsistent(st) : null
      });
      var minutes = base && base.hint ? num(base.hint.minutesOnBeat, 0)
                                      : num(snap.minutesOnBeat, 0);
      var hint = pickHint5(beat, { day: snap.day, minutesOnBeat: minutes,
        history: own.hintHistory[beat.id] || [], now: now(),
        force: !!forceHint });
      staged.hint = hint;
      if (hint.rotated || forceHint) {
        own.hintHistory[beat.id] = ringPush(
          own.hintHistory[beat.id] || [],
          { hid: hint.hid, day: clampDay(snap.day), at: now() },
          MAX_HINT_RING);
        persist();
      }
      var lastClause = own.clauseRing.length
        ? own.clauseRing[own.clauseRing.length - 1] : null;
      var clause = staged.phase === 'paused' ? null
        : contextClause(beat, snap, staged, union, lastClause);
      staged.clause = clause;
      if (clause && clause.id !== lastClause) {
        own.clauseRing = ringPush(own.clauseRing, clause.id, MAX_CLAUSE_RING);
        persist();
      }
      if (clause) staged.addsInfo = true;
      var segments = [{ id: 'hint', text: hint.text },
                      { id: 'criteria', text: staged.criteria }];
      if (clause) segments.unshift({ id: 'clause', text: clause.text });
      if (staged.fallback)
        segments.push({ id: 'fallback', text: 'or ' + staged.fallback.jobs +
                        '/' + staged.fallback.need + ' jobs' });
      if (staged.choiceWarning)
        segments.push({ id: 'choice', text: staged.choiceWarning });
      if (staged.phase === 'advance-blocked')
        segments.unshift({ id: 'blocked', text:
          'Earned but not registering — retrying, nothing is lost.' });
      if (staged.phase === 'story-inconsistent')
        segments.unshift({ id: 'blocked', text:
          'Week record looks inconsistent (' + staged.blocked +
          ') — nothing advanced against it.' });
      var seg = pickSegment5(segments, segSession, now());
      if (seg) {
        segSession = seg._session;
        staged.segment = { id: seg.id, text: seg.text };
      } else staged.segment = null;
      staged.union = union;
      return staged;
    }

    /* ----- co-op hooks core ----- */
    var census = { sent: {}, recv: {}, dropped: 0, rateLimited: 0,
                   burstLimited: 0, floodDropped: 0, ghostsExpired: 0,
                   sendFailures: 0, peers: {} };
    var msgSubs = [], sendSubs = [];
    var lastSentAt = {}, burstRing = [], buckets = {};
    var flapRing = [], dropRing = [], lastStatusClass = null;
    var sendFailStreak = 0;
    function statusClass(inp) {
      var status = String(inp.mpStatus || '');
      if (inp.mpRoom || inp.coopRoom) return 'in-room';
      if (/joining|creating|reconnecting/.test(status)) return 'connecting';
      return 'other';
    }
    function expireGhosts() {
      var t = now(), expired = 0;
      Object.keys(census.peers).forEach(function (id) {
        if (t - num(census.peers[id].seen, t) > PEER_EXPIRE_MS) {
          delete census.peers[id]; expired++;
        }
      });
      census.ghostsExpired += expired;
      return expired;
    }
    function coopInput() {
      var inp = {};
      try { inp = (coop && coop.readState && coop.readState()) || {}; }
      catch (e) { errors++; }
      inp.now = now();
      expireGhosts();
      inp.peerCount = Object.keys(census.peers).length;
      inp.peerVersions = Object.keys(census.peers).map(function (id) {
        return census.peers[id].ver;
      });
      var cls = statusClass(inp);
      if (lastStatusClass && cls !== lastStatusClass &&
          ((lastStatusClass === 'in-room' && cls === 'connecting') ||
           (lastStatusClass === 'connecting' && cls === 'in-room')))
        flapRing = ringPush(flapRing, now(), MAX_FLAP_RING);
      lastStatusClass = cls;
      var t = now();
      inp.flapCount = flapRing.filter(function (at) {
        return t - at < FLAP_WINDOW_MS;
      }).length;
      inp.floodDrops = dropRing.filter(function (at) {
        return t - at < FLOOD_LABEL_WINDOW_MS;
      }).length;
      inp.sendFailStreak = sendFailStreak;
      if (md4 && md4.coopLabel) {
        try { inp.md4Label = md4.coopLabel(); } catch (e) { errors++; }
      }
      return inp;
    }
    function coopLabel() { return classifyCoop5(coopInput()); }
    function pruneSentKeys() {
      var keys = Object.keys(lastSentAt);
      if (keys.length <= MAX_SENT_KEYS) return;
      keys.sort(function (a, b) { return lastSentAt[a] - lastSentAt[b]; });
      keys.slice(0, keys.length - MAX_SENT_KEYS).forEach(function (k) {
        delete lastSentAt[k];
      });
    }
    function sendFrame(frame) {
      var inp = coopInput();
      var gate = sendGate5(frame, { killOff: !!inp.killOff,
        hasSend: !!inp.mpSend, socketDown: !!inp.socketDown,
        now: now(), lastSentAt: lastSentAt, burstRing: burstRing });
      if (!gate.ok) {
        census.dropped++;
        if (gate.why === 'duplicate-rate-limited') census.rateLimited++;
        if (gate.why === 'burst-rate-limited') census.burstLimited++;
        return gate;
      }
      var res = null;
      if (md4On() && md4.sendFrame) {
        try { res = md4.sendFrame(frame); } catch (e) { res = null; }
        if (!isObj(res)) res = { ok: false, why: 'transport-refused' };
      } else {
        var ok = false;
        try { ok = !!(coop && coop.send && coop.send(frame)); }
        catch (e) { ok = false; }
        res = { ok: ok, why: ok ? null : 'transport-refused' };
      }
      if (res.ok) {
        census.sent[frame.type] = (census.sent[frame.type] || 0) + 1;
        lastSentAt[frameFingerprint5(frame)] = now();
        pruneSentKeys();
        if (frame.type !== 'dale:state')
          burstRing = ringPush(burstRing, now(), MAX_BURST_RING);
        sendFailStreak = 0;
      } else if (res.why !== 'duplicate-rate-limited' &&
                 res.why !== 'burst-rate-limited') {
        census.sendFailures++;
        sendFailStreak++;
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
      var from = msg.from || msg.id || 'relay';
      if (msg.type === 'dale:hello' && msg.from) {
        if (!census.peers[msg.from] &&
            Object.keys(census.peers).length >= MAX_PEERS) {
          census.dropped++; return false;
        }
        census.peers[msg.from] = { ver: msg.ver, host: !!msg.host,
                                   seen: now() };
      } else if (msg.from && census.peers[msg.from]) {
        census.peers[msg.from].seen = now();
      }
      if (msg.type === 'dale:peer-left' && msg.id) delete census.peers[msg.id];
      /* inbound flood cap per peer+type: excess counted,
         never forwarded to subscribers */
      var bKey = from + '|' + msg.type;
      var bucket = buckets[bKey];
      if (!bucket || now() - bucket.start >= 1000) {
        if (!bucket && Object.keys(buckets).length >= MAX_BUCKETS) {
          /* evict oldest bucket to stay inside the anchor */
          var oldest = null, oldestAt = Infinity;
          Object.keys(buckets).forEach(function (k) {
            if (buckets[k].start < oldestAt) {
              oldestAt = buckets[k].start; oldest = k;
            }
          });
          if (oldest) delete buckets[oldest];
        }
        bucket = buckets[bKey] = { start: now(), count: 0 };
      }
      bucket.count++;
      if (bucket.count > floodCapFor(msg.type)) {
        census.floodDropped++;
        dropRing = ringPush(dropRing, now(), MAX_DROP_RING);
        return false;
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
      census: function () {
        var c = clone(census);
        c.bucketKeys = Object.keys(buckets).length;
        c.sentKeys = Object.keys(lastSentAt).length;
        c.flapRing = flapRing.length;
        c.dropRing = dropRing.length;
        c.burstRing = burstRing.length;
        return c;
      },
      advanceInfo: advanceInfo,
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
    CLAUSES: clone(CLAUSES), normalizeArea: normalizeArea,
    sanitizeOwn: sanitizeOwn, mergeOwn: mergeOwn,
    advanceCounter: advanceCounter, beatMet: beatMet, howMet: howMet,
    storyInconsistent: storyInconsistent, hintTier: hintTier,
    pickHint5: pickHint5, pickSegment5: pickSegment5,
    contextClause: contextClause, stage5: stage5,
    classifyCoop5: classifyCoop5, sendGate5: sendGate5,
    frameFingerprint5: frameFingerprint5, floodCapFor: floodCapFor,
    createCore: createCore,
    LIMITS: { MAX_HINT_RING: MAX_HINT_RING, MAX_CLAUSE_RING: MAX_CLAUSE_RING,
      MAX_SEG_RING: MAX_SEG_RING, MAX_PEERS: MAX_PEERS,
      MAX_BUCKETS: MAX_BUCKETS, MAX_SENT_KEYS: MAX_SENT_KEYS,
      MAX_FLAP_RING: MAX_FLAP_RING, MAX_DROP_RING: MAX_DROP_RING,
      MAX_BURST_RING: MAX_BURST_RING, MAX_FRAME_BYTES: MAX_FRAME_BYTES,
      BACKOFF_MS: BACKOFF_MS.slice(), BURST_MAX: BURST_MAX }
  };

  /* ---------- host binding (browser splice; inert in node) ---------- */
  var root = typeof window !== 'undefined' ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (root.__NRMd5MissionsCoop) {
    if (typeof module !== 'undefined' && module && module.exports)
      module.exports = root.__NRMd5MissionsCoop;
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
  function readSave(key) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  var core = createCore({
    store: (typeof localStorage !== 'undefined') ? lsStore() : null,
    story: adapter('__NRStoryWeek', ['state', 'saveSection', 'restore']),
    md4: adapter('__NRMd4MissionsCoop',
                 ['own', 'stage', 'coopLabel', 'sendFrame']),
    coop: {
      readState: coopReadState,
      send: function (frame) {
        var mp = root.__MP;
        return !!(mp && typeof mp.send === 'function' && mp.send(frame));
      }
    },
    readMd4Save: function () { return readSave(MD4_SAVE_KEY); },
    readMd3Save: function () { return readSave(MD3_SAVE_KEY); },
    onAdvance: function (beat) { toastQueue.push(beat); }
  });

  function hostSnap() {
    var snap = { anchors: {} };
    try {
      var s = (typeof S !== 'undefined' && S) ? S : (root.S || null);
      if (s) {
        snap.day = s.day; snap.sideDone = s.sideDone; snap.drops = s.drops;
        snap.clock = s.clock; snap.heat = s.heat;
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
      var el = document.getElementById('nrMd5Week');
      var primaryOk = !snap.primarySource ||
        snap.primarySource === 'story' || snap.primarySource === 'free-roam';
      var coopDegraded = coop && (coop.mode === 'degraded-version-mismatch' ||
        coop.mode === 'degraded-flapping' ||
        coop.mode === 'degraded-peer-flooding');
      /* silent unless md5 adds information md4's line lacks */
      var show = enabled && snap.playing && !snap.paused && primaryOk &&
        ((staged && !staged.done && staged.phase !== 'paused' &&
          staged.addsInfo) || coopDegraded);
      if (!show) { if (el) el.style.display = 'none'; stats.lastText = ''; return; }
      var parts = [];
      if (staged && staged.addsInfo && staged.phase !== 'paused') {
        if (!staged.md4On)
          parts.push('First Week ' + staged.progress + ' · ' + staged.title +
                     ' — ' + staged.step);
        if (staged.segment) parts.push(staged.segment.text);
        else if (staged.clause) parts.push(staged.clause.text);
      }
      if (coopDegraded) parts.push(coop.playerLabel);
      var text = parts.join(' · ');
      if (!text) { if (el) el.style.display = 'none'; return; }
      if (!el) {
        el = document.createElement('div');
        el.id = 'nrMd5Week';
        el.setAttribute('role', 'status');
        el.style.cssText = 'position:absolute;left:50%;top:140px;' +
          'transform:translateX(-50%);max-width:88%;z-index:34;' +
          'pointer-events:none;text-align:center;font-size:11px;' +
          'color:#ffe9c9;text-shadow:0 1px 3px #000;opacity:.92';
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
    installHooks(); /* re-check subscription source (md4 toggled?) */
    var snap = hostSnap();
    var r = core.sync(snap);
    var staged = core.stage(snap);
    paint(snap, staged, core.coopLabel());
    flushToasts(snap);
    r.staged = staged; r.why = why || 'poll';
    return r;
  }

  /* ----- hooks: via md4 when on, direct __MP only when md4 off.
     Never both; __MP.send never wrapped by md5. Exact-off
     unsubscribes. ------------------------------------------------ */
  var unsubMessage = null, hookSource = 'none';
  function desiredSource() {
    var m4 = root.__NRMd4MissionsCoop;
    if (m4 && (!m4.isOn || m4.isOn()) && typeof m4.onMessage === 'function')
      return 'md4';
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
    var host = want === 'md4' ? root.__NRMd4MissionsCoop : root.__MP;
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
    chk('kill-key', KEY === 'dale.md5MissionsCoopEnabled.v1');
    chk('save-key', SAVE_KEY === 'dale.md5MissionsCoop.v1');
    chk('eight-shipped-beats', BEAT_IDS.join() ===
      'first-morning,first-earner,word-with-kuzzo,prove-it,two-patches,' +
      'third-morning,whose-side,end-of-week');
    var text = (JSON.stringify(BEATS) + JSON.stringify(CLAUSES)).toLowerCase();
    chk('removed-cast-never-pointed-at',
      !/(^|[^a-z])ily([^a-z]|$)/.test(text) &&
      !/(^|[^a-z])bt([^a-z]|$)/.test(text) &&
      text.indexOf('kobe') < 0 && text.indexOf('master') < 0 &&
      text.indexOf('panda') < 0);
    chk('hint-variants-3x3', BEATS.every(function (b) {
      return b.hints.length === 3 && b.hints.every(function (h) {
        return h.length === 3 && h[0] !== h[1] && h[1] !== h[2] &&
               h[0] !== h[2];
      });
    }));
    var h1 = pickHint5(BEATS[0], { day: 1, minutesOnBeat: 0, now: 0, history: [] });
    var h2 = pickHint5(BEATS[0], { day: 1, minutesOnBeat: 0,
      now: HINT_STABLE_MS + 1,
      history: [{ hid: h1.hid, day: 1, at: 0 }] });
    chk('hint-never-repeats-last', h1.hid !== h2.hid && h2.rotated);
    chk('coop-label-never-live',
      classifyCoop5({ peerVersions: [2] })
        .label.indexOf('unproven until a real two-phone test') >= 0);
    chk('send-gate-normalised-duplicate', (function () {
      var ctx = { hasSend: true, now: 1000, lastSentAt: {}, burstRing: [] };
      ctx.lastSentAt[frameFingerprint5(
        { type: 'dale:emote', kind: 'Wave', seq: 1 })] = 900;
      return sendGate5(
        { type: 'dale:emote', kind: ' wave ', seq: 99 }, ctx).why ===
        'duplicate-rate-limited';
    })());
    chk('merge-never-rewinds',
      mergeOwn({ lifetimeJobs: 5, visited: { newbold: 1 } },
               { lifetimeJobs: 2, visited: { deeplish: 1 } })
        .lifetimeJobs === 5);
    chk('story-inconsistent-detected',
      storyInconsistent({ beat: 1, done: ['first-earner'] }) ===
        'story-done-not-prefix' &&
      storyInconsistent({ beat: 1, done: ['first-morning'] }) === null);
    chk('anchor-limits-declared',
      MAX_HINT_RING === 12 && MAX_PEERS === 16 && MAX_BUCKETS === 64 &&
      BACKOFF_MS[BACKOFF_MS.length - 1] === 60000);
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
               census: core.census(), advance: core.advanceInfo() };
    },
    selfTest: selfTest, _core: createCore
  };
  root.__NRMd5MissionsCoop = api;
  if (typeof module !== 'undefined' && module && module.exports)
    module.exports = api;

  if (enabled && typeof window !== 'undefined') {
    installHooks(); startTimer(); tick('boot');
  }
})();

