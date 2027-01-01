// Procedural Web Audio API synthesizer — zero external audio assets

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(m: boolean) {
    this.muted = m;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.tone(540, 720, 0.06, 'triangle', 0.09);
  }

  buy() {
    this.tone(523, 523, 0.08, 'triangle', 0.12, 0);
    this.tone(659, 659, 0.09, 'triangle', 0.12, 0.06);
    this.tone(784, 1046, 0.18, 'triangle', 0.14, 0.12);
  }

  jump() {
    this.tone(240, 520, 0.13, 'sine', 0.12);
  }

  dive() {
    this.tone(360, 140, 0.14, 'triangle', 0.13);
  }

  bounce() {
    this.tone(220, 760, 0.22, 'sine', 0.16);
    this.tone(330, 880, 0.18, 'triangle', 0.08, 0.03);
  }

  hit() {
    this.tone(170, 55, 0.16, 'sawtooth', 0.16);
  }

  punch() {
    this.tone(280, 75, 0.14, 'square', 0.14);
    this.tone(120, 48, 0.18, 'sawtooth', 0.12, 0.02);
  }

  boom() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Heavy sub-bass thump + crunch
    this.tone(165, 28, 0.42, 'sawtooth', 0.22, 0);
    this.tone(110, 24, 0.48, 'triangle', 0.22, 0);
    // Filtered white-noise blast wave
    const dur = 0.46;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const now = ctx.currentTime;
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  shield() {
    this.tone(420, 840, 0.22, 'sine', 0.11);
    this.tone(630, 1260, 0.24, 'triangle', 0.07, 0.04);
  }

  banana() {
    this.tone(620, 260, 0.16, 'sine', 0.13);
    this.tone(260, 620, 0.12, 'sine', 0.08, 0.11);
  }

  lightning() {
    this.tone(920, 180, 0.19, 'sawtooth', 0.12);
    this.tone(1240, 220, 0.14, 'square', 0.08, 0.03);
  }

  rewind() {
    this.tone(240, 760, 0.14, 'sine', 0.13, 0);
    this.tone(360, 1080, 0.18, 'triangle', 0.11, 0.05);
    this.tone(520, 1320, 0.16, 'sine', 0.09, 0.1);
  }

  countdown(go: boolean) {
    if (go) {
      this.tone(587, 587, 0.09, 'triangle', 0.15, 0);
      this.tone(880, 1046, 0.34, 'triangle', 0.17, 0.07);
    } else {
      this.tone(440, 440, 0.12, 'triangle', 0.12);
    }
  }

  win() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      this.tone(n, n, i === 3 ? 0.42 : 0.12, 'triangle', 0.15, i * 0.09);
    });
  }

  lose() {
    this.tone(330, 262, 0.18, 'sawtooth', 0.09, 0);
    this.tone(262, 165, 0.34, 'sawtooth', 0.09, 0.16);
  }

  wheelTick() {
    this.tone(680, 420, 0.035, 'triangle', 0.06);
  }
}

export const sfx = new SoundEngine();
