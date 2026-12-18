import { test } from 'node:test';
import assert from 'node:assert/strict';
import { machineScore, seatFor } from '../src/scene.js';

test('machineScore is the same for the same turn and stays between 72 and 100', () => {
  assert.equal(machineScore('abc', 123), machineScore('abc', 123));
  for (let i = 0; i < 200; i++) {
    const s = machineScore('p' + i, i * 7);
    assert.ok(s >= 72 && s <= 100, `score ${s}`);
  }
});

test('seatFor gives everyone but the singer a distinct seat, even past eight people', () => {
  const users = Array.from({ length: 10 }, (_, i) => ({ id: 'u' + i }));
  const seats = seatFor(users, 'u3');
  assert.equal(seats.size, 9);
  assert.ok(!seats.has('u3'));
  const keys = new Set([...seats.values()].map(p => `${p.x},${p.y}`));
  assert.equal(keys.size, 9);
});
