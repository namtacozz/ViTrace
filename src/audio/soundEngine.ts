export type SoundName =
  | 'click'
  | 'draw'
  | 'wall'
  | 'glue'
  | 'ice'
  | 'wax'
  | 'trap'
  | 'portal'
  | 'teleport'
  | 'status'
  | 'lock'
  | 'tick'
  | 'win'
  | 'rollOpen'
  | 'error';

const MUTE_STORAGE_KEY = 'vitrace_sound_muted';
const VOLUME_STORAGE_KEY = 'vitrace_sound_volume';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private whooshNoiseBuffer: AudioBuffer | null = null;
  private muted: boolean;
  private volume: number;
  private skipAnimations = false;

  constructor() {
    this.muted = this.readStoredMute();
    this.volume = this.readStoredVolume();
  }

  private readStoredMute(): boolean {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
      }
    } catch {
      // Ignore storage access errors
    }
    return false;
  }

  private readStoredVolume(): number {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = Number(window.localStorage.getItem(VOLUME_STORAGE_KEY));
        if (Number.isFinite(raw) && raw >= 0 && raw <= 1) return raw;
      }
    } catch {
      // Ignore storage access errors
    }
    return 0.85;
  }

  private getMasterInput(ctx: AudioContext): AudioNode {
    if (!this.masterGain || !this.compressor) {
      const gain = ctx.createGain();
      gain.gain.value = this.muted ? 0 : this.volume;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-18, ctx.currentTime);
      comp.knee.setValueAtTime(24, ctx.currentTime);
      comp.ratio.setValueAtTime(8, ctx.currentTime);
      comp.attack.setValueAtTime(0.003, ctx.currentTime);
      comp.release.setValueAtTime(0.15, ctx.currentTime);

      gain.connect(comp);
      comp.connect(ctx.destination);
      this.masterGain = gain;
      this.compressor = comp;
    }
    return this.masterGain;
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(nextVolume: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(nextVolume) ? nextVolume : 0.85));
    this.volume = clamped;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : clamped, this.ctx.currentTime);
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
      }
    } catch {
      // Ignore storage access errors
    }
  }

  public setSkipAnimations(skip: boolean): void {
    this.skipAnimations = skip;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : this.volume, this.ctx.currentTime);
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(MUTE_STORAGE_KEY, String(muted));
      }
    } catch {
      // Ignore storage access errors
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public vibrate(pattern: number | number[] = 12): void {
    if (this.muted || this.skipAnimations) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore vibration errors on unsupported devices
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.12,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.getMasterInput(ctx));

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public play(name: SoundName): void {
    if (this.muted) return;

    try {
      switch (name) {
        case 'click':
          // Soft wooden tap
          this.tone(520, 340, 0.06, 'triangle', 0.1);
          break;

        case 'draw':
          // Cozy pencil/brush stroke
          this.tone(420, 680, 0.09, 'sine', 0.09);
          this.tone(680, 540, 0.07, 'triangle', 0.06, 0.05);
          break;

        case 'wall':
          // Solid dull thud
          this.tone(180, 95, 0.12, 'triangle', 0.14);
          break;

        case 'glue':
          // Squishy low pop
          this.tone(240, 140, 0.1, 'sine', 0.1);
          this.tone(160, 260, 0.09, 'sine', 0.08, 0.07);
          break;

        case 'ice':
          // Crisp crystalline chime
          this.tone(1046, 1318, 0.14, 'sine', 0.08);
          this.tone(1568, 1760, 0.16, 'sine', 0.06, 0.05);
          break;

        case 'wax':
          // Smooth slippery slide
          this.tone(360, 620, 0.14, 'sine', 0.09);
          break;

        case 'trap':
          // Springy boing
          this.tone(280, 620, 0.14, 'sawtooth', 0.06);
          this.tone(480, 220, 0.12, 'triangle', 0.08, 0.08);
          break;

        case 'portal':
          // Shimmering warp
          this.tone(440, 880, 0.18, 'sine', 0.09);
          this.tone(660, 1320, 0.18, 'triangle', 0.06, 0.06);
          break;

        case 'teleport':
          // Quick airy whoosh-chime
          this.tone(580, 1160, 0.14, 'sine', 0.09);
          this.tone(880, 1320, 0.12, 'triangle', 0.06, 0.04);
          break;

        case 'status':
          // Gentle protective/seal aura hum
          this.tone(330, 440, 0.16, 'sine', 0.08);
          this.tone(495, 660, 0.14, 'sine', 0.06, 0.05);
          break;

        case 'lock':
          // Crisp mechanical lock-in + haptic tap
          this.tone(480, 720, 0.07, 'triangle', 0.11);
          this.vibrate(15);
          break;

        case 'tick':
          // Soft urgent countdown tick
          this.tone(760, 680, 0.04, 'sine', 0.07);
          break;

        case 'win':
          // Warm major arpeggio (C5 E5 G5 C6)
          this.tone(523.25, 523.25, 0.14, 'triangle', 0.11, 0);
          this.tone(659.25, 659.25, 0.14, 'triangle', 0.11, 0.09);
          this.tone(783.99, 783.99, 0.16, 'triangle', 0.11, 0.18);
          this.tone(1046.5, 1046.5, 0.34, 'sine', 0.13, 0.27);
          break;

        case 'rollOpen':
          // Ascending mystery box chime
          this.tone(392, 523.25, 0.12, 'sine', 0.1, 0);
          this.tone(587.33, 783.99, 0.14, 'sine', 0.1, 0.1);
          this.tone(987.77, 1174.66, 0.24, 'triangle', 0.11, 0.2);
          break;

        case 'error':
          // Gentle low double-buzz
          this.tone(220, 180, 0.1, 'triangle', 0.11, 0);
          this.tone(180, 150, 0.12, 'triangle', 0.11, 0.1);
          break;
      }
    } catch {
      // Never throw from audio playback
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.05));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public playReelTick(
    speedFactor = 1,
    rarity?: 'common' | 'rare' | 'epic' | 'legendary'
  ): void {
    if (this.muted) return;

    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const speed = Math.max(0, Math.min(1, speedFactor));
      const now = ctx.currentTime;

      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400 + speed * 1400, now);
      filter.Q.setValueAtTime(2.8, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.getMasterInput(ctx));

      noise.start(now);
      noise.stop(now + 0.028);

      // Subtle woody/metallic click transient
      this.tone(720 + speed * 420, 320 + speed * 140, 0.025, 'triangle', 0.048);

      // Rarity tease chime when passing Epic or Legendary cards
      if (rarity === 'epic') {
        this.tone(1174.66, 1318.51, 0.045, 'sine', 0.032);
      } else if (rarity === 'legendary') {
        this.tone(1567.98, 2093, 0.06, 'sine', 0.048);
      }
    } catch {
      // Never throw from audio playback
    }
  }

  public playJackpotCharge(): void {
    if (this.muted) return;

    try {
      this.tone(110, 440, 0.42, 'sine', 0.12, 0);
      this.tone(220, 880, 0.4, 'triangle', 0.08, 0.02);
      this.tone(523.25, 1046.5, 0.36, 'sine', 0.06, 0.06);
      this.vibrate(20);
    } catch {
      // Never throw from audio playback
    }
  }

  public playCaseReveal(rarity: 'common' | 'rare' | 'epic' | 'legendary'): void {
    if (this.muted) return;

    try {
      switch (rarity) {
        case 'common':
          this.tone(440, 523.25, 0.12, 'sine', 0.1, 0);
          this.tone(659.25, 659.25, 0.18, 'triangle', 0.08, 0.06);
          break;

        case 'rare':
          this.tone(587.33, 587.33, 0.14, 'triangle', 0.11, 0);
          this.tone(880, 880, 0.24, 'sine', 0.11, 0.07);
          this.tone(1318.5, 1396.9, 0.28, 'sine', 0.06, 0.12);
          break;

        case 'epic':
          this.tone(146.83, 98, 0.22, 'sine', 0.13, 0);
          this.tone(293.66, 880, 0.24, 'sine', 0.09, 0);
          this.tone(523.25, 523.25, 0.34, 'triangle', 0.11, 0.06);
          this.tone(659.25, 659.25, 0.34, 'triangle', 0.1, 0.09);
          this.tone(783.99, 783.99, 0.38, 'sine', 0.11, 0.12);
          this.tone(1567.98, 1567.98, 0.45, 'sine', 0.08, 0.15);
          this.vibrate(18);
          break;

        case 'legendary':
          this.tone(110, 46, 0.42, 'sine', 0.2, 0);
          this.tone(165, 82, 0.28, 'triangle', 0.12, 0);
          this.tone(523.25, 523.25, 0.24, 'triangle', 0.11, 0.04);
          this.tone(659.25, 659.25, 0.26, 'triangle', 0.11, 0.09);
          this.tone(783.99, 783.99, 0.28, 'triangle', 0.12, 0.14);
          this.tone(987.77, 987.77, 0.3, 'sine', 0.11, 0.19);
          this.tone(1046.5, 1046.5, 0.48, 'sine', 0.13, 0.24);
          this.tone(1318.51, 1318.51, 0.52, 'sine', 0.1, 0.29);
          this.tone(1567.98, 1567.98, 0.58, 'sine', 0.09, 0.34);
          this.tone(2093, 2093, 0.7, 'sine', 0.06, 0.4);
          try {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
              navigator.vibrate([30, 40, 60]);
            }
          } catch {
            // Ignore vibration errors
          }
          break;
      }
    } catch {
      // Never throw from audio playback
    }
  }

  public playCardFlip(
    index: number,
    rarity: 'common' | 'rare' | 'epic' | 'legendary'
  ): void {
    if (this.muted) return;

    try {
      const pitchShift = Math.min(index, 9) * 28;
      this.tone(420 + pitchShift, 640 + pitchShift, 0.07, 'triangle', 0.075);
      if (rarity === 'rare') {
        this.tone(880, 1046.5, 0.12, 'sine', 0.065, 0.03);
      } else if (rarity === 'epic') {
        this.tone(783.99, 1174.66, 0.18, 'triangle', 0.09, 0.03);
        this.tone(1567.98, 1567.98, 0.22, 'sine', 0.06, 0.06);
      } else if (rarity === 'legendary') {
        this.tone(523.25, 1046.5, 0.22, 'triangle', 0.11, 0.02);
        this.tone(1318.51, 2093, 0.32, 'sine', 0.08, 0.06);
        this.vibrate(20);
      }
    } catch {
      // Never throw from audio playback
    }
  }

  public playLegendaryAlert(): void {
    if (this.muted) return;

    try {
      this.tone(523.25, 523.25, 0.12, 'triangle', 0.1, 0);
      this.tone(659.25, 659.25, 0.12, 'triangle', 0.1, 0.08);
      this.tone(783.99, 783.99, 0.14, 'triangle', 0.11, 0.16);
      this.tone(1046.5, 1046.5, 0.3, 'sine', 0.12, 0.24);
      this.tone(1567.98, 2093, 0.32, 'sine', 0.07, 0.3);
      this.vibrate(25);
    } catch {
      // Never throw from audio playback
    }
  }

  private getWhooshNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.whooshNoiseBuffer && this.whooshNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.whooshNoiseBuffer;
    }
    const length = Math.max(1, Math.floor(ctx.sampleRate * 1.0));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.whooshNoiseBuffer = buffer;
    return buffer;
  }

  public playMeteorWhoosh(): void {
    if (this.muted) return;

    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const duration = 0.88;

      // Filtered cosmic air whoosh descending from high to low
      const noise = ctx.createBufferSource();
      noise.buffer = this.getWhooshNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1950, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + duration);
      filter.Q.setValueAtTime(1.8, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.15, now + duration * 0.78);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.getMasterInput(ctx));

      noise.start(now);
      noise.stop(now + duration + 0.03);

      // Descending cosmic harmonic sweep
      this.tone(620, 145, 0.82, 'sine', 0.09, 0);
      this.tone(1180, 290, 0.72, 'triangle', 0.055, 0.04);
      this.tone(1760, 660, 0.48, 'sine', 0.032, 0.08);
    } catch {
      // Never throw from audio playback
    }
  }

  public playFakeoutCrack(): void {
    if (this.muted) return;

    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      // Crystalline shatter crack transient
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2600, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.getMasterInput(ctx));

      noise.start(now);
      noise.stop(now + 0.05);

      // Crisp crystal snap + ascending rarity upgrade chime
      this.tone(2480, 1120, 0.065, 'triangle', 0.09, 0);
      this.tone(880, 1174.66, 0.11, 'sine', 0.095, 0.02);
      this.tone(1318.51, 1567.98, 0.14, 'triangle', 0.09, 0.07);
      this.tone(1760, 2093, 0.2, 'sine', 0.1, 0.12);
      this.tone(2349.32, 2637.02, 0.28, 'sine', 0.075, 0.17);

      this.vibrate([15, 22, 32]);
    } catch {
      // Never throw from audio playback
    }
  }

  public playNewStamp(): void {
    if (this.muted) return;
    try {
      this.tone(360, 190, 0.07, 'triangle', 0.11, 0);
      this.tone(880, 1318.51, 0.14, 'sine', 0.09, 0.045);
      this.tone(1760, 1760, 0.18, 'triangle', 0.07, 0.09);
      this.vibrate(14);
    } catch {
      // Never throw from audio playback
    }
  }

  public playInkRefund(): void {
    if (this.muted) return;
    try {
      this.tone(987.77, 1318.51, 0.09, 'sine', 0.075, 0);
      this.tone(1318.51, 1567.98, 0.12, 'triangle', 0.065, 0.055);
    } catch {
      // Never throw from audio playback
    }
  }

  public playBatchSummary(highestRarity: 'common' | 'rare' | 'epic' | 'legendary'): void {
    if (this.muted) return;
    try {
      const notes =
        highestRarity === 'legendary'
          ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
          : highestRarity === 'epic'
            ? [440, 554.37, 659.25, 880]
            : highestRarity === 'rare'
              ? [392, 493.88, 587.33]
              : [329.63, 392, 523.25];
      notes.forEach((freq, idx) => {
        this.tone(freq, freq, 0.24, idx % 2 === 0 ? 'triangle' : 'sine', 0.065, idx * 0.045);
      });
    } catch {
      // Never throw from audio playback
    }
  }

  public playPenCast(rarity: 'common' | 'rare' | 'epic' | 'legendary'): void {
    if (this.muted) return;

    try {
      if (rarity === 'common') return;
      if (rarity === 'rare') {
        this.tone(587.33, 880, 0.12, 'sine', 0.065, 0);
      } else if (rarity === 'epic') {
        this.tone(440, 880, 0.16, 'triangle', 0.08, 0);
        this.tone(1174.66, 1318.51, 0.18, 'sine', 0.06, 0.06);
      } else if (rarity === 'legendary') {
        this.tone(220, 440, 0.18, 'sine', 0.09, 0);
        this.tone(659.25, 1318.51, 0.24, 'triangle', 0.09, 0.05);
        this.tone(1567.98, 2093, 0.28, 'sine', 0.07, 0.1);
        this.vibrate(18);
      }
    } catch {
      // Never throw from audio playback
    }
  }
}

export const soundEngine = new SoundEngine();
