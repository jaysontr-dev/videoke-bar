// Turns a songbook entry into a karaoke MIDI file (lyrics embedded per syllable,
// guide melody on flute, automatic bass + guitar accompaniment).
import { writeMidi } from '../src/midi.js';

const PPQ = 480;
const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const CHORDS = { C: [0, 4, 7], F: [5, 9, 0], G7: [7, 11, 2, 5], Am: [9, 0, 4], Dm: [2, 5, 9] };
const ROOTS = { C: 48, F: 41, G7: 43, Am: 45, Dm: 50 };

export function midiNote(n) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(n);
  if (!m) throw new Error('Bad note ' + n);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export function syllables(text) {
  const out = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const parts = word.split('-');
    parts.forEach((p, i) => out.push(p + (i === parts.length - 1 ? ' ' : '')));
  }
  return out;
}

/** "G4:1+E4:3 r:1" -> [{notes:[{n,d},{n,d}]}, {rest:1}] */
export function parseMelody(s) {
  return s.split(/\s+/).filter(Boolean).map(tok => {
    if (tok.startsWith('r:')) return { rest: Number(tok.slice(2)) };
    return {
      notes: tok.split('+').map(part => {
        const [n, d] = part.split(':');
        midiNote(n);
        if (!(Number(d) > 0)) throw new Error('Bad length in ' + part);
        return { n, d: Number(d) };
      }),
    };
  });
}

export function buildSong(song) {
  const meter = song.meter || 4;
  const melody = [], lyrics = [], acc = [];
  const tick = b => Math.round(b * PPQ);
  let beat = meter * 2; // two-bar intro
  const barNotes = new Map();

  for (let r = 0; r < (song.repeat || 1); r++) {
    for (const [text, line] of song.lines) {
      const syl = syllables(text);
      const tokens = parseMelody(line);
      const sung = tokens.filter(t => t.notes);
      if (sung.length !== syl.length) throw new Error(`${song.title}: "${text}" has ${syl.length} syllables but ${sung.length} notes`);
      let si = 0;
      for (const t of tokens) {
        if (t.rest) { beat += t.rest; continue; }
        let s = syl[si++];
        if (si === syl.length) s = s.trimEnd() + '\r';
        lyrics.push({ tick: tick(beat), type: 'lyric', text: s });
        for (const { n, d } of t.notes) {
          const note = midiNote(n);
          melody.push({ tick: tick(beat), type: 'note', ch: 0, note, vel: 96, durTicks: tick(d * 0.92) });
          const bar = Math.floor(beat / meter);
          if (!barNotes.has(bar)) barNotes.set(bar, []);
          barNotes.get(bar).push({ pc: note % 12, dur: d });
          beat += d;
        }
      }
    }
  }
  const bars = Math.ceil(beat / meter) + 1;

  // Pick a chord per bar from the melody notes in it; bass on beat 1, guitar on the rest.
  let prev = 'C';
  for (let bar = 0; bar < bars; bar++) {
    const notes = barNotes.get(bar) || [];
    let best = prev, bestScore = -1;
    for (const [name, pcs] of Object.entries(CHORDS)) {
      const score = notes.reduce((s, n) => s + (pcs.includes(n.pc) ? n.dur : 0), 0) + (name === prev ? 0.25 : 0) + (name === 'C' ? 0.1 : 0);
      if (score > bestScore) { best = name; bestScore = score; }
    }
    if (!notes.length) best = bar === bars - 1 ? 'C' : prev;
    prev = best;
    const b0 = bar * meter;
    acc.push({ tick: tick(b0), type: 'note', ch: 1, note: ROOTS[best], vel: 90, durTicks: tick(meter === 3 ? 0.9 : 1.8) });
    if (meter === 4) acc.push({ tick: tick(b0 + 2), type: 'note', ch: 1, note: ROOTS[best] + 7, vel: 80, durTicks: tick(1.5) });
    for (let k = 1; k < meter; k++) {
      for (const pc of CHORDS[best].slice(0, 3)) {
        acc.push({ tick: tick(b0 + k), type: 'note', ch: 2, note: 60 + pc - (pc > 7 ? 12 : 0), vel: 55, durTicks: tick(0.7) });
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
