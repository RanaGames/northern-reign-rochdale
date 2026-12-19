/*NR-MD2-missions*/
/* =====================================================================
   NORTHERN REIGN — MASTER WAVE 2 / FIRST-WEEK-MISSIONS
   master-wave2/missions/module.js  (additive; base index.html untouched)

   Base audited: test-build-dev/index.html
   md5 649c6dbdd2eaf9667631ae394d3c73b0 (24,222,141 B, 124,583 lines).
   Kill switch: localStorage 'dale.md2MissionsEnabled.v1'
   absent/'1' = ON, '0' = exact off (wraps pass through, no paint,
   no detection writes, shipped behaviour restored).
   Own progress key: 'dale.md2Missions.v1' (HQ registers both keys
   flag-on in SAVE_KEYS at splice). No eval, no new save section,
   ZERO economy writes, no reward/pay/standing change of any kind.
   No new storyline, no new named characters: the 8 beats below are
   the shipped __NRStoryWeek beats copied verbatim (ids, titles,
   objectives, day hints, givers). This lane only makes them
   playable: staging, completion detection, anti-repetition,
   protection.

   AUDIT — why wave 2 exists (wave 1 master-directive/missions is
   already spliced in and stays the owner of generic objective
   staging / offer anti-repetition / mission-anchor protection;
   this module delegates to it and adds only the First Week layer):

   1. COMPLETION DETECTION IS BROKEN IN THE SHIPPED OVERLAY.
      a) areaOf(x,z) returns an AREA OBJECT ({id,name,...}, L10823),
         but __NRStoryWeek.hostSnapshot stores it raw and sync()
         tests it against ['newbold','deeplish','spotland'] strings
         (L108386ff). It never matches, so visited{} is never
         recorded on the host path and beat 5 "Two Patches"
         (visited.newbold && visited.deeplish) can NEVER complete
         in game — the week soft-locks at 5/8. Beat 1's met-a-
         brother route is dead for the same reason (def.area string
         compared to the area object); only its Day-2 fallback fires.
      b) jobsDone is read as S.sideDone + S.drops, but startDay()
         resets BOTH to 0 every morning (L12622) and sideDone is
         capped at 3/day. So the fallback thresholds (3 jobs for
         beat 3, 4 for beat 4, 6 for beat 8) are per-day, not
         lifetime: beat 4's fallback needs 4 in one day (impossible
         on side jobs alone), progress visibly rewinds at dawn.
      Fix here, without editing the base: normalize area object->id,
      keep a monotonic lifetime job counter (delta-tracked across
      the dawn reset, pre-reset count captured in the startDay
      wrap), mirror the shipped beat predicates EXACTLY with the
      corrected inputs, and when a beat is genuinely met but the
      overlay has not ticked it, advance it through the overlay's
      own public restore() seam (saveSection copy + that one beat
      appended; restore only ever merges forward, never rewinds).
      No new completion routes, no lowered thresholds.

   2. OBJECTIVE STAGING. Wave 1 paints "First Week n/8: Title" as
      context, but the player is never told the concrete next step,
      what counts, or why they are stuck (3/day cap reached, chain
      offer not yet txted, which patch is still missing, choice
      drifting at Day 6). nextStep() below stages one step per
      beat from live shipped state; the host paints ONE small line
      (#nrMd2Week) only when the beat is the effective primary
      (wave-1 primary is story/free-roam) or the beat is blocked —
      during a live drop/mission/ringing it stays silent so it
      never competes with the mission objective (attention
      protection). Shipped objLine text is never overwritten.

   3. ANTI-REPETITION. Same objective text every day reads as a
      bug when a beat takes days. Each beat carries 3 guidance
      hints (existing cast/streets only, no new story); rotation
      never repeats the last hint shown for that beat, and hint
      specificity escalates the longer the beat is past its
      dayHint (plain -> street anchor -> fallback route). Beat
      toasts are deduped and queued one at a time, never fired at
      boot/in menus (the shipped overlay drops its toast queue
      when not playing; ours defers until playing). If a job beat
      is current and the phone offers the same job type the player
      last completed, staging flags it as optional variety advice
      only — wave 1 still owns the actual offer swap, rewards and
      offer tables are untouched.

   4. PROTECTION. Wave 1 reservations cover line/side/chain
      anchors, but not the current First Week beat's giver spot
      (Moss Street, Tweedale Street, Ings Lane — read live from
      __LEADERS defs, never hardcoded coordinates). canEncounterAt
      here delegates to wave 1 first, then applies the same tiers
      around the beat anchor: escalation never inside 90u, scenes
      never within 0.65r, ambient never on the anchor (35u).
      Day-wait beats (Third Morning, Whose Side, End of Week) and
      the phone-job beat carry no anchor and reserve nothing.
      Soft-lock protection: monotonic counters, forward-only
      restore, corrupt own-save sanitizes fresh, story overlay
      switched off = this module never advances it.

   SPLICE (HQ only): late in main closure, AFTER __NRStoryWeek and
   __NRMissionsStage, so S/player/areaOf/toast/startDay/jobDone
   are in scope and wraps are outermost. Standalone it still runs
   observation-only via window globals; wraps simply do not attach.
   API: window.__NRMd2Missions {version,key,saveKey,kernel,isOn,
   setEnabled,on,off,stage,objective,canEncounterAt,choose,state,
   selfTest,_core}.
   ===================================================================== */
(function () {
  'use strict';
  var VERSION = 'md2-missions-1';
  var KEY = 'dale.md2MissionsEnabled.v1';
  var SAVE_KEY = 'dale.md2Missions.v1';
  var POLL_MS = 1000;
  var BEAT_PROTECT_R = 90;
  var PATCHES = ['newbold', 'deeplish', 'spotland'];

  /* Shipped __NRStoryWeek beats, verbatim. Hints are guidance only:
     existing cast and streets, no new story, no rewards. */
  var BEATS = [
    { id: 'first-morning', dayHint: 1, giver: 'sunny', area: 'newbold',
      title: 'First Morning',
      objective: 'Get to Moss Street, Newbold — Sunny and Immy will want a word.',
      hints: ['Head for Moss Street in Newbold.',
              'Moss Street, Newbold — Sunny and Immy are based there.',
              'No rush that locks you out: Day 2 dawn counts too, but Moss Street is the proper way.'] },
    { id: 'first-earner', dayHint: 1, giver: 'chico', area: 'deeplish',
      title: 'First Earner',
      objective: 'Finish any job on the phone — courier, drop, whatever pays.',
      hints: ['Any phone job counts. Take the first txt that suits.',
              'Courier, fraud, swipe, debt, chop — or a Line drop. Any one finishes this.',
              'Offers txt through every half minute or so while you are free. Stay out of custody and wait for the buzz.'] },
    { id: 'word-with-kuzzo', dayHint: 2, giver: 'kuzzo', area: 'spotland',
      title: 'A Word With Kuzzo',
      objective: 'See Kuzzo on Ings Lane, Spotland. Work starts with a word.',
      hints: ['Kuzzo holds Ings Lane, Spotland. Go and see him.',
              'Ings Lane, Spotland — talk to Kuzzo in person.',
              'If the Firm chain is off, 3 finished jobs in total also opens this beat.'] },
    { id: 'prove-it', dayHint: 3, giver: 'kuzzo', area: 'spotland',
      title: 'Prove It',
      objective: 'Rehan is holding summat for Kuzzo. Pick it up, no detours.',
      hints: ['Accept Prove It on the phone when Kuzzo txts it.',
              'Rehan holds the pickup; Spotland Road is the drop. No detours.',
              'Chain off or stalled? 4 finished jobs in total also counts.'] },
    { id: 'two-patches', dayHint: 4, giver: 'sunny', area: null,
      title: 'Two Patches',
      objective: 'Show your face in both Newbold and Deeplish. Both sides are watching.',
      hints: ['Stand in Newbold and in Deeplish. Order does not matter.',
              'Moss Street covers Newbold; Tweedale Street covers Deeplish.',
              'Just passing through counts — cross the patch boundary and it registers.'] },
    { id: 'third-morning', dayHint: 3, giver: 'immy', area: 'newbold',
      title: 'Third Morning',
      objective: 'Still standing on Day 3. Keep the heat off your back.',
      hints: ['Reach Day 3. Graft, explore, keep Heat down.',
              'Nothing to fetch: this one is about lasting to the third morning.',
              'Sleep the days off however you like — Day 3 dawn ticks it.'] },
    { id: 'whose-side', dayHint: 5, giver: 'tinder', area: null,
      title: 'Whose Side',
      objective: 'Firm, family, or your own road — decide before the week decides for you.',
      hints: ['Firm, family, or your own road. Your call, whenever you make it.',
              'No panel will ambush you: the choice waits until you make it.',
              'Leave it past Day 6 and the week decides for you — your own road.'] },
    { id: 'end-of-week', dayHint: 7, giver: 'sunny', area: null,
      title: 'End of the First Week',
      objective: 'One week back in Rochdale. See it through to Day 7.',
      hints: ['See it through to Day 7.',
              'Firm chain finished plus 6 jobs in total can close the week early.',
              'Day 7 dawn ends the first week either way.'] }
  ];
  var BEAT_IDS = BEATS.map(function (b) { return b.id; });
  var ESCALATION_CATS = ['dispute', 'argument', 'turfdispute', 'rivalmeet'];
  var SCENE_CATS = ['gathering', 'shopfront', 'breakdown', 'crewmeet',
                    'loyalty', 'contact', 'tensionmeet'];
  var SIDE_TYPES = ['courier', 'fraud', 'swipe', 'debt', 'chop'];

  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function num(v, d) { v = Number(v); return isFinite(v) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clone(v) { try { return JSON.parse(JSON.stringify(v)); } catch (e) { return null; } }
  function ptOf(p) {
    if (!isObj(p) || !isFinite(num(p.x, NaN)) || !isFinite(num(p.z, NaN))) return null;
    return { x: num(p.x, 0), z: num(p.z, 0) };
  }
  function dist(ax, az, bx, bz) { return Math.hypot(ax - bx, az - bz); }
  function clampDay(v) { return Math.max(1, Math.min(999, Math.floor(num(v, 1)))); }

  /* THE area fix: shipped areaOf returns {id,...}; accept both. */
  function normalizeArea(a) {
    if (typeof a === 'string') return a || null;
    if (isObj(a) && typeof a.id === 'string') return a.id;
    return null;
  }

  /* ---------- own progress (detection bookkeeping only) ---------- */
  function freshOwn() {
    return { v: 1, visited: {}, lifetimeJobs: 0, lastDay: null,
             lastDayCount: 0, lastHint: {}, lastCompletedType: null,
             toasted: [], advancedByMd2: 0 };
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
    if (SIDE_TYPES.indexOf(raw.lastCompletedType) >= 0)
      o.lastCompletedType = raw.lastCompletedType;
    if (Array.isArray(raw.toasted))
      o.toasted = raw.toasted.filter(function (id) {
        return BEAT_IDS.indexOf(id) >= 0;
      }).slice(-8);
    o.advancedByMd2 = Math.max(0, Math.floor(num(raw.advancedByMd2, 0)));
    return o;
  }

  /* Monotonic lifetime counter over the per-day shipped counters.
     dayCount = S.sideDone + S.drops (both reset at dawn). Same day:
     add the positive delta. New day: today's count is all new work
     (the startDay wrap captures the old day's final count first,
     so nothing is lost at the boundary). Day going backwards
     (older save loaded): rebaseline, never subtract. */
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
  /* called by the startDay wrap BEFORE shipped reset runs */
  function captureDayEnd(own, day, dayCount) {
    return advanceCounter(own, day, dayCount);
  }

  /* ---------- beat predicates: shipped rules, corrected inputs ----------
     snap: {day, areaId|area, met:{sunny,immy}, metKuzzo, miNext,
            miDone, choice}  own: {visited, lifetimeJobs}        */
  function beatMet(beat, snap, own) {
    var jobs = Math.max(0, Math.floor(num(own && own.lifetimeJobs, 0)));
    var day = clampDay(snap && snap.day);
    var visited = (own && own.visited) || {};
    switch (beat.id) {
      case 'first-morning':
        return !!(visited.newbold ||
          (snap && snap.met && (snap.met.sunny || snap.met.immy)) || day >= 2);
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
  function howMet(beat, snap, own) {
    var jobs = Math.max(0, Math.floor(num(own && own.lifetimeJobs, 0)));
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

  /* ---------- anchors (live leader spots supplied by host) ---------- */
  function anchorFor(beat, snap, own) {
    var anchors = (snap && snap.anchors) || {};
    switch (beat.id) {
      case 'first-morning': return ptOf(anchors.sunny) || ptOf(anchors.immy);
      case 'word-with-kuzzo':
      case 'prove-it': return ptOf(anchors.kuzzo);
      case 'two-patches': {
        var visited = (own && own.visited) || {};
        if (!visited.newbold) return ptOf(anchors.sunny) || ptOf(anchors.immy);
        if (!visited.deeplish) return ptOf(anchors.chico);
        return null;
      }
      default: return null; /* phone job / day-wait / choice: no reserve */
    }
  }

  /* ---------- anti-repetition hints ---------- */
  /* lastHint = {idx, day} last staged for this beat. Stable within
     a day (staging runs every poll); across days it never repeats
     yesterday's hint and specificity escalates past the dayHint. */
  function pickHint(beat, day, lastHint) {
    day = clampDay(day);
    var stuck = Math.max(0, day - beat.dayHint);
    var tier = Math.min(2, stuck);
    if (isObj(lastHint) && lastHint.day === day &&
        lastHint.idx >= 0 && lastHint.idx < 3)
      return { idx: lastHint.idx, tier: tier, stuckDays: stuck,
               text: beat.hints[lastHint.idx] };
    var idx = tier;
    if (isObj(lastHint) && idx === lastHint.idx) idx = (idx + 1) % 3;
    return { idx: idx, tier: tier, stuckDays: stuck, text: beat.hints[idx] };
  }

  /* ---------- objective staging: one concrete next step ---------- */
  function nextStep(beat, beatIdx, snap, own) {
    snap = isObj(snap) ? snap : {};
    own = isObj(own) ? own : freshOwn();
    var day = clampDay(snap.day);
    var jobs = Math.max(0, Math.floor(num(own.lifetimeJobs, 0)));
    var visited = own.visited || {};
    var anchor = anchorFor(beat, snap, own);
    var player = ptOf(snap.player);
    var out = {
      beat: beat.id, title: beat.title, progress: (beatIdx + 1) + '/8',
      objective: beat.objective, step: beat.objective, detail: '',
      blocked: null, anchor: anchor,
      distance: (anchor && player)
        ? Math.round(dist(player.x, player.z, anchor.x, anchor.z)) : null,
      optional: [], hint: pickHint(beat, day, own.lastHint[beat.id])
    };
    var sideJob = isObj(snap.sideJob) ? snap.sideJob : null;
    var sideOffer = isObj(snap.sideOffer) ? snap.sideOffer : null;
    var chain = isObj(snap.chain) ? snap.chain : {};
    switch (beat.id) {
      case 'first-morning':
        out.step = visited.newbold ? 'You are on Moss Street patch — done here'
          : 'Get to Moss Street, Newbold';
        out.detail = out.distance != null ? out.distance + 'u away' : 'Newbold patch';
        break;
      case 'first-earner':
        if (sideJob && !(sideJob.mi || sideJob.__mi)) {
          out.step = 'Finish the job you are on';
          out.detail = String(sideJob.type || 'side job');
        } else if (snap.job) {
          out.step = 'Finish the Line drop you are carrying';
        } else if (snap.ringing) {
          out.step = 'Answer the Line — a drop counts';
        } else if (sideOffer) {
          out.step = 'Accept the phone offer to start earning';
          out.detail = String(sideOffer.type || '');
          if (own.lastCompletedType && sideOffer.type === own.lastCompletedType)
            out.optional.push('Same graft as last time — decline it if you want variety');
        } else if (Math.floor(num(snap.sideDone, 0)) >= 3) {
          out.step = 'Side jobs capped for today — a Line drop still counts';
          out.blocked = 'side-cap';
        } else {
          out.step = 'Wait for a job txt, then accept it on the phone';
          out.detail = Math.floor(num(snap.sideDone, 0)) + '/3 side jobs today';
        }
        break;
      case 'word-with-kuzzo':
        if (snap.metKuzzo) { out.step = 'Word had — check the phone for Firm work'; }
        else {
          out.step = 'See Kuzzo on Ings Lane, Spotland';
          out.detail = (out.distance != null ? out.distance + 'u away · ' : '') +
            'or ' + Math.min(jobs, 3) + '/3 jobs the long way';
        }
        break;
      case 'prove-it':
        if (isObj(chain.job)) {
          out.step = 'Prove It is live — finish the run';
          out.detail = 'Firm mission ' + Math.floor(num(chain.job.mid, 1)) + '/5';
        } else if (isObj(chain.offer)) {
          out.step = 'Accept Prove It on the phone';
        } else if (!snap.metKuzzo) {
          out.step = 'See Kuzzo on Ings Lane first';
          out.detail = 'or ' + Math.min(jobs, 4) + '/4 jobs the long way';
          out.blocked = 'kuzzo-not-met';
        } else {
          out.step = 'Wait for Kuzzo to txt Prove It';
          out.detail = 'or ' + Math.min(jobs, 4) + '/4 jobs the long way';
          out.blocked = 'awaiting-offer';
        }
        break;
      case 'two-patches': {
        var missing = [];
        if (!visited.newbold) missing.push('Newbold (Moss Street)');
        if (!visited.deeplish) missing.push('Deeplish (Tweedale Street)');
        out.step = missing.length
          ? 'Show your face in ' + missing.join(' and ')
          : 'Both patches seen';
        out.detail = ((visited.newbold ? 1 : 0) + (visited.deeplish ? 1 : 0)) + '/2 patches';
        break;
      }
      case 'third-morning':
        out.step = 'Last to Day 3 — graft or explore meanwhile';
        out.detail = 'Day ' + Math.min(day, 3) + '/3';
        if (num(snap.heat, 0) >= 50) out.optional.push('Heat is up — lay low a while');
        break;
      case 'whose-side':
        out.step = snap.choice
          ? 'Decided: ' + snap.choice
          : 'Decide: Firm, family, or your own road';
        out.detail = day >= 5
          ? 'Leave it to Day 6 and it drifts to your own road'
          : 'No rush until Day 6';
        if (!snap.choice && day >= 5) out.blocked = 'choice-drifting';
        break;
      case 'end-of-week':
        out.step = 'See the week out to Day 7';
        out.detail = 'Day ' + Math.min(day, 7) + '/7' +
          (snap.miDone ? ' · or ' + Math.min(jobs, 6) + '/6 jobs with the Firm done' : '');
        break;
    }
    return out;
  }

  /* ---------- protection: beat anchor + wave-1 delegation ---------- */
  function beatReservation(beat, snap, own) {
    if (!beat) return null;
    var anchor = anchorFor(beat, snap, own);
    if (!anchor) return null;
    return { source: 'first-week', type: beat.id, anchor: anchor,
             radius: BEAT_PROTECT_R };
  }
  /* wave1Gate: optional function(x,z,cat,snap)->{allowed,why} from
     __NRMissionsStage.canEncounterAt (mission reservations + global
     gates). It always runs first; the beat anchor only adds. */
  function canEncounterAt(x, z, cat, snap, own, wave1Gate) {
    snap = isObj(snap) ? snap : {};
    if (!isFinite(num(x, NaN)) || !isFinite(num(z, NaN)))
      return { allowed: false, why: 'bad-point' };
    if (typeof wave1Gate === 'function') {
      var g = null;
      try { g = wave1Gate(x, z, cat, snap); } catch (e) { g = null; }
      if (g && g.allowed === false) return g;
    } else {
      if (snap.custody) return { allowed: false, why: 'custody' };
      if (snap.arrest) return { allowed: false, why: 'arrest' };
      if (snap.race) return { allowed: false, why: 'race' };
      if (snap.phoneOpen) return { allowed: false, why: 'phone-open' };
      if ((snap.policeMode === 'chase' || snap.policeMode === 'pullover') &&
          cat !== 'bystanders')
        return { allowed: false, why: 'police-active' };
    }
    var beatIdx = Math.floor(num(snap.beatIdx, -1));
    var beat = (beatIdx >= 0 && beatIdx < BEATS.length) ? BEATS[beatIdx] : null;
    var res = beatReservation(beat, snap, own);
    if (res) {
      var d = dist(x, z, res.anchor.x, res.anchor.z);
      if (ESCALATION_CATS.indexOf(cat) >= 0 && d <= res.radius)
        return { allowed: false, why: 'first-week-radius', reservation: res };
      if (SCENE_CATS.indexOf(cat) >= 0 && d <= res.radius * 0.65)
        return { allowed: false, why: 'first-week-anchor-blocked', reservation: res };
      if (d <= 35 && cat !== 'bystanders')
        return { allowed: false, why: 'on-first-week-anchor', reservation: res };
    }
    return { allowed: true, why: res ? 'outside-first-week-reservation' : 'no-beat-anchor' };
  }

  /* ---------- core (storage + story adapter injected; node-testable) ----------
     story adapter: {isOn(), state()->{beat,...}, saveSection(),
                     restore(section)}  — the shipped __NRStoryWeek. */
  function createCore(opts) {
    opts = isObj(opts) ? opts : {};
    var store = opts.store || null;
    var story = opts.story || null;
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
    function storyBeatIdx() {
      try {
        var st = story && story.state && story.state();
        if (st && isFinite(num(st.beat, NaN)))
          return clamp(Math.floor(num(st.beat, 0)), 0, BEATS.length);
      } catch (e) { errors++; }
      return null;
    }
    /* Advance ONE beat through the overlay's forward-only restore.
       Only ever called when beatMet() says the shipped rule is met
       on corrected inputs and the overlay has not ticked it. */
    function advanceOne(beat, snap) {
      if (!story || !story.restore || !story.saveSection) return false;
      if (story.isOn && !story.isOn()) return false; /* respect its kill switch */
      var idx = storyBeatIdx();
      if (idx == null || BEAT_IDS[idx] !== beat.id) return false;
      var section = null;
      try { section = clone(story.saveSection()); } catch (e) { errors++; }
      if (!isObj(section)) return false;
      if (!Array.isArray(section.done)) section.done = BEAT_IDS.slice(0, idx);
      if (section.done.indexOf(beat.id) >= 0) return false;
      section.done = BEAT_IDS.slice(0, idx).concat([beat.id]);
      if (!isObj(section.visited)) section.visited = {};
      PATCHES.forEach(function (a) {
        if (own.visited[a]) section.visited[a] = true;
      });
      if (!isObj(section.choices)) section.choices = {};
      var how = howMet(beat, snap, own);
      if (beat.id === 'whose-side' && !section.choices['whose-side'])
        section.choices['whose-side'] =
          (how === 'firm-done') ? 'firm' : (snap.choice || 'own');
      if (!Array.isArray(section.history)) section.history = [];
      section.history.push({ id: beat.id, day: clampDay(snap.day), how: how });
      try { story.restore(section); } catch (e) { errors++; return false; }
      if (storyBeatIdx() !== idx + 1) return false; /* never claim a tick that did not land */
      own.advancedByMd2++;
      if (onAdvance) { try { onAdvance(clone(beat), how); } catch (e) { errors++; } }
      return true;
    }
    function sync(snap) {
      snap = isObj(snap) ? snap : {};
      var advanced = [];
      try {
        var areaId = normalizeArea(snap.areaId != null ? snap.areaId : snap.area);
        if (areaId && PATCHES.indexOf(areaId) >= 0) own.visited[areaId] = true;
        advanceCounter(own, snap.day,
          num(snap.sideDone, 0) + num(snap.drops, 0));
        if (SIDE_TYPES.indexOf(snap.lastCompletedType) >= 0)
          own.lastCompletedType = snap.lastCompletedType;
        /* cascade in beat order, max 8, re-reading the overlay each
           time so a shipped tick and ours can never double-fire */
        for (var guard = 0; guard < BEATS.length; guard++) {
          var idx = storyBeatIdx();
          if (idx == null || idx >= BEATS.length) break;
          var beat = BEATS[idx];
          var probe = clone(snap) || {};
          probe.choice = snap.choice || null;
          if (!beatMet(beat, probe, own)) break;
          if (!advanceOne(beat, probe)) break;
          advanced.push(beat.id);
        }
        persist();
      } catch (e) { errors++; }
      return { advanced: advanced, own: clone(own) };
    }
    function stage(snap) {
      snap = isObj(snap) ? snap : {};
      var idx = storyBeatIdx();
      if (idx == null) idx = Math.floor(num(snap.beatIdx, 0));
      idx = clamp(idx, 0, BEATS.length);
      if (idx >= BEATS.length)
        return { done: true, progress: '8/8', step: 'First Week done. Rochdale is yours.',
                 blocked: null, anchor: null, optional: [] };
      var staged = nextStep(BEATS[idx], idx, snap, own);
      staged.done = false;
      staged.beatIdx = idx;
      /* remember the hint actually staged (with its day) so the
         next day rotates instead of repeating it */
      var prevHint = own.lastHint[BEATS[idx].id];
      if (!isObj(prevHint) || prevHint.idx !== staged.hint.idx ||
          prevHint.day !== clampDay(snap.day)) {
        own.lastHint[BEATS[idx].id] =
          { idx: staged.hint.idx, day: clampDay(snap.day) };
        persist();
      }
      return staged;
    }
    return {
      sync: sync, stage: stage,
      captureDayEnd: function (day, sideDone, drops) {
        captureDayEnd(own, day, num(sideDone, 0) + num(drops, 0));
        persist();
        return clone(own);
      },
      markToasted: function (id) {
        if (BEAT_IDS.indexOf(id) >= 0 && own.toasted.indexOf(id) < 0) {
          own.toasted.push(id); persist();
        }
      },
      wasToasted: function (id) { return own.toasted.indexOf(id) >= 0; },
      own: function () { return clone(own); },
      errors: function () { return errors; },
      resetForTest: function () { own = freshOwn(); persist(); return clone(own); }
    };
  }

  var kernel = {
    BEATS: clone(BEATS), BEAT_IDS: BEAT_IDS.slice(),
    normalizeArea: normalizeArea, sanitizeOwn: sanitizeOwn,
    advanceCounter: advanceCounter, beatMet: beatMet, howMet: howMet,
    anchorFor: anchorFor, pickHint: pickHint, nextStep: nextStep,
    beatReservation: beatReservation, canEncounterAt: canEncounterAt,
    createCore: createCore
  };

  /* ---------- host binding (browser / in-closure splice) ---------- */
  var root = typeof window !== 'undefined' ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (root.__NRMd2Missions) {
    if (typeof module !== 'undefined' && module && module.exports)
      module.exports = root.__NRMd2Missions;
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
  var stats = { err: null, wraps: {}, ticks: 0, lastText: '', lastToastAt: 0 };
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
  var core = createCore({
    store: (typeof localStorage !== 'undefined') ? lsStore() : null,
    story: { /* late-bound: overlay may splice before or after us */
      isOn: function () { var a = storyAdapter(); return a ? a.isOn() : false; },
      state: function () { var a = storyAdapter(); return a ? a.state() : null; },
      saveSection: function () { var a = storyAdapter(); return a ? a.saveSection() : null; },
      restore: function (s) { var a = storyAdapter(); return a ? a.restore(s) : null; }
    },
    onAdvance: function (beat) {
      if (!core.wasToasted(beat.id)) toastQueue.push(beat);
    }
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
    try { if (typeof job !== 'undefined' && job) snap.job = job; } catch (e) {}
    try { if (typeof sideJob !== 'undefined' && sideJob) snap.sideJob = sideJob; } catch (e) {}
    try { if (typeof sideOffer !== 'undefined' && sideOffer) snap.sideOffer = sideOffer; } catch (e) {}
    try { if (typeof ringing !== 'undefined' && ringing) snap.ringing = ringing; } catch (e) {}
    try { snap.custody = !!(typeof custody !== 'undefined' && custody); } catch (e) {}
    try { snap.arrest = !!(typeof arrestSeq !== 'undefined' && arrestSeq); } catch (e) {}
    try { snap.race = !!(typeof race !== 'undefined' && race) ||
      !!(root.__DALE_RACE && root.__DALE_RACE.active && root.__DALE_RACE.active()); } catch (e) {}
    try { snap.phoneOpen = !!(typeof phoneOpen !== 'undefined' && phoneOpen); } catch (e) {}
    try { if (typeof police !== 'undefined' && police) snap.policeMode = police.mode; } catch (e) {}
    try {
      var mi = root.__MI94 && root.__MI94.state && root.__MI94.state();
      if (mi) {
        snap.metKuzzo = !!mi.metKuzzo; snap.miNext = num(mi.next, 0);
        snap.miDone = !!mi.done;
        snap.chain = { next: mi.next, done: mi.done, metKuzzo: mi.metKuzzo,
                       offer: mi.offer, job: mi.job };
      }
    } catch (e) {}
    try {
      var sw = root.__NRStoryWeek;
      if (sw && sw.state) {
        var st = sw.state();
        snap.beatIdx = st ? st.beat : 0;
        snap.choice = (st && st.choices && st.choices['whose-side']) || null;
        /* seed visited from the overlay too (forward-only union) */
        if (st && st.visited) snap.storyVisited = st.visited;
      }
    } catch (e) {}
    try {
      var p = (typeof player !== 'undefined' && player) ? player : root.player;
      var areaFn = (typeof areaOf === 'function') ? areaOf : root.areaOf;
      if (p) {
        snap.player = { x: p.x, z: p.z };
        if (typeof areaFn === 'function')
          snap.areaId = normalizeArea(areaFn(p.x, p.z)); /* object -> id */
      }
    } catch (e) {}
    try {
      var defs = (root.__LEADERS && root.__LEADERS.defs) || [];
      defs.forEach(function (d) {
        if (d && d.id) snap.anchors[d.id] = { x: d.x, z: d.z };
      });
      var list = (root.__LEADERS && root.__LEADERS.list) || [];
      snap.met = {};
      list.forEach(function (entry) {
        var id = entry && entry.def && entry.def.id;
        if (id && entry.state === 'active' && snap.areaId &&
            entry.def.area === snap.areaId) snap.met[id] = true;
      });
    } catch (e) {}
    try {
      var ms = root.__NRMissionsStage;
      if (ms && ms.stage) snap.primarySource = ms.stage().primary.source;
    } catch (e) {}
    return snap;
  }

  function flushToasts(snap) {
    if (!enabled || !snap.playing || snap.paused) return; /* defer, never drop */
    var now = Date.now();
    if (now - stats.lastToastAt < 4000) return;          /* one at a time */
    while (toastQueue.length && core.wasToasted(toastQueue[0].id))
      toastQueue.shift();
    var beat = toastQueue.shift();
    if (!beat) return;
    stats.lastToastAt = now;
    core.markToasted(beat.id);
    try {
      var fn = (typeof toast === 'function') ? toast : root.toast;
      if (typeof fn === 'function')
        fn('FIRST WEEK — ' + beat.title + ' ✓');
    } catch (e) {}
  }

  function paint(snap, staged) {
    if (typeof document === 'undefined') return;
    try {
      var el = document.getElementById('nrMd2Week');
      var primaryOk = !snap.primarySource ||
        snap.primarySource === 'story' || snap.primarySource === 'free-roam';
      var show = enabled && snap.playing && !staged.done &&
        (primaryOk || !!staged.blocked);
      if (!show) { if (el) el.style.display = 'none'; stats.lastText = ''; return; }
      var text = 'First Week ' + staged.progress + ' · ' + staged.title +
        ' — ' + staged.step +
        (staged.detail ? ' (' + staged.detail + ')' : '');
      if (staged.blocked || staged.hint.stuckDays >= 1)
        text += ' · ' + staged.hint.text;
      if (staged.optional && staged.optional.length)
        text += ' · Optional: ' + staged.optional.join(', ');
      if (!el) {
        el = document.createElement('div');
        el.id = 'nrMd2Week';
        el.setAttribute('role', 'status');
        el.style.cssText = 'position:absolute;left:50%;top:82px;' +
          'transform:translateX(-50%);max-width:88%;z-index:34;' +
          'pointer-events:none;text-align:center;font-size:11px;' +
          'color:#d8ecff;text-shadow:0 1px 3px #000;opacity:.92';
        (document.getElementById('hud') || document.body).appendChild(el);
      }
      if (text !== stats.lastText) { el.textContent = text; stats.lastText = text; }
      el.style.display = 'block';
    } catch (e) { stats.err = 'paint:' + (e && e.message || e); }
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

  /* wraps: delegate-first, pass through untouched while off.
     startDay pre-capture is a pure read of the counters the shipped
     reset is about to zero — no shipped state is mutated. */
  function wrapSeam(name, getFn, setFn, before, after) {
    try {
      var orig = getFn();
      if (typeof orig !== 'function' || orig.__nrMd2Wrapped) {
        stats.wraps[name] = false; return;
      }
      var wrapped = function () {
        if (enabled && before) { try { before(); } catch (e) {} }
        var r = orig.apply(this, arguments);
        if (enabled && after) { try { after(); } catch (e) {} }
        return r;
      };
      wrapped.__nrMd2Wrapped = true;
      setFn(wrapped); stats.wraps[name] = true;
    } catch (e) { stats.wraps[name] = false; }
  }
  function attach() {
    if (typeof window === 'undefined') return;
    wrapSeam('startDay',
      function () { return (typeof startDay === 'function') ? startDay : null; },
      function (f) { startDay = f; },
      function () {
        var s = (typeof S !== 'undefined' && S) ? S : root.S;
        if (s) core.captureDayEnd(s.day, s.sideDone, s.drops);
      },
      function () { tick('startDay'); });
    wrapSeam('jobDone',
      function () { return (typeof jobDone === 'function') ? jobDone : null; },
      function (f) { jobDone = f; }, null,
      function () { tick('jobDone'); });
    wrapSeam('jobDoneDebt',
      function () { return (typeof jobDoneDebt === 'function') ? jobDoneDebt : null; },
      function (f) { jobDoneDebt = f; }, null,
      function () { tick('jobDoneDebt'); });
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
    if (enabled) { attach(); startTimer(); tick('enable'); }
    else {
      if (timer) { clearInterval(timer); timer = null; }
      paint({ playing: false }, { done: true });
    }
    return enabled;
  }

  function selfTest() {
    var checks = [];
    function chk(n, ok) { checks.push({ name: n, ok: !!ok }); }
    chk('kill-key', KEY === 'dale.md2MissionsEnabled.v1');
    chk('eight-shipped-beats', BEATS.length === 8 &&
      BEAT_IDS.join() === 'first-morning,first-earner,word-with-kuzzo,' +
        'prove-it,two-patches,third-morning,whose-side,end-of-week');
    chk('area-object-normalized',
      normalizeArea({ id: 'deeplish', name: 'Milkstone & Deeplish' }) === 'deeplish' &&
      normalizeArea('newbold') === 'newbold' && normalizeArea(null) === null);
    chk('two-patches-predicate',
      beatMet(BEATS[4], { day: 4 }, { visited: { newbold: 1, deeplish: 1 }, lifetimeJobs: 0 }) &&
      !beatMet(BEATS[4], { day: 4 }, { visited: { newbold: 1 }, lifetimeJobs: 0 }));
    var own = freshOwn();
    advanceCounter(own, 1, 3); advanceCounter(own, 2, 1);
    chk('lifetime-survives-dawn', own.lifetimeJobs === 4);
    chk('hint-never-repeats-next-day',
      pickHint(BEATS[0], 2, { idx: 0, day: 1 }).idx !== 0 &&
      pickHint(BEATS[0], 4, { idx: 2, day: 3 }).idx !== 2);
    chk('hint-stable-same-day',
      pickHint(BEATS[0], 2, { idx: 1, day: 2 }).idx === 1);
    chk('escalation-blocked-on-beat-anchor', canEncounterAt(10, 0, 'dispute',
      { beatIdx: 2, anchors: { kuzzo: { x: 0, z: 0 } } }, freshOwn(), null).allowed === false);
    chk('day-wait-beat-reserves-nothing', canEncounterAt(0, 0, 'dispute',
      { beatIdx: 5, anchors: { sunny: { x: 0, z: 0 } } }, freshOwn(), null).allowed === true);
    chk('no-reward-fields', BEATS.every(function (b) {
      return !('cash' in b) && !('rep' in b) && !('heat' in b) && !('pay' in b);
    }));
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
    canEncounterAt: function (x, z, cat, snap) {
      var s = snap || hostSnap();
      var ms = root.__NRMissionsStage;
      var gate = (ms && ms.canEncounterAt)
        ? function (gx, gz, gcat, gsnap) { return ms.canEncounterAt(gx, gz, gcat, gsnap); }
        : null;
      return canEncounterAt(x, z, cat, s, core.own(), gate);
    },
    choose: function (side) {
      var sw = root.__NRStoryWeek;
      if (!enabled || !sw || !sw.choose) return { ok: false, why: 'off-or-absent' };
      var r = sw.choose(side);           /* shipped choice owner */
      tick('choose');
      return r;
    },
    state: function () {
      var snap = hostSnap();
      return { version: VERSION, key: KEY, saveKey: SAVE_KEY, on: enabled,
               stats: clone(stats), own: core.own(), errors: core.errors(),
               staged: core.stage(snap),
               reservation: beatReservation(
                 BEATS[clamp(Math.floor(num(snap.beatIdx, 0)), 0, 7)], snap, core.own()) };
    },
    selfTest: selfTest, _core: createCore
  };
  root.__NRMd2Missions = api;
  if (typeof module !== 'undefined' && module && module.exports)
    module.exports = api;

  attach();
  if (enabled) { startTimer(); tick('boot'); }
})();

