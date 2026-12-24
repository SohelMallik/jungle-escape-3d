/**
 * Procedural Web Audio API Sound Synthesizer
 * Clean, click-free, limiter-protected synthesis with zero static hiss,
 * zero harsh unfiltered square/saw bursts, and zero tab-focus queue buildup.
 */

import { RemixId, RemixTrackDef } from '../../types/game';

export const REMIX_TRACKS: RemixTrackDef[] = [
  {
    id: 'JUNGLE_BASS',
    name: 'Jungle Bass Remix',
    shortName: 'Jungle Bass',
    bpm: 128,
    vibe: 'Punchy Kick • Tribal Drums • Drop',
    accent: 'from-amber-500 to-emerald-500',
  },
  {
    id: 'SHINOBI_PHONK',
    name: 'Shinobi Drift Phonk',
    shortName: 'Shinobi Phonk',
    bpm: 140,
    vibe: 'Heavy 808 • Cowbell • Fast Hats',
    accent: 'from-rose-500 to-purple-600',
  },
  {
    id: 'TEMPLE_EPIC',
    name: 'Temple War Drums',
    shortName: 'Temple Epic',
    bpm: 116,
    vibe: 'Taiko Drums • Heroic Lead • Deep',
    accent: 'from-orange-500 to-red-600',
  },
  {
    id: 'ISLAND_TROPICAL',
    name: 'Sunstone Tropical Beat',
    shortName: 'Tropical',
    bpm: 118,
    vibe: 'Steel Drum • Shaker • Island Groove',
    accent: 'from-cyan-400 to-emerald-400',
  },
  {
    id: 'NEON_ARCADE',
    name: 'Neon Synth Rush',
    shortName: 'Neon Synth',
    bpm: 136,
    vibe: 'Four-on-Floor • Arpeggio • Energy',
    accent: 'from-sky-400 to-indigo-500',
  },
  {
    id: 'CHILL_AMBIENT',
    name: 'Calm Jungle Breeze',
    shortName: 'Calm Breeze',
    bpm: 94,
    vibe: 'Soft Conga • Warm Marimba • Relaxed',
    accent: 'from-teal-500 to-slate-500',
  },
];

class SoundEffectsService {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isMuted: boolean = false;
  private sfxVolume: number = 0.8;
  private musicVolume: number = 0.65;
  private currentRemix: RemixId = 'JUNGLE_BASS';
  private ambientTimer: number | null = null;
  private isMusicRunning: boolean = false;
  private previewStopTimer: number | null = null;
  private remixStep: number = 0;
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

  public getRemix(): RemixId {
    return this.currentRemix;
  }

  public setRemix(remixId: RemixId, previewIfStopped: boolean = false) {
    const valid = REMIX_TRACKS.some((r) => r.id === remixId);
    this.currentRemix = valid ? remixId : 'JUNGLE_BASS';
    this.remixStep = 0;

    if (this.isMusicRunning) {
      // Restart timer cleanly at new BPM immediately
      if (this.ambientTimer !== null) {
        clearTimeout(this.ambientTimer);
        this.ambientTimer = null;
      }
      this.scheduleNextRemixStep();
    } else if (previewIfStopped && !this.isMuted) {
      this.previewRemix(6500);
    }
  }

  public previewRemix(durationMs: number = 6500) {
    if (this.previewStopTimer !== null) {
      clearTimeout(this.previewStopTimer);
      this.previewStopTimer = null;
    }
    if (!this.isMusicRunning) {
      this.startJungleAmbient();
      this.previewStopTimer = window.setTimeout(() => {
        this.previewStopTimer = null;
        // Stop only if gameplay didn't take ownership (caller restarts music when entering game)
        this.stopJungleAmbient();
      }, durationMs);
    }
  }

  public stopRemixPreview() {
    if (this.previewStopTimer !== null) {
      clearTimeout(this.previewStopTimer);
      this.previewStopTimer = null;
    }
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

  public playCoin(streak: number = 0) {
    this.ensureContext(true);
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain || this.isMuted) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const pitchMult = Math.pow(1.045, Math.min(8, Math.max(0, streak)));

    // Warm golden bell double-tone climbing softly on fast coin streaks
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77 * pitchMult, t); // B5
    osc.frequency.setValueAtTime(1318.51 * pitchMult, t + 0.055); // E6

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

  private triggerKick(t: number, startFreq: number, endFreq: number, vol: number, dur: number) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur * 0.65);
    this.applyCleanEnvelope(gain, t, 0.004, vol, dur);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private triggerClap(t: number, vol: number, freq: number = 1350, dur: number = 0.12) {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.setValueAtTime(1.1, t);
    const gain = this.ctx.createGain();
    this.applyCleanEnvelope(gain, t, 0.005, vol, dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(t, 0.03, dur + 0.02);
    noise.stop(t + dur + 0.02);
  }

  private triggerHat(t: number, vol: number, dur: number = 0.045, freq: number = 5800) {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(freq, t);
    const gain = this.ctx.createGain();
    this.applyCleanEnvelope(gain, t, 0.003, vol, dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(t, 0.08, dur + 0.015);
    noise.stop(t + dur + 0.015);
  }

  private triggerTone(
    t: number,
    freq: number,
    vol: number,
    dur: number,
    type: OscillatorType = 'triangle',
    filterFreq: number = 2200,
    endFreq?: number
  ) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur * 0.85);
    }
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    this.applyCleanEnvelope(gain, t, 0.007, vol, dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private playRemixStep(remixId: RemixId, step: number, t: number) {
    const barStep = step % 16;
    const phrase = Math.floor(step / 16) % 4;

    switch (remixId) {
      case 'JUNGLE_BASS': {
        // 128 BPM high-energy Jungle Bass Remix
        if (barStep === 0 || barStep === 4 || barStep === 8 || barStep === 11 || barStep === 14) {
          this.triggerKick(t, barStep === 0 ? 150 : 132, 42, barStep === 0 ? 0.28 : 0.22, 0.19);
        }
        if (barStep === 4 || barStep === 12) {
          this.triggerClap(t, 0.16, 1300, 0.12);
        }
        if (barStep % 2 === 1) {
          this.triggerHat(t, 0.055, barStep % 4 === 3 ? 0.055 : 0.038, 5200);
        }
        // Tribal tom syncopation
        if (barStep === 3 || barStep === 6 || barStep === 10 || barStep === 15) {
          this.triggerKick(t, barStep === 10 ? 195 : 165, 85, 0.11, 0.11);
        }
        // Punchy sub-bass groove
        const bassRoots = [65.41, 65.41, 77.78, 87.31]; // C2, C2, Eb2, F2
        if (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 10 || barStep === 12) {
          const root = bassRoots[phrase];
          const note = barStep === 10 ? root * 1.5 : root;
          this.triggerTone(t, note, 0.16, 0.2, 'sawtooth', 420);
        }
        // Catchy tribal marimba/synth hook
        const leadNotes = [
          523.25, 0, 392.0, 440.0, 523.25, 0, 659.25, 0,
          587.33, 0, 440.0, 392.0, 523.25, 0, 392.0, 440.0,
        ];
        const lNote = leadNotes[barStep];
        if (lNote > 0) {
          this.triggerTone(t, lNote * (phrase === 3 ? 1.122 : 1), 0.075, 0.16, 'triangle', 2400);
        }
        break;
      }

      case 'SHINOBI_PHONK': {
        // 140 BPM aggressive Drift Phonk Remix (filtered cowbell + booming 808)
        if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14) {
          this.triggerKick(t, 140, 34, 0.3, 0.26);
        }
        if (barStep === 4 || barStep === 12) {
          this.triggerClap(t, 0.18, 1650, 0.13);
        }
        // Fast trap hi-hat groove with 16th roll on bar end
        if (barStep % 2 === 0 || barStep >= 13) {
          this.triggerHat(t, barStep >= 13 ? 0.05 : 0.06, 0.032, 6400);
        }
        // Deep 808 glide bass
        const bass808 = [55.0, 55.0, 49.0, 65.41]; // A1, A1, G1, C2
        if (barStep === 0 || barStep === 8 || barStep === 11) {
          const b = bass808[phrase];
          this.triggerTone(t, b, 0.2, 0.28, 'sine', 280, b * 0.94);
        }
        // Iconic warm dual-tone cowbell melody
        const cowbell = [
          440, 0, 523.25, 0, 440, 0, 392, 0,
          440, 0, 587.33, 523.25, 0, 440, 392, 0,
        ];
        const cb = cowbell[barStep];
        if (cb > 0) {
          this.triggerTone(t, cb, 0.085, 0.13, 'square', 1450);
          this.triggerTone(t, cb * 1.498, 0.055, 0.11, 'triangle', 1650);
        }
        break;
      }

      case 'TEMPLE_EPIC': {
        // 116 BPM cinematic Taiko war-drum remix
        if (barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 12) {
          const accent = barStep === 0 || barStep === 8;
          this.triggerKick(t, accent ? 115 : 148, 38, accent ? 0.29 : 0.19, accent ? 0.3 : 0.18);
        }
        if (barStep === 4 || barStep === 12 || barStep === 14 || barStep === 15) {
          this.triggerClap(t, barStep === 15 ? 0.11 : 0.14, 920, 0.15);
        }
        // Heroic low brass drone pad on beat 1
        if (barStep === 0) {
          const roots = [110, 98, 87.31, 98]; // A2, G2, F2, G2
          const r = roots[phrase];
          this.triggerTone(t, r, 0.1, 0.72, 'sawtooth', 520);
          this.triggerTone(t, r * 1.498, 0.07, 0.68, 'triangle', 760);
        }
        // Heroic pentatonic temple flute/pluck
        const epicLead = [
          440, 0, 0, 523.25, 587.33, 0, 523.25, 0,
          440, 0, 392, 0, 329.63, 0, 392, 440,
        ];
        const eNote = epicLead[barStep];
        if (eNote > 0) {
          this.triggerTone(t, eNote, 0.085, 0.24, 'triangle', 1900);
        }
        break;
      }

      case 'ISLAND_TROPICAL': {
        // 118 BPM sunny Sunstone Island steel-drum remix
        if (barStep === 0 || barStep === 4 || barStep === 8 || barStep === 12) {
          this.triggerKick(t, 128, 46, 0.21, 0.16);
        }
        if (barStep === 4 || barStep === 12) {
          this.triggerClap(t, 0.1, 1550, 0.08);
        }
        // Bouncy island shaker
        if (barStep % 2 === 1) {
          this.triggerHat(t, 0.05, 0.05, 4400);
        }
        // Steel-drum syncopated chord stabs
        const chordRoots = [261.63, 392.0, 440.0, 349.23]; // C, G, Am, F
        if (barStep === 2 || barStep === 6 || barStep === 10 || barStep === 14) {
          const r = chordRoots[phrase];
          this.triggerTone(t, r * 2, 0.06, 0.18, 'sine', 3000);
          this.triggerTone(t, r * 2.5, 0.05, 0.17, 'triangle', 3200);
        }
        // Sunny bouncy bassline
        const tropBass = [130.81, 196.0, 110.0, 174.61];
        if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14) {
          const tb = tropBass[phrase];
          this.triggerTone(t, tb, 0.14, 0.18, 'triangle', 560);
        }
        // Steel-drum melody
        const steelNotes = [523.25, 0, 659.25, 587.33, 0, 523.25, 392.0, 0, 440.0, 0, 523.25, 659.25, 0, 587.33, 523.25, 0];
        const sNote = steelNotes[barStep];
        if (sNote > 0) {
          this.triggerTone(t, sNote, 0.075, 0.17, 'sine', 3400);
        }
        break;
      }

      case 'NEON_ARCADE': {
        // 136 BPM energetic Synthwave Rush
        if (barStep % 4 === 0) {
          this.triggerKick(t, 155, 42, 0.25, 0.17);
        }
        if (barStep === 4 || barStep === 12) {
          this.triggerClap(t, 0.15, 1800, 0.14);
        }
        if (barStep % 4 === 2) {
          this.triggerHat(t, 0.065, 0.075, 6000);
        }
        // Driving 8th-note synth bass
        const synthBass = [82.41, 65.41, 98.0, 73.42]; // E2, C2, G2, D2
        if (barStep % 2 === 0) {
          const sb = synthBass[phrase];
          this.triggerTone(t, sb, 0.13, 0.12, 'sawtooth', 520);
        }
        // Shimmering retro arpeggio
        const arpOffset = [1, 1.25, 1.5, 2.0][barStep % 4];
        const arpBase = synthBass[phrase] * 4;
        this.triggerTone(t, arpBase * arpOffset, 0.055, 0.1, 'triangle', 2800);
        break;
      }

      case 'CHILL_AMBIENT':
      default: {
        // 94 BPM relaxed Jungle Conga & Warm Marimba
        if (barStep === 0 || barStep === 8 || barStep === 12) {
          this.triggerKick(t, barStep === 0 ? 115 : 90, 48, barStep === 0 ? 0.14 : 0.09, 0.16);
        }
        const marimba = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];
        if (barStep % 2 === 0) {
          const mNote = marimba[(barStep / 2) % marimba.length];
          this.triggerTone(t, mNote, 0.065, 0.28, 'sine', 1800);
        }
        if (barStep === 6 || barStep === 14) {
          this.triggerHat(t, 0.025, 0.08, 3600);
        }
        break;
      }
    }
  }

  private scheduleNextRemixStep() {
    if (!this.isMusicRunning) return;
    const track = REMIX_TRACKS.find((r) => r.id === this.currentRemix) || REMIX_TRACKS[0];
    const stepMs = Math.max(85, Math.round((60 / track.bpm / 4) * 1000));

    const isVisible = typeof document === 'undefined' || !document.hidden;
    if (isVisible && this.ctx && this.ctx.state === 'running' && this.musicGain && !this.isMuted) {
      this.playRemixStep(this.currentRemix, this.remixStep, this.ctx.currentTime);
    }

    this.remixStep = (this.remixStep + 1) % 64;
    this.ambientTimer = window.setTimeout(() => this.scheduleNextRemixStep(), stepMs);
  }

  public startJungleAmbient() {
    this.stopRemixPreview();
    if (this.isMusicRunning) return;
    this.isMusicRunning = true;
    this.remixStep = 0;
    this.ensureContext(true);
    this.scheduleNextRemixStep();
  }

  public stopJungleAmbient() {
    this.stopRemixPreview();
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
