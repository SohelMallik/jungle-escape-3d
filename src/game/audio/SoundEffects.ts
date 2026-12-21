/**
 * Procedural Web Audio API Sound Synthesizer
 * Clean, click-free, limiter-protected synthesis with zero static hiss,
 * zero harsh unfiltered square/saw bursts, and zero tab-focus queue buildup.
 */

class SoundEffectsService {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isMuted: boolean = false;
  private sfxVolume: number = 0.8;
  private musicVolume: number = 0.45;
  private ambientTimer: number | null = null;
  private isMusicRunning: boolean = false;
  private gestureBound: boolean = false;

  constructor() {
    this.bindGestureUnlock();
  }

  private bindGestureUnlock() {
    if (typeof window === 'undefined' || this.gestureBound) return;
    this.gestureBound = true;

    const unlock = () => {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureContext(allowCreate: boolean = true): boolean {
    if (!this.ctx) {
      if (!allowCreate || typeof window === 'undefined') return false;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;

      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.connect(this.compressor);

      this.musicGain = this.ctx.createGain();
      this.musicGain.connect(this.compressor);

      this.noiseBuffer = this.createSmoothPinkNoiseBuffer(this.ctx);
      this.updateVolumes();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx.state === 'running';
  }

  /**
   * Generates a single reusable pink/brown-weighted noise buffer (1.0s)
   * using Paul Kellet's pinking filter + smooth edge fade to avoid harsh white static.
   */
  private createSmoothPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 1.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;

      // Soft edge fade in/out so looping/slicing never clicks
      const fadeSamples = 256;
      let env = 1.0;
      if (i < fadeSamples) env = i / fadeSamples;
      else if (i > length - fadeSamples) env = (length - i) / fadeSamples;

      data[i] = Math.max(-0.9, Math.min(0.9, sample * env));
    }
    return buffer;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    this.updateVolumes();
  }

  public setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    this.updateVolumes();
  }

  public setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.updateVolumes();
  }

  private updateVolumes() {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 1, now, 0.015);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.015);
    this.musicGain.gain.setTargetAtTime(this.musicVolume, now, 0.015);
  }

  private applyCleanEnvelope(gainNode: GainNode, t: number, attack: number, peak: number, duration: number) {
    gainNode.gain.setValueAtTime(0.0001, t);
    gainNode.gain.linearRampToValueAtTime(peak, t + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  }

  public playJump() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, t);
    osc.frequency.exponentialRampToValueAtTime(410, t + 0.16);

    this.applyCleanEnvelope(gain, t, 0.008, 0.22, 0.2);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.21);
  }

  public playFootstep(surface: string = 'GRASS') {
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const baseFreq =
      surface === 'WATER'
        ? 230
        : surface === 'BRIDGE'
        ? 135
        : surface === 'ROAD' || surface === 'STONE'
        ? 170
        : surface === 'BEACH'
        ? 100
        : 115;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * (0.95 + Math.random() * 0.1), t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.06);

    this.applyCleanEnvelope(gain, t, 0.005, surface === 'WATER' ? 0.075 : 0.06, 0.065);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.072);
  }

  public playLand() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);

    this.applyCleanEnvelope(gain, t, 0.005, 0.18, 0.12);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  public playSlide() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || !this.noiseBuffer || this.isMuted) return;

    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.exponentialRampToValueAtTime(190, t + 0.22);
    filter.Q.setValueAtTime(1.1, t);

    const gain = this.ctx.createGain();
    this.applyCleanEnvelope(gain, t, 0.015, 0.24, 0.23);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noise.start(t, 0.05, 0.25);
    noise.stop(t + 0.25);
  }

  public playCoin() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Warm golden bell double-tone
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, t); // B5
    osc.frequency.setValueAtTime(1318.51, t + 0.055); // E6

    this.applyCleanEnvelope(gain, t, 0.005, 0.16, 0.18);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.19);
  }

  public playPowerUp() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880]; // A major chime
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = t + idx * 0.055;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      this.applyCleanEnvelope(gain, start, 0.006, 0.18, 0.22);

      osc.connect(gain);
      gain.connect(this.sfxGain);

      osc.start(start);
      osc.stop(start + 0.23);
    });
  }

  public playShieldBreak() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.28);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, t);
    filter.frequency.exponentialRampToValueAtTime(220, t + 0.28);

    this.applyCleanEnvelope(gain, t, 0.006, 0.28, 0.3);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.31);
  }

  public playCrash() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    // Deep earth/stone thud
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.34);

    this.applyCleanEnvelope(gain, t, 0.006, 0.42, 0.36);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.38);

    // Filtered low-end stone crunch (never raw white static!)
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, t);
      filter.frequency.exponentialRampToValueAtTime(95, t + 0.28);

      const nGain = this.ctx.createGain();
      this.applyCleanEnvelope(nGain, t, 0.008, 0.3, 0.28);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(t, 0.05, 0.3);
      noise.stop(t + 0.3);
    }
  }

  public playWallHit() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.19);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(360, t);

    this.applyCleanEnvelope(gain, t, 0.005, 0.3, 0.2);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  public playBeastRoar() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;

    // Warm filtered low growl
    const osc = this.ctx.createOscillator();
    const oscFilter = this.ctx.createBiquadFilter();
    const oscGain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(88, t);
    osc.frequency.linearRampToValueAtTime(122, t + 0.14);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.52);

    oscFilter.type = 'lowpass';
    oscFilter.frequency.setValueAtTime(280, t);
    oscFilter.frequency.exponentialRampToValueAtTime(110, t + 0.52);

    this.applyCleanEnvelope(oscGain, t, 0.02, 0.28, 0.54);

    osc.connect(oscFilter);
    oscFilter.connect(oscGain);
    oscGain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.56);

    // Filtered low breath rumble
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(240, t);
      filter.frequency.exponentialRampToValueAtTime(105, t + 0.48);
      filter.Q.setValueAtTime(1.8, t);

      const nGain = this.ctx.createGain();
      this.applyCleanEnvelope(nGain, t, 0.025, 0.22, 0.48);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(t, 0.04, 0.5);
      noise.stop(t + 0.5);
    }
  }

  public startJungleAmbient() {
    if (this.isMusicRunning) return;
    this.isMusicRunning = true;

    // Gentle pentatonic wooden marimba melody + warm deep conga groove (zero shrill chirps!)
    const marimbaNotes = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];
    let step = 0;

    const scheduleStep = () => {
      if (!this.isMusicRunning) return;

      const isVisible = typeof document === 'undefined' || !document.hidden;
      if (isVisible && this.ctx && this.ctx.state === 'running' && this.musicGain && !this.isMuted) {
        const t = this.ctx.currentTime;

        // Warm soft wooden conga pulse on beats 0 and 4
        if (step % 4 === 0 || step % 8 === 6) {
          const drumOsc = this.ctx.createOscillator();
          const drumGain = this.ctx.createGain();
          const accent = step % 8 === 0;
          drumOsc.type = 'sine';
          drumOsc.frequency.setValueAtTime(accent ? 115 : 88, t);
          drumOsc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
          this.applyCleanEnvelope(drumGain, t, 0.008, accent ? 0.12 : 0.075, 0.14);
          drumOsc.connect(drumGain);
          drumGain.connect(this.musicGain);
          drumOsc.start(t);
          drumOsc.stop(t + 0.15);
        }

        // Soft warm wooden marimba pluck every 2 steps (no harsh high frequencies)
        if (step % 2 === 0) {
          const noteFreq = marimbaNotes[(step / 2) % marimbaNotes.length];
          const mOsc = this.ctx.createOscillator();
          const mGain = this.ctx.createGain();
          mOsc.type = 'sine';
          mOsc.frequency.setValueAtTime(noteFreq, t);
          this.applyCleanEnvelope(mGain, t, 0.012, 0.045, 0.28);
          mOsc.connect(mGain);
          mGain.connect(this.musicGain);
          mOsc.start(t);
          mOsc.stop(t + 0.3);
        }
      }

      step = (step + 1) % 16;
      this.ambientTimer = window.setTimeout(scheduleStep, 320);
    };

    this.ensureContext(true);
    this.ambientTimer = window.setTimeout(scheduleStep, 320);
  }

  public stopJungleAmbient() {
    this.isMusicRunning = false;
    if (this.ambientTimer !== null) {
      clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  public playSwordSlash(comboStep: number = 1, isSpecial: boolean = false) {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const baseFreq = isSpecial ? 980 : 620 + comboStep * 130;
      filter.frequency.setValueAtTime(baseFreq, t);
      filter.frequency.exponentialRampToValueAtTime(220, t + (isSpecial ? 0.34 : 0.18));
      filter.Q.setValueAtTime(1.4, t);

      const nGain = this.ctx.createGain();
      this.applyCleanEnvelope(nGain, t, 0.01, isSpecial ? 0.28 : 0.2, isSpecial ? 0.34 : 0.19);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(t, 0.02, isSpecial ? 0.36 : 0.21);
      noise.stop(t + (isSpecial ? 0.36 : 0.21));
    }

    // Crisp blade metallic shimmer
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isSpecial ? 540 : 410 + comboStep * 55, t);
    osc.frequency.exponentialRampToValueAtTime(175, t + (isSpecial ? 0.26 : 0.14));
    this.applyCleanEnvelope(oGain, t, 0.005, 0.1, isSpecial ? 0.27 : 0.15);
    osc.connect(oGain);
    oGain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + (isSpecial ? 0.28 : 0.16));
  }

  public playEnemyHit(isHeavy: boolean = false) {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(isHeavy ? 175 : 145, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + (isHeavy ? 0.18 : 0.12));

    this.applyCleanEnvelope(gain, t, 0.004, isHeavy ? 0.34 : 0.24, isHeavy ? 0.2 : 0.14);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + (isHeavy ? 0.21 : 0.15));
  }

  public playBlockParry() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    [520, 780].forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.16);
      this.applyCleanEnvelope(gain, t, 0.004, idx === 0 ? 0.18 : 0.12, 0.18);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playVictoryWave() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = t + idx * 0.07;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      this.applyCleanEnvelope(gain, start, 0.008, 0.16, 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }
  public playJetBoost() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    // Rising hydro-jet geyser whoosh
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(340, t);
      filter.frequency.exponentialRampToValueAtTime(1650, t + 0.36);
      filter.Q.setValueAtTime(1.2, t);

      const nGain = this.ctx.createGain();
      this.applyCleanEnvelope(nGain, t, 0.015, 0.28, 0.42);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(t, 0.02, 0.44);
      noise.stop(t + 0.44);
    }

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(680, t + 0.28);
    this.applyCleanEnvelope(gain, t, 0.01, 0.2, 0.32);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.34);
  }

  public playTrainHorn() {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    [196, 246.94].forEach((freq) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(680, t);
      this.applyCleanEnvelope(gain, t, 0.05, 0.08, 0.55);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }
}

export const SoundEffects = new SoundEffectsService();
