import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wantsMic, shouldCall, impulseData } from '../src/voice.js';

const room = singerId => ({ hostId: 'H', users: [], queue: [], current: singerId ? { songId: 's', singerId, startedAt: 0 } : null });

test('wantsMic is true only for the singer, false for guests and when current is null', () => {
  assert.equal(wantsMic(room('A'), 'A'), true);
  assert.equal(wantsMic(room('A'), 'B'), false);
  assert.equal(wantsMic(room(null), 'A'), false);
  assert.equal(wantsMic(null, 'A'), false);
});

test('shouldCall picks exactly one caller for each pair', () => {
  assert.notEqual(shouldCall('a', 'b'), shouldCall('b', 'a'));
  assert.equal(shouldCall('a', 'a'), false);
});

test('impulseData makes a stereo reverb tail of the requested length that fades out', () => {
  const [l, r] = impulseData(8000, 1.2, 3);
  assert.equal(l.length, 9600);
  assert.equal(r.length, 9600);
  const energy = (a, from, to) => { let s = 0; for (let i = from; i < to; i++) s += a[i] * a[i]; return s; };
  assert.ok(energy(l, 0, 800) > energy(l, 8800, 9600) * 10);
});
