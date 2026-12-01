// Synthesised sound effects — no audio files, no network.
// Tiny WebAudio bleeps created on demand; the context only starts after a
// user gesture, and every call is a no-op until then (or in screenshot mode).
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  _tone(freq, dur, type, gain, slideTo) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish; never let it break the game.
    }
  }

  _noise(dur, gain) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    try {
      const t0 = this.ctx.currentTime;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      const g = this.ctx.createGain();
      src.buffer = buf;
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(g).connect(this.ctx.destination);
      src.start(t0);
    } catch {
      // Sound is garnish; never let it break the game.
    }
  }

  shoot() {
    this._tone(880, 0.07, 'square', 0.05, 220);
  }
  enemyShoot() {
    this._tone(300, 0.09, 'sawtooth', 0.03, 140);
  }
  explosion(big) {
    this._noise(big ? 0.35 : 0.18, big ? 0.22 : 0.12);
    this._tone(big ? 120 : 180, 0.25, 'sine', 0.12, 40);
  }
  hit() {
    this._tone(200, 0.06, 'triangle', 0.08, 90);
  }
  pickup() {
    this._tone(523, 0.09, 'sine', 0.09);
    setTimeout(() => this._tone(784, 0.12, 'sine', 0.09), 70);
  }
  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this._tone(f, 0.16, 'sine', 0.1), i * 90));
  }
  gameOver() {
    [392, 311, 233, 175].forEach((f, i) => setTimeout(() => this._tone(f, 0.3, 'triangle', 0.1), i * 160));
  }
}
