/**
 * AETHER — a small generative sound world.
 *
 * Nothing plays until the visitor asks for it. Once enabled, a quiet,
 * slow-breathing A-minor drone, filtered cosmic air and occasional
 * far-away chimes wrap the page. Tiny interface tones sit on a separate bus.
 * Everything is synthesised in the browser; there are no audio files.
 */
export class AetherAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientBus = null;
    this.sfxBus = null;
    this.reverb = null;
    this.enabled = false;
    this.built = false;
    this.chimeTimer = null;
    this.visibilityHandler = null;
  }

  async enable() {
    if (this.enabled) return true;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this._build();
      }
      await this.ctx.resume();
      this.enabled = true;
      this._setMaster(0.72, 1.8);
      this._scheduleChime(2400);
      return true;
    } catch (err) {
      console.warn('[AETHER audio]', err);
      this.enabled = false;
      return false;
    }
  }

  async disable() {
    if (!this.enabled) return false;
    this.enabled = false;
    if (!this.ctx) return false;
    this._setMaster(0.0001, 0.75);
    if (this.chimeTimer) { clearTimeout(this.chimeTimer); this.chimeTimer = null; }
    window.setTimeout(() => {
      if (!this.enabled && this.ctx?.state === 'running') this.ctx.suspend().catch(() => {});
    }, 950);
    return false;
  }

  async toggle() {
    if (this.enabled) { await this.disable(); return false; }
    const ok = await this.enable();
    return ok;
  }

  _setMaster(value, time = 0.4) {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), t);
    this.master.gain.exponentialRampToValueAtTime(Math.max(0.0001, value), t + time);
  }

  _build() {
    if (this.built) return;
    this.built = true;
    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0.0001;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 20;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.02;
    compressor.release.value = 0.4;
    this.master.connect(compressor).connect(ctx.destination);

    this.ambientBus = ctx.createGain();
    this.ambientBus.gain.value = 0.9;
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.8;

    // A long, soft synthetic hall.
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(3.6, 2.8);
    const reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.32;
    this.reverb.connect(reverbGain).connect(this.master);

    this.ambientBus.connect(this.master);
    const ambientSend = ctx.createGain();
    ambientSend.gain.value = 0.5;
    this.ambientBus.connect(ambientSend).connect(this.reverb);
    this.sfxBus.connect(this.master);
    const sfxSend = ctx.createGain();
    sfxSend.gain.value = 0.36;
    this.sfxBus.connect(sfxSend).connect(this.reverb);

    // ── deep drone: A1 + E2, gently beating
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 170;
    droneFilter.Q.value = 0.8;
    droneFilter.connect(this.ambientBus);
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.15;
    droneGain.connect(droneFilter);

    const drones = [
      { f: 55, g: 0.38, type: 'sine' },
      { f: 55.35, g: 0.22, type: 'triangle' },
      { f: 82.41, g: 0.22, type: 'sine' },
      { f: 110.2, g: 0.1, type: 'sine' },
    ];
    drones.forEach(({ f, g, type }, i) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = i === 1 ? 4 : 0;
      const gn = ctx.createGain();
      gn.gain.value = g;
      o.connect(gn).connect(droneGain);
      o.start();
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.035 + i * 0.012;
      const lfoG = ctx.createGain();
      lfoG.gain.value = 0.07 + i * 0.02;
      lfo.connect(lfoG).connect(gn.gain);
      lfo.start();
    });

    // ── slow pad: A2, E3, B3, E4, C5 — a wide, unresolved chord
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 560;
    padFilter.Q.value = 0.6;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.085;
    padFilter.connect(padGain).connect(this.ambientBus);
    const padNotes = [110, 164.81, 246.94, 329.63, 523.25];
    padNotes.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 4 ? 'sine' : 'triangle';
      o.frequency.value = f;
      o.detune.value = (i % 2 ? -1 : 1) * (2.5 + i * 0.7);
      const gn = ctx.createGain();
      gn.gain.value = i === 4 ? 0.016 : 0.085 / (i + 1.3);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.023 + i * 0.008;
      const lfoG = ctx.createGain();
      lfoG.gain.value = gn.gain.value * 0.58;
      lfo.connect(lfoG).connect(gn.gain);
      o.connect(gn).connect(padFilter);
      o.start();
      lfo.start();
    });

    // ── cosmic air: looping filtered noise
    const noiseBuf = this._noiseBuffer(5);
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.value = 720;
    airFilter.Q.value = 0.55;
    const airGain = ctx.createGain();
    airGain.gain.value = 0.026;
    noise.connect(airFilter).connect(airGain).connect(this.ambientBus);
    const airSend = ctx.createGain();
    airSend.gain.value = 0.8;
    airGain.connect(airSend).connect(this.reverb);
    noise.start();
    const sweep = ctx.createOscillator();
    sweep.frequency.value = 0.018;
    const sweepGain = ctx.createGain();
    sweepGain.gain.value = 260;
    sweep.connect(sweepGain).connect(airFilter.frequency);
    sweep.start();

    // ── very subtle high shimmer (two detuned sines, almost inaudible)
    const shimmer = ctx.createGain();
    shimmer.gain.value = 0.006;
    shimmer.connect(this.ambientBus);
    [1318.51, 1975.53].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = 0.5;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.06 + i * 0.03;
      const lg = ctx.createGain();
      lg.gain.value = 0.46;
      lfo.connect(lg).connect(g.gain);
      o.connect(g).connect(shimmer);
      o.start();
      lfo.start();
    });

    this.visibilityHandler = () => {
      if (!this.ctx || !this.master) return;
      if (document.hidden) this._setMaster(0.0001, 0.4);
      else if (this.enabled) this._setMaster(0.72, 0.9);
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
  }

  _noiseBuffer(seconds = 3) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2 + white * 0.12;
      }
    }
    return buf;
  }

  _impulse(seconds = 3.2, decay = 2.6) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (1 - t * 0.35);
      }
    }
    return buf;
  }

  _scheduleChime(delay) {
    if (this.chimeTimer) clearTimeout(this.chimeTimer);
    this.chimeTimer = window.setTimeout(() => {
      if (this.enabled) this._chime();
      if (this.enabled) this._scheduleChime(6500 + Math.random() * 7000);
    }, delay);
  }

  _chime() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const scale = [659.25, 783.99, 880, 987.77, 1174.66, 1318.51];
    const f = scale[Math.floor(Math.random() * scale.length)];
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = Math.random() > 0.45 ? 'sine' : 'triangle';
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.034, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) pan.pan.value = Math.random() * 1.4 - 0.7;
    const delay = ctx.createDelay(1.5);
    delay.delayTime.value = 0.37 + Math.random() * 0.2;
    const fb = ctx.createGain();
    fb.gain.value = 0.36;
    const wet = ctx.createGain();
    wet.gain.value = 0.36;
    const dry = ctx.createGain();
    dry.gain.value = 0.55;
    osc.connect(g);
    g.connect(dry).connect(this.sfxBus);
    g.connect(delay).connect(wet).connect(this.sfxBus);
    delay.connect(fb).connect(delay);
    if (pan) { dry.connect(pan); wet.connect(pan); pan.connect(this.sfxBus); }
    osc.start(now);
    osc.stop(now + 3.8);
    osc.onended = () => { try { delay.disconnect(); fb.disconnect(); wet.disconnect(); dry.disconnect(); if (pan) pan.disconnect(); } catch {} };
  }

  /** Soft interface tick. */
  tick(kind = 'soft') {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const base = kind === 'open' ? 220 : kind === 'tab' ? 520 : kind === 'close' ? 300 : 640;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * (kind === 'open' ? 1.8 : 0.7), now + 0.11);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(kind === 'open' ? 0.075 : 0.032, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** Wide, low air displacement for dialogs / transitions. */
  whoosh(direction = 'in') {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(1.2);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(direction === 'in' ? 220 : 680, now);
    filter.frequency.exponentialRampToValueAtTime(direction === 'in' ? 840 : 180, now + 0.55);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.055, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    src.connect(filter).connect(g).connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.7);
  }

  /** The big one: a cinematic thump + rising shimmer for ignition. */
  ignite() {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // sub thump
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 1.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.2, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now); osc.stop(now + 2);
    // bright swell
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(2.5);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.7;
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.9);
    filter.frequency.exponentialRampToValueAtTime(400, now + 2.2);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.exponentialRampToValueAtTime(0.075, now + 0.45);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    src.connect(filter).connect(ng).connect(this.sfxBus);
    src.start(now); src.stop(now + 2.5);
  }

  dispose() {
    if (this.chimeTimer) clearTimeout(this.chimeTimer);
    if (this.visibilityHandler) document.removeEventListener('visibilitychange', this.visibilityHandler);
    if (this.ctx) this.ctx.close().catch(() => {});
    this.ctx = null;
    this.enabled = false;
    this.built = false;
  }
}
