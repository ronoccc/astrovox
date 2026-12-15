import { MaterialId, VoxelShaderGroup } from '../engine/VoxelConstants';

/**
 * Modern atmospheric Web Audio DSP engine for ASTROVOX.
 * All material voices share one D-Major Pentatonic harmonic palette across 3 octaves
 * so rapid sweeping and mixed AoE breaks always harmonize musically:
 * - Stone: subtle low-register muted marimba/woodblock + rocky crunch
 * - Metal: mid-register metallic bell clink (1.0 + 2.41 steel partial)
 * - Magma: warm low-mid resonant fifth hum + sizzle
 * - Ore-in-Rock: warm mid-register kalimba/vibraphone pluck
 * - Crystal: high-register glassy quartz shimmer (1.0 + 2.756 partial)
 * - Gem / Relic: sparkling two-note grace-note arpeggio
 * - Celestial Core: rich climbing harmonic triad swell
 */
// 10-note ascending D Major Pentatonic run (2 full octaves: D4 -> B5)
// Used for escalating weakpoint chains & special moments
const ASCENDING_PENTATONIC_HZ = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0,  // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0,  // A5
  987.77, // B5
];
// Evolving 4-chord warm ambient progression in D Major (Dmaj9 -> Bm7 -> Gmaj7 -> A6/sus)
// Keeps sustained mining musical and ever-changing instead of a repetitive up/down scale
const AMBIENT_CHORDS_HZ: number[][] = [
  [293.66, 369.99, 440.0, 587.33, 659.25], // Dmaj9: D4, F#4, A4, D5, E5
  [246.94, 293.66, 369.99, 440.0, 587.33], // Bm7:   B3, D4, F#4, A4, D5
  [196.0, 246.94, 293.66, 369.99, 493.88], // Gmaj7: G3, B3, D4, F#4, B4
  [220.0, 293.66, 329.63, 369.99, 440.0],  // A6sus: A3, D4, E4, F#4, A4
];
const CRYSTAL_SCALE_HZ = ASCENDING_PENTATONIC_HZ;

export interface VoxelPopOptions {
  /** True when triggered by the sustained hold-drag mining beam loop */
  isContinuous?: boolean;
  /** True when triggered by an active click/tap crit strike */
  isCrit?: boolean;
  /** Number of voxels broken in this strike */
  brokenCount?: number;
  /** Dominant non-rare material group in an AoE strike, used between rare shimmer accents */
  baseGroup?: VoxelShaderGroup;
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous mining beam hum removed for clean, silent idle atmosphere
  private muted = false;
  private volume = 0.4;
  private chordIndex = 0;
  private chordNoteIndex = 0;
  private notesInChord = 0;
  private nextMelodicInterval = 0.175;
  private lastPopTime = 0;
  private lastMelodicTime = 0;
  private lastRareChimeTime = 0;
  private lastCoreShatterTime = 0;
  private lastUpgradeTime = 0;
  private lastBlackHoleTime = 0;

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

    // Gentle low-pass before reverb so stacked hits stay warm and velvety, never metallic
    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 2600;
    wetFilter.Q.value = 0.7;

    this.dryBus.connect(compressor);
    this.wetBus.connect(wetFilter);
    wetFilter.connect(convolver);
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
      nd[i] = (b0 + b1 + b2 + white * 0.18) * 1.15;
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

  private playTone(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    peakGain: number,
    type: OscillatorType = 'sine',
    sendWet = true,
    attack = 0.005,
  ): void {
    if (!this.dryBus || !this.wetBus) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.0008, startTime);
    g.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);
    osc.connect(g);
    g.connect(this.dryBus);
    if (sendWet) g.connect(this.wetBus);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  /** Clamp high bell partials below a comfortable ceiling so rapid chimes never turn shrill */
  private capPartial(root: number, ratio: number, maxHz = 2100): number {
    const candidate = root * ratio;
    if (candidate <= maxHz) return candidate;
    if (root * 2.0 <= maxHz) return root * 2.0;
    return root * 1.498;
  }

  /**
   * Material-aware harmonic voxel shatter:
   * - Single clicks / first hits after a pause play a crisp, full tactile pop + chime.
   * - Sustained fast hold-mining separates into a soft low-passed granular pebble rhythm (~92ms)
   *   and a clean mid-register pendulum arpeggiator groove (~165ms) with throttled rare accents
   *   so high tick rates stay warm and musical instead of grating.
   */
  playVoxelPop(
    isRare = false,
    isCore = false,
    shaderGroup: VoxelShaderGroup = 'stone',
    _materialId?: MaterialId,
    options?: VoxelPopOptions,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;

    const isContinuous = Boolean(options?.isContinuous);
    const isCrit = Boolean(options?.isCrit);
    const sinceLastPop = now - this.lastPopTime;
    const isRapidContinuous = isContinuous && sinceLastPop < 0.28;

    // 1. Tactile rhythm gate: immediate on fresh clicks/breaks, capped below roughness zone (~10.8 Hz) when holding
    const minPopInterval = isRapidContinuous ? 0.092 : 0.055;
    if (sinceLastPop < minPopInterval) return;
    this.lastPopTime = now;

    // 2. Tactile debris transient & low sub-tap
    if (isRapidContinuous) {
      // Soft low-passed granular pebble texture (dry-only so 1.9s reverb never turns muddy)
      const granCutoff =
        shaderGroup === 'crystal' || shaderGroup === 'gem'
          ? 1150
          : shaderGroup === 'metal'
            ? 900
            : shaderGroup === 'magma'
              ? 460
              : 540 + Math.random() * 140;
      this.playFilteredNoise(
        ctx,
        now,
        0.048,
        'lowpass',
        granCutoff,
        granCutoff * 0.45,
        0.9,
        isCore ? 0.09 : 0.055,
        false,
      );

      // Gentle woody sub-tap to keep tactile feedback grounded between melodic notes
      const tap = ctx.createOscillator();
      const tapGain = ctx.createGain();
      tap.type = 'sine';
      const tapBase = 96 + Math.random() * 18;
      tap.frequency.setValueAtTime(tapBase, now);
      tap.frequency.exponentialRampToValueAtTime(48, now + 0.048);
      tapGain.gain.setValueAtTime(0.001, now);
      tapGain.gain.linearRampToValueAtTime(isCore ? 0.095 : 0.052, now + 0.006);
      tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.054);
      tap.connect(tapGain);
      tapGain.connect(this.dryBus);
      tap.start(now);
      tap.stop(now + 0.06);
    } else {
      // Crisp, full physical transient for deliberate clicks, crits, or the first break after a pause
      const crunchFreq =
        shaderGroup === 'metal'
          ? 1500
          : shaderGroup === 'crystal' || shaderGroup === 'gem'
            ? 1950
            : shaderGroup === 'magma'
              ? 620
              : 780 + Math.random() * 220;
      this.playFilteredNoise(
        ctx,
        now,
        0.058,
        'bandpass',
        crunchFreq,
        crunchFreq * 0.45,
        1.4,
        isCore ? 0.19 : 0.12,
        true,
      );

      const thud = ctx.createOscillator();
      const thudGain = ctx.createGain();
      thud.type = 'sine';
      const chainPitch = 1 + this.chordNoteIndex * 0.022;
      const thudBase = (isCore ? 108 : 114 + Math.random() * 14) * chainPitch;
      thud.frequency.setValueAtTime(thudBase, now);
      thud.frequency.exponentialRampToValueAtTime(46, now + 0.072);
      thudGain.gain.setValueAtTime(isCore ? 0.18 : 0.095, now);
      thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      thud.connect(thudGain);
      thudGain.connect(this.dryBus);
      thud.start(now);
      thud.stop(now + 0.088);
    }

    // 3. Generative melodic gate: humanized stride + occasional breathing rests during continuous stone mining
    const sinceLastMelodic = now - this.lastMelodicTime;
    const shouldPlayMelody =
      !isRapidContinuous || isCore || isCrit || sinceLastMelodic >= this.nextMelodicInterval;
    if (!shouldPlayMelody) return;

    this.lastMelodicTime = now;
    // Slight rhythmic humanization (155–220ms) so continuous mining never sounds robotic
    this.nextMelodicInterval = 0.155 + Math.random() * 0.065;

    // Occasional gentle breathing rest (~20%) on routine stone/metal continuous beats
    const isBrightGroup =
      shaderGroup === 'gem' || shaderGroup === 'crystal' || shaderGroup === 'oreRock' || isRare;
    if (isRapidContinuous && !isCore && !isCrit && !isBrightGroup && Math.random() < 0.2) {
      return;
    }

    // Evolve through the 4-chord ambient progression every 5–8 melodic notes
    if (sinceLastMelodic > 1.2) {
      this.chordIndex = (this.chordIndex + 1) % AMBIENT_CHORDS_HZ.length;
      this.chordNoteIndex = Math.floor(Math.random() * 3);
      this.notesInChord = 0;
    } else {
      this.notesInChord++;
      if (this.notesInChord >= 6 + (this.chordIndex % 3)) {
        this.chordIndex = (this.chordIndex + 1) % AMBIENT_CHORDS_HZ.length;
        this.notesInChord = 0;
      }
      const chord = AMBIENT_CHORDS_HZ[this.chordIndex];
      // Weighted musical walk: mostly ±1/±2 steps within the chord, never repeating the exact same note
      const candidates: number[] = [];
      for (let i = 0; i < chord.length; i++) {
        if (i === this.chordNoteIndex) continue;
        const dist = Math.abs(i - this.chordNoteIndex);
        const weight = dist === 1 ? 4 : dist === 2 ? 3 : 1;
        for (let w = 0; w < weight; w++) candidates.push(i);
      }
      this.chordNoteIndex = candidates[Math.floor(Math.random() * candidates.length)];
    }

    const baseNote = AMBIENT_CHORDS_HZ[this.chordIndex][this.chordNoteIndex];

    // Throttle bright rare-material accents during continuous AoE digging so stone veins stay warm
    let activeGroup: VoxelShaderGroup = shaderGroup;
    let allowRareAccent = isBrightGroup;
    if (isRapidContinuous && isBrightGroup && !isCore && !isCrit) {
      if (now - this.lastRareChimeTime < 0.26) {
        activeGroup = options?.baseGroup ?? 'stone';
        allowRareAccent = false;
      } else {
        this.lastRareChimeTime = now;
      }
    } else if (isBrightGroup) {
      this.lastRareChimeTime = now;
    }

    const attack = isRapidContinuous ? 0.011 : 0.005;
    const durScale = isRapidContinuous ? 0.62 : 1.0;
    const velocityJitter = 0.84 + Math.random() * 0.24;
    const gainScale = (isRapidContinuous ? 0.78 : 1.0) * velocityJitter;

    // 4. Material-specific musical voice in a warm, fatigue-free register
    if (isCore) {
      // Celestial Core: rich harmonic triad swell
      this.playTone(ctx, now, baseNote, 0.36 * durScale, 0.1 * gainScale, 'sine', true, 0.01);
      this.playTone(ctx, now + 0.022, baseNote * 1.498, 0.32 * durScale, 0.075 * gainScale, 'sine', true, 0.01);
      this.playTone(
        ctx,
        now + 0.044,
        this.capPartial(baseNote, 2.0, 1800),
        0.28 * durScale,
        0.052 * gainScale,
        'sine',
        true,
        0.01,
      );
    } else if (activeGroup === 'gem') {
      // Gems & Ancient Relics: warm sparkling grace arpeggio (gentle octave, capped overtone)
      const root = isRapidContinuous ? baseNote : baseNote * 1.25;
      this.playTone(ctx, now, root, 0.26 * durScale, 0.075 * gainScale, 'sine', true, attack);
      if (!isRapidContinuous || isCrit) {
        this.playTone(
          ctx,
          now,
          this.capPartial(root, 2.756, 2000),
          0.12 * durScale,
          0.022 * gainScale,
          'sine',
          false,
          attack,
        );
      }
      this.playTone(
        ctx,
        now + 0.048,
        root * 1.498,
        0.28 * durScale,
        0.062 * gainScale,
        'sine',
        true,
        attack,
      );
    } else if (activeGroup === 'crystal') {
      // Crystals & Cryo-Ice: glassy quartz chime kept in a smooth mid-upper register
      const root = isRapidContinuous ? baseNote : baseNote * 1.25;
      this.playTone(ctx, now, root, 0.28 * durScale, 0.074 * gainScale, 'sine', true, attack);
      this.playTone(
        ctx,
        now,
        this.capPartial(root, 2.756, 2050),
        0.13 * durScale,
        (isRapidContinuous ? 0.016 : 0.028) * gainScale,
        'sine',
        !isRapidContinuous,
        attack,
      );
    } else if (activeGroup === 'oreRock' || allowRareAccent) {
      // Ore-in-Rock (Titanium, Gold, Diamond): warm kalimba/vibraphone pluck
      this.playTone(ctx, now, baseNote, 0.22 * durScale, 0.082 * gainScale, 'triangle', true, attack);
      if (!isRapidContinuous) {
        this.playTone(
          ctx,
          now,
          this.capPartial(baseNote, 2.0, 1800),
          0.13,
          0.032,
          'sine',
          true,
          attack,
        );
      }
    } else if (activeGroup === 'metal') {
      // Metal / Dyson Alloy: warm mid-register metallic tap with soft capped partial
      const root = baseNote * 0.75;
      this.playTone(ctx, now, root, 0.15 * durScale, 0.068 * gainScale, 'triangle', !isRapidContinuous, attack);
      this.playTone(
        ctx,
        now,
        this.capPartial(root, 2.41, 1750),
        0.09 * durScale,
        (isRapidContinuous ? 0.014 : 0.026) * gainScale,
        'sine',
        false,
        attack,
      );
    } else if (activeGroup === 'magma') {
      // Magma / Ember Iron / Solar Plasma: warm low-mid fifth hum
      const root = baseNote * 0.5;
      this.playTone(ctx, now, root, 0.19 * durScale, 0.078 * gainScale, 'triangle', !isRapidContinuous, 0.01);
      this.playTone(ctx, now, root * 1.498, 0.15 * durScale, 0.038 * gainScale, 'sine', false, 0.012);
    } else {
      // Stone / Regolith / Basalt: warm woody marimba pulse (dry so rapid mining stays clean)
      const root = baseNote * 0.5;
      this.playTone(ctx, now, root, 0.095, 0.056 * gainScale, 'sine', false, isRapidContinuous ? 0.008 : 0.004);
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
  playCoreShatter(quiet = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;
    const minInterval = quiet ? 5.0 : 1.0;
    if (now - this.lastCoreShatterTime < minInterval) return;
    this.lastCoreShatterTime = now;

    const gainScale = quiet ? 0.3 : 1.0;

    // Deep sub impact
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    subG.gain.setValueAtTime(0.38 * gainScale, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    sub.connect(subG);
    subG.connect(this.dryBus);
    if (!quiet) subG.connect(this.wetBus);
    sub.start(now);
    sub.stop(now + 0.62);

    this.playFilteredNoise(ctx, now, 0.4, 'lowpass', quiet ? 520 : 900, 140, 0.8, 0.28 * gainScale, !quiet);

    // Skip the big bright chord fanfare during quiet/auto repeat clears
    if (quiet) return;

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
    if (now - this.lastUpgradeTime < 0.14) return;
    this.lastUpgradeTime = now;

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
  playBlackHoleImplosion(quiet = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;
    const minInterval = quiet ? 6.0 : 1.5;
    if (now - this.lastBlackHoleTime < minInterval) return;
    this.lastBlackHoleTime = now;

    const gainScale = quiet ? 0.28 : 1.0;

    // 1. Filtered low gravitational suction swell (0 -> 1.68s)
    this.playFilteredNoise(ctx, now, 1.68, 'bandpass', 110, quiet ? 420 : 620, 2.4, 0.28 * gainScale, !quiet);

    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(98, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.68);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(0.32 * gainScale, now + 0.7);
    subG.gain.linearRampToValueAtTime(0.38 * gainScale, now + 1.6);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 1.72);
    sub.connect(subG);
    subG.connect(this.dryBus);
    if (!quiet) subG.connect(this.wetBus);
    sub.start(now);
    sub.stop(now + 1.74);

    // 2. Relativistic singularity snap at t = 1.80s (after brief dramatic 80ms vacuum silence!)
    const snapT = now + 1.8;
    const boom = ctx.createOscillator();
    const boomG = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(140, snapT);
    boom.frequency.exponentialRampToValueAtTime(26, snapT + 0.65);
    boomG.gain.setValueAtTime(0.45 * gainScale, snapT);
    boomG.gain.exponentialRampToValueAtTime(0.001, snapT + 0.72);
    boom.connect(boomG);
    boomG.connect(this.dryBus);
    if (!quiet) boomG.connect(this.wetBus);
    boom.start(snapT);
    boom.stop(snapT + 0.75);

    this.playFilteredNoise(ctx, snapT, 0.55, 'lowpass', quiet ? 900 : 1800, 120, 0.7, 0.34 * gainScale, !quiet);

    if (quiet) return;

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
