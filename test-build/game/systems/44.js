/*NR-MD2-coop*/
/* ============================================================================
   NORTHERN REIGN — MASTER WAVE 2, LANE COOP-SIM (test-build only).
   Additive module: base index.html NOT edited by this lane; HQ splices on
   the owner's word (see NOTES.md for splice point + proof limits).
   Base audited read-only: index.html md5 649c6dbdd2eaf9667631ae394d3c73b0.

   WHAT THIS IS
   A transport-agnostic co-op client core speaking the EXISTING /dale relay
   protocol shapes exactly as shipped (no new server, no PeerJS, no second
   socket):
     connect   wss://kings-and-dice-server.onrender.com/dale?name=<n>[&room=<CODE>]
               (index 24908 mpConnect; room absent = create, present = join)
     server -> dale:welcome {id,room,peers:[{id,name,state,hp}]}  (24918)
               dale:peer-joined {id,name} / dale:peer-left {id,name}
               dale:error {code:'ROOM_NOT_FOUND'|'ROOM_FULL'}    (24942)
     client -> dale:state {name,mode:'foot'|'car',x,z,fr,cr,hp,downed,blk}
                                                                (24862, 10 Hz)
               dale:hp {hp,maxHp,downed[,ack,eff]}  owner-authoritative (24853)
               dale:attack {swingId,weapon,ci,heavy,x,z,face}   (25016)
               dale:hit {target,swingId,dmg,weapon,ci,heavy,x,z} (25007)
               dale:spawn {site,name}                           (25169)
               dale:leave {}  (socket-level only, 24975; __MP.send refuses it)
     __NRCoop additions riding the verbatim forwarder (112953-113156):
               dale:hello {ver,host,build,mapVer}
               dale:dropin {reqId} -> dale:dropin-ok {reqId,target,x,z,face,clock,weather}
               dale:world {clock,weather}   dale:emote {kind}
   Relay facts (coop-dropin/REPORT.md, server src/dale.js): rooms max 4,
   5-char codes, welcome carries last dale:state/dale:hp per peer (late-join
   snapshot), any dale:* forwarded verbatim with `from` stamped, 8 KiB cap,
   ROOM_NOT_FOUND close 4404 / ROOM_FULL 4403, in-memory, no auth.

   WHY A SECOND CORE BESIDE __MP/__NRCoop
   __MP owns the socket/rendering and __NRCoop owns invite/drop-in UI, but
   neither is exercisable without a live socket + two phones, so join/leave/
   state-sync logic has never had an offline proof. This core is the same
   protocol as a pure state machine: feed it a transport, drive frames in,
   assert state out. sim.mjs proves it with two clients against a mock relay
   implementing the documented server semantics. In the game it binds to the
   shipped socket through __MP.send/__MP.onMessage (never a second socket,
   which would burn a room seat and render a ghost peer).

   HONEST LABELS (state().label / state().transport) — never oversell:
     'SIMULATED — mock relay in-process, not live /dale, not two phones'
     'degraded — __MP present but no send export: presence only, frames NOT sent'
     'offline — no transport, solo only'
     'kill-switched — dale.md2CoopEnabled.v1=0, module inert, solo unaffected'
     'live-shaped — via __MP.send on the shipped /dale socket; unproven
      until a real two-phone test'
   A mock-relay pass proves protocol-shape logic ONLY. It does not prove the
   live Render relay still routes /dale, mobile-carrier behaviour, rendering,
   or interpolation feel. Those stay owed (see NOTES.md).

   ADDITIVE FIELDS: dale:state gains `seq` (monotonic per sender). The relay
   forwards verbatim and shipped clients ignore unknown fields, so this is
   wire-compatible both ways; receivers drop out-of-order seq when present
   and accept seq-less frames from shipped clients (labelled in state()).

   KILL SWITCH: localStorage dale.md2CoopEnabled.v1, default ON. '0' = inert
   at call time, no reload: create/join/sends refused, inbound ignored,
   leave() still allowed so a room seat is never stranded. Solo untouched.
   HQ registers the key in SAVE_KEYS ('flag-on') at splice. This key is
   SEPARATE from dale.coopEnabled.v1 (__NRCoop) and dale.mpTest.v1 (__MP
   pref): killing this lane must not kill the shipped layers, or vice versa.
   SAVE: none. Census: 0 timers, 0 rAF, 0 listeners, 0 DOM, 0 geometry.
   Debug surface: window.__NRMD2Coop {createClient, state, ...singleton}
   ============================================================================ */
(function () {
  'use strict';
  var VERSION = 'md2-coop-1';
  var KEY = 'dale.md2CoopEnabled.v1';
  var COOP_VER = 1;                 /* matches __NRCoop COOP_VER */
  var MAX_FRAME_BYTES = 8192;       /* relay 8 KiB cap */
  var STALE_MS = 3000;              /* peer silent this long = stale label */
  var DROPIN_TIMEOUT_MS = 4000;     /* matches __NRCoop */
  var SERVER_TYPES = { 'dale:welcome': 1, 'dale:peer-joined': 1,
    'dale:peer-left': 1, 'dale:error': 1, 'dale:leave': 1 };
  var root = (typeof window !== 'undefined') ? window
    : (typeof globalThis !== 'undefined' ? globalThis : this);
  if (root.__NRMD2Coop) return;     /* idempotent splice */

  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function clampStr(v, n) { return String(v == null ? '' : v).slice(0, n); }
  function frameBytes(o) {
    try { return JSON.stringify(o).length; } catch (e) { return Infinity; }
  }

  /* ------------------------------------------------------------------ *
   * createClient(opts) — one protocol client. opts:
   *   name      display name (<=24, shipped cap)
   *   transport {kind:'mock'|'mp'|'none', connect({name,room})->bool,
   *              disconnect(), send(frame)->bool, onFrame(fn),
   *              describe()->{kind,canSend} (optional, dynamic)}
   *   storage   {getItem(k)} kill-switch source (default localStorage)
   *   now       ()->ms clock (default Date.now; sim injects a fake)
   *   hooks     {getPos()->{x,z,face}, teleport(x,z,face)->bool,
   *              applyWorld({clock,weather}), onHit(msg)->effDmg,
   *              toast(msg), build, mapVer} — all optional, error-isolated
   * ------------------------------------------------------------------ */
  function createClient(opts) {
    opts = opts || {};
    var now = (typeof opts.now === 'function') ? opts.now : Date.now;
    var hooks = opts.hooks || {};
    var transport = opts.transport || null;
    var S = {
      mode: 'off',        /* off|creating|joining|in-room|offline|degraded */
      id: null, room: null, isHost: false, hostId: null,
      name: clampStr(opts.name || 'Player', 24) || 'Player',
      peers: {},          /* id -> peer record (see addPeer) */
      pendingSwings: {},  /* from -> {swingId,t} awaiting dale:hit */
      pendingDropIn: null,
      world: null, lastError: null, dead: false,
      seq: 0, sent: {}, recv: {}, dropped: 0, listeners: {}
    };

    function enabled() {
      try {
        var st = opts.storage ||
          (typeof localStorage !== 'undefined' ? localStorage : null);
        return !st || st.getItem(KEY) !== '0';
      } catch (e) { return true; }
    }
    function tInfo() {
      if (!transport) return { kind: 'none', canSend: false };
      try {
        if (typeof transport.describe === 'function') return transport.describe();
      } catch (e) {}
      return { kind: transport.kind || 'custom',
               canSend: typeof transport.send === 'function' };
    }
    function label() {
      if (!enabled()) return 'kill-switched — ' + KEY + '=0, module inert, solo unaffected';
      var t = tInfo();
      if (t.kind === 'none') return 'offline — no transport, solo only';
      if (t.kind === 'mock') return 'SIMULATED — mock relay in-process, not live /dale, not two phones';
      if (!t.canSend) return 'degraded — __MP present but no send export: presence only, frames NOT sent';
      if (S.mode !== 'in-room') return 'not in a room — solo';
      return 'live-shaped — via __MP.send on the shipped /dale socket; unproven until a real two-phone test';
    }
    function emit(ev, data) {
      var fns = S.listeners[ev] || [];
      for (var i = 0; i < fns.length; i++) { try { fns[i](data); } catch (e) {} }
    }
    function toast(msg) {
      try { if (hooks.toast) hooks.toast(msg); } catch (e) {}
      emit('toast', msg);
    }
    function count(bucket, type) { bucket[type] = (bucket[type] || 0) + 1; }

    /* Outbound gate, mirroring __MP.send (index 25202): only dale:* client
       frames, never server-originated types or leave, under the relay cap,
       never throws. Returns true only if the transport accepted it. */
    function sendFrame(obj) {
      if (!enabled()) return false;
      if (!obj || typeof obj.type !== 'string' ||
          obj.type.indexOf('dale:') !== 0 || obj.type.length <= 5) return false;
      if (SERVER_TYPES[obj.type]) return false;
      if (frameBytes(obj) > MAX_FRAME_BYTES) { S.dropped++; return false; }
      var t = tInfo();
      if (!transport || !t.canSend) return false;
      try {
        var ok = !!transport.send(obj);
        if (ok) count(S.sent, obj.type);
        return ok;
      } catch (e) { return false; }
    }

    function addPeer(id, name, state, hpMsg) {
      if (!id || id === S.id) return null;
      var p = S.peers[id];
      if (!p) {
        p = S.peers[id] = {
          id: id, name: clampStr(name || 'Player', 24), hasState: false,
          x: 0, z: 0, tx: 0, tz: 0, fr: 0, cr: 0, mode: 'foot',
          hp: 100, maxHp: 100, downed: false, blk: false,
          ver: null, build: null, mapVer: null, host: false,
          lastSeq: null, seqMode: 'none', seen: now()
        };
      }
      if (name) p.name = clampStr(name, 24);
      if (state) applyState(p, state, true);
      if (hpMsg && isNum(hpMsg.hp)) {
        p.hp = hpMsg.hp; p.maxHp = hpMsg.maxHp || 100; p.downed = !!hpMsg.downed;
      }
      p.seen = now();
      return p;
    }

    /* dale:state application, shipped semantics (index 24929): target
       position tx/tz for interpolation, mode/rot/hp/downed/blk mirrored.
       Malformed or out-of-order (seq) frames are dropped + counted. */
    function applyState(p, msg, snapshot) {
      if (!isNum(msg.x) || !isNum(msg.z)) { S.dropped++; return false; }
      if (isNum(msg.seq)) {
        if (p.lastSeq !== null && msg.seq <= p.lastSeq && !snapshot) {
          S.dropped++; return false;   /* out-of-order / duplicate */
        }
        p.lastSeq = msg.seq; p.seqMode = 'seq';
      } else if (p.seqMode === 'none') {
        p.seqMode = 'seq-less (shipped client)';
      }
      p.tx = msg.x; p.tz = msg.z;
      if (snapshot || !p.hasState) { p.x = msg.x; p.z = msg.z; }
      p.mode = (msg.mode === 'car') ? 'car' : 'foot';
      if (isNum(msg.fr)) p.fr = msg.fr;
      if (isNum(msg.cr)) p.cr = msg.cr;
      if (isNum(msg.hp)) p.hp = msg.hp;
      p.downed = !!msg.downed; p.blk = !!msg.blk;
      if (msg.name) p.name = clampStr(msg.name, 24);
      p.hasState = true; p.seen = now();
      return true;
    }

    function answerDropIn(msg) {
      var pos = null;
      try { pos = hooks.getPos && hooks.getPos(); } catch (e) {}
      if (!pos || !isNum(pos.x) || !isNum(pos.z)) return;
      sendFrame({ type: 'dale:dropin-ok', reqId: msg.reqId, target: msg.from,
        x: pos.x + 14, z: pos.z + 6, face: pos.face || 0,
        clock: S.world ? S.world.clock : null,
        weather: S.world ? S.world.weather : null });
    }

    /* Inbound dispatch. Never throws; unknown/malformed frames are counted
       as dropped, exactly so a hostile or drifted peer cannot break solo. */
    function handleFrame(msg) {
      if (!enabled()) return false;
      if (!msg || typeof msg.type !== 'string') { S.dropped++; return false; }
      count(S.recv, msg.type);
      var p;
      switch (msg.type) {
        case 'dale:welcome':
          S.id = msg.id || null; S.room = msg.room || null; S.dead = false;
          S.peers = {};
          (msg.peers || []).forEach(function (pr) {
            if (pr && pr.id) addPeer(pr.id, pr.name, pr.state, pr.hp);
          });
          S.mode = tInfo().canSend ? 'in-room' : 'degraded';
          S.lastError = null;
          sendFrame({ type: 'dale:hello', ver: COOP_VER, host: !!S.isHost,
            build: hooks.build || null, mapVer: hooks.mapVer || null });
          emit('joined', api.state());
          return true;
        case 'dale:peer-joined':
          if (addPeer(msg.id, msg.name, null, null)) {
            toast((msg.name || 'Player') + ' joined the room');
            emit('peer-joined', { id: msg.id, name: msg.name });
            /* Re-send hello: the welcome-time hello reached nobody if we
               created the room, so a joiner would never learn host/build/
               mapVer (gap the sim harness exposed; same frame shape). */
            sendFrame({ type: 'dale:hello', ver: COOP_VER, host: !!S.isHost,
              build: hooks.build || null, mapVer: hooks.mapVer || null });
          }
          return true;
        case 'dale:peer-left':
          p = S.peers[msg.id];
          if (p || msg.name) toast(((p && p.name) || msg.name || 'Player') + ' left');
          delete S.peers[msg.id]; delete S.pendingSwings[msg.id];
          if (S.hostId === msg.id) S.hostId = null;
          emit('peer-left', { id: msg.id });
          return true;
        case 'dale:state':
          if (!msg.from || msg.from === S.id) { S.dropped++; return false; }
          p = S.peers[msg.from] || addPeer(msg.from, msg.name, null, null);
          return p ? applyState(p, msg, false) : false;
        case 'dale:hp':   /* owner-authoritative: only the owner sets hp */
          p = S.peers[msg.from];
          if (!p || !isNum(msg.hp)) { S.dropped++; return false; }
          p.hp = msg.hp; p.maxHp = msg.maxHp || 100; p.downed = !!msg.downed;
          p.seen = now();
          emit('hp', { id: msg.from, hp: p.hp, ack: msg.ack, eff: msg.eff });
          return true;
        case 'dale:attack':
          if (!S.peers[msg.from]) { S.dropped++; return false; }
          S.pendingSwings[msg.from] = { swingId: msg.swingId, t: now() };
          emit('attack', msg);
          return true;
        case 'dale:hit':
          if (msg.target !== S.id) return false;  /* not for us: ignore */
          delete S.pendingSwings[msg.from];
          var eff = 0;
          try { eff = hooks.onHit ? (+hooks.onHit(msg) || 0) : 0; } catch (e) {}
          /* defender acks with effective damage, shipped shape (24853) */
          api.sendHp({ hp: hooks.getHp ? hooks.getHp() : 100,
                       downed: false, ack: msg.swingId, eff: eff });
          emit('hit', { from: msg.from, eff: eff });
          return true;
        case 'dale:spawn':
          if (typeof msg.site === 'string') {
            emit('spawn', { site: msg.site, from: msg.from || null,
                            name: msg.name || 'Player' });
            return true;
          }
          S.dropped++; return false;
        case 'dale:hello':
          p = S.peers[msg.from] || addPeer(msg.from, msg.name, null, null);
          if (!p) return false;
          p.ver = msg.ver; p.build = msg.build; p.mapVer = msg.mapVer;
          p.host = !!msg.host; p.seen = now();
          if (msg.host) S.hostId = msg.from;
          if (msg.ver !== COOP_VER) {
            toast((p.name || 'A mate') + ' is on a different build — co-op limited');
            emit('version-mismatch', { id: msg.from, theirs: msg.ver, ours: COOP_VER });
          }
          return true;
        case 'dale:dropin':
          if (S.isHost) answerDropIn(msg);
          return true;
        case 'dale:dropin-ok':
          if (S.pendingDropIn && msg.reqId === S.pendingDropIn.reqId) {
            S.pendingDropIn = null;
            var ok = false;
            try { ok = !!(hooks.teleport && hooks.teleport(msg.x, msg.z, msg.face)); }
            catch (e) { ok = false; }
            toast(ok ? 'Dropped in with your mate'
                     : 'Joined — find your mate on the minimap');
            emit('dropin', { ok: ok, x: msg.x, z: msg.z });
          }
          return true;
        case 'dale:world':
          S.world = { clock: msg.clock, weather: msg.weather, from: msg.from };
          try { if (hooks.applyWorld) hooks.applyWorld(S.world); } catch (e) {}
          emit('world', S.world);
          return true;
        case 'dale:emote':
          emit('emote', { id: msg.from, kind: clampStr(msg.kind, 24) });
          return true;
        case 'dale:error':
          if (msg.code === 'ROOM_NOT_FOUND') {
            /* Terminal, shipped lesson 2026-11-15: never auto-create. */
            S.dead = true; S.mode = 'offline';
            S.lastError = 'Room not found — check the code, or Create a room';
            S.peers = {}; S.room = null; S.id = null;
            toast(S.lastError);
            emit('join-failed', api.state());
          } else if (msg.code === 'ROOM_FULL') {
            S.dead = true; S.mode = 'offline';
            S.lastError = 'Room full (max 4)';
            emit('join-failed', api.state());
          } else {
            S.lastError = 'server: ' + (msg.code || 'error');
          }
          return true;
        default:
          S.dropped++; return false;
      }
    }

    function connect(roomCode, isHost) {
      if (!enabled()) { S.mode = 'offline'; S.lastError = label(); return false; }
      if (!transport || typeof transport.connect !== 'function') {
        S.mode = 'offline'; S.lastError = 'co-op unavailable — no transport';
        return false;
      }
      S.isHost = !!isHost; S.dead = false; S.lastError = null;
      S.mode = isHost ? 'creating' : 'joining';
      try {
        if (!transport.connect({ name: S.name, room: roomCode || null })) {
          S.mode = 'offline'; S.lastError = 'connect refused by transport';
          return false;
        }
      } catch (e) {
        S.mode = 'offline'; S.lastError = String(e); return false;
      }
      return true;
    }

    var api = {
      version: VERSION, killKey: KEY,
      on: function (ev, fn) {
        if (typeof fn === 'function') (S.listeners[ev] = S.listeners[ev] || []).push(fn);
        return api;
      },
      enabled: enabled,
      create: function () { return connect(null, true); },
      join: function (code) {
        code = clampStr(code, 8).toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!code) { S.lastError = 'no room code'; return false; }
        return connect(code, false);
      },
      /* leave() works even when kill-switched: never strand a seat. The
         dale:leave frame itself is socket-level (shipped mpDisconnect);
         transports expose disconnect(), which owns that frame. */
      leave: function () {
        S.pendingDropIn = null; S.peers = {}; S.pendingSwings = {};
        S.room = null; S.id = null; S.isHost = false; S.hostId = null;
        try { if (transport && transport.disconnect) transport.disconnect(); }
        catch (e) {}
        S.mode = 'off'; S.lastError = null;
        emit('left', api.state());
        return true;
      },
      sendState: function (st) {
        st = st || {};
        if (!isNum(st.x) || !isNum(st.z)) return false;
        return sendFrame({ type: 'dale:state', name: S.name,
          mode: st.mode === 'car' ? 'car' : 'foot', x: st.x, z: st.z,
          fr: isNum(st.fr) ? st.fr : 0, cr: isNum(st.cr) ? st.cr : 0,
          hp: isNum(st.hp) ? Math.round(st.hp) : 100,
          downed: !!st.downed, blk: !!st.blk, seq: ++S.seq });
      },
      sendHp: function (h) {
        h = h || {};
        var msg = { type: 'dale:hp',
          hp: Math.max(0, Math.round(isNum(h.hp) ? h.hp : 100)),
          maxHp: h.maxHp || 100, downed: !!h.downed };
        if (h.ack !== undefined) msg.ack = h.ack;
        if (h.eff !== undefined) msg.eff = h.eff;
        return sendFrame(msg);
      },
      sendAttack: function (a) {
        a = a || {};
        return sendFrame({ type: 'dale:attack', swingId: a.swingId,
          weapon: a.weapon, ci: a.ci, heavy: !!a.heavy,
          x: a.x, z: a.z, face: a.face });
      },
      sendHit: function (h) {
        h = h || {};
        if (!h.target) return false;
        return sendFrame({ type: 'dale:hit', target: h.target,
          swingId: h.swingId, dmg: h.dmg, weapon: h.weapon, ci: h.ci,
          heavy: !!h.heavy, x: h.x, z: h.z });
      },
      sendSpawn: function (site) {
        if (!site) return false;
        return sendFrame({ type: 'dale:spawn', site: String(site), name: S.name });
      },
      broadcastWorld: function (clock, weather) {
        S.world = { clock: clock, weather: weather, from: S.id };
        if (!S.isHost) return false;
        return sendFrame({ type: 'dale:world', clock: clock, weather: weather });
      },
      emote: function (kind) {
        return sendFrame({ type: 'dale:emote', kind: clampStr(kind, 24) });
      },
      dropIn: function () {
        if (S.isHost || !S.room) return false;
        var reqId = 'di' + Math.random().toString(36).slice(2, 9);
        if (!sendFrame({ type: 'dale:dropin', reqId: reqId })) {
          emit('dropin', { ok: false, reason: 'transport-degraded' });
          return false;
        }
        S.pendingDropIn = { reqId: reqId, t: now() };
        return true;
      },
      /* Deterministic tick (no timers): shipped 100 ms interpolation step
         (index 25050: step = min(dist, dist*0.45+2)) + drop-in timeout +
         stale-peer labelling. Game splice calls this from its own loop. */
      tick: function () {
        if (S.pendingDropIn && now() - S.pendingDropIn.t > DROPIN_TIMEOUT_MS) {
          S.pendingDropIn = null;
          toast('Joined — find your mate on the minimap');
          emit('dropin', { ok: false, reason: 'timeout' });
        }
        for (var id in S.peers) {
          var p = S.peers[id];
          if (!p.hasState) continue;
          var dx = p.tx - p.x, dz = p.tz - p.z;
          var dist = Math.hypot(dx, dz);
          if (dist > 0.01) {
            var step = Math.min(dist, dist * 0.45 + 2);
            p.x += dx / dist * step; p.z += dz / dist * step;
          }
        }
        return api.state();
      },
      handleFrame: handleFrame,
      sendFrame: sendFrame,
      peers: function () {
        var out = [], t = now();
        for (var id in S.peers) {
          var p = S.peers[id];
          out.push({ id: p.id, name: p.name, hasState: p.hasState,
            x: p.x, z: p.z, tx: p.tx, tz: p.tz, mode: p.mode,
            hp: p.hp, maxHp: p.maxHp, downed: p.downed, blk: p.blk,
            host: p.host, ver: p.ver, seqMode: p.seqMode,
            stale: (t - p.seen) > STALE_MS });
        }
        return out;
      },
      state: function () {
        var t = tInfo();
        return { version: VERSION, mode: S.mode, id: S.id, room: S.room,
          isHost: S.isHost, hostId: S.hostId, name: S.name,
          peers: Object.keys(S.peers).length,
          transport: t.kind, canSend: !!t.canSend, label: label(),
          enabled: enabled(), dead: S.dead, lastError: S.lastError,
          world: S.world, sent: S.sent, recv: S.recv, dropped: S.dropped };
      }
    };

    if (transport && typeof transport.onFrame === 'function') {
      try { transport.onFrame(handleFrame); } catch (e) {}
    }
    return api;
  }

  /* Singleton for the game splice: rides the shipped __MP socket when it
     exists (send/onMessage exports, index 25188), degrades honestly when
     it does not. Looked up dynamically so splice order cannot strand it. */
  var mpTransport = {
    kind: 'mp',
    describe: function () {
      var m = root.__MP;
      if (!m) return { kind: 'none', canSend: false };
      return { kind: 'mp', canSend: typeof m.send === 'function' };
    },
    connect: function (req) {
      var m = root.__MP;
      if (!m || typeof m.connect !== 'function') return false;
      if (mpTransport._pending && typeof m.onMessage === 'function') {
        try { m.onMessage(mpTransport._pending); } catch (e) {}
        mpTransport._pending = null;   /* late registration, exactly once */
      }
      if (req.name && typeof m.setName === 'function') m.setName(req.name);
      m.connect(req.room || null);
      return true;
    },
    disconnect: function () {
      var m = root.__MP;
      if (m && typeof m.disconnect === 'function') m.disconnect();
    },
    send: function (frame) {
      var m = root.__MP;
      return !!(m && typeof m.send === 'function' && m.send(frame));
    },
    onFrame: function (fn) {
      var m = root.__MP;
      if (m && typeof m.onMessage === 'function') m.onMessage(fn);
      else mpTransport._pending = fn;  /* __MP absent at splice: see NOTES */
    }
  };
  var singleton = createClient({ transport: mpTransport });

  root.__NRMD2Coop = {
    version: VERSION, killKey: KEY, createClient: createClient,
    /* singleton delegates (game-facing) */
    create: singleton.create, join: singleton.join, leave: singleton.leave,
    sendState: singleton.sendState, sendHp: singleton.sendHp,
    dropIn: singleton.dropIn, emote: singleton.emote,
    broadcastWorld: singleton.broadcastWorld, tick: singleton.tick,
    peers: singleton.peers, state: singleton.state, on: singleton.on,
    enabled: singleton.enabled
  };
})();

