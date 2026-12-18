import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elapsedMs, nextBatch } from '../src/player.js';

test('elapsedMs returns now - startedAt adjusted by clockOffset', () => {
  // host clock is 500ms ahead of mine: offset = hostNow - myNow = +500
  assert.equal(elapsedMs(10000, 12000, 500), 2500);
});

test('elapsedMs never returns a negative value', () => {
  assert.equal(elapsedMs(10000, 9000, 0), 0);
});

test('nextBatch returns notes up to untilMs and advances the cursor', () => {
  const notes = [{ timeMs: 0 }, { timeMs: 100 }, { timeMs: 200 }, { timeMs: 900 }];
  const a = nextBatch(notes, 0, 250);
  assert.deepEqual(a.batch.map(n => n.timeMs), [0, 100, 200]);
  assert.equal(a.cursor, 3);
  const b = nextBatch(notes, a.cursor, 500);
  assert.deepEqual(b.batch, []);
  assert.equal(b.cursor, 3);
});

test('nextBatch can seek: starting from a late cursor skips earlier notes', () => {
  const notes = [{ timeMs: 0 }, { timeMs: 1000 }, { timeMs: 2000 }];
  const cursor = notes.findIndex(n => n.timeMs >= 1500);
  assert.deepEqual(nextBatch(notes, cursor, 2500).batch.map(n => n.timeMs), [2000]);
});
