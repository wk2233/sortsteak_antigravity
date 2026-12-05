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
    this.theme = 'jewel';
    this.bgmRunning = false;
    this._bgmTimer = null;
    this._bgmIdx = 0;
  }

  setTheme(theme) {
    if (theme) this.theme = theme;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      if (typeof wx !== 'undefined' && typeof wx.createWebAudioContext === 'function') {
        try {
          this.ctx = wx.createWebAudioContext();
          this._buildMasterBus();
          this._buildNoiseBuffer();
        } catch {
          this.ctx = null;
        }
      } else if (typeof window !== 'undefined') {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this._buildMasterBus();
          this._buildNoiseBuffer();
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      try {
        const p = this.ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        // ignore resume errors
      }
    }
    return this.ctx;
  }

  _buildMasterBus() {
    const ctx = this.ctx;
    try {
      const input = ctx.createGain();
      input.gain.value = 0.85;

      const warmFilter = ctx.createBiquadFilter();
      warmFilter.type = 'lowpass';
      warmFilter.frequency.value = 2600;
      warmFilter.Q.value = 0.45;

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
    } catch {
      this.masterBus = ctx.destination;
    }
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
    if (this.muted) {
      this.stopBgm();
    } else {
      this.startBgm();
    }
  }

  isMuted() {
    return this.muted;
  }

  /**
   * Starts gentle music-box / sleigh-bell BGM ("铃儿响叮当" / Jingle Bells).
   */
  startBgm() {
    if (this.muted || this.bgmRunning) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    this.bgmRunning = true;
    this._scheduleNextBgmNote();
  }

  stopBgm() {
    this.bgmRunning = false;
    if (this._bgmTimer) {
      clearTimeout(this._bgmTimer);
      this._bgmTimer = null;
    }
  }

  _scheduleNextBgmNote() {
    if (!this.bgmRunning || this.muted) return;
    // "铃儿响叮当" (Jingle Bells) chorus melody in C major: [freqHz, beats, bassHz?]
    const C4 = 261.63, F4 = 349.23, G4 = 392.00;
    const C5 = 523.25, D5 = 587.33, E5 = 659.25, F5 = 698.46, G5 = 783.99;
    const score = [
      [E5, 1, C4], [E5, 1, 0], [E5, 2, G4],
      [E5, 1, C4], [E5, 1, 0], [E5, 2, G4],
      [E5, 1, C4], [G5, 1, 0], [C5, 1.5, G4], [D5, 0.5, 0],
      [E5, 4, C4],
      [F5, 1, F4], [F5, 1, 0], [F5, 1.5, C4], [F5, 0.5, 0],
      [F5, 1, C4], [E5, 1, 0], [E5, 1, G4], [E5, 0.5, 0], [E5, 0.5, 0],
      [E5, 1, G4], [D5, 1, 0], [D5, 1, C4], [E5, 1, 0],
      [D5, 2, G4], [G5, 2, G4],
      [E5, 1, C4], [E5, 1, 0], [E5, 2, G4],
      [E5, 1, C4], [E5, 1, 0], [E5, 2, G4],
      [E5, 1, C4], [G5, 1, 0], [C5, 1.5, G4], [D5, 0.5, 0],
      [E5, 4, C4],
      [F5, 1, F4], [F5, 1, 0], [F5, 1.5, C4], [F5, 0.5, 0],
      [F5, 1, C4], [E5, 1, 0], [E5, 1, G4], [E5, 0.5, 0], [E5, 0.5, 0],
      [G5, 1, G4], [G5, 1, 0], [F5, 1, G4], [D5, 1, 0],
      [C5, 4, C4]
    ];

    const beatMs = 455;
    const [freq, beats, bass] = score[this._bgmIdx % score.length];
    this._bgmIdx = (this._bgmIdx + 1) % score.length;

    const durSec = Math.min(0.95, beats * 0.36);
    if (freq > 0) {
      this._playPluck(freq, { duration: durSec, gain: 0.025, brightness: 0.24, knock: 0 });
    }
    if (bass > 0) {
      this._playPluck(bass, { duration: 0.45, gain: 0.013, brightness: 0.08, knock: 0 });
    }

    this._bgmTimer = setTimeout(() => this._scheduleNextBgmNote(), Math.round(beats * beatMs));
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
    this.startBgm();
    this._playNoiseBurst({ duration: 0.016, freq: 1550, q: 2.6, gain: 0.055 });
    this._playPluck(330, { duration: 0.045, gain: 0.06, brightness: 0.12, knock: 0, slideTo: 250 });
  }

  /**
   * Material-aware pickup sound (gentle, warm, never shrill)
   */
  playSelect(theme = this.theme) {
    this.startBgm();
    if (theme === 'jewel') {
      this._playNoiseBurst({ duration: 0.014, freq: 1500, q: 1.8, gain: 0.018 });
      this._playPluck(659.25, { duration: 0.16, gain: 0.068, brightness: 0.22, knock: 0.008 });
      this._playPluck(987.77, { start: 0.022, duration: 0.15, gain: 0.038, brightness: 0.18, knock: 0 });
      return;
    }
    if (theme === 'candy') {
      this._playNoiseBurst({ duration: 0.016, freq: 1400, q: 1.8, gain: 0.022 });
      this._playPluck(659.25, { duration: 0.13, gain: 0.072, brightness: 0.22, knock: 0.014, slideTo: 740 });
      return;
    }
    if (theme === 'toy') {
      this._playNoiseBurst({ duration: 0.018, freq: 1100, q: 1.5, gain: 0.028 });
      this._playPluck(392.0, { duration: 0.11, gain: 0.078, brightness: 0.14, knock: 0.018, slideTo: 493.88 });
      return;
    }
    this._playNoiseBurst({ duration: 0.024, freq: 960, q: 1.3, gain: 0.028 });
    this._playPluck(493.88, { duration: 0.14, gain: 0.078, brightness: 0.16, knock: 0.018, slideTo: 523.25 });
  }

  /**
   * Gentle wooden settle when cancelling or undoing
   */
  playCancel() {
    this._playPluck(349.23, { duration: 0.1, gain: 0.065, brightness: 0.1, knock: 0.015, slideTo: 293.66 });
  }

  /**
   * Material-aware landing collision sound (jewel = soft, mellow crystal & warm chime!)
   */
  playPlace(count = 1, theme = this.theme) {
    const idx = Math.min(Math.max(count - 1, 0), 4);
    if (theme === 'jewel') {
      const jewelNotes = [587.33, 659.25, 783.99, 880.0, 987.77];
      const base = jewelNotes[idx];
      // Soft warm crystal touch + gentle mellow chime (no harsh high-frequency spike)
      this._playNoiseBurst({ duration: 0.014, freq: 1650, q: 1.8, gain: 0.02 });
      this._playPluck(base, { duration: 0.22, gain: 0.072, brightness: 0.24, knock: 0.008 });
      this._playPluck(base * 1.5, { start: 0.03, duration: 0.2, gain: 0.042, brightness: 0.18, knock: 0 });
      return;
    }
    if (theme === 'candy') {
      const candyNotes = [523.25, 587.33, 659.25, 783.99, 880.0];
      const base = candyNotes[idx];
      this._playNoiseBurst({ duration: 0.016, freq: 1450, q: 1.8, gain: 0.025 });
      this._playPluck(base, { duration: 0.16, gain: 0.078, brightness: 0.22, knock: 0.015 });
      this._playPluck(base * 1.5, { start: 0.032, duration: 0.14, gain: 0.038, brightness: 0.16, knock: 0 });
      return;
    }
    if (theme === 'toy') {
      const toyNotes = [329.63, 392.0, 440.0, 493.88, 523.25];
      const base = toyNotes[idx];
      this._playNoiseBurst({ duration: 0.018, freq: 1000, q: 1.4, gain: 0.035 });
      this._playPluck(base, { duration: 0.12, gain: 0.088, brightness: 0.14, knock: 0.024, slideTo: base * 1.08 });
      return;
    }
    const pentatonic = [392.0, 440.0, 493.88, 523.25, 587.33];
    const base = pentatonic[idx];
    this._playNoiseBurst({ duration: 0.02, freq: 880, q: 1.6, gain: 0.032 });
    this._playPluck(base, { duration: 0.18, gain: 0.092, brightness: 0.18, knock: 0.022 });
    this._playPluck(base * 1.5, { start: 0.036, duration: 0.16, gain: 0.042, brightness: 0.12, knock: 0 });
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
