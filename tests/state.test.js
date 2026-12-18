import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoom, reduce } from '../src/state.js';

const base = () => {
  let r = createRoom('host');
  r = reduce(r, { type: 'join', id: 'host', name: 'Host', color: '#f00' }, 0);
  r = reduce(r, { type: 'join', id: 'a', name: 'A', color: '#0f0' }, 0);
  r = reduce(r, { type: 'join', id: 'b', name: 'B', color: '#00f' }, 0);
  return r;
};

test('enqueue on empty room starts the song immediately with requester as singer and startedAt === now', () => {
  const r = reduce(base(), { type: 'enqueue', songId: 's1', by: 'a' }, 100);
  assert.deepEqual(r.current, { songId: 's1', singerId: 'a', startedAt: 100 });
  assert.equal(r.queue.length, 0);
});

test('enqueue while a song plays appends to the queue; current unchanged', () => {
  let r = reduce(base(), { type: 'enqueue', songId: 's1', by: 'a' }, 100);
  r = reduce(r, { type: 'enqueue', songId: 's2', by: 'b' }, 200);
  assert.equal(r.current.songId, 's1');
  assert.deepEqual(r.queue, [{ songId: 's2', requestedBy: 'b' }]);
});

test('next pops the queue into current with startedAt === now; empty queue sets current to null', () => {
  let r = reduce(base(), { type: 'enqueue', songId: 's1', by: 'a' }, 100);
  r = reduce(r, { type: 'enqueue', songId: 's2', by: 'b' }, 200);
  r = reduce(r, { type: 'next' }, 300);
  assert.deepEqual(r.current, { songId: 's2', singerId: 'b', startedAt: 300 });
  r = reduce(r, { type: 'next' }, 400);
  assert.equal(r.current, null);
});

test('leave by the current singer advances to next song', () => {
  let r = reduce(base(), { type: 'enqueue', songId: 's1', by: 'a' }, 100);
  r = reduce(r, { type: 'enqueue', songId: 's2', by: 'b' }, 200);
  r = reduce(r, { type: 'leave', id: 'a' }, 300);
  assert.equal(r.current.singerId, 'b');
  assert.ok(!r.users.find(u => u.id === 'a'));
});

test('leave by a user with queued songs removes those queue entries', () => {
  let r = reduce(base(), { type: 'enqueue', songId: 's1', by: 'a' }, 100);
  r = reduce(r, { type: 'enqueue', songId: 's2', by: 'b' }, 200);
  r = reduce(r, { type: 'enqueue', songId: 's3', by: 'host' }, 200);
  r = reduce(r, { type: 'leave', id: 'b' }, 300);
  assert.deepEqual(r.queue, [{ songId: 's3', requestedBy: 'host' }]);
  assert.equal(r.current.singerId, 'a');
});

test('same song enqueued twice by two users yields two entries', () => {
  let r = reduce(base(), { type: 'enqueue', songId: 's0', by: 'host' }, 0);
  r = reduce(r, { type: 'enqueue', songId: 's1', by: 'a' }, 1);
  r = reduce(r, { type: 'enqueue', songId: 's1', by: 'b' }, 2);
  assert.equal(r.queue.length, 2);
});

test('skip only works for the current singer or the host', () => {
  let r = reduce(base(), { type: 'enqueue', songId: 's1', by: 'a' }, 100);
  r = reduce(r, { type: 'enqueue', songId: 's2', by: 'b' }, 100);
  const blocked = reduce(r, { type: 'skip', by: 'b' }, 200);
  assert.equal(blocked.current.songId, 's1');
  const bySinger = reduce(r, { type: 'skip', by: 'a' }, 200);
  assert.equal(bySinger.current.songId, 's2');
  const byHost = reduce(r, { type: 'skip', by: 'host' }, 200);
  assert.equal(byHost.current.songId, 's2');
});

test('reduce does not mutate its input', () => {
  const r = base();
  const snap = JSON.stringify(r);
  reduce(r, { type: 'enqueue', songId: 's1', by: 'a' }, 1);
  assert.equal(JSON.stringify(r), snap);
});

test('join with an existing id updates the user instead of duplicating', () => {
  const r = reduce(base(), { type: 'join', id: 'a', name: 'A2', color: '#111' }, 0);
  assert.equal(r.users.filter(u => u.id === 'a').length, 1);
  assert.equal(r.users.find(u => u.id === 'a').name, 'A2');
});

test('enqueue from an unknown user is ignored', () => {
  const r = reduce(base(), { type: 'enqueue', songId: 's1', by: 'ghost' }, 1);
  assert.equal(r.current, null);
});

test('skip for a turn that already ended is ignored (double-click does not skip two songs)', () => {
  let r = reduce(base(), { type: 'enqueue', songId: 's1', by: 'a' }, 100);
  r = reduce(r, { type: 'enqueue', songId: 's2', by: 'b' }, 100);
  r = reduce(r, { type: 'skip', by: 'host', startedAt: 100 }, 200);
  assert.equal(r.current.songId, 's2');
  r = reduce(r, { type: 'skip', by: 'host', startedAt: 100 }, 210); // second click, same old turn
  assert.equal(r.current.songId, 's2');
});
