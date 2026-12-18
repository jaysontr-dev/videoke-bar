import { test } from 'node:test';
import assert from 'node:assert/strict';
import { songbook } from '../tools/songbook.mjs';
import { buildSong, syllables, parseMelody } from '../tools/songbuild.mjs';
import { parseMidi } from '../src/midi.js';
import { parseKar } from '../src/lyrics.js';

test('syllables split on spaces and hyphens', () => {
  assert.deepEqual(syllables('Jin-gle bells'), ['Jin', 'gle ', 'bells ']);
});

test('parseMelody treats "+" as one syllable over several notes and skips rests', () => {
  const t = parseMelody('G4:1+E4:3 r:1 C5:2');
  assert.equal(t.filter(x => x.notes).length, 2);
  assert.deepEqual(t[0].notes.map(n => n.d), [1, 3]);
});

test('every songbook line has one melody token per syllable', () => {
  for (const song of songbook) {
    for (const [text, melody] of song.lines) {
      const sung = parseMelody(melody).filter(x => x.notes).length;
      assert.equal(sung, syllables(text).length, `${song.title}: "${text}"`);
    }
  }
});

test('every song builds into a MIDI whose lyrics come back line by line', () => {
  for (const song of songbook) {
    const bytes = buildSong(song);
    const lines = parseKar(bytes);
    assert.equal(lines.length, song.lines.length * song.repeat, song.title);
    assert.ok(parseMidi(bytes).notes.length > 0, song.title);
  }
});

test('song ids are unique', () => {
  const ids = songbook.map(s => s.id);
  assert.equal(new Set(ids).size, ids.length);
});
