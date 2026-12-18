import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLibrary, loadSong } from '../src/library.js';
import { writeMidi } from '../src/midi.js';

const karBytes = writeMidi({
  ppq: 480,
  tracks: [[
    { tick: 0, type: 'tempo', bpm: 120 },
    { tick: 0, type: 'lyric', text: 'Embedded\r' },
    { tick: 0, type: 'note', ch: 0, note: 60, vel: 100, durTicks: 3840 }, // 4s
  ]],
});
const plainMidi = writeMidi({ ppq: 480, tracks: [[{ tick: 0, type: 'note', ch: 0, note: 60, vel: 100, durTicks: 3840 }]] });

function fakeFetch(files) {
  return async url => {
    if (!(url in files)) return { ok: false, status: 404, async arrayBuffer() { throw new Error('404'); }, async text() { throw new Error('404'); }, async json() { throw new Error('404'); } };
    const v = files[url];
    return {
      ok: true,
      status: 200,
      async arrayBuffer() { return v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength); },
      async text() { return v; },
      async json() { return JSON.parse(v); },
    };
  };
}

const index = JSON.stringify([
  { id: 'kar', title: 'Kar Song', artist: 'Folk', midi: 'kar.kar' },
  { id: 'lrc', title: 'Lrc Song', artist: 'Folk', midi: 'kar.kar', lyrics: 'a.lrc' },
  { id: 'txt', title: 'Txt Song', artist: 'Folk', midi: 'plain.mid', lyrics: 'a.txt' },
  { id: 'none', title: 'No Lyrics', artist: 'Folk', midi: 'plain.mid' },
  { id: 'gone', title: 'Missing', artist: 'Folk', midi: 'gone.mid' },
  { id: 'badlrc', title: 'Missing lrc', artist: 'Folk', midi: 'kar.kar', lyrics: 'missing.lrc' },
]);
const files = {
  'songs/index.json': index,
  'songs/kar.kar': karBytes,
  'songs/plain.mid': plainMidi,
  'songs/a.lrc': '[00:01.00]From lrc',
  'songs/a.txt': 'one\ntwo',
};
const f = fakeFetch(files);

test('loadLibrary returns the songs listed in index.json', async () => {
  const songs = await loadLibrary(f);
  assert.equal(songs.length, 6);
  assert.equal(songs[0].title, 'Kar Song');
});

test('loadSong prefers .lrc side file, then plain .txt, then embedded .kar lyrics', async () => {
  const songs = await loadLibrary(f);
  const byId = id => songs.find(s => s.id === id);
  assert.equal((await loadSong(byId('lrc'), f)).lines[0].text, 'From lrc');
  const txt = await loadSong(byId('txt'), f);
  assert.deepEqual(txt.lines.map(l => [l.timeMs, l.text]), [[0, 'one'], [2000, 'two']]);
  assert.equal((await loadSong(byId('kar'), f)).lines[0].text, 'Embedded');
});

test('loadSong falls back to embedded lyrics when the side file is missing', async () => {
  const songs = await loadLibrary(f);
  const s = await loadSong(songs.find(x => x.id === 'badlrc'), f);
  assert.equal(s.lines[0].text, 'Embedded');
});

test('loadSong returns lines [] and a duration when no lyrics exist anywhere', async () => {
  const songs = await loadLibrary(f);
  const s = await loadSong(songs.find(x => x.id === 'none'), f);
  assert.deepEqual(s.lines, []);
  assert.equal(s.durationMs, 4000);
  assert.ok(s.midi.notes.length === 1);
});

test('loadSong rejects with a message naming the song when the midi file 404s', async () => {
  const songs = await loadLibrary(f);
  await assert.rejects(loadSong(songs.find(x => x.id === 'gone'), f), /Missing/);
});
