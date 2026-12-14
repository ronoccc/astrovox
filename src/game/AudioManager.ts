/**
 * Zero-dependency Web Audio procedural synthesizer for ASTROVOX.
 * Produces ascending pentatonic crystalline pops on voxel breaks,
 * seismic sub-bass bursts, harmonic core-crack fanfares, and UI chimes.
 */
const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export class AudioManager {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.35;
  private comboStep = 0;
  private lastPopTime = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  playVoxelPop(isRare = false, isCore = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastPopTime < 0.032) return; // Rate-limit during huge AoE blasts

    if (now - this.lastPopTime > 0.6) {
      this.comboStep = 0;
    } else {
      this.comboStep = (this.comboStep + 1) % PENTATONIC_HZ.length;
    }
    this.lastPopTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const baseFreq = PENTATONIC_HZ[this.comboStep] * (isCore ? 1.5 : isRare ? 1.25 : 1.0);
    osc.type = isCore ? 'triangle' : isRare ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.06);

    const amp = this.volume * (isCore ? 0.24 : isRare ? 0.18 : 0.12);
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isRare ? 0.16 : 0.09));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playCritBurst(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);

    gain.gain.setValueAtTime(this.volume * 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playCoreShatter(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(this.volume * 0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.78);
    });
  }

  playUpgrade(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [440, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.05;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(this.volume * 0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /** Deep gravitational implosion hum followed by a crisp relativistic singularity snap */
  playBlackHoleImplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Descending sub-bass gravitational pull (0 -> 1.8s)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(118, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 1.75);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(this.volume * 0.32, now + 0.45);
    subGain.gain.linearRampToValueAtTime(this.volume * 0.38, now + 1.68);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.85);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 1.88);

    // 2. Rising orbital tension whine (0 -> 1.78s)
    const rise = ctx.createOscillator();
    const riseGain = ctx.createGain();
    rise.type = 'sine';
    rise.frequency.setValueAtTime(190, now);
    rise.frequency.exponentialRampToValueAtTime(920, now + 1.76);
    riseGain.gain.setValueAtTime(0.001, now);
    riseGain.gain.linearRampToValueAtTime(this.volume * 0.14, now + 1.5);
    riseGain.gain.exponentialRampToValueAtTime(0.001, now + 1.82);
    rise.connect(riseGain);
    riseGain.connect(ctx.destination);
    rise.start(now);
    rise.stop(now + 1.84);

    // 3. Relativistic singularity snap + shimmer chord at t = 1.80s
    const snapT = now + 1.8;
    const snapChord = [130.81, 261.63, 392.0, 523.25, 783.99];
    snapChord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, snapT);
      if (idx === 0) {
        osc.frequency.exponentialRampToValueAtTime(48, snapT + 0.35);
      }
      gain.gain.setValueAtTime(this.volume * (idx === 0 ? 0.34 : 0.14), snapT);
      gain.gain.exponentialRampToValueAtTime(0.001, snapT + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(snapT);
      osc.stop(snapT + 0.75);
    });
  }
}

export const audioManager = new AudioManager();
