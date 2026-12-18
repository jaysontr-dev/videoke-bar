// Voice: a full mesh of PeerJS audio calls. Everyone sends a silent track until it is
// their turn; then the real mic track is swapped in (no renegotiation) and unmuted.

export function wantsMic(room, myId) {
  return !!(room && room.current && room.current.singerId === myId);
}

/** For each pair of peers exactly one side places the call. */
export function shouldCall(myId, otherId) {
  return myId < otherId;
}

/** Stereo noise burst with exponential decay: a small "bar" reverb. */
export function impulseData(sampleRate, seconds, decay) {
  const n = Math.floor(sampleRate * seconds);
  const ch = [new Float32Array(n), new Float32Array(n)];
  for (const data of ch) {
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay);
  }
  return ch;
}

export class Voice {
  /** peer: an open PeerJS Peer, ctx: the shared AudioContext */
  constructor(peer, ctx) {
    this.peer = peer;
    this.ctx = ctx;
    this.calls = new Map(); // peerId -> MediaConnection
    this.remote = new Map(); // peerId -> {audio, source, gain}
    this.micTrack = null;
    this.micDenied = false;
    this.singing = false;
    this.silent = ctx.createMediaStreamDestination().stream;

    // Shared receive chain: dry + wet reverb, into the speakers.
    this.out = ctx.createGain();
    this.out.gain.value = 1.4;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    const conv = ctx.createConvolver();
    const [l, r] = impulseData(ctx.sampleRate, 1.2, 3);
    const buf = ctx.createBuffer(2, l.length, ctx.sampleRate);
    buf.copyToChannel(l, 0);
    buf.copyToChannel(r, 1);
    conv.buffer = buf;
    this.out.connect(ctx.destination);
    this.out.connect(conv).connect(wet).connect(ctx.destination);

    peer.on('call', call => {
      call.answer(this.sendStream());
      this.track(call);
    });
  }

  sendStream() {
    return this.micTrack ? new MediaStream([this.micTrack]) : this.silent;
  }

  /** Call any peer in `ids` we aren't connected to yet; drop calls to peers who left. */
  sync(ids) {
    const want = new Set(ids.filter(id => id !== this.peer.id));
    for (const id of want) {
      if (!this.calls.has(id) && shouldCall(this.peer.id, id)) this.track(this.peer.call(id, this.sendStream()));
    }
    for (const [id, call] of this.calls) if (!want.has(id)) { call.close(); this.drop(id); }
  }

  track(call) {
    const id = call.peer;
    if (this.calls.has(id)) this.calls.get(id).close();
    this.calls.set(id, call);
    call.on('stream', stream => this.play(id, stream));
    call.on('close', () => this.drop(id));
    call.on('error', () => this.drop(id));
  }

  play(id, stream) {
    this.stopRemote(id);
    // Chrome only feeds WebRTC audio into Web Audio if an element is also playing it.
    const audio = new Audio();
    audio.srcObject = stream;
    audio.muted = true;
    audio.play().catch(() => {});
    const source = this.ctx.createMediaStreamSource(stream);
    const gain = this.ctx.createGain();
    source.connect(gain).connect(this.out);
    this.remote.set(id, { audio, source, gain });
  }

  stopRemote(id) {
    const r = this.remote.get(id);
    if (!r) return;
    r.source.disconnect();
    r.gain.disconnect();
    r.audio.srcObject = null;
    this.remote.delete(id);
  }

  drop(id) {
    this.calls.delete(id);
    this.stopRemote(id);
  }

  /** Ask for the mic once. Returns 'ok' or 'denied'. */
  async ensureMic() {
    if (this.micTrack) return 'ok';
    if (this.micDenied) return 'denied';
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      this.micTrack = s.getAudioTracks()[0];
      this.micTrack.enabled = this.singing;
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.ctx.createMediaStreamSource(s).connect(this.analyser);
      for (const call of this.calls.values()) {
        const sender = call.peerConnection?.getSenders().find(x => x.track && x.track.kind === 'audio');
        if (sender) await sender.replaceTrack(this.micTrack);
      }
      return 'ok';
    } catch {
      this.micDenied = true;
      return 'denied';
    }
  }

  setSinging(on) {
    this.singing = on;
    if (this.micTrack) this.micTrack.enabled = on;
  }

  /** 0..1 loudness of my own mic (for the on-stage meter). */
  level() {
    if (!this.analyser || !this.singing) return 0;
    const d = new Uint8Array(this.analyser.fftSize);
    this.analyser.getByteTimeDomainData(d);
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v - 128));
    return Math.min(1, peak / 64);
  }

  /** 0..1 loudness of whoever is singing remotely (approximate). */
  remoteLevel(id) {
    const r = this.remote.get(id);
    if (!r) return 0;
    if (!r.analyser) {
      r.analyser = this.ctx.createAnalyser();
      r.analyser.fftSize = 512;
      r.gain.connect(r.analyser);
    }
    const d = new Uint8Array(r.analyser.fftSize);
    r.analyser.getByteTimeDomainData(d);
    let peak = 0;
    for (const v of d) peak = Math.max(peak, Math.abs(v - 128));
    return Math.min(1, peak / 64);
  }
}
