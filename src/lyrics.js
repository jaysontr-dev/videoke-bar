// Lyrics: Line = { timeMs, text, syllables?: [{timeMs, text}] }
import { parseMidi } from './midi.js';

export function parseLrc(text) {
  const lines = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (!stamps.length) continue; // metadata like [ti:..] or blank
    const body = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of stamps) lines.push({ timeMs: Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000), text: body });
  }
  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

export function parsePlain(text, durationMs) {
  const rows = String(text).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const step = rows.length ? durationMs / rows.length : 0;
  return rows.map((t, i) => ({ timeMs: Math.round(i * step), text: t }));
}

export function parseKar(bytes) {
  const { texts } = parseMidi(bytes);
  const lyricEvents = texts.filter(t => t.kind === 'lyric');
  const classicKar = !lyricEvents.length;
  const events = classicKar ? texts.filter(t => !t.text.startsWith('@')) : lyricEvents;

  const lines = [];
  let cur = null;
  const flush = () => {
    if (cur && cur.syllables.length) {
      cur.text = cur.syllables.map(s => s.text).join('').replace(/\s+/g, ' ').trim();
      if (cur.text) lines.push(cur);
    }
    cur = null;
  };

  for (const e of events) {
    let t = e.text;
    if (classicKar && /^[\\/]/.test(t)) { flush(); t = t.slice(1); }
    // Lyric (0x05) events: "\r"/"\n" ends a line; a leading "/" or "\" starts one.
    if (!classicKar && /^[\\/]/.test(t)) { flush(); t = t.slice(1); }
    const breakAfter = /[\r\n]$/.test(t);
    t = t.replace(/[\r\n]+/g, '');
    if (t) {
      if (!cur) cur = { timeMs: Math.round(e.timeMs), text: '', syllables: [] };
      cur.syllables.push({ timeMs: Math.round(e.timeMs), text: t });
    }
    if (breakAfter) flush();
  }
  flush();
  return lines;
}

export function lineAt(lines, elapsedMs) {
  let index = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].timeMs <= elapsedMs) index = i;
    else break;
  }
  return {
    index,
    current: index >= 0 ? lines[index].text : '',
    next: lines[index + 1] ? lines[index + 1].text : '',
  };
}
