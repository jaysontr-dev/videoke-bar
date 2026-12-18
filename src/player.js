// MIDI playback. Uses WebAudioFont (loaded from a CDN in index.html) for real instrument
// sounds, and a small built-in synth if those can't be loaded.

/** How far into the song we are, on my clock. offset = hostNow - myNow. */
export function elapsedMs(startedAt, now, clockOffset) {
  return Math.max(0, now + clockOffset - startedAt);
}

/** Notes (sorted by timeMs) from `cursor` that start before `untilMs`. */
export function nextBatch(notes, cursor, untilMs) {
  let i = cursor;
  while (i < notes.length && notes[i].timeMs < untilMs) i++;
  return { batch: notes.slice(cursor, i), cursor: i };
}

const LOOKAHEAD_MS = 1200;
const TICK_MS = 100;
const LOAD_TIMEOUT_MS = 10000;

export class Player {
  constructor(ctx) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0.6;
    this.out.connect(ctx.destination);
    this.waf = typeof window !== 'undefined' && window.WebAudioFontPlayer ? new window.WebAudioFontPlayer() : null;
    this.notes = [];
    this.presets = new Map(); // 'p<program>' | 'd<note>' -> preset
    this.timer = null;
    this.t0 = 0;
    this.playing = false;
    this.synthVoices = new Set();
  }

  setVolume(v) { this.out.gain.value = v; }

  /** Load the instruments a song needs without touching what is playing now. */
  async prepare(midi) {
    const notes = [...midi.notes].sort((a, b) => a.timeMs - b.timeMs);
    const prepared = { notes };
    if (!this.waf) return prepared;
    const loader = this.waf.loader;
    const wanted = new Map();
    for (const n of notes) {
      const key = n.ch === 9 ? 'd' + n.note : 'p' + n.program;
      if (wanted.has(key) || this.presets.has(key)) continue;
      const info = n.ch === 9 ? loader.drumInfo(loader.findDrum(n.note)) : loader.instrumentInfo(loader.findInstrument(n.program));
      wanted.set(key, info);
    }
    if (!wanted.size) return prepared;
    // Load each instrument script ourselves so a failed download falls back to the synth
    // straight away instead of waiting for a timeout.
    const loadOne = info => new Promise(resolve => {
      if (window[info.variable]) return resolve(true);
      const s = document.createElement('script');
      s.src = info.url;
      s.onload = () => resolve(!!window[info.variable]);
      s.onerror = () => resolve(false);
      document.head.append(s);
    });
    const all = Promise.all([...wanted.values()].map(loadOne));
    await Promise.race([all, new Promise(r => setTimeout(r, LOAD_TIMEOUT_MS))]);
    for (const [key, info] of wanted) {
      const preset = window[info.variable];
      if (!preset) continue;
      this.waf.adjustPreset(this.ctx, preset); // decodes the samples
      this.presets.set(key, preset);
    }
    return prepared;
  }

  /** Switch to a prepared song (stops the current one). */
  use(prepared) {
    this.stop();
    this.notes = prepared.notes;
  }

  /** Start (or seek) playback so that `fromMs` of the song is playing right now. */
  playFrom(fromMs) {
    this.stop();
    this.playing = true;
    this.t0 = this.ctx.currentTime - fromMs / 1000;
    this.cursor = this.notes.findIndex(n => n.timeMs >= fromMs);
    if (this.cursor < 0) this.cursor = this.notes.length;
    const pump = () => {
      const until = this.positionMs() + LOOKAHEAD_MS;
      const { batch, cursor } = nextBatch(this.notes, this.cursor, until);
      this.cursor = cursor;
      for (const n of batch) this.schedule(n);
    };
    pump();
    this.timer = setInterval(pump, TICK_MS);
  }

  positionMs() {
    return this.playing ? (this.ctx.currentTime - this.t0) * 1000 : 0;
  }

  schedule(n) {
    const when = Math.max(this.ctx.currentTime, this.t0 + n.timeMs / 1000);
    const dur = Math.max(0.05, n.durMs / 1000);
    const vol = (n.vel / 127) * (n.ch === 9 ? 0.5 : 0.35);
    const preset = this.presets.get(n.ch === 9 ? 'd' + n.note : 'p' + n.program);
    if (preset && this.waf) {
      this.waf.queueWaveTable(this.ctx, this.out, preset, when, n.note, dur, vol);
    } else if (n.ch !== 9) {
      this.synth(n.note, when, dur, vol);
    }
  }

  synth(note, when, dur, vol) {
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 440 * Math.pow(2, (note - 69) / 12);
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(vol * 0.6, when + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur + 0.15);
    osc.connect(env).connect(this.out);
    osc.start(when);
    osc.stop(when + dur + 0.2);
    this.synthVoices.add(osc);
    osc.onended = () => this.synthVoices.delete(osc);
  }

  stop() {
    this.playing = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.waf) this.waf.cancelQueue(this.ctx);
    for (const osc of this.synthVoices) { try { osc.stop(); } catch { /* already stopped */ } }
    this.synthVoices.clear();
  }
}
