// audio.js — synthesized workshop sounds via WebAudio.
// No audio files: every sound is an oscillator + noise burst, made live.
// Mute is remembered for the session.

'use strict';

const AudioSys = {
  ctx: null,
  muted: false,

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch (e) { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  tone(freq, dur, type, vol, slideTo) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  },

  noise(dur, vol, lowpass) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = lowpass || 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start(t);
  },

  // Named game sounds. `power` is 0..1000 for impacts.
  play(name, power) {
    if (this.muted) return;
    switch (name) {
      case 'click': this.tone(660, 0.06, 'square', 0.06); break;
      case 'place': this.tone(320, 0.09, 'triangle', 0.14, 220); this.noise(0.05, 0.08, 900); break;
      case 'deny': this.tone(180, 0.16, 'square', 0.1, 120); break;
      case 'hit': {
        const v = clamp((power || 200) / 900, 0.05, 0.5);
        this.noise(0.08, v, 900);
        this.tone(140, 0.1, 'triangle', v * 0.6, 70);
        break;
      }
      case 'boing': this.tone(180, 0.28, 'sine', 0.22, 720); break;
      case 'portal': this.tone(880, 0.3, 'sine', 0.14, 220); this.tone(1320, 0.22, 'sine', 0.08, 440); break;
      case 'break': this.noise(0.22, 0.3, 2400); this.tone(220, 0.12, 'square', 0.1, 90); break;
      case 'ring': {
        // a bell: bright strike + shimmering partials
        this.tone(1174, 1.1, 'sine', 0.22);
        this.tone(1760, 0.8, 'sine', 0.1);
        this.tone(2350, 0.5, 'sine', 0.06);
        break;
      }
      case 'win': {
        const notes = [523, 659, 784, 1046, 1318];
        notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.4, 'triangle', 0.18), i * 110));
        break;
      }
      case 'run': this.tone(440, 0.12, 'triangle', 0.12, 660); break;
    }
  },
};
