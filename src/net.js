// Rooms over a peer-to-peer transport. The host owns the state; guests send actions.
//
// Transport = { id, onConnection(cb(conn)), connect(peerId) -> conn }
// Conn      = { peer, send(msg), onOpen(cb), onMessage(cb), onClose(cb), close() }
import { createRoom, reduce } from './state.js';

const GUEST_ACTIONS = new Set(['enqueue', 'skip']);

function emitter() {
  const fns = [];
  return { on: f => fns.push(f), emit: (...a) => fns.forEach(f => f(...a)) };
}

export function createHost(transport, profile, { now = Date.now } = {}) {
  const myId = transport.id;
  let room = reduce(createRoom(myId), { type: 'join', id: myId, name: profile.name, color: profile.color }, now());
  const conns = new Map();
  const lastSeen = new Map();
  const changed = emitter();
  let closed = false;

  const broadcast = () => {
    const msg = { type: 'room', room, now: now() };
    for (const c of conns.values()) c.send(msg);
  };
  const apply = action => {
    const next = reduce(room, action, now());
    if (next === room) return;
    room = next;
    broadcast();
    changed.emit(room);
  };

  transport.onConnection(conn => {
    if (closed) return conn.close();
    const id = conn.peer;
    const drop = () => {
      if (!conns.has(id)) return;
      conns.delete(id);
      lastSeen.delete(id);
      apply({ type: 'leave', id });
    };
    conn.onMessage(msg => {
      if (!msg || typeof msg !== 'object') return;
      lastSeen.set(id, now());
      if (msg.type === 'bye') {
        drop();
        conn.close();
      } else if (msg.type === 'hello') {
        conns.set(id, conn);
        apply({ type: 'join', id, name: msg.name, color: msg.color });
        conn.send({ type: 'room', room, now: now() }); // always send state, even if nothing changed
      } else if (msg.type === 'action' && msg.action && GUEST_ACTIONS.has(msg.action.type) && conns.has(id)) {
        apply({ ...msg.action, by: id });
      }
    });
    conn.onClose(drop);
    conn._drop = drop;
  });

  return {
    id: myId,
    get room() { return room; },
    onRoom: changed.on,
    dispatch: action => apply({ ...action, by: myId }),
    /** Remove guests we haven't heard from (crashed tab, lost network). Call every few seconds. */
    checkAlive(timeoutMs = 15000) {
      const t = now();
      for (const [id, c] of [...conns]) if (t - (lastSeen.get(id) ?? 0) > timeoutMs) { c._drop(); c.close(); }
    },
    close() {
      closed = true;
      for (const c of conns.values()) { c.send({ type: 'closed' }); c.close(); }
      conns.clear();
    },
  };
}

export function createGuest(transport, hostId, profile, { now = Date.now } = {}) {
  const roomEv = emitter();
  const closedEv = emitter();
  let done = false;
  const finish = reason => { if (!done) { done = true; closedEv.emit(reason); } };

  const conn = transport.connect(hostId);
  conn.onMessage(msg => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'room') roomEv.emit(msg.room, msg.now - now());
    else if (msg.type === 'closed') finish('The host closed the room.');
  });
  conn.onClose(() => finish('Disconnected from the room.'));
  conn.onOpen(() => conn.send({ type: 'hello', name: profile.name, color: profile.color }));

  return {
    id: transport.id,
    onRoom: roomEv.on,
    onClosed: closedEv.on,
    send: action => conn.send({ type: 'action', action }),
    /** Keep-alive; call every few seconds. */
    ping: () => conn.send({ type: 'ping' }),
    leave(opts = {}) {
      done = true;
      conn.send({ type: 'bye' });
      conn.close(opts.silentClose ? { silent: true } : undefined);
    },
  };
}

/** Adapter from a PeerJS `Peer` (already open) to the Transport interface. */
export function peerJsTransport(peer) {
  const wrap = c => ({
    peer: c.peer,
    send: m => { if (c.open) c.send(m); },
    onOpen: f => (c.open ? f() : c.on('open', f)),
    onMessage: f => c.on('data', f),
    onClose: f => { c.on('close', f); c.on('error', f); },
    close: () => c.close({ flush: true }),
  });
  return {
    id: peer.id,
    onConnection: f => peer.on('connection', c => f(wrap(c))),
    connect: id => wrap(peer.connect(id, { reliable: true })),
  };
}
