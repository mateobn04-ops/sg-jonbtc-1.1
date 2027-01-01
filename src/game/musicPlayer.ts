export interface SelectedMusicTrack {
  id: string;
  source: 'theme' | 'spotify' | 'catalog';
  spotifyType?: 'track' | 'album' | 'playlist' | 'episode';
  spotifyId?: string;
  title: string;
  artist: string;
  album?: string;
  coverUrl?: string;
  previewUrl?: string;
  fullVideoId?: string;
  fullVideoIds?: string[];
  spotifyUrl?: string;
  embedUrl?: string;
  durationMs?: number;
}

export const DEFAULT_THEME_TRACK: SelectedMusicTrack = {
  id: 'stumble_jonbtc_theme',
  source: 'theme',
  title: 'Stumble Jonbtc Theme',
  artist: 'Tema oficial del menú',
};

const MUSIC_STORAGE_KEY = 'sj_lobby_music_v1';

interface StoredMusicState {
  track: SelectedMusicTrack;
  muted: boolean;
  volume: number;
  repeat: boolean;
}

interface YtPlayerLike {
  loadVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
}

interface YtNamespace {
  Player: new (
    elementId: string | HTMLElement,
    options: {
      height?: string | number;
      width?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (ev: { target: YtPlayerLike }) => void;
        onStateChange?: (ev: { data: number; target: YtPlayerLike }) => void;
        onError?: (ev: { data: number; target: YtPlayerLike }) => void;
      };
    }
  ) => YtPlayerLike;
  PlayerState?: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YtNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YtNamespace | null> | null = null;

function loadYouTubeIframeApi(): Promise<YtNamespace | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(window.YT?.Player ? window.YT : null);
    };

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try {
        prevReady?.();
      } catch {
        // Ignore previous callback failures
      }
      finish();
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.onerror = () => {
        if (!settled) {
          settled = true;
          ytApiPromise = null;
          resolve(null);
        }
      };
      document.head.appendChild(tag);
    }

    const poll = window.setInterval(() => {
      if (window.YT?.Player) {
        window.clearInterval(poll);
        finish();
      }
    }, 120);

    window.setTimeout(() => {
      window.clearInterval(poll);
      if (!settled) {
        if (!window.YT?.Player) ytApiPromise = null;
        finish();
      }
    }, 10_000);
  });

  return ytApiPromise;
}

class LobbyMusicController {
  private track: SelectedMusicTrack = DEFAULT_THEME_TRACK;
  private muted = false;
  private volume = 0.55;
  private repeat = false;
  private isPlaying = false;
  private resolvingFull = false;
  private currentTimeSec = 0;
  private durationSec = 0;
  private error: string | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private themeTimer: number | null = null;
  private progressTimer: number | null = null;
  private themeCtx: AudioContext | null = null;
  private ytPlayer: YtPlayerLike | null = null;
  private ytReady = false;
  private ytInitPromise: Promise<YtPlayerLike | null> | null = null;
  private ytHostEl: HTMLDivElement | null = null;
  private activeYtVideoId: string | null = null;
  private ytCandidateIndex = 0;
  private stepIdx = 0;
  private playSeq = 0;
  private listeners = new Set<() => void>();

  constructor() {
    this.loadStored();
  }

  private loadStored() {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(MUSIC_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<StoredMusicState>;
      if (parsed.track && typeof parsed.track.id === 'string' && typeof parsed.track.title === 'string') {
        this.track = parsed.track;
        if (parsed.track.durationMs && parsed.track.durationMs > 0) {
          this.durationSec = Math.round(parsed.track.durationMs / 1000);
        }
      }
      if (typeof parsed.muted === 'boolean') this.muted = parsed.muted;
      if (typeof parsed.repeat === 'boolean') this.repeat = parsed.repeat;
      if (typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)) {
        this.volume = Math.max(0, Math.min(1, parsed.volume));
      }
    } catch {
      // Ignore storage errors
    }
  }

  private persist() {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        MUSIC_STORAGE_KEY,
        JSON.stringify({
          track: this.track,
          muted: this.muted,
          volume: this.volume,
          repeat: this.repeat,
        } satisfies StoredMusicState)
      );
    } catch {
      // Ignore
    }
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  public warmupYouTubeApi() {
    void loadYouTubeIframeApi();
  }

  public getState() {
    return {
      track: this.track,
      muted: this.muted,
      volume: this.volume,
      repeat: this.repeat,
      isPlaying: this.isPlaying,
      resolvingFull: this.resolvingFull,
      currentTimeSec: this.currentTimeSec,
      durationSec: this.durationSec,
      error: this.error,
    };
  }

  public isUsingSpotifyCollectionEmbed(track: SelectedMusicTrack = this.track): boolean {
    if (track.source !== 'spotify' || !track.embedUrl) return false;
    if (track.spotifyType === 'album' || track.spotifyType === 'playlist') return true;
    return !track.fullVideoId && !(track.fullVideoIds && track.fullVideoIds.length > 0) && !track.previewUrl;
  }

  private isFullYtTrack(track: SelectedMusicTrack = this.track): boolean {
    if (track.source === 'theme') return false;
    if (track.spotifyType === 'album' || track.spotifyType === 'playlist') return false;
    return Boolean(track.fullVideoId || (track.fullVideoIds && track.fullVideoIds.length > 0));
  }

  private getYtCandidates(track: SelectedMusicTrack = this.track): string[] {
    const list: string[] = [];
    if (track.fullVideoId) list.push(track.fullVideoId);
    if (Array.isArray(track.fullVideoIds)) {
      for (const id of track.fullVideoIds) {
        if (id && !list.includes(id)) list.push(id);
      }
    }
    return list;
  }

  private ensureAudioEl(): HTMLAudioElement {
    if (this.audioEl) return this.audioEl;
    const el = new Audio();
    el.preload = 'auto';
    el.loop = this.repeat;
    el.onloadedmetadata = () => {
      if (!this.isFullYtTrack() && Number.isFinite(el.duration) && el.duration > 0) {
        this.durationSec = el.duration;
        this.notify();
      }
    };
    el.ontimeupdate = () => {
      if (!this.isFullYtTrack() && this.isPlaying) {
        this.currentTimeSec = el.currentTime || 0;
        if (Number.isFinite(el.duration) && el.duration > 0) {
          this.durationSec = el.duration;
        }
        this.notify();
      }
    };
    el.onended = () => {
      if (this.repeat && this.isPlaying && !this.muted && this.track.previewUrl) {
        el.currentTime = 0;
        el.play().catch(() => {});
        return;
      }
      this.isPlaying = false;
      this.currentTimeSec = 0;
      this.notify();
    };
    el.onerror = () => {
      this.isPlaying = false;
      this.error = 'No se pudo cargar el audio de esta canción.';
      this.notify();
    };
    this.audioEl = el;
    return el;
  }

  private stopThemeSynth() {
    if (this.themeTimer !== null) {
      window.clearInterval(this.themeTimer);
      this.themeTimer = null;
    }
  }

  private stopProgressTimer() {
    if (this.progressTimer !== null) {
      window.clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private startProgressTimer() {
    this.stopProgressTimer();
    this.progressTimer = window.setInterval(() => {
      if (!this.isPlaying || !this.ytPlayer || !this.ytReady || !this.isFullYtTrack()) {
        return;
      }
      try {
        const cur = this.ytPlayer.getCurrentTime();
        const dur = this.ytPlayer.getDuration();
        if (Number.isFinite(cur) && cur >= 0) this.currentTimeSec = cur;
        if (Number.isFinite(dur) && dur > 0) this.durationSec = dur;
        this.notify();
      } catch {
        // Ignore transient YT bridge errors
      }
    }, 500);
  }

  private stopHtmlAudio() {
    if (this.audioEl) {
      this.audioEl.pause();
      try {
        this.audioEl.currentTime = 0;
      } catch {
        // Ignore seek reset errors before metadata load
      }
    }
  }

  private stopYouTube(resetTime = true) {
    this.stopProgressTimer();
    if (this.ytPlayer && this.ytReady) {
      try {
        if (resetTime) {
          this.ytPlayer.stopVideo();
          this.activeYtVideoId = null;
        } else {
          this.ytPlayer.pauseVideo();
        }
      } catch {
        // Ignore
      }
    }
  }

  private ensureYouTubeHost(): HTMLDivElement | null {
    if (typeof document === 'undefined') return null;
    if (this.ytHostEl && document.body.contains(this.ytHostEl)) {
      return this.ytHostEl;
    }
    const host = document.createElement('div');
    host.id = 'sj-yt-audio-host';
    host.setAttribute('aria-hidden', 'true');
    host.style.position = 'fixed';
    host.style.left = '-9999px';
    host.style.top = '0px';
    host.style.width = '240px';
    host.style.height = '135px';
    host.style.opacity = '0';
    host.style.pointerEvents = 'none';
    host.style.zIndex = '-10';
    const inner = document.createElement('div');
    inner.id = 'sj-yt-audio-player';
    host.appendChild(inner);
    document.body.appendChild(host);
    this.ytHostEl = host;
    return host;
  }

  private async ensureYouTubePlayer(initialVideoId: string): Promise<YtPlayerLike | null> {
    if (this.ytPlayer && this.ytReady) return this.ytPlayer;
    if (this.ytInitPromise) return this.ytInitPromise;

    this.ytInitPromise = (async () => {
      const YT = await loadYouTubeIframeApi();
      const host = this.ensureYouTubeHost();
      if (!YT?.Player || !host) {
        this.ytInitPromise = null;
        return null;
      }

      const targetEl = host.firstElementChild as HTMLElement | null;
      if (!targetEl) {
        this.ytInitPromise = null;
        return null;
      }

      return new Promise<YtPlayerLike | null>((resolve) => {
        let settled = false;
        const finish = (p: YtPlayerLike | null) => {
          if (settled) return;
          settled = true;
          if (!p) this.ytInitPromise = null;
          resolve(p);
        };

        const player = new YT.Player(targetEl, {
          width: '240',
          height: '135',
          videoId: initialVideoId,
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            ...(typeof window !== 'undefined' ? { origin: window.location.origin } : {}),
          },
          events: {
            onReady: (ev) => {
              this.ytPlayer = ev.target;
              this.ytReady = true;
              this.activeYtVideoId = initialVideoId;
              try {
                ev.target.setVolume(Math.round(this.volume * 100));
                if (this.muted) ev.target.mute();
                else ev.target.unMute();
              } catch {
                // Ignore
              }
              finish(ev.target);
            },
            onStateChange: (ev) => {
              if (!this.isFullYtTrack()) return;
              const state = ev.data;
              if (state === 1) {
                // PLAYING
                this.isPlaying = true;
                this.error = null;
                try {
                  const dur = ev.target.getDuration();
                  if (Number.isFinite(dur) && dur > 0) this.durationSec = dur;
                  const cur = ev.target.getCurrentTime();
                  if (Number.isFinite(cur) && cur >= 0) this.currentTimeSec = cur;
                } catch {
                  // Ignore
                }
                this.startProgressTimer();
                this.notify();
              } else if (state === 2) {
                // PAUSED
                if (this.isPlaying) {
                  this.isPlaying = false;
                  this.stopProgressTimer();
                  this.notify();
                }
              } else if (state === 0) {
                // ENDED
                if (this.repeat && !this.muted) {
                  try {
                    ev.target.seekTo(0, true);
                    ev.target.playVideo();
                  } catch {
                    this.isPlaying = false;
                    this.stopProgressTimer();
                    this.notify();
                  }
                } else {
                  this.isPlaying = false;
                  this.currentTimeSec = 0;
                  this.stopProgressTimer();
                  this.notify();
                }
              }
            },
            onError: () => {
              if (!this.isFullYtTrack()) return;
              const candidates = this.getYtCandidates();
              const nextIdx = this.ytCandidateIndex + 1;
              if (nextIdx < candidates.length) {
                this.ytCandidateIndex = nextIdx;
                const nextId = candidates[nextIdx];
                this.activeYtVideoId = nextId;
                try {
                  this.ytPlayer?.loadVideoById(nextId);
                  return;
                } catch {
                  // Continue to fallback
                }
              }
              // All full video candidates failed: fall back to previewUrl if available
              this.stopProgressTimer();
              if (this.track.previewUrl) {
                this.track = { ...this.track, fullVideoId: undefined, fullVideoIds: undefined };
                this.startHtmlPreviewPlayback(this.playSeq);
                return;
              }
              this.isPlaying = false;
              this.error = 'No se pudo reproducir el audio completo de esta canción.';
              this.notify();
            },
          },
        });

        this.ytPlayer = player;
        window.setTimeout(() => {
          if (!settled) finish(this.ytReady ? this.ytPlayer : null);
        }, 8000);
      });
    })();

    return this.ytInitPromise;
  }

  private playSynthNote(freq: number, dur: number, type: OscillatorType, volScale: number) {
    if (this.muted || this.volume <= 0.01) return;
    if (!this.themeCtx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.themeCtx = new AC();
    }
    const ctx = this.themeCtx;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    const v = Math.max(0.0001, this.volume * volScale);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(v, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  private startThemeSynth() {
    this.stopThemeSynth();
    const melody = [
      523.25, 0, 659.25, 783.99,
      659.25, 0, 587.33, 523.25,
      440.0, 523.25, 659.25, 0,
      783.99, 659.25, 587.33, 0,
    ];
    const bass = [
      130.81, 0, 130.81, 0,
      164.81, 0, 196.0, 0,
      110.0, 0, 146.83, 0,
      196.0, 0, 146.83, 0,
    ];
    const tick = () => {
      if (this.muted || !this.isPlaying || this.track.source !== 'theme') {
        this.stopThemeSynth();
        return;
      }
      const idx = this.stepIdx % melody.length;
      if (melody[idx] > 0) {
        this.playSynthNote(melody[idx], 0.24, 'triangle', 0.085);
      }
      if (bass[idx] > 0) {
        this.playSynthNote(bass[idx], 0.34, 'sine', 0.1);
      }
      this.stepIdx++;
      if (!this.repeat && this.stepIdx >= melody.length * 4) {
        this.stepIdx = 0;
        this.isPlaying = false;
        this.stopThemeSynth();
        this.notify();
      }
    };
    this.stepIdx = 0;
    tick();
    this.themeTimer = window.setInterval(tick, 260);
  }

  private startHtmlPreviewPlayback(seq: number) {
    if (!this.track.previewUrl) {
      this.isPlaying = false;
      this.error = 'Esta pista no tiene audio disponible.';
      this.notify();
      return;
    }
    this.stopThemeSynth();
    this.stopYouTube(true);
    const el = this.ensureAudioEl();
    el.loop = this.repeat;
    el.volume = this.volume;
    if (el.src !== this.track.previewUrl) {
      el.src = this.track.previewUrl;
      el.load();
    }
    try {
      el.currentTime = 0;
    } catch {
      // Ignore if not yet seekable
    }
    el.play().catch(() => {
      if (seq !== this.playSeq) return;
      this.isPlaying = false;
      this.error = 'Pulsa "Sonar" para iniciar la reproducción.';
      this.notify();
    });
  }

  private async startYouTubePlayback(seq: number) {
    const candidates = this.getYtCandidates();
    if (candidates.length === 0) return;
    if (this.ytCandidateIndex >= candidates.length) {
      this.ytCandidateIndex = 0;
    }
    const videoId = candidates[this.ytCandidateIndex];
    const alreadyLoaded = this.ytReady && this.activeYtVideoId === videoId;
    const player = await this.ensureYouTubePlayer(videoId);
    if (seq !== this.playSeq || !this.isFullYtTrack() || this.muted) {
      return;
    }
    if (!player) {
      if (this.track.previewUrl) {
        this.startHtmlPreviewPlayback(seq);
      } else {
        this.isPlaying = false;
        this.error = 'No se pudo iniciar el reproductor de canción completa.';
        this.notify();
      }
      return;
    }

    try {
      player.setVolume(Math.round(this.volume * 100));
      if (this.muted) player.mute();
      else player.unMute();

      if (!alreadyLoaded || this.activeYtVideoId !== videoId) {
        this.activeYtVideoId = videoId;
        player.loadVideoById(videoId);
      } else {
        player.playVideo();
      }
      this.startProgressTimer();
    } catch {
      if (this.track.previewUrl) {
        this.startHtmlPreviewPlayback(seq);
      } else {
        this.isPlaying = false;
        this.error = 'Pulsa "Sonar" para iniciar la reproducción.';
        this.notify();
      }
    }
  }

  public async playFullTrack(track: SelectedMusicTrack) {
    if (
      track.source === 'theme' ||
      track.spotifyType === 'album' ||
      track.spotifyType === 'playlist' ||
      this.isFullYtTrack(track)
    ) {
      this.selectTrack(track, true);
      return;
    }

    const seq = ++this.playSeq;
    this.stopThemeSynth();
    this.stopHtmlAudio();
    this.stopYouTube(true);
    this.error = null;
    this.track = track;
    this.muted = false;
    this.isPlaying = false;
    this.resolvingFull = true;
    this.currentTimeSec = 0;
    this.durationSec = track.durationMs && track.durationMs > 0 ? Math.round(track.durationMs / 1000) : 0;
    this.persist();
    this.notify();

    void loadYouTubeIframeApi();

    let resolvedTrack = track;
    try {
      const qs = new URLSearchParams({
        title: track.title,
        artist: track.artist,
        ...(track.durationMs ? { durationMs: String(track.durationMs) } : {}),
      });
      const res = await fetch(`/api/spotify/full-audio?${qs.toString()}`);
      if (seq !== this.playSeq) return;
      if (res.ok) {
        const data = (await res.json()) as {
          fullVideoId?: string;
          fullVideoIds?: string[];
          durationMs?: number;
        };
        if (data.fullVideoId) {
          resolvedTrack = {
            ...track,
            fullVideoId: data.fullVideoId,
            fullVideoIds: data.fullVideoIds?.length ? data.fullVideoIds : [data.fullVideoId],
            durationMs: data.durationMs || track.durationMs,
          };
        }
      }
    } catch {
      // Fall back smoothly to existing track sources
    }

    if (seq !== this.playSeq) return;
    this.resolvingFull = false;
    this.selectTrack(resolvedTrack, true);
  }

  public startPlayback() {
    // If stored/selected single song still lacks fullVideoId, upgrade it automatically to play in full!
    if (
      this.track.source !== 'theme' &&
      this.track.spotifyType !== 'album' &&
      this.track.spotifyType !== 'playlist' &&
      !this.isFullYtTrack(this.track)
    ) {
      void this.playFullTrack(this.track);
      return;
    }

    const seq = ++this.playSeq;
    this.error = null;
    this.resolvingFull = false;
    this.isPlaying = true;
    if (this.muted) {
      this.stopThemeSynth();
      this.stopHtmlAudio();
      this.stopYouTube(false);
      this.notify();
      return;
    }

    if (this.isUsingSpotifyCollectionEmbed()) {
      this.stopThemeSynth();
      this.stopHtmlAudio();
      this.stopYouTube(true);
      this.notify();
      return;
    }

    if (this.track.source === 'theme') {
      this.stopHtmlAudio();
      this.stopYouTube(true);
      this.startThemeSynth();
      this.notify();
      return;
    }

    if (this.isFullYtTrack()) {
      this.stopThemeSynth();
      this.stopHtmlAudio();
      this.notify();
      void this.startYouTubePlayback(seq);
      return;
    }

    this.startHtmlPreviewPlayback(seq);
    this.notify();
  }

  public pausePlayback() {
    this.playSeq++;
    this.resolvingFull = false;
    this.isPlaying = false;
    this.stopThemeSynth();
    this.stopYouTube(false);
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.notify();
  }

  public seekTo(seconds: number) {
    const safeSec = Math.max(0, Math.min(this.durationSec || seconds, seconds));
    this.currentTimeSec = safeSec;
    if (this.isFullYtTrack() && this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.seekTo(safeSec, true);
      } catch {
        // Ignore
      }
    } else if (this.audioEl && this.track.previewUrl) {
      try {
        this.audioEl.currentTime = safeSec;
      } catch {
        // Ignore
      }
    }
    this.notify();
  }

  public selectTrack(track: SelectedMusicTrack, autoplay = true) {
    this.playSeq++;
    this.resolvingFull = false;
    this.stopThemeSynth();
    this.stopHtmlAudio();
    if (track.id !== this.track.id || !this.isFullYtTrack(track)) {
      this.stopYouTube(true);
      this.ytCandidateIndex = 0;
      this.activeYtVideoId = null;
      this.currentTimeSec = 0;
    }
    this.durationSec = track.durationMs && track.durationMs > 0 ? Math.round(track.durationMs / 1000) : 0;
    this.error = null;
    this.track = track;
    this.muted = false;
    this.persist();
    if (autoplay) {
      this.startPlayback();
    } else {
      this.isPlaying = false;
      this.notify();
    }
  }

  public toggleRepeat() {
    this.repeat = !this.repeat;
    if (this.audioEl) {
      this.audioEl.loop = this.repeat;
    }
    this.persist();
    this.notify();
  }

  public toggleMute() {
    this.muted = !this.muted;
    this.persist();
    if (this.muted) {
      this.stopThemeSynth();
      if (this.audioEl) this.audioEl.pause();
      if (this.ytPlayer && this.ytReady) {
        try {
          this.ytPlayer.mute();
          this.ytPlayer.pauseVideo();
        } catch {
          // Ignore
        }
      }
    } else if (this.isPlaying) {
      if (this.ytPlayer && this.ytReady) {
        try {
          this.ytPlayer.unMute();
        } catch {
          // Ignore
        }
      }
      this.startPlayback();
    }
    this.notify();
  }

  public setMuted(m: boolean) {
    if (this.muted === m) return;
    this.muted = m;
    this.persist();
    if (m) {
      this.stopThemeSynth();
      if (this.audioEl) this.audioEl.pause();
      if (this.ytPlayer && this.ytReady) {
        try {
          this.ytPlayer.mute();
          this.ytPlayer.pauseVideo();
        } catch {
          // Ignore
        }
      }
    } else if (this.isPlaying) {
      if (this.ytPlayer && this.ytReady) {
        try {
          this.ytPlayer.unMute();
        } catch {
          // Ignore
        }
      }
      this.startPlayback();
    }
    this.notify();
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.audioEl) {
      this.audioEl.volume = this.volume;
    }
    if (this.ytPlayer && this.ytReady) {
      try {
        this.ytPlayer.setVolume(Math.round(this.volume * 100));
      } catch {
        // Ignore
      }
    }
    this.persist();
    this.notify();
  }
}

export const musicPlayer = new LobbyMusicController();
