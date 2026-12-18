// Song library: songs/index.json lists the songs; files live next to it in songs/.
import { parseMidi } from './midi.js';
import { parseLrc, parsePlain, parseKar } from './lyrics.js';

const DIR = 'songs/';

export async function loadLibrary(fetchFn = fetch) {
  const res = await fetchFn(DIR + 'index.json');
  if (!res.ok) throw new Error('Could not load songs/index.json');
  const list = await res.json();
  return list.filter(s => s && s.id && s.midi).map(s => ({ artist: '', ...s, title: s.title || s.id }));
}

/** -> { midi: {notes, texts, durationMs}, lines: Line[], durationMs } */
export async function loadSong(song, fetchFn = fetch) {
  const res = await fetchFn(DIR + song.midi);
  if (!res.ok) throw new Error(`Could not load the song "${song.title}" (${song.midi})`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  let midi;
  try {
    midi = parseMidi(bytes);
  } catch {
    throw new Error(`"${song.title}" is not a valid MIDI file`);
  }
  const durationMs = midi.durationMs;

  let lines = [];
  if (song.lyrics) {
    try {
      const r = await fetchFn(DIR + song.lyrics);
      if (r.ok) {
        const text = await r.text();
        lines = /\.lrc$/i.test(song.lyrics) ? parseLrc(text) : parsePlain(text, durationMs);
      }
    } catch { /* fall through to embedded lyrics */ }
  }
  if (!lines.length) lines = parseKar(bytes);
  return { midi, lines, durationMs };
}
