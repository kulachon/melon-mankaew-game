// Pure Web Audio API Sound FX Engine (no external assets required)

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, startOffset, duration, type = "sine", gainVal = 0.14, freqEnd = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainVal, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  playPop() {
    this._tone(520, 0, 0.07, "sine", 0.1, 760);
  }

  playCorrect(streak = 1) {
    const boost = Math.min(streak - 1, 5) * 35;
    this._tone(523.25 + boost, 0, 0.11, "triangle", 0.14);
    this._tone(659.25 + boost, 0.07, 0.11, "triangle", 0.14);
    this._tone(783.99 + boost, 0.14, 0.14, "triangle", 0.15);
    this._tone(1046.5 + boost, 0.21, 0.24, "sine", 0.13);
  }

  playWrong() {
    this._tone(290, 0, 0.14, "sine", 0.11, 220);
    this._tone(210, 0.11, 0.2, "sine", 0.1, 175);
  }

  playEquip() {
    this._tone(660, 0, 0.08, "sine", 0.1);
    this._tone(880, 0.06, 0.09, "sine", 0.11);
    this._tone(1318.5, 0.12, 0.2, "triangle", 0.12);
  }

  playGift() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => this._tone(n, i * 0.075, 0.18, "triangle", 0.13));
  }

  playVictory() {
    const melody = [
      [523.25, 0, 0.12],
      [659.25, 0.11, 0.12],
      [783.99, 0.22, 0.12],
      [1046.5, 0.34, 0.28],
      [880.0, 0.56, 0.12],
      [1046.5, 0.70, 0.42],
    ];
    for (const [f, t, d] of melody) {
      this._tone(f, t, d, "triangle", 0.15);
    }
  }
}

export const soundFX = new SoundFX();
