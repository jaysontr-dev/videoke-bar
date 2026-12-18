import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHost, createGuest } from '../src/net.js';

// In-memory network: synchronous delivery, mirrors the PeerJS adapter's surface.
function fakeNetwork() {
  const nodes = new Map();
  function endpoint(peer, owner) {
    const h = { open: [], msg: [], close: [] };
    let other = null, closed = false, isOpen = false;
    return {
      peer,
      _link(o) { other = o; },
      _open() { isOpen = true; h.open.forEach(f => f()); },
      _recv(m) { const c = JSON.parse(JSON.stringify(m)); queueMicrotask(() => { if (!closed) h.msg.forEach(f => f(c)); }); },
      _closed() { if (!closed) { closed = true; h.close.forEach(f => f()); } },
      send(m) { if (!closed && isOpen) other._recv(m); },
      onOpen(f) { isOpen ? f() : h.open.push(f); },
      onMessage(f) { h.msg.push(f); },
      onClose(f) { h.close.push(f); },
      close(opts) { if (closed) return; this._closed(); if (!(opts && opts.silent)) other._closed(); },
      owner,
    };
  }
  return {
    transport(id) {
      const t = {
        id,
        _onConn: [],
        onConnection(f) { t._onConn.push(f); },
        connect(target) {
          const host = nodes.get(target);
          const mine = endpoint(target, id);
          if (!host) { queueMicrotask(() => mine._closed()); return mine; }
          const theirs = endpoint(id, target);
          mine._link(theirs); theirs._link(mine);
          queueMicrotask(() => {
            host._onConn.forEach(f => f(theirs));
            theirs._open(); mine._open();
          });
          return mine;
        },
      };
      nodes.set(id, t);
      return t;
    },
  };
}

const flush = () => new Promise(r => setTimeout(r, 0));

function setup() {
  const net = fakeNetwork();
  let clock = 1000;
  const now = () => clock;
  const host = createHost(net.transport('H'), { name: 'Host', color: '#f00' }, { now });
  const mk = (id, name) => {
    const g = createGuest(net.transport(id), 'H', { name, color: '#0f0' }, { now });
    const seen = [];
    g.onRoom((room, offset) => seen.push({ room, offset }));
    return { g, seen, last: () => seen[seen.length - 1]?.room };
  };
  return { net, host, mk, tick: ms => (clock += ms) };
}

test('guest join appears in host room and is broadcast to all guests', async () => {
  const { host, mk } = setup();
  const a = mk('A', 'Ana'); await flush();
  const b = mk('B', 'Ben'); await flush();
  assert.deepEqual(host.room.users.map(u => u.id), ['H', 'A', 'B']);
  assert.deepEqual(a.last().users.map(u => u.name), ['Host', 'Ana', 'Ben']);
  assert.deepEqual(b.last().users.map(u => u.name), ['Host', 'Ana', 'Ben']);
});

test('guest cannot enqueue as another user (by is overwritten with the real peer id)', async () => {
  const { host, mk } = setup();
  const a = mk('A', 'Ana'); await flush();
  a.g.send({ type: 'enqueue', songId: 's1', by: 'H' }); await flush();
  assert.equal(host.room.current.singerId, 'A');
});

test('guest cannot send host-only actions like next', async () => {
  const { host, mk } = setup();
  const a = mk('A', 'Ana'); await flush();
  host.dispatch({ type: 'enqueue', songId: 's1' }); await flush();
  a.g.send({ type: 'next' }); await flush();
  assert.equal(host.room.current.songId, 's1');
});

test('host actions are attributed to the host', async () => {
  const { host } = setup();
  host.dispatch({ type: 'enqueue', songId: 's1', by: 'someone' }); await flush();
  assert.equal(host.room.current.singerId, 'H');
});

test('guest disconnect dispatches leave on the host', async () => {
  const { host, mk } = setup();
  const a = mk('A', 'Ana'); await flush();
  a.g.send({ type: 'enqueue', songId: 's1' }); await flush();
  a.g.leave(); await flush();
  assert.ok(!host.room.users.find(u => u.id === 'A'));
  assert.equal(host.room.current, null);
});

test('host close notifies guests via onClosed', async () => {
  const { host, mk } = setup();
  const a = mk('A', 'Ana'); await flush();
  let reason = null;
  a.g.onClosed(r => (reason = r));
  host.close(); await flush();
  assert.ok(reason);
});

test('joining a room that does not exist reports closed', async () => {
  const net = fakeNetwork();
  const g = createGuest(net.transport('X'), 'NOPE', { name: 'x' });
  let reason = null;
  g.onClosed(r => (reason = r));
  await new Promise(r => setTimeout(r, 5));
  assert.ok(reason);
});

test('guest joining mid-song receives current.startedAt unchanged plus a clock offset', async () => {
  const { host, mk, tick } = setup();
  host.dispatch({ type: 'enqueue', songId: 's1' }); await flush();
  const startedAt = host.room.current.startedAt;
  tick(30000);
  const late = mk('L', 'Late'); await flush();
  const { room, offset } = late.seen[late.seen.length - 1];
  assert.equal(room.current.startedAt, startedAt);
  assert.equal(typeof offset, 'number');
});

test('host onRoom listener fires on every change', async () => {
  const { host, mk } = setup();
  let n = 0;
  host.onRoom(() => n++);
  mk('A', 'Ana');
  host.dispatch({ type: 'enqueue', songId: 's1' }); await flush();
  assert.equal(n, 2);
});

test('guest leave() tells the host right away, so a singer who closes the tab is removed', async () => {
  const { host, mk } = setup();
  const a = mk('A', 'Ana'); await flush();
  a.g.send({ type: 'enqueue', songId: 's1' }); await flush();
  // Simulate a transport whose close is NOT noticed by the other side (like a closing tab).
  a.g.leave({ silentClose: true }); await flush();
  assert.ok(!host.room.users.find(u => u.id === 'A'));
  assert.equal(host.room.current, null);
});

test('host drops a guest that has been silent longer than the timeout', async () => {
  const { host, mk, tick } = setup();
  const a = mk('A', 'Ana'); await flush();
  const b = mk('B', 'Ben'); await flush();
  tick(10000);
  b.g.ping(); await flush();
  tick(6000); // A silent 16s, B silent 6s
  host.checkAlive(15000); await flush();
  assert.deepEqual(host.room.users.map(u => u.id), ['H', 'B']);
});
