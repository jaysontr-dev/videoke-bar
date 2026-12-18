// Minimal Standard MIDI File reader/writer. No dependencies; works in Node and the browser.

function decodeText(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b); // latin1 fallback (common in .kar)
    return s;
  }
}

/**
 * parseMidi(bytes) -> {
 *   notes: [{timeMs, durMs, ch, note, vel, program}],
 *   texts: [{timeMs, kind: 'lyric'|'text', text}],
 *   durationMs
 * }
 */
export function parseMidi(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  let p = 0;
  const u32 = () => ((b[p++] << 24) | (b[p++] << 16) | (b[p++] << 8) | b[p++]) >>> 0;
  const u16 = () => (b[p++] << 8) | b[p++];
  const tag = () => String.fromCharCode(b[p++], b[p++], b[p++], b[p++]);
  const vlq = end => {
    let v = 0;
    for (let i = 0; i < 4 && p < end; i++) {
      const c = b[p++];
      v = (v << 7) | (c & 0x7f);
      if (!(c & 0x80)) break;
    }
    return v;
  };

  if (tag() !== 'MThd') throw new Error('Not a MIDI file');
  const hlen = u32();
  const hstart = p;
  u16(); // format
  const ntrks = u16();
  const division = u16();
  p = hstart + hlen;

  const raw = []; // {tick, order, kind, ...}
  let order = 0;
  for (let t = 0; t < ntrks && p + 8 <= b.length; t++) {
    const id = tag();
    const len = u32();
    const end = Math.min(p + len, b.length);
    if (id !== 'MTrk') { p = end; continue; }
    let tick = 0;
    let status = 0;
    while (p < end) {
      tick += vlq(end);
      if (p >= end) break;
      let s = b[p];
      if (s & 0x80) { p++; if (s < 0xf0) status = s; } else s = status; // running status
      if (s === 0xff) {
        const type = b[p++];
        const l = vlq(end);
        const data = b.subarray(p, p + l);
        p += l;
        if (type === 0x51 && l === 3) raw.push({ tick, order: order++, kind: 'tempo', usPerBeat: (data[0] << 16) | (data[1] << 8) | data[2] });
        else if (type === 0x05) raw.push({ tick, order: order++, kind: 'lyric', text: decodeText(data) });
        else if (type === 0x01) raw.push({ tick, order: order++, kind: 'text', text: decodeText(data) });
        else if (type === 0x2f) break;
      } else if (s === 0xf0 || s === 0xf7) {
        p += vlq(end);
      } else {
        const hi = s & 0xf0, ch = s & 0x0f;
        if (hi === 0xc0 || hi === 0xd0) {
          const d1 = b[p++];
          if (hi === 0xc0) raw.push({ tick, order: order++, kind: 'program', ch, program: d1 });
        } else {
          const d1 = b[p++], d2 = b[p++];
          if (hi === 0x90 && d2 > 0) raw.push({ tick, order: order++, kind: 'on', ch, note: d1, vel: d2 });
          else if (hi === 0x80 || hi === 0x90) raw.push({ tick, order: order++, kind: 'off', ch, note: d1 });
        }
      }
    }
    p = end;
  }

  raw.sort((a, c) => a.tick - c.tick || a.order - c.order);

  // Tick -> ms through the tempo map.
  const smpte = division & 0x8000;
  const ticksPerSec = smpte ? (256 - (division >> 8)) * (division & 0xff) : 0;
  let usPerBeat = 500000, lastTick = 0, lastMs = 0;
  const toMs = tick => smpte ? (tick / ticksPerSec) * 1000 : lastMs + ((tick - lastTick) * usPerBeat) / division / 1000;

  const notes = [], texts = [], open = new Map(), programs = new Array(16).fill(0);
  let endMs = 0;
  for (const e of raw) {
    const ms = toMs(e.tick);
    endMs = Math.max(endMs, ms);
    if (e.kind === 'tempo') { lastMs = ms; lastTick = e.tick; usPerBeat = e.usPerBeat || 500000; }
    else if (e.kind === 'program') programs[e.ch] = e.program;
    else if (e.kind === 'on') {
      const key = e.ch * 128 + e.note;
      const n = { timeMs: ms, durMs: 0, ch: e.ch, note: e.note, vel: e.vel, program: programs[e.ch] };
      if (!open.has(key)) open.set(key, []);
      open.get(key).push(n);
      notes.push(n);
    } else if (e.kind === 'off') {
      const stack = open.get(e.ch * 128 + e.note);
      const n = stack && stack.shift();
      if (n) n.durMs = Math.max(0, ms - n.timeMs);
    } else texts.push({ timeMs: ms, kind: e.kind, text: e.text });
  }
  for (const stack of open.values()) for (const n of stack) if (!n.durMs) n.durMs = Math.max(100, endMs - n.timeMs);
  for (const n of notes) endMs = Math.max(endMs, n.timeMs + n.durMs);
  return { notes, texts, durationMs: endMs };
}

/**
 * writeMidi({ppq, tracks: [[event]]}) -> Uint8Array (format 1)
 * events: {tick, type:'note', ch, note, vel, durTicks} | {tick, type:'lyric'|'text', text}
 *       | {tick, type:'tempo', bpm} | {tick, type:'program', ch, program}
 */
export function writeMidi({ ppq = 480, tracks }) {
  const out = [];
  const push32 = v => out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
  const vlq = v => {
    const bytes = [v & 0x7f];
    while ((v >>= 7)) bytes.unshift((v & 0x7f) | 0x80);
    return bytes;
  };
  const enc = s => Array.from(new TextEncoder().encode(s));

  out.push(...enc('MThd'));
  push32(6);
  out.push(0, 1, (tracks.length >> 8) & 255, tracks.length & 255, (ppq >> 8) & 255, ppq & 255);

  for (const track of tracks) {
    const evs = [];
    let i = 0;
    for (const e of track) {
      if (e.type === 'note') {
        evs.push({ tick: e.tick, i: i++, pri: 1, bytes: [0x90 | e.ch, e.note, e.vel ?? 100] });
        evs.push({ tick: e.tick + e.durTicks, i: i++, pri: 0, bytes: [0x80 | e.ch, e.note, 0] });
      } else if (e.type === 'tempo') {
        const us = Math.round(60000000 / e.bpm);
        evs.push({ tick: e.tick, i: i++, pri: -1, bytes: [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255] });
      } else if (e.type === 'program') {
        evs.push({ tick: e.tick, i: i++, pri: -1, bytes: [0xc0 | e.ch, e.program] });
      } else if (e.type === 'lyric' || e.type === 'text') {
        const t = enc(e.text);
        evs.push({ tick: e.tick, i: i++, pri: 0, bytes: [0xff, e.type === 'lyric' ? 0x05 : 0x01, ...vlq(t.length), ...t] });
      }
    }
    evs.sort((a, b) => a.tick - b.tick || a.pri - b.pri || a.i - b.i);
    const data = [];
    let last = 0;
    for (const e of evs) { data.push(...vlq(e.tick - last), ...e.bytes); last = e.tick; }
    data.push(0, 0xff, 0x2f, 0);
    out.push(...enc('MTrk'));
    push32(data.length);
    out.push(...data);
  }
  return new Uint8Array(out);
}
