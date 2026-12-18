import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLrc, parsePlain, parseKar, lineAt } from '../src/lyrics.js';
import { writeMidi, parseMidi } from '../src/midi.js';

test('parseLrc reads "[00:12.50]Hello" as {timeMs:12500,text:"Hello"}', () => {
  const lines = parseLrc('[00:12.50]Hello');
  assert.equal(lines.length, 1);
  assert.equal(lines[0].timeMs, 12500);
  assert.equal(lines[0].text, 'Hello');
});

test('parseLrc ignores metadata tags like [ti:...] and blank lines, and sorts by time', () => {
  const lines = parseLrc('[ti:Bahay Kubo]\n[ar:Folk]\n\n[00:05.00]Two\n[00:01.00]One\n');
  assert.deepEqual(lines.map(l => l.text), ['One', 'Two']);
});

test('parseLrc supports several timestamps on one line', () => {
  const lines = parseLrc('[00:01.00][00:09.00]Chorus');
  assert.deepEqual(lines.map(l => l.timeMs), [1000, 9000]);
});

test('parsePlain spreads N lines evenly across durationMs', () => {
  const lines = parsePlain('a\nb\n\nc\nd', 8000);
  assert.deepEqual(lines.map(l => l.timeMs), [0, 2000, 4000, 6000]);
  assert.deepEqual(lines.map(l => l.text), ['a', 'b', 'c', 'd']);
});

test('parseKar extracts lyric meta events (0x05) with tempo-correct ms times from a hand-built MIDI', () => {
  // ppq 480, tempo 120bpm = 500ms per beat. One line at beat 2, next line at beat 4.
  const bytes = writeMidi({
    ppq: 480,
    tracks: [[
      { tick: 0, type: 'tempo', bpm: 120 },
      { tick: 960, type: 'lyric', text: 'Ba' },
      { tick: 1200, type: 'lyric', text: 'hay ' },
      { tick: 1440, type: 'lyric', text: 'Kubo\r' },
      { tick: 1920, type: 'lyric', text: 'Kahit ' },
      { tick: 2400, type: 'lyric', text: 'munti' },
    ]],
  });
  const lines = parseKar(bytes);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].timeMs, 1000);
  assert.equal(lines[0].text, 'Bahay Kubo');
  assert.deepEqual(lines[0].syllables.map(s => s.timeMs), [1000, 1250, 1500]);
  assert.equal(lines[1].timeMs, 2000);
  assert.equal(lines[1].text, 'Kahit munti');
});

test('parseKar honours a tempo change mid-song', () => {
  const bytes = writeMidi({
    ppq: 480,
    tracks: [[
      { tick: 0, type: 'tempo', bpm: 120 },
      { tick: 960, type: 'tempo', bpm: 60 },
      { tick: 1440, type: 'lyric', text: 'x' },
    ]],
  });
  // 960 ticks @120 = 1000ms, then 480 ticks @60 = 1000ms
  assert.equal(parseKar(bytes)[0].timeMs, 2000);
});

test('parseKar reads classic .kar text events: "@" headers skipped, "/" and "\\" start new lines', () => {
  const bytes = writeMidi({
    ppq: 480,
    tracks: [[
      { tick: 0, type: 'tempo', bpm: 120 },
      { tick: 0, type: 'text', text: '@KMIDI KARAOKE FILE' },
      { tick: 0, type: 'text', text: '@TBahay Kubo' },
      { tick: 480, type: 'text', text: '\\Ba' },
      { tick: 600, type: 'text', text: 'hay' },
      { tick: 960, type: 'text', text: '/Kahit' },
    ]],
  });
  const lines = parseKar(bytes);
  assert.deepEqual(lines.map(l => l.text), ['Bahay', 'Kahit']);
  assert.equal(lines[0].timeMs, 500);
});

test('parseKar on a MIDI with no lyric events returns []', () => {
  const bytes = writeMidi({ ppq: 480, tracks: [[{ tick: 0, type: 'note', ch: 0, note: 60, vel: 100, durTicks: 480 }]] });
  assert.deepEqual(parseKar(bytes), []);
});

test('parseMidi reads a raw hand-written file with running status', () => {
  const bytes = new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, // MThd fmt0 1trk ppq480
    0x4d, 0x54, 0x72, 0x6b, 0, 0, 0, 0x0f,
    0x00, 0x90, 60, 100, // note on
    0x83, 0x60, 60, 0, // delta 480, running status note-on vel 0 = off
    0x00, 0xff, 0x2f, 0x00, // end of track
    0, 0, 0, // padding inside declared length is tolerated
  ]);
  const m = parseMidi(bytes);
  assert.equal(m.notes.length, 1);
  assert.equal(m.notes[0].note, 60);
  assert.equal(m.notes[0].durMs, 500); // default tempo 120bpm
});

test('lineAt before first line returns index -1 and next = first line', () => {
  const lines = [{ timeMs: 1000, text: 'one' }, { timeMs: 2000, text: 'two' }];
  assert.deepEqual(lineAt(lines, 500), { index: -1, current: '', next: 'one' });
});

test('lineAt mid-song returns the active line and the following one', () => {
  const lines = [{ timeMs: 1000, text: 'one' }, { timeMs: 2000, text: 'two' }, { timeMs: 3000, text: 'three' }];
  assert.deepEqual(lineAt(lines, 2500), { index: 1, current: 'two', next: 'three' });
});

test('lineAt after last line returns index = last and next = ""', () => {
  const lines = [{ timeMs: 1000, text: 'one' }, { timeMs: 2000, text: 'two' }];
  assert.deepEqual(lineAt(lines, 9999), { index: 1, current: 'two', next: '' });
});

test('lineAt with no lines returns index -1 and empty strings', () => {
  assert.deepEqual(lineAt([], 100), { index: -1, current: '', next: '' });
});
