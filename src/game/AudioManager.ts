import { VoxelShaderGroup } from '../engine/VoxelConstants';

/**
 * Modern atmospheric Web Audio DSP engine for ASTROVOX.
 * Replaces retro 8-bit oscillators with:
 * - Stereo algorithmic Convolution Reverb (vast cosmic space tail)
 * - Filtered pink/white noise rock crunches & mineral thuds
 * - Physically modeled inharmonic glass/crystal chimes (1.0, 2.76, 5.4 ratios)
 * - Smooth warm low-pass plasma beam hum while holding LMB
 * - Subtle evolving deep-space ambient pad
 * - Deep cinematic sub-bass seismic impacts & black hole implosion
 */
const CRYSTAL_SCALE_HZ = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99];

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous mining beam hum removed for clean, silent idle atmosphere
  private muted = false;
  private volume = 0.4;
  private comboStep = 0;
  private lastPopTime = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.setupBuses(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private setupBuses(ctx: AudioContext): void {
    // Master output + soft limiter/compressor so stacked hits never clip
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.15;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;

    this.dryBus = ctx.createGain();
    this.dryBus.gain.value = 0.85;

    this.wetBus = ctx.createGain();
    this.wetBus.gain.value = 0.34;

    // Algorithmic stereo space reverb impulse response (1.9s velvet tail)
    const convolver = ctx.createConvolver();
    const irLen = Math.floor(ctx.sampleRate * 1.9);
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        const decay = Math.pow(1 - i / irLen, 2.8);
        const white = Math.random() * 2 - 1;
        // Gentle low-pass on reverb tail so it sounds warm, never metallic/harsh
        lp = lp * 0.65 + white * 0.35;
        data[i] = lp * decay;
      }
    }
    convolver.buffer = ir;

    this.dryBus.connect(compressor);
    this.wetBus.connect(convolver);
    convolver.connect(compressor);
    compressor.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Pre-generate 1.5s reusable pink-ish noise buffer for realistic stone/rock/explosion textures
    const nLen = Math.floor(ctx.sampleRate * 1.5);
    this.noiseBuffer = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nd = this.noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < nLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      nd[i] = (b0 + b1 + b2 + white * 0.18) * 1.6;
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  private lastHitTickTime = 0;

  setBeamActive(_active: boolean): void {
    // No-op: continuous hum removed
  }

  /** Subtle tactile crackle when damaging tough voxels before they shatter */
  playHitTick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus) return;
    const now = ctx.currentTime;
    if (now - this.lastHitTickTime < 0.13) return;
    this.lastHitTickTime = now;
    this.playFilteredNoise(ctx, now, 0.032, 'bandpass', 1800, 950, 2.2, 0.045, false);
  }

  private playFilteredNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
    sendWet = true,
  ): void {
    if (!this.noiseBuffer || !this.dryBus || !this.wetBus) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.85 + Math.random() * 0.35;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.dryBus);
    if (sendWet) env.connect(this.wetBus);

    const offset = Math.random() * 0.6;
    src.start(startTime, offset, duration + 0.02);
  }

  /**
   * Material-aware organic voxel shatter:
   * - Stone / Metal: tactile rocky crunch + warm low mineral thud
   * - Crystal / Gem / Ore: glassy inharmonic bell shimmer + ice-crackle into stereo reverb
   * - Magma / Core: deep resonant rumble + warm sizzle
   */
  playVoxelPop(isRare = false, isCore = false, shaderGroup: VoxelShaderGroup = 'stone'): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;
    if (now - this.lastPopTime < 0.042) return;

    if (now - this.lastPopTime > 0.7) {
      this.comboStep = 0;
    } else {
      this.comboStep = (this.comboStep + 1) % CRYSTAL_SCALE_HZ.length;
    }
    this.lastPopTime = now;

    // 1. Tactile stone / debris crunch transient (always grounds the sound physically)
    const crunchFreq =
      shaderGroup === 'metal'
        ? 1800
        : shaderGroup === 'crystal' || shaderGroup === 'gem'
          ? 2800
          : 780 + Math.random() * 320;
    this.playFilteredNoise(
      ctx,
      now,
      0.065,
      'bandpass',
      crunchFreq,
      crunchFreq * 0.45,
      1.6,
      isCore ? 0.24 : 0.16,
      true,
    );

    // 2. Soft low mineral thud (pure filtered sine drop — climbs subtly with chain combo!)
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    const chainPitch = 1 + Math.min(7, this.comboStep) * 0.032;
    const thudBase = (isCore ? 112 : 122 + Math.random() * 22) * chainPitch;
    thud.frequency.setValueAtTime(thudBase, now);
    thud.frequency.exponentialRampToValueAtTime(46, now + 0.075);
    thudGain.gain.setValueAtTime(isCore ? 0.22 : 0.12, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    thud.connect(thudGain);
    thudGain.connect(this.dryBus);
    thud.start(now);
    thud.stop(now + 0.09);

    // 3. Glassy crystalline shimmer for crystals, gems, ores & cores (physical quartz partials!)
    if (
      isRare ||
      isCore ||
      shaderGroup === 'crystal' ||
      shaderGroup === 'gem' ||
      shaderGroup === 'oreRock'
    ) {
      const root = CRYSTAL_SCALE_HZ[this.comboStep] * (isCore ? 1.5 : 1.0);
      const partials = [
        { ratio: 1.0, amp: 0.09, dur: 0.32 },
        { ratio: 2.756, amp: 0.045, dur: 0.18 }, // Real resonant glass/quartz overtone!
      ];
      for (const p of partials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(root * p.ratio, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(p.amp, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0008, now + p.dur);
        osc.connect(g);
        g.connect(this.dryBus);
        g.connect(this.wetBus);
        osc.start(now);
        osc.stop(now + p.dur + 0.02);
      }
    }
  }

  /**
   * Escalating pentatonic harmonic bell + seismic punch when popping a Tectonic Weakpoint.
   */
  playWeakpointHit(chain: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;

    const idx = Math.min(CRYSTAL_SCALE_HZ.length - 1, Math.max(0, chain - 1));
    const root = CRYSTAL_SCALE_HZ[idx] * 1.25;

    // Punchy sub-thump
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    subG.gain.setValueAtTime(0.28, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    sub.connect(subG);
    subG.connect(this.dryBus);
    sub.start(now);
    sub.stop(now + 0.18);

    // Rising crystalline bell fifth
    for (const [ratio, delay, amp] of [
      [1.0, 0, 0.14],
      [1.498, 0.035, 0.11],
      [2.0, 0.07, 0.08],
    ]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(root * ratio, now + delay);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(amp, now + delay + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, now + delay + 0.42);
      osc.connect(g);
      g.connect(this.dryBus);
      g.connect(this.wetBus);
      osc.start(now + delay);
      osc.stop(now + delay + 0.45);
    }
  }

  /**
   * Volatile crystal / magma pocket cavern detonation.
   */
  playVolatileBlast(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;

    this.playFilteredNoise(ctx, now, 0.28, 'lowpass', 1400, 120, 1.2, 0.34, true);

    const boom = ctx.createOscillator();
    const g = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(115, now);
    boom.frequency.exponentialRampToValueAtTime(30, now + 0.32);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    boom.connect(g);
    g.connect(this.dryBus);
    g.connect(this.wetBus);
    boom.start(now);
    boom.stop(now + 0.36);
  }

  /** Deep cinematic seismic punch (pure sub-bass drop + filtered blast debris) */
  playCritBurst(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.26);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    sub.connect(subGain);
    subGain.connect(this.dryBus);
    subGain.connect(this.wetBus);
    sub.start(now);
    sub.stop(now + 0.3);

    this.playFilteredNoise(ctx, now, 0.22, 'lowpass', 1400, 180, 0.9, 0.26, true);
  }

  /** Warm lush cosmic chord + deep rumble when shattering a planetary core */
  playCoreShatter(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;

    // Deep sub impact
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    subG.gain.setValueAtTime(0.38, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    sub.connect(subG);
    subG.connect(this.dryBus);
    subG.connect(this.wetBus);
    sub.start(now);
    sub.stop(now + 0.62);

    this.playFilteredNoise(ctx, now, 0.45, 'lowpass', 900, 140, 0.8, 0.28, true);

    // Warm resonant D-major9 glass swell echoing in stereo reverb
    const chord = [293.66, 369.99, 440.0, 554.37, 659.25];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + 0.04 + i * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.095, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.35);
      osc.connect(g);
      g.connect(this.dryBus!);
      g.connect(this.wetBus!);
      osc.start(t);
      osc.stop(t + 1.4);
    });
  }

  /** Soft glassy UI confirmation chime (replaces retro beep) */
  playUpgrade(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;

    [523.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
      osc.connect(g);
      g.connect(this.dryBus!);
      g.connect(this.wetBus!);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  /** Cinematic gravitational vacuum swell -> silence gap -> relativistic singularity boom */
  playBlackHoleImplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;

    // 1. Filtered low gravitational suction swell (0 -> 1.68s)
    this.playFilteredNoise(ctx, now, 1.68, 'bandpass', 110, 620, 2.4, 0.28, true);

    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.68);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(0.32, now + 0.7);
    subG.gain.linearRampToValueAtTime(0.38, now + 1.6);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 1.72);
    sub.connect(subG);
    subG.connect(this.dryBus);
    subG.connect(this.wetBus);
    sub.start(now);
    sub.stop(now + 1.74);

    // 2. Relativistic singularity snap at t = 1.80s (after brief dramatic 80ms vacuum silence!)
    const snapT = now + 1.8;
    const boom = ctx.createOscillator();
    const boomG = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(140, snapT);
    boom.frequency.exponentialRampToValueAtTime(26, snapT + 0.65);
    boomG.gain.setValueAtTime(0.45, snapT);
    boomG.gain.exponentialRampToValueAtTime(0.001, snapT + 0.72);
    boom.connect(boomG);
    boomG.connect(this.dryBus);
    boomG.connect(this.wetBus);
    boom.start(snapT);
    boom.stop(snapT + 0.75);

    this.playFilteredNoise(ctx, snapT, 0.55, 'lowpass', 1800, 120, 0.7, 0.34, true);

    [220.0, 329.63, 440.0, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = snapT + i * 0.04;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.45);
      osc.connect(g);
      g.connect(this.wetBus!);
      osc.start(t);
      osc.stop(t + 1.5);
    });
  }
}

export const audioManager = new AudioManager();
