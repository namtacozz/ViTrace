export type MusicScene = 'home' | 'match';
export type MusicThemeMode = 'light' | 'dark-obsidian';
export type MusicTrackId = 'home_light' | 'home_dark' | 'in_game_light' | 'in_game_dark';

export const MUSIC_PLAYLISTS: Record<MusicTrackId, readonly string[]> = {
  home_light: ['/music/home_light.mp3', '/music/light_1.mp3'],
  home_dark: ['/music/home_dark.mp3', '/music/dark_1.mp3'],
  in_game_light: ['/music/in_game_light_theme.mp3', '/music/light_1.mp3'],
  in_game_dark: ['/music/in_game_dark_theme.mp3', '/music/dark_1.mp3'],
};

export const MUSIC_TRACK_URLS: Record<MusicTrackId, string> = {
  home_light: MUSIC_PLAYLISTS.home_light[0],
  home_dark: MUSIC_PLAYLISTS.home_dark[0],
  in_game_light: MUSIC_PLAYLISTS.in_game_light[0],
  in_game_dark: MUSIC_PLAYLISTS.in_game_dark[0],
};

export function resolveMusicTrack(scene: MusicScene, theme: MusicThemeMode): MusicTrackId {
  if (scene === 'match') {
    return theme === 'dark-obsidian' ? 'in_game_dark' : 'in_game_light';
  }
  return theme === 'dark-obsidian' ? 'home_dark' : 'home_light';
}

const BGM_MUTE_STORAGE_KEY = 'vitrace_bgm_muted';
const BGM_VOLUME_STORAGE_KEY = 'vitrace_bgm_volume';
const CROSSFADE_MS = 800;
const DUCK_FADE_MS = 260;

interface AudioSlot {
  audio: HTMLAudioElement;
  trackId: MusicTrackId;
  playlistIndex: number;
  onEnded: (() => void) | null;
}

class MusicEngine {
  private activeSlot: AudioSlot | null = null;
  private fadingSlot: AudioSlot | null = null;
  private currentTrackId: MusicTrackId | null = null;
  private masterMuted = false;
  private bgmMuted: boolean;
  private bgmVolume: number;
  private duckFactors = new Map<string, number>();
  private fadeRafId: number | null = null;
  private pendingPlay = false;
  private listenersBound = false;

  constructor() {
    this.bgmMuted = this.readStoredMute();
    this.bgmVolume = this.readStoredVolume();
    this.bindGlobalListeners();
  }

  private readStoredMute(): boolean {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(BGM_MUTE_STORAGE_KEY) === 'true';
      }
    } catch {
      // Ignore storage access errors
    }
    return false;
  }

  private readStoredVolume(): number {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = Number(window.localStorage.getItem(BGM_VOLUME_STORAGE_KEY));
        if (Number.isFinite(raw) && raw >= 0 && raw <= 1) return raw;
      }
    } catch {
      // Ignore storage access errors
    }
    return 0.45;
  }

  private getEffectiveVolume(): number {
    if (this.masterMuted || this.bgmMuted) return 0;
    let factor = 1;
    for (const v of this.duckFactors.values()) {
      if (v < factor) factor = v;
    }
    return Math.max(0, Math.min(1, this.bgmVolume * factor));
  }

  private bindGlobalListeners(): void {
    if (this.listenersBound || typeof window === 'undefined') {
      return;
    }
    this.listenersBound = true;

    const unlock = () => {
      if (!this.pendingPlay || !this.activeSlot) return;
      this.tryPlayActive(240);
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
  }

  private cancelFade(): void {
    if (this.fadeRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
  }

  private disposeSlot(slot: AudioSlot | null): void {
    if (!slot) return;
    if (slot.onEnded) {
      slot.audio.removeEventListener('ended', slot.onEnded);
      slot.onEnded = null;
    }
    slot.audio.pause();
    slot.audio.currentTime = 0;
  }

  private createAudioSlot(trackId: MusicTrackId, playlistIndex = 0): AudioSlot | null {
    if (typeof Audio === 'undefined') return null;
    const playlist = MUSIC_PLAYLISTS[trackId];
    const safeIdx = ((playlistIndex % playlist.length) + playlist.length) % playlist.length;
    const audio = new Audio(playlist[safeIdx]);
    audio.loop = playlist.length <= 1;
    audio.preload = 'auto';
    audio.volume = 0;

    const slot: AudioSlot = {
      audio,
      trackId,
      playlistIndex: safeIdx,
      onEnded: null,
    };

    if (playlist.length > 1) {
      const onEnded = () => {
        if (this.activeSlot !== slot || this.currentTrackId !== trackId) return;
        const nextIdx = (slot.playlistIndex + 1) % playlist.length;
        const nextSlot = this.createAudioSlot(trackId, nextIdx);
        if (!nextSlot) return;

        this.disposeSlot(this.fadingSlot);
        this.fadingSlot = slot;
        this.activeSlot = nextSlot;

        if (this.masterMuted || this.bgmMuted) {
          this.pendingPlay = true;
          this.disposeSlot(this.fadingSlot);
          this.fadingSlot = null;
          return;
        }
        this.tryPlayActive(360);
      };
      slot.onEnded = onEnded;
      audio.addEventListener('ended', onEnded);
    }

    return slot;
  }

  private tryPlayActive(fadeDurationMs: number): void {
    if (!this.activeSlot || this.masterMuted || this.bgmMuted) return;
    const targetAudio = this.activeSlot.audio;
    try {
      const playPromise = targetAudio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            this.pendingPlay = false;
            this.runFade(fadeDurationMs);
          })
          .catch(() => {
            // Browser blocked autoplay until first user gesture
            this.pendingPlay = true;
          });
      } else {
        this.pendingPlay = false;
        this.runFade(fadeDurationMs);
      }
    } catch {
      this.pendingPlay = true;
    }
  }

  private runFade(durationMs: number): void {
    this.cancelFade();
    const targetVol = this.getEffectiveVolume();
    const incoming = this.activeSlot;
    const outgoing = this.fadingSlot;

    if (!incoming && !outgoing) return;

    const isDocHidden = typeof document !== 'undefined' && document.hidden;
    if (typeof window === 'undefined' || durationMs <= 0 || isDocHidden) {
      if (incoming) incoming.audio.volume = targetVol;
      if (outgoing) {
        outgoing.audio.volume = 0;
        this.disposeSlot(outgoing);
        this.fadingSlot = null;
      }
      return;
    }

    const startVolIn = incoming ? incoming.audio.volume : 0;
    const startVolOut = outgoing ? outgoing.audio.volume : 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - startTime) / durationMs));
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      if (incoming) {
        incoming.audio.volume = Math.max(0, Math.min(1, startVolIn + (targetVol - startVolIn) * eased));
      }
      if (outgoing) {
        outgoing.audio.volume = Math.max(0, Math.min(1, startVolOut * (1 - eased)));
      }

      if (t < 1) {
        this.fadeRafId = window.requestAnimationFrame(step);
      } else {
        this.fadeRafId = null;
        if (outgoing) {
          this.disposeSlot(outgoing);
          this.fadingSlot = null;
        }
      }
    };

    this.fadeRafId = window.requestAnimationFrame(step);
  }

  public setContext(scene: MusicScene, theme: MusicThemeMode): void {
    const nextTrack = resolveMusicTrack(scene, theme);
    if (this.currentTrackId === nextTrack && this.activeSlot) {
      return;
    }

    this.currentTrackId = nextTrack;
    if (typeof window === 'undefined') return;

    const nextSlot = this.createAudioSlot(nextTrack, 0);
    if (!nextSlot) return;

    if (this.fadingSlot) {
      this.disposeSlot(this.fadingSlot);
      this.fadingSlot = null;
    }

    if (this.activeSlot) {
      this.fadingSlot = this.activeSlot;
    }
    this.activeSlot = nextSlot;

    if (this.masterMuted || this.bgmMuted) {
      this.pendingPlay = true;
      if (this.fadingSlot) {
        this.disposeSlot(this.fadingSlot);
        this.fadingSlot = null;
      }
      return;
    }

    this.tryPlayActive(CROSSFADE_MS);
  }

  public setDuck(reason: string, factor: number | null): void {
    if (factor === null || factor >= 1) {
      if (!this.duckFactors.has(reason)) return;
      this.duckFactors.delete(reason);
    } else {
      const clamped = Math.max(0.05, Math.min(1, factor));
      if (this.duckFactors.get(reason) === clamped) return;
      this.duckFactors.set(reason, clamped);
    }

    if (this.activeSlot && !this.masterMuted && !this.bgmMuted) {
      this.runFade(DUCK_FADE_MS);
    }
  }

  public setMasterMuted(muted: boolean): void {
    if (this.masterMuted === muted) return;
    this.masterMuted = muted;
    this.syncPlaybackAfterMuteChange();
  }

  public isBgmMuted(): boolean {
    return this.bgmMuted;
  }

  public setBgmMuted(muted: boolean): void {
    this.bgmMuted = muted;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(BGM_MUTE_STORAGE_KEY, String(muted));
      }
    } catch {
      // Ignore storage access errors
    }
    this.syncPlaybackAfterMuteChange();
  }

  public toggleBgmMute(): boolean {
    this.setBgmMuted(!this.bgmMuted);
    return this.bgmMuted;
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public setBgmVolume(nextVolume: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(nextVolume) ? nextVolume : 0.45));
    this.bgmVolume = clamped;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(BGM_VOLUME_STORAGE_KEY, String(clamped));
      }
    } catch {
      // Ignore storage access errors
    }

    if (this.activeSlot && !this.masterMuted && !this.bgmMuted) {
      this.activeSlot.audio.volume = this.getEffectiveVolume();
    }
  }

  private syncPlaybackAfterMuteChange(): void {
    if (!this.activeSlot) return;
    if (this.masterMuted || this.bgmMuted) {
      this.cancelFade();
      this.activeSlot.audio.volume = 0;
      this.activeSlot.audio.pause();
      if (this.fadingSlot) {
        this.disposeSlot(this.fadingSlot);
        this.fadingSlot = null;
      }
    } else {
      this.tryPlayActive(280);
    }
  }
}

export const musicEngine = new MusicEngine();
