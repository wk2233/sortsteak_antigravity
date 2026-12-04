/**
 * Organic Botanical Acoustic Audio Engine (Web Audio API — Zero external assets)
 *
 * Replaces raw oscillator beeps with warm, physical-modeled acoustic instruments:
 * - Master warm lowpass filter + gentle acoustic room ambience (damped short echo)
 * - Filtered white-noise transients for realistic bamboo/wood clicks, petal rustle & wood cracks
 * - Plucked marimba/kalimba/harp harmonic voices with natural overtone decay
 */
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterBus = null;
    this.noiseBuffer = null;
    this.muted = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this._buildMasterBus();
        this._buildNoiseBuffer();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _buildMasterBus() {
    const ctx = this.ctx;
    const input = ctx.createGain();
    input.gain.value = 0.85;

    // Gentle warm lowpass strips harsh digital high frequencies
    const warmFilter = ctx.createBiquadFilter();
    warmFilter.type = 'lowpass';
    warmFilter.frequency.value = 4600;
    warmFilter.Q.value = 0.5;

    // Subtle soft-room ambience (two damped short reflections)
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.9;

    const delayA = ctx.createDelay(0.2);
    delayA.delayTime.value = 0.052;
    const wetA = ctx.createGain();
    wetA.gain.value = 0.14;
    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 2200;

    const delayB = ctx.createDelay(0.25);
    delayB.delayTime.value = 0.098;
    const wetB = ctx.createGain();
    wetB.gain.value = 0.08;

    input.connect(warmFilter);
    warmFilter.connect(dryGain);
    dryGain.connect(ctx.destination);

    warmFilter.connect(delayA);
    delayA.connect(wetFilter);
    wetFilter.connect(wetA);
    wetA.connect(ctx.destination);

    wetFilter.connect(delayB);
    delayB.connect(wetB);
    wetB.connect(ctx.destination);

    this.masterBus = input;
  }

  _buildNoiseBuffer() {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Warm pink-tinted noise (less shrill than raw white noise)
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
    }
    this.noiseBuffer = buf;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  isMuted() {
    return this.muted;
  }

  /**
   * Short filtered noise transient (wooden knock, leaf rustle, crate crack)
   */
  _playNoiseBurst({ start = 0, duration = 0.025, freq = 1400, q = 2.0, gain = 0.08, type = 'bandpass' } = {}) {
    const ctx = this._ensureCtx();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime + start;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.003);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.masterBus);

    src.start(now, Math.random() * 0.15, duration + 0.01);
  }

  /**
   * Acoustic Kalimba / Marimba / Harp plucked voice:
   * Fundamental sine + warm decaying 2nd harmonic + gentle mallet knock transient.
   */
  _playPluck(freq, { start = 0, duration = 0.28, gain = 0.13, brightness = 0.28, knock = 0.035, slideTo = null } = {}) {
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + start;

    // 1. Fundamental body
    const osc1 = ctx.createOscillator();
    const amp1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc1.frequency.exponentialRampToValueAtTime(slideTo, now + Math.min(duration * 0.6, 0.12));
    }
    amp1.gain.setValueAtTime(0.0001, now);
    amp1.gain.linearRampToValueAtTime(gain, now + 0.006);
    amp1.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc1.connect(amp1);
    amp1.connect(this.masterBus);
    osc1.start(now);
    osc1.stop(now + duration + 0.02);

    // 2. Warm 2nd overtone (decays 2.4x faster like a real wooden bar or plucked string)
    if (brightness > 0) {
      const osc2 = ctx.createOscillator();
      const amp2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2, now);
      amp2.gain.setValueAtTime(0.0001, now);
      amp2.gain.linearRampToValueAtTime(gain * brightness, now + 0.004);
      amp2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.42);
      osc2.connect(amp2);
      amp2.connect(this.masterBus);
      osc2.start(now);
      osc2.stop(now + duration * 0.45 + 0.02);
    }

    // 3. Soft acoustic mallet / finger attack
    if (knock > 0) {
      this._playNoiseBurst({
        start,
        duration: 0.018,
        freq: Math.min(2800, freq * 2.4),
        q: 2.2,
        gain: knock
      });
    }
  }

  /**
   * Subtle tactile bamboo/ceramic UI button tap — replaces harsh electronic clicks!
   */
  playUiTap() {
    this._playNoiseBurst({ duration: 0.016, freq: 1550, q: 2.6, gain: 0.055 });
    this._playPluck(330, { duration: 0.045, gain: 0.06, brightness: 0.12, knock: 0, slideTo: 250 });
  }

  /**
   * Soft leaf-lift & kalimba touch when selecting / dragging a flower
   */
  playSelect() {
    this._playNoiseBurst({ duration: 0.026, freq: 1100, q: 1.4, gain: 0.04 });
    this._playPluck(523.25, { duration: 0.14, gain: 0.095, brightness: 0.22, knock: 0.025, slideTo: 560 });
  }

  /**
   * Gentle wooden settle when cancelling or undoing
   */
  playCancel() {
    this._playPluck(370, { duration: 0.1, gain: 0.075, brightness: 0.12, knock: 0.02, slideTo: 310 });
  }

  /**
   * Warm marimba landing knock when flowers hang onto a target rope
   */
  playPlace(count = 1) {
    const pentatonic = [392.0, 440.0, 493.88, 523.25, 587.33];
    const base = pentatonic[Math.min(Math.max(count - 1, 0), pentatonic.length - 1)];
    this._playNoiseBurst({ duration: 0.022, freq: 920, q: 1.8, gain: 0.045 });
    this._playPluck(base, { duration: 0.18, gain: 0.115, brightness: 0.24, knock: 0.03 });
    this._playPluck(base * 1.5, { start: 0.032, duration: 0.16, gain: 0.055, brightness: 0.15, knock: 0 });
  }

  /**
   * Soft dull wooden tap on invalid move (gentle, never grating)
   */
  playInvalid() {
    this._playNoiseBurst({ duration: 0.028, freq: 420, q: 2.0, gain: 0.06 });
    this._playPluck(165, { duration: 0.09, gain: 0.09, brightness: 0.05, knock: 0, slideTo: 128 });
  }

  /**
   * Soft dewdrop chime when a gray '?' flower flips to reveal its true color
   */
  playReveal() {
    this._playPluck(659.25, { duration: 0.22, gain: 0.085, brightness: 0.35, knock: 0.015 });
    this._playPluck(987.77, { start: 0.055, duration: 0.3, gain: 0.08, brightness: 0.32, knock: 0.01 });
  }

  /**
   * Soft ascending harp/marimba droplets as each flower zips into the pot
   */
  playGatherTick(order = 0) {
    const scale = [523.25, 587.33, 659.25, 783.99, 987.77];
    const freq = scale[Math.min(order, scale.length - 1)];
    this._playPluck(freq, { duration: 0.18, gain: 0.09, brightness: 0.3, knock: 0.018 });
  }

  /**
   * Lush acoustic harp arpeggio when a pot blooms & collects (subtle combo lift)
   */
  playBloom(combo = 1) {
    const pitchMult = Math.pow(1.05946, Math.min(combo - 1, 4));
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((n, idx) => {
      this._playPluck(n * pitchMult, {
        start: idx * 0.052,
        duration: 0.44,
        gain: 0.095 - idx * 0.006,
        brightness: 0.34,
        knock: idx === 0 ? 0.02 : 0.008
      });
    });
  }

  /**
   * Delicate ceramic-gold clink for coins
   */
  playCoin() {
    this._playPluck(1174.66, { duration: 0.15, gain: 0.07, brightness: 0.45, knock: 0.01 });
    this._playPluck(1567.98, { start: 0.055, duration: 0.24, gain: 0.075, brightness: 0.4, knock: 0 });
  }

  playClaim() {
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((n, i) => {
      this._playPluck(n, { start: i * 0.055, duration: 0.32, gain: 0.09, brightness: 0.32, knock: 0.012 });
    });
  }

  playChest() {
    const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
    notes.forEach((n, i) => {
      this._playPluck(n, { start: i * 0.05, duration: 0.42, gain: 0.09, brightness: 0.35, knock: 0.012 });
    });
  }

  /**
   * Realistic wooden crate crack + warm chime on unlock
   */
  playUnlock() {
    this._playNoiseBurst({ duration: 0.055, freq: 720, q: 1.1, gain: 0.12 });
    this._playNoiseBurst({ start: 0.03, duration: 0.04, freq: 1650, q: 1.6, gain: 0.08 });
    this._playPluck(260, { duration: 0.12, gain: 0.1, brightness: 0.1, knock: 0, slideTo: 180 });
    this._playPluck(659.25, { start: 0.08, duration: 0.28, gain: 0.09, brightness: 0.32, knock: 0.01 });
    this._playPluck(880.0, { start: 0.14, duration: 0.34, gain: 0.09, brightness: 0.3, knock: 0 });
  }

  playBooster() {
    this._playNoiseBurst({ duration: 0.02, freq: 1400, q: 2.0, gain: 0.04 });
    this._playPluck(523.25, { duration: 0.16, gain: 0.085, brightness: 0.28, knock: 0.015 });
    this._playPluck(783.99, { start: 0.05, duration: 0.24, gain: 0.085, brightness: 0.3, knock: 0.01 });
  }

  /**
   * Warm botanical victory chord (C major 9 arpeggio)
   */
  playWin() {
    const chord = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
    chord.forEach((n, i) => {
      this._playPluck(n, {
        start: i * 0.072,
        duration: 0.65,
        gain: 0.095,
        brightness: 0.34,
        knock: i === 0 ? 0.02 : 0.008
      });
    });
  }
}

export const audioEngine = new AudioEngine();
