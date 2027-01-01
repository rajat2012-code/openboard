import { SoundPackId } from '../types';

export type SoundEvent =
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'promote'
  | 'game-start'
  | 'game-end'
  | 'illegal'
  | 'low-time'
  | 'notify'
  | 'puzzle-good'
  | 'puzzle-bad';

/**
 * Tactile procedural Web Audio sound engine.
 * Crafted to deliver a warm, snappy, authentic wooden chess piece feel
 * (zero external mp3 failures, works offline & everywhere).
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private pack: SoundPackId = 'standard';
  private enabled = true;
  private volume = 0.78;

  configure(opts: { pack?: SoundPackId; enabled?: boolean; volume?: number }) {
    if (opts.pack) this.pack = opts.pack;
    if (typeof opts.enabled === 'boolean') this.enabled = opts.enabled;
    if (typeof opts.volume === 'number') this.volume = Math.max(0, Math.min(1, opts.volume));
  }

  private getCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainMult = 1,
    delay = 0
  ) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    const peak = Math.max(0.001, this.volume * gainMult * 0.28);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  private noiseBurst(duration: number, filterFreq: number, q: number, gainMult = 1, delay = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.volume * gainMult * 0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  private woodThock(strength = 1, delay = 0) {
    // Layered hollow wood knock: crisp transient tap + warm board body thud
    this.noiseBurst(0.032, 1150, 2.0, 0.72 * strength, delay);
    this.noiseBurst(0.048, 420, 1.3, 0.9 * strength, delay);
    this.tone(215, 92, 0.055, 'triangle', 0.85 * strength, delay);
    this.tone(135, 68, 0.068, 'sine', 0.75 * strength, delay + 0.002);
  }

  play(event: SoundEvent) {
    if (!this.enabled || this.volume <= 0.01) return;
    const p = this.pack;
    const pitchScale =
      p === 'marble' ? 1.35 : p === 'metal' ? 1.6 : p === 'minimal' ? 1.1 : p === 'retro' ? 1.2 : 1;
    const oscType: OscillatorType =
      p === 'retro' ? 'square' : p === 'metal' ? 'sine' : p === 'marble' ? 'sine' : 'triangle';

    switch (event) {
      case 'move':
        if (p === 'standard') {
          this.woodThock(1.0);
        } else if (p === 'marble') {
          this.noiseBurst(0.035, 2000, 4.8, 0.75);
          this.tone(560, 240, 0.048, 'sine', 0.58);
        } else if (p === 'metal') {
          this.tone(940, 620, 0.07, 'sine', 0.42);
          this.noiseBurst(0.025, 2900, 6.5, 0.45);
        } else if (p === 'minimal') {
          this.tone(410, 250, 0.038, 'sine', 0.36);
        } else {
          this.tone(320, 175, 0.055, 'square', 0.25);
        }
        break;

      case 'capture':
        if (p === 'standard') {
          // Authentic sharp wooden capture clack
          this.woodThock(1.22, 0);
          this.noiseBurst(0.045, 2100, 1.8, 0.65, 0.008);
          this.tone(340, 110, 0.06, 'triangle', 0.65, 0.004);
        } else {
          this.noiseBurst(0.065, 1450 * pitchScale, 2.0, 0.95);
          this.tone(360 * pitchScale, 110, 0.085, oscType, 0.7);
        }
        break;

      case 'castle':
        if (p === 'standard') {
          this.woodThock(0.95, 0);
          this.woodThock(0.85, 0.13);
        } else {
          this.play('move');
          setTimeout(() => {
            if (this.enabled) {
              this.noiseBurst(0.048, 720 * pitchScale, 2.5, 0.75);
              this.tone(215 * pitchScale, 108, 0.055, oscType, 0.65);
            }
          }, 120);
        }
        break;

      case 'check':
        if (p === 'standard') {
          this.woodThock(1.05, 0);
          this.tone(520, 390, 0.11, 'triangle', 0.45, 0.01);
          this.tone(780, 620, 0.14, 'sine', 0.3, 0.02);
        } else {
          this.tone(520 * pitchScale, 680 * pitchScale, 0.12, oscType, 0.65);
          this.tone(390 * pitchScale, 390 * pitchScale, 0.16, 'sine', 0.45, 0.05);
        }
        break;

      case 'promote':
        this.woodThock(0.9, 0);
        this.tone(440, 554, 0.09, oscType, 0.42, 0.02);
        this.tone(554, 659, 0.09, oscType, 0.45, 0.08);
        this.tone(659, 880, 0.16, oscType, 0.55, 0.14);
        break;

      case 'game-start':
        this.tone(392, 392, 0.11, 'triangle', 0.42, 0);
        this.tone(523.25, 523.25, 0.18, 'triangle', 0.48, 0.09);
        break;

      case 'game-end':
        this.tone(523.25, 523.25, 0.14, 'triangle', 0.46, 0);
        this.tone(659.25, 659.25, 0.16, 'triangle', 0.48, 0.09);
        this.tone(783.99, 783.99, 0.32, 'triangle', 0.52, 0.18);
        break;

      case 'illegal':
        this.tone(175, 115, 0.09, 'sawtooth', 0.24);
        break;

      case 'low-time':
        this.tone(880, 720, 0.055, 'sine', 0.38);
        break;

      case 'notify':
        this.tone(660, 880, 0.09, 'sine', 0.32);
        break;

      case 'puzzle-good':
        this.tone(523.25, 523.25, 0.085, 'triangle', 0.45, 0);
        this.tone(659.25, 659.25, 0.1, 'triangle', 0.46, 0.065);
        this.tone(783.99, 783.99, 0.22, 'triangle', 0.55, 0.13);
        break;

      case 'puzzle-bad':
        this.tone(240, 190, 0.11, 'sawtooth', 0.25, 0);
        this.tone(190, 138, 0.17, 'sawtooth', 0.23, 0.09);
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
