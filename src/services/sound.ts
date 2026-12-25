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

class SoundEngine {
  private ctx: AudioContext | null = null;
  private pack: SoundPackId = 'standard';
  private enabled = true;
  private volume = 0.7;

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
    const peak = Math.max(0.001, this.volume * gainMult * 0.25);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noiseBurst(duration: number, filterFreq: number, q: number, gainMult = 1, delay = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.volume * gainMult * 0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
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
          this.noiseBurst(0.055, 650, 2.2, 0.9);
          this.tone(175, 95, 0.06, 'triangle', 0.85);
        } else if (p === 'marble') {
          this.noiseBurst(0.04, 1800, 4.5, 0.65);
          this.tone(540, 240, 0.05, 'sine', 0.55);
        } else if (p === 'metal') {
          this.tone(920, 620, 0.07, 'sine', 0.4);
          this.noiseBurst(0.03, 2800, 6, 0.45);
        } else if (p === 'minimal') {
          this.tone(420, 260, 0.04, 'sine', 0.35);
        } else {
          this.tone(320, 180, 0.06, 'square', 0.25);
        }
        break;

      case 'capture':
        if (p === 'standard') {
          this.noiseBurst(0.08, 950, 1.4, 1.25);
          this.tone(240, 75, 0.09, 'triangle', 1.1);
          this.noiseBurst(0.04, 1600, 2.5, 0.6, 0.015);
        } else {
          this.noiseBurst(0.065, 1400 * pitchScale, 2.0, 0.9);
          this.tone(340 * pitchScale, 110, 0.09, oscType, 0.65);
        }
        break;

      case 'castle':
        this.play('move');
        setTimeout(() => {
          if (this.enabled) {
            this.noiseBurst(0.05, 720 * pitchScale, 2.5, 0.75);
            this.tone(210 * pitchScale, 110, 0.06, oscType, 0.65);
          }
        }, 110);
        break;

      case 'check':
        this.tone(520 * pitchScale, 680 * pitchScale, 0.12, p === 'retro' ? 'square' : 'triangle', 0.65);
        this.tone(390 * pitchScale, 390 * pitchScale, 0.16, 'sine', 0.45, 0.05);
        break;

      case 'promote':
        this.tone(440, 554, 0.09, oscType, 0.45, 0);
        this.tone(554, 659, 0.09, oscType, 0.45, 0.06);
        this.tone(659, 880, 0.15, oscType, 0.55, 0.12);
        break;

      case 'game-start':
        this.tone(392, 392, 0.12, oscType, 0.45, 0);
        this.tone(523.25, 523.25, 0.18, oscType, 0.5, 0.09);
        break;

      case 'game-end':
        this.tone(523.25, 523.25, 0.16, 'triangle', 0.5, 0);
        this.tone(659.25, 659.25, 0.18, 'triangle', 0.5, 0.1);
        this.tone(783.99, 783.99, 0.3, 'triangle', 0.55, 0.2);
        break;

      case 'illegal':
        this.tone(180, 120, 0.1, 'sawtooth', 0.28);
        break;

      case 'low-time':
        this.tone(880, 720, 0.06, 'sine', 0.42);
        break;

      case 'notify':
        this.tone(660, 880, 0.1, 'sine', 0.35);
        break;

      case 'puzzle-good':
        this.tone(523.25, 523.25, 0.09, 'triangle', 0.45, 0);
        this.tone(659.25, 659.25, 0.11, 'triangle', 0.45, 0.07);
        this.tone(783.99, 783.99, 0.2, 'triangle', 0.5, 0.14);
        break;

      case 'puzzle-bad':
        this.tone(240, 190, 0.12, 'sawtooth', 0.28, 0);
        this.tone(190, 140, 0.18, 'sawtooth', 0.25, 0.1);
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
