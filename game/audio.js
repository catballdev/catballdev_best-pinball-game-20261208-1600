// Neon Night Market — Pure WebAudio synthesized sound effects (zero external audio files).

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
  }

  unlock() {
    if (this.muted) return;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freqStart, freqEnd, duration, type = 'triangle', gainPeak = 0.14, delay = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.015);
    } catch {
      // Ignore audio scheduling errors in restricted headless environments.
    }
  }

  playQueue(events) {
    if (this.muted || !events || events.length === 0) return;
    for (const ev of events) {
      switch (ev.type) {
        case 'bumper': {
          const base = 520 + (ev.id ?? 0) * 110;
          this.playTone(base, base * 1.65, 0.09, 'sine', 0.16);
          this.playTone(base * 2, base * 1.2, 0.06, 'triangle', 0.08, 0.01);
          break;
        }
        case 'flipper': {
          this.playTone(170, 72, 0.055, 'square', 0.09);
          this.playTone(320, 140, 0.035, 'triangle', 0.07);
          break;
        }
        case 'slingshot': {
          this.playTone(360, 560, 0.06, 'sawtooth', 0.08);
          break;
        }
        case 'ramp': {
          const notes = [440, 554.37, 659.25, 880, 1108.73];
          notes.forEach((f, idx) => {
            this.playTone(f, f * 1.03, 0.11, 'triangle', 0.12, idx * 0.055);
          });
          break;
        }
        case 'target': {
          const pitch = 660 + (ev.litCount ?? 1) * 95;
          this.playTone(pitch, pitch * 1.18, 0.14, 'sine', 0.13);
          this.playTone(pitch * 1.5, pitch * 1.5, 0.1, 'triangle', 0.06, 0.02);
          break;
        }
        case 'rollover': {
          const f = 587.33 + (ev.id ?? 0) * 85;
          this.playTone(f, f * 1.12, 0.08, 'sine', 0.1);
          break;
        }
        case 'skillshot': {
          [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
            this.playTone(f, f, 0.15, 'triangle', 0.14, idx * 0.06);
          });
          break;
        }
        case 'multiball': {
          const fanfare = [392.0, 523.25, 659.25, 783.99, 1046.5];
          fanfare.forEach((f, idx) => {
            this.playTone(f, f * 1.01, 0.22, 'sawtooth', 0.11, idx * 0.08);
            this.playTone(f * 0.5, f * 0.5, 0.22, 'triangle', 0.1, idx * 0.08);
          });
          break;
        }
        case 'jackpot': {
          const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
          chord.forEach((f, idx) => {
            this.playTone(f, f * 1.04, 0.24, 'triangle', 0.14, idx * 0.055);
          });
          break;
        }
        case 'drain': {
          this.playTone(320, 110, 0.34, 'sawtooth', 0.12);
          this.playTone(210, 75, 0.38, 'triangle', 0.1, 0.08);
          break;
        }
        case 'nudge': {
          this.playTone(115, 58, 0.08, 'triangle', 0.12);
          break;
        }
        case 'tilt': {
          this.playTone(135, 92, 0.42, 'sawtooth', 0.16);
          this.playTone(128, 86, 0.45, 'square', 0.1, 0.06);
          break;
        }
        case 'launch': {
          const s = ev.strength ?? 0.6;
          this.playTone(160, 260 + s * 340, 0.14, 'triangle', 0.12);
          break;
        }
        default:
          break;
      }
    }
  }
}
