// Builds the bundled public-domain songs as karaoke MIDI files (lyrics embedded per syllable).
// Run: node tools/make-songs.mjs
//
// Melody notation per line: "NOTE:beats" separated by spaces, e.g. "C5:1 D5:.5". Use "r:1" for a rest.
// Every non-rest note gets one syllable. Syllables are split on spaces and hyphens.
// The melodies were written by ear and may not match the version you know: edit the
// note strings below and run this script again. Chords are picked automatically per bar.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { writeMidi } from '../src/midi.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SONGS = join(ROOT, 'songs');

const songs = [
  {
    id: 'bahay-kubo',
    title: 'Bahay Kubo',
    artist: 'Philippine folk song',
    bpm: 100,
    repeat: 2,
    lines: [
      ['Ba-hay ku-bo, ka-hit mun-ti', 'G4:.5 C5:.5 C5:1 C5:1 B4:.5 C5:.5 D5:1 E5:3'],
      ['Ang ha-la-man doon ay sa-ri sa-ri', 'E5:.5 F5:.5 E5:.5 D5:.5 C5:1 B4:1 A4:.5 B4:.5 C5:1 C5:2'],
      ['Sing-ka-mas at ta-long, si-gar-il-yas at ma-ni', 'G4:.5 C5:.5 C5:.5 C5:.5 B4:.5 C5:1.5 D5:.5 E5:.5 D5:.5 C5:.5 B4:.5 C5:.5 D5:1'],
      ['Si-taw, ba-taw, pa-ta-ni', 'E5:1 E5:1 D5:1 D5:1 C5:1 B4:1 C5:2'],
      ['Kun-dol, pa-to-la, u-po\'t ka-la-ba-sa', 'E5:.5 F5:.5 G5:1 F5:.5 E5:.5 D5:1 E5:.5 D5:.5 C5:.5 B4:.5 C5:2'],
      ['At sa-ka may-ro-on pang la-ba-nos, mus-ta-sa', 'G4:.5 C5:.5 C5:.5 C5:.5 B4:.5 C5:1.5 D5:.5 E5:.5 D5:.5 C5:.5 B4:.5 C5:.5 D5:1'],
      ['Si-bu-yas, ka-ma-tis, ba-wang at lu-ya', 'E5:.5 F5:.5 E5:1 D5:.5 E5:.5 F5:1 E5:.5 D5:.5 C5:.5 B4:.5 C5:2'],
      ['Sa pa-li-gid-li-gid ay pu-no ng lin-ga', 'G4:.5 C5:.5 C5:.5 C5:.5 B4:.5 C5:.5 D5:1 E5:.5 D5:.5 B4:.5 G4:.5 C5:2'],
    ],
  },
  {
    id: 'sitsiritsit',
    title: 'Sitsiritsit',
    artist: 'Philippine folk song',
    bpm: 120,
    repeat: 2,
    lines: [
      ['Sit-si-rit-sit, a-li-bang-bang', 'C5:.5 C5:.5 C5:.5 E5:.5 G5:1 G5:1 E5:2 C5:2'],
      ['Sa-la-gin-to at sa-la-gu-bang', 'D5:.5 D5:.5 D5:.5 F5:.5 A5:1 G5:1 F5:1 E5:1 D5:2'],
      ['Ang ba-ba-e sa lan-sa-ngan', 'C5:.5 C5:.5 C5:.5 E5:.5 G5:1 G5:1 E5:2 C5:2'],
      ['Kung gu-mi-ri\'y pa-rang tan-dang', 'D5:.5 D5:.5 D5:.5 F5:.5 E5:1 D5:1 C5:2 C5:2'],
      ['Ma-ma, ma-ma, na-mam-ang-ka', 'C5:.5 C5:.5 C5:.5 E5:.5 G5:1 G5:1 E5:2 C5:2'],
      ['Pa-sa-ka-yin ya-ring ba-ta', 'D5:.5 D5:.5 D5:.5 F5:.5 A5:1 G5:1 F5:2 D5:2'],
      ['Pag-da-ting sa May-ni-la', 'C5:.5 C5:.5 C5:.5 E5:.5 G5:2 E5:2 C5:2'],
      ['I-pag-pa-lit ng ma-ni-ka', 'D5:.5 D5:.5 D5:.5 F5:.5 E5:1 D5:1 C5:2 C5:2'],
    ],
  },
];

const PPQ = 480;
const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midiNote = n => {
  const m = /^([A-G])(#|b)?(\d)$/.exec(n);
  if (!m) throw new Error('Bad note ' + n);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
};
const CHORDS = { C: [0, 4, 7], F: [5, 9, 0], G7: [7, 11, 2, 5], Am: [9, 0, 4] };
const ROOTS = { C: 48, F: 41, G7: 43, Am: 45 };

function syllables(text) {
  const out = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const parts = word.split('-');
    parts.forEach((p, i) => out.push(p + (i === parts.length - 1 ? ' ' : '')));
  }
  return out;
}

function build(song) {
  const melody = [], lyrics = [], acc = [];
  const beatsPerBar = 4;
  const intro = beatsPerBar * 2;
  let beat = intro;
  const barNotes = new Map(); // bar index -> [{pc, dur}]
  const tick = b => Math.round(b * PPQ);

  for (let r = 0; r < song.repeat; r++) {
    for (const [text, notes] of song.lines) {
      const syl = syllables(text);
      const tokens = notes.split(/\s+/).filter(Boolean).map(t => {
        const [n, d] = t.split(':');
        return { n, d: Number(d) };
      });
      const sung = tokens.filter(t => t.n !== 'r');
      if (sung.length !== syl.length) throw new Error(`${song.title}: "${text}" has ${syl.length} syllables but ${sung.length} notes`);
      let si = 0;
      tokens.forEach(t => {
        if (t.n !== 'r') {
          const note = midiNote(t.n);
          melody.push({ tick: tick(beat), type: 'note', ch: 0, note, vel: 96, durTicks: tick(t.d * 0.92) });
          let s = syl[si++];
          if (si === syl.length) s = s.trimEnd() + '\r';
          lyrics.push({ tick: tick(beat), type: 'lyric', text: s });
          const bar = Math.floor(beat / beatsPerBar);
          if (!barNotes.has(bar)) barNotes.set(bar, []);
          barNotes.get(bar).push({ pc: note % 12, dur: t.d });
        }
        beat += t.d;
      });
    }
  }
  const endBeat = Math.ceil(beat / beatsPerBar) * beatsPerBar + beatsPerBar;

  // Automatic accompaniment: bass on beat 1, guitar chord on beats 2-4.
  let prev = 'C';
  for (let bar = 0; bar < endBeat / beatsPerBar; bar++) {
    const notes = barNotes.get(bar) || [];
    let best = prev, bestScore = -1;
    for (const [name, pcs] of Object.entries(CHORDS)) {
      const score = notes.reduce((s, n) => s + (pcs.includes(n.pc) ? n.dur : 0), 0) + (name === prev ? 0.25 : 0);
      if (score > bestScore) { best = name; bestScore = score; }
    }
    if (!notes.length) best = bar === endBeat / beatsPerBar - 1 ? 'C' : prev;
    prev = best;
    const b0 = bar * beatsPerBar;
    acc.push({ tick: tick(b0), type: 'note', ch: 1, note: ROOTS[best], vel: 90, durTicks: tick(1.8) });
    acc.push({ tick: tick(b0 + 2), type: 'note', ch: 1, note: ROOTS[best] + 7, vel: 80, durTicks: tick(1.5) });
    for (let k = 1; k < beatsPerBar; k++) {
      for (const pc of CHORDS[best].slice(0, 3)) {
        acc.push({ tick: tick(b0 + k), type: 'note', ch: 2, note: 60 + ((pc - 0 + 12) % 12) - (pc > 7 ? 12 : 0), vel: 55, durTicks: tick(0.7) });
      }
    }
  }

  return writeMidi({
    ppq: PPQ,
    tracks: [
      [{ tick: 0, type: 'tempo', bpm: song.bpm }, { tick: 0, type: 'text', text: '@T' + song.title }, ...lyrics],
      [{ tick: 0, type: 'program', ch: 0, program: 73 }, ...melody], // flute guide melody
      [{ tick: 0, type: 'program', ch: 1, program: 32 }, { tick: 0, type: 'program', ch: 2, program: 24 }, ...acc], // bass + nylon guitar
    ],
  });
}

const indexPath = join(SONGS, 'index.json');
const index = existsSync(indexPath) ? JSON.parse(readFileSync(indexPath, 'utf8')) : [];
for (const song of songs) {
  const file = song.id + '.kar';
  writeFileSync(join(SONGS, file), build(song));
  const entry = { id: song.id, title: song.title, artist: song.artist, midi: file };
  const at = index.findIndex(s => s.id === song.id);
  if (at >= 0) index[at] = entry; else index.push(entry);
  console.log('wrote songs/' + file);
}
writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
console.log('updated songs/index.json (' + index.length + ' songs)');
