// The bar, drawn on a canvas at a fixed 1280x720 logical size and scaled to fit.
import { lineAt } from './lyrics.js';

const W = 1280, H = 720;
const C = {
  wall: '#1E2A4A', wallLow: '#17203A', floor: '#3B2A22', floorLine: '#4A352A',
  wood: '#8A5A2B', woodDark: '#5E3C1C', light: '#FFC65C', parol: '#E0453A',
  screen: '#1747C9', screenDeep: '#0B2A8A', sung: '#FFD200', ink: '#0A1640',
  chair: '#D9DCE1', table: '#B07A45',
};
const FONT = '"Baloo 2", system-ui, sans-serif';
const SIGN = '"Bungee", "Baloo 2", system-ui, sans-serif';

// Two chairs per table, four tables: eight seats.
const TABLES = [{ x: 190, y: 560 }, { x: 470, y: 630 }, { x: 810, y: 630 }, { x: 1090, y: 560 }];
const SEATS = TABLES.flatMap(t => [{ x: t.x - 70, y: t.y - 10 }, { x: t.x + 70, y: t.y - 10 }]);
const STAGE = { x: 640, y: 470 };
const TV = { x: 370, y: 36, w: 540, h: 304 };

/** Deterministic videoke-machine score for a finished turn (same on every screen). */
export function machineScore(singerId, startedAt) {
  let h = 2166136261;
  for (const ch of `${singerId}:${startedAt}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const r = (h >>> 0) % 1000;
  return r < 250 ? 100 : 72 + (r % 28); // a quarter of turns get the famous 100
}

/** Which seat index each non-singing user takes (join order, max 8; extra users stand at the back). */
export function seatFor(users, singerId) {
  const out = new Map();
  let i = 0;
  for (const u of users) {
    if (u.id === singerId) continue;
    out.set(u.id, i < SEATS.length ? SEATS[i] : { x: 80 + ((i - SEATS.length) * 70) % 1120, y: 430 });
    i++;
  }
  return out;
}

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.stars = Array.from({ length: 5 }, (_, i) => ({ x: 70 + i * 290 + (i % 2) * 40, y: 70 + (i % 2) * 30, s: 0.9 + (i % 3) * 0.12 }));
    this.resize();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    const scale = Math.min(this.canvas.width / W, this.canvas.height / H);
    this.view = { scale, ox: (this.canvas.width - W * scale) / 2, oy: (this.canvas.height - H * scale) / 2 };
  }

  /**
   * state = { room, songsById, posMs, lines, durationMs, myId, levels: Map<id, 0..1>,
   *           score: null | {value, name}, loading: bool, t: ms }
   */
  render(state) {
    const g = this.g;
    const { scale, ox, oy } = this.view;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0c1020';
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(scale, 0, 0, scale, ox, oy);
    g.save();
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();

    this.drawRoom(state.t);
    this.drawTv(state);
    this.drawStage();

    const room = state.room;
    const singerId = room?.current?.singerId;
    const seats = room ? seatFor(room.users, singerId) : new Map();
    for (const t of TABLES) this.drawTable(t);
    const people = room ? room.users : [];
    // Draw back-to-front so nearer avatars overlap farther ones.
    const placed = people.map(u => ({ u, p: u.id === singerId ? STAGE : seats.get(u.id) })).filter(x => x.p).sort((a, b) => a.p.y - b.p.y);
    for (const { u, p } of placed) this.drawPerson(u, p, u.id === singerId, u.id === state.myId, state.levels?.get(u.id) || 0, state.t);
    g.restore();
  }

  drawRoom(t) {
    const g = this.g;
    const wall = g.createLinearGradient(0, 0, 0, 430);
    wall.addColorStop(0, C.wall);
    wall.addColorStop(1, C.wallLow);
    g.fillStyle = wall;
    g.fillRect(0, 0, W, 430);
    // Bamboo wainscot
    g.fillStyle = C.woodDark;
    g.fillRect(0, 380, W, 50);
    g.fillStyle = C.wood;
    for (let x = 0; x < W; x += 26) g.fillRect(x + 2, 384, 20, 42);
    // Floor
    g.fillStyle = C.floor;
    g.fillRect(0, 430, W, 290);
    g.strokeStyle = C.floorLine;
    g.lineWidth = 2;
    for (let y = 460; y < H; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

    // String lights, gently twinkling
    g.strokeStyle = '#2b2f3f';
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x <= W; x += 10) g.lineTo(x, 18 + Math.sin(x / 80) * 10 + Math.abs(Math.sin(x / 160)) * 14);
    g.stroke();
    for (let x = 20, i = 0; x < W; x += 40, i++) {
      const y = 18 + Math.sin(x / 80) * 10 + Math.abs(Math.sin(x / 160)) * 14 + 6;
      const on = 0.55 + 0.45 * Math.sin(t / 600 + i * 1.7);
      const col = ['#FFC65C', '#E0453A', '#5CD1FF', '#7BE36F'][i % 4];
      g.globalAlpha = 0.25 * on;
      g.fillStyle = col;
      g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.6 + 0.4 * on;
      g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;

    // Parol lanterns (skip the ones behind the TV)
    for (const s of this.stars) if (s.x < TV.x - 60 || s.x > TV.x + TV.w + 60) this.drawParol(s.x, s.y + 40, 34 * s.s, t);

    // Neon sign
    g.save();
    g.font = `44px ${SIGN}`;
    g.textAlign = 'center';
    const flicker = Math.sin(t / 90) > 0.97 ? 0.5 : 1;
    g.shadowColor = '#FF4FA3';
    g.shadowBlur = 24 * flicker;
    g.fillStyle = `rgba(255,140,200,${flicker})`;
    g.fillText('VIDEOKE', 180, 300);
    g.shadowColor = '#5CD1FF';
    g.font = `22px ${SIGN}`;
    g.fillStyle = `rgba(160,230,255,${flicker})`;
    g.fillText('BUKAS HANGGANG UMAGA', 180, 336);
    g.restore();
  }

  drawParol(x, y, r, t) {
    const g = this.g;
    g.save();
    g.translate(x, y);
    g.rotate(Math.sin(t / 1400 + x) * 0.05);
    g.strokeStyle = '#3a3f52';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -y); g.lineTo(0, -r); g.stroke();
    g.shadowColor = C.parol;
    g.shadowBlur = 18;
    g.fillStyle = C.parol;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = C.light;
    g.beginPath(); g.arc(0, 0, r * 0.28, 0, Math.PI * 2); g.fill();
    // tails
    g.strokeStyle = C.light;
    g.lineWidth = 3;
    for (const dx of [-r * 0.35, 0, r * 0.35]) { g.beginPath(); g.moveTo(dx, r * 0.6); g.lineTo(dx * 1.3, r * 1.7); g.stroke(); }
    g.restore();
  }

  drawTv(state) {
    const g = this.g;
    const { x, y, w, h } = TV;
    // Cabinet
    g.fillStyle = '#20232c';
    roundRect(g, x - 18, y - 16, w + 36, h + 52, 16);
    g.fill();
    g.fillStyle = '#2d313c';
    g.fillRect(x - 18, y + h + 14, w + 36, 22);
    g.fillStyle = '#7BE36F';
    g.beginPath(); g.arc(x + w - 4, y + h + 25, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.woodDark;
    g.fillRect(x + w / 2 - 120, y + h + 36, 240, 14);

    g.save();
    roundRect(g, x, y, w, h, 10);
    g.clip();
    const bg = g.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, C.screen);
    bg.addColorStop(1, C.screenDeep);
    g.fillStyle = bg;
    g.fillRect(x, y, w, h);
    // Drifting shapes, like the stock scenery on a videoke machine
    g.globalAlpha = 0.12;
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 6; i++) {
      const px = x + ((i * 173 + state.t / 40) % (w + 120)) - 60;
      const py = y + 40 + ((i * 61) % (h - 80));
      g.beginPath(); g.arc(px, py, 30 + (i % 3) * 18, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;

    const room = state.room;
    const cur = room?.current;
    const song = cur && state.songsById.get(cur.songId);
    g.textBaseline = 'alphabetic';

    if (state.score) {
      this.drawScore(state.score);
    } else if (!cur) {
      g.textAlign = 'center';
      g.fillStyle = '#ffffff';
      g.font = `600 30px ${FONT}`;
      g.fillText(room ? 'Pick a song from the songbook' : 'Welcome to the bar', x + w / 2, y + h / 2 - 6);
      g.font = `20px ${FONT}`;
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fillText(room ? 'Whoever picks it gets the mic' : 'Open a room or join one to start', x + w / 2, y + h / 2 + 28);
    } else {
      const singer = room.users.find(u => u.id === cur.singerId);
      g.textAlign = 'left';
      g.fillStyle = '#ffffff';
      g.font = `700 22px ${FONT}`;
      g.fillText(song ? song.title : 'Loading song…', x + 22, y + 36);
      g.font = `17px ${FONT}`;
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.fillText(`Singer: ${singer ? singer.name : '…'}`, x + 22, y + 60);

      if (state.loading) {
        g.textAlign = 'center';
        g.font = `600 24px ${FONT}`;
        g.fillStyle = '#ffffff';
        g.fillText(state.loadingText || 'Loading the song…', x + w / 2, y + h / 2 + 20);
      } else if (state.error) {
        g.textAlign = 'center';
        g.font = `600 22px ${FONT}`;
        g.fillStyle = '#ffffff';
        g.fillText(state.error, x + w / 2, y + h / 2 + 20, w - 40);
      } else if (!state.lines.length) {
        g.textAlign = 'center';
        g.font = `600 28px ${FONT}`;
        g.fillStyle = '#ffffff';
        g.fillText('No lyrics for this song', x + w / 2, y + h / 2 + 20);
      } else {
        this.drawLyrics(state.lines, state.posMs);
      }

      // Progress
      const dur = state.durationMs || 1;
      const frac = Math.min(1, Math.max(0, state.posMs / dur));
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(x + 22, y + h - 18, w - 44, 5);
      g.fillStyle = C.sung;
      g.fillRect(x + 22, y + h - 18, (w - 44) * frac, 5);
    }

    // Up next
    const nextUp = room?.queue?.[0];
    if (nextUp && !state.score) {
      const s = state.songsById.get(nextUp.songId);
      const u = room.users.find(v => v.id === nextUp.requestedBy);
      g.textAlign = 'right';
      g.font = `16px ${FONT}`;
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fillText(`Up next: ${s ? s.title : '?'} (${u ? u.name : '?'})`, x + w - 22, y + 36, w / 2 - 30);
    }
    // Scanlines
    g.globalAlpha = 0.07;
    g.fillStyle = '#000';
    for (let sy = y; sy < y + h; sy += 3) g.fillRect(x, sy, w, 1);
    g.globalAlpha = 1;
    g.restore();
  }

  drawLyrics(lines, posMs) {
    const g = this.g;
    const { x, y, w, h } = TV;
    const { index } = lineAt(lines, posMs);
    // Before the first line: show it (unsung) so the singer can get ready.
    const curIdx = Math.max(0, index);
    const line = lines[curIdx];
    const next = lines[curIdx + 1];
    const maxW = w - 60;

    const size = fitFont(g, line.text, 40, 24, maxW, `800 {s}px ${FONT}`);
    const lx = x + w / 2 - g.measureText(line.text).width / 2;
    const ly = y + h - 96;
    const wipe = index < 0 ? 0 : wipeWidth(g, line, next, posMs);
    outlinedText(g, line.text, lx, ly, '#ffffff', size);
    g.save();
    g.beginPath();
    g.rect(lx - 6, ly - size, wipe + 6, size * 1.5);
    g.clip();
    outlinedText(g, line.text, lx, ly, C.sung, size);
    g.restore();

    if (next) {
      const s2 = fitFont(g, next.text, 30, 18, maxW, `700 {s}px ${FONT}`);
      const nx = x + w / 2 - g.measureText(next.text).width / 2;
      outlinedText(g, next.text, nx, ly + 52, 'rgba(255,255,255,0.9)', s2);
    }
  }

  drawScore(score) {
    const g = this.g;
    const { x, y, w, h } = TV;
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.font = `600 24px ${FONT}`;
    g.fillText(`${score.name}'s score`, x + w / 2, y + 90);
    g.font = `900 120px ${FONT}`;
    g.lineWidth = 10;
    g.strokeStyle = C.ink;
    g.strokeText(String(score.value), x + w / 2, y + 210);
    g.fillStyle = score.value === 100 ? C.sung : '#ffffff';
    g.fillText(String(score.value), x + w / 2, y + 210);
    g.font = `600 22px ${FONT}`;
    g.fillStyle = '#ffffff';
    g.fillText(score.value === 100 ? 'Perfect! Palakpakan!' : score.value >= 90 ? 'Ang galing!' : 'Kaya pa! Sing another', x + w / 2, y + 256);
  }

  drawStage() {
    const g = this.g;
    g.fillStyle = C.woodDark;
    g.beginPath();
    g.ellipse(STAGE.x, STAGE.y + 28, 170, 34, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = C.wood;
    g.beginPath();
    g.ellipse(STAGE.x, STAGE.y + 20, 170, 34, 0, 0, Math.PI * 2);
    g.fill();
    // spotlight
    const sp = g.createRadialGradient(STAGE.x, STAGE.y, 10, STAGE.x, STAGE.y, 220);
    sp.addColorStop(0, 'rgba(255,214,120,0.22)');
    sp.addColorStop(1, 'rgba(255,214,120,0)');
    g.fillStyle = sp;
    g.fillRect(STAGE.x - 240, STAGE.y - 240, 480, 420);
  }

  drawTable(t) {
    const g = this.g;
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath(); g.ellipse(t.x, t.y + 46, 62, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.woodDark;
    g.fillRect(t.x - 6, t.y + 6, 12, 40);
    g.fillStyle = C.table;
    g.beginPath(); g.ellipse(t.x, t.y, 58, 20, 0, 0, Math.PI * 2); g.fill();
    // bottles and a bowl of chicharon
    g.fillStyle = '#5a3a14';
    for (const dx of [-22, -10]) { g.fillRect(t.x + dx, t.y - 30, 8, 26); g.fillRect(t.x + dx + 2, t.y - 38, 4, 9); }
    g.fillStyle = '#e6e6e6';
    g.beginPath(); g.ellipse(t.x + 20, t.y - 6, 16, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e0a040';
    g.beginPath(); g.ellipse(t.x + 20, t.y - 10, 12, 5, 0, 0, Math.PI * 2); g.fill();
  }

  drawPerson(u, p, singing, isMe, level, t) {
    const g = this.g;
    const bob = singing ? Math.sin(t / 220) * 3 : 0;
    const x = p.x, y = p.y + bob;
    if (!singing) {
      // monobloc chair back
      g.fillStyle = C.chair;
      roundRect(g, x - 24, y - 44, 48, 40, 8);
      g.fill();
      g.fillRect(x - 26, y - 4, 52, 8);
      g.fillRect(x - 24, y + 4, 5, 26);
      g.fillRect(x + 19, y + 4, 5, 26);
    }
    // body
    g.fillStyle = u.color;
    g.beginPath();
    g.ellipse(x, y - 8, 22, 26, 0, 0, Math.PI * 2);
    g.fill();
    // head
    g.fillStyle = '#C98E5E';
    g.beginPath(); g.arc(x, y - 50, 20, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2a1a10';
    g.beginPath(); g.arc(x, y - 56, 20, Math.PI, 0); g.fill();
    g.fillStyle = '#1a1a1a';
    g.fillRect(x - 8, y - 50, 4, 4);
    g.fillRect(x + 4, y - 50, 4, 4);
    if (singing) {
      // open mouth follows the voice
      g.fillStyle = '#5a1a1a';
      g.beginPath(); g.ellipse(x, y - 40, 5, 2 + level * 6, 0, 0, Math.PI * 2); g.fill();
      // microphone
      g.strokeStyle = '#222';
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(x + 18, y - 10); g.lineTo(x + 12, y - 34); g.stroke();
      g.fillStyle = '#888';
      g.beginPath(); g.arc(x + 11, y - 38, 6, 0, Math.PI * 2); g.fill();
      // sound rings
      for (let i = 0; i < 3; i++) {
        const a = Math.max(0, level - i * 0.25);
        if (!a) continue;
        g.strokeStyle = `rgba(255,214,0,${a})`;
        g.lineWidth = 3;
        g.beginPath(); g.arc(x + 11, y - 38, 16 + i * 12, -0.9, 0.9); g.stroke();
      }
    } else {
      g.strokeStyle = '#5a1a1a';
      g.lineWidth = 2;
      g.beginPath(); g.arc(x, y - 44, 5, 0.2, Math.PI - 0.2); g.stroke();
    }
    // name tag
    g.font = `700 16px ${FONT}`;
    g.textAlign = 'center';
    const label = isMe ? `${u.name} (you)` : u.name;
    const tw = g.measureText(label).width + 16;
    g.fillStyle = 'rgba(10,16,32,0.75)';
    roundRect(g, x - tw / 2, y + 22, tw, 24, 12);
    g.fill();
    g.fillStyle = isMe ? C.light : '#ffffff';
    g.fillText(label, x, y + 39);
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function fitFont(g, text, max, min, width, pattern) {
  let s = max;
  g.font = pattern.replace('{s}', s);
  while (s > min && g.measureText(text).width > width) {
    s -= 2;
    g.font = pattern.replace('{s}', s);
  }
  return s;
}

function outlinedText(g, text, x, y, fill, size) {
  g.textAlign = 'left';
  g.lineJoin = 'round';
  g.lineWidth = Math.max(4, size / 6);
  g.strokeStyle = C.ink;
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

/** Pixel width of the sung part of `line` at posMs (uses the current font). */
function wipeWidth(g, line, next, posMs) {
  const full = g.measureText(line.text).width;
  if (line.syllables && line.syllables.length) {
    const syl = line.syllables;
    let acc = '';
    for (let i = 0; i < syl.length; i++) {
      const start = syl[i].timeMs;
      const end = i + 1 < syl.length ? syl[i + 1].timeMs : Math.min(start + 700, next ? next.timeMs : start + 700);
      const before = g.measureText(acc.trimStart()).width;
      const piece = syl[i].text;
      acc += piece;
      if (posMs < start) return before;
      if (posMs < end) {
        const w = g.measureText(acc.trimStart()).width - before;
        return before + w * ((posMs - start) / Math.max(1, end - start));
      }
    }
    return full;
  }
  const end = next ? next.timeMs : line.timeMs + 4000;
  return full * Math.min(1, Math.max(0, (posMs - line.timeMs) / Math.max(1, end - line.timeMs)));
}
