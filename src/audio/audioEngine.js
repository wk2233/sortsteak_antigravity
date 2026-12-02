/**
 * Procedural Botanical Audio Engine (Web Audio API — Zero external audio files needed)
 * Synthesizes warm marimba/kalimba plucks, harp arpeggios, vine crackle, and chimes.
 */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  isMuted() {
    return this.muted;
  }

  _playTone(freq, { type = 'sine', start = 0, duration = 0.16, gain = 0.14, slideTo = null } = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.014);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playSelect() {
    this._playTone(523.25, { type: 'triangle', duration: 0.11, gain: 0.12, slideTo: 610 });
  }

  playCancel() {
    this._playTone(420, { type: 'sine', duration: 0.09, gain: 0.08, slideTo: 340 });
  }

  playPlace(count = 1) {
    const base = 440 + Math.min(count, 4) * 35;
    this._playTone(base, { type: 'triangle', duration: 0.13, gain: 0.14 });
    this._playTone(base * 1.5, { type: 'sine', start: 0.04, duration: 0.14, gain: 0.08 });
  }

  playInvalid() {
    this._playTone(190, { type: 'triangle', duration: 0.12, gain: 0.11, slideTo: 145 });
  }

  playReveal() {
    this._playTone(659.25, { type: 'sine', duration: 0.16, gain: 0.11 });
    this._playTone(987.77, { type: 'sine', start: 0.06, duration: 0.22, gain: 0.1 });
  }

  playBloom() {
    // Warm pentatonic harp arpeggio: C5 - E5 - G5 - A5 - C6
    const notes = [523.25, 659.25, 783.99, 880.0, 1046.5];
    notes.forEach((n, idx) => {
      this._playTone(n, {
        type: 'triangle',
        start: idx * 0.055,
        duration: 0.34,
        gain: 0.12
      });
      this._playTone(n * 2, {
        type: 'sine',
        start: idx * 0.055 + 0.01,
        duration: 0.22,
        gain: 0.045
      });
    });
  }

  playUnlock() {
    this._playTone(392.0, { type: 'triangle', duration: 0.1, gain: 0.12 });
    this._playTone(587.33, { type: 'triangle', start: 0.07, duration: 0.14, gain: 0.12 });
    this._playTone(880.0, { type: 'sine', start: 0.14, duration: 0.26, gain: 0.11 });
  }

  playBooster() {
    this._playTone(493.88, { type: 'sine', duration: 0.12, gain: 0.1 });
    this._playTone(739.99, { type: 'triangle', start: 0.06, duration: 0.18, gain: 0.1 });
  }

  playWin() {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((n, i) => {
      this._playTone(n, {
        type: 'triangle',
        start: i * 0.08,
        duration: 0.55,
        gain: 0.13
      });
    });
  }
}

export const audioEngine = new AudioEngine();
