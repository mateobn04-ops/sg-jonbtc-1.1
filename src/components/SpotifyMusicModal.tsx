import React, { useEffect, useState } from 'react';
import {
  Disc3,
  ExternalLink,
  Link2,
  Loader2,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Search,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { sfx } from '../game/audio';
import {
  DEFAULT_THEME_TRACK,
  musicPlayer,
  type SelectedMusicTrack,
} from '../game/musicPlayer';

interface SpotifyMusicModalProps {
  onClose: () => void;
  embedSlotRef?: (el: HTMLDivElement | null) => void;
}

function formatDuration(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '';
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec < 10 ? '0' : ''}${sec}`;
}

function formatSeconds(secRaw?: number): string {
  if (!secRaw || !Number.isFinite(secRaw) || secRaw < 0) return '0:00';
  const totalSec = Math.floor(secRaw);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec < 10 ? '0' : ''}${sec}`;
}

export const SpotifyMusicModal: React.FC<SpotifyMusicModalProps> = ({
  onClose,
  embedSlotRef,
}) => {
  const [musicState, setMusicState] = useState(() => musicPlayer.getState());
  const [query, setQuery] = useState('');
  const [spotifyLink, setSpotifyLink] = useState('');
  const [results, setResults] = useState<SelectedMusicTrack[]>([]);
  const [searching, setSearching] = useState(false);
  const [resolvingLink, setResolvingLink] = useState(false);
  const [spotifyApiConfigured, setSpotifyApiConfigured] = useState<boolean | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    musicPlayer.warmupYouTubeApi();
    const unsub = musicPlayer.subscribe(() => {
      setMusicState(musicPlayer.getState());
    });
    return unsub;
  }, []);

  useEffect(() => {
    // Check API configuration status silently
    fetch('/api/spotify/search?q=')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.spotifyApiConfigured === 'boolean') {
          setSpotifyApiConfigured(d.spotifyApiConfigured);
        }
      })
      .catch(() => {});
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    sfx.click();
    setSearching(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(q)}`);
      const data = (await res.json().catch(() => ({}))) as {
        spotifyApiConfigured?: boolean;
        tracks?: SelectedMusicTrack[];
        error?: string;
      };
      if (typeof data.spotifyApiConfigured === 'boolean') {
        setSpotifyApiConfigured(data.spotifyApiConfigured);
      }
      if (!res.ok) {
        setErrorMsg(data.error || 'No se pudo buscar música ahora.');
        setResults([]);
        return;
      }
      const list = Array.isArray(data.tracks) ? data.tracks : [];
      setResults(list);
      if (list.length === 0) {
        setErrorMsg('No se encontraron canciones con esa búsqueda.');
      }
    } catch {
      setErrorMsg('Error al conectar con el buscador de música.');
    } finally {
      setSearching(false);
    }
  };

  const handleResolveSpotifyLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = spotifyLink.trim();
    if (!raw) return;
    sfx.click();
    setResolvingLink(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/spotify/resolve?url=${encodeURIComponent(raw)}`);
      const data = (await res.json().catch(() => ({}))) as {
        track?: SelectedMusicTrack;
        error?: string;
      };
      if (!res.ok || !data.track) {
        setErrorMsg(data.error || 'Enlace de Spotify no válido.');
        return;
      }
      void musicPlayer.playFullTrack(data.track);
      setSpotifyLink('');
    } catch {
      setErrorMsg('No se pudo cargar ese enlace de Spotify.');
    } finally {
      setResolvingLink(false);
    }
  };

  const handlePickTrack = (track: SelectedMusicTrack) => {
    sfx.click();
    void musicPlayer.playFullTrack(track);
  };

  const handleTogglePlay = () => {
    sfx.click();
    if (musicState.isPlaying) {
      musicPlayer.pausePlayback();
    } else {
      musicPlayer.startPlayback();
    }
  };

  const isSpotifyEmbed = musicPlayer.isUsingSpotifyCollectionEmbed(musicState.track);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#07031c]/80 p-3 sm:p-5 backdrop-blur-sm">
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border-[3px] border-[#1db954] bg-gradient-to-b from-[#1d114d] via-[#130a38] to-[#0a0521] p-4 sm:p-5 shadow-[0_12px_0_#040212]">
        {/* Header */}
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#166534] bg-[#1db954] text-[#04120a] shadow">
              <Music2 size={22} strokeWidth={2.8} />
            </div>
            <div>
              <h2 className="stumble-text text-xl sm:text-2xl leading-tight text-white">
                Música del Menú · Spotify
              </h2>
              <p className="text-[11px] font-bold text-purple-200/80">
                Busca cualquier canción o pega un enlace de Spotify para ponerla de fondo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            aria-label="Cerrar música"
            className="stumble-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#7f1d1d] bg-[#ef4444] text-white shadow-[0_3px_0_#7f1d1d]"
          >
            <X size={20} />
          </button>
        </div>

        {/* Now Playing Card */}
        <div className="mb-3 rounded-2xl border-2 border-[#4c3ca6] bg-[#0b0624]/90 p-3 shadow-inner">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              {musicState.track.coverUrl ? (
                <img
                  src={musicState.track.coverUrl}
                  alt={musicState.track.title}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 shrink-0 rounded-xl border border-white/20 object-cover shadow"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-purple-400/40 bg-gradient-to-br from-[#7e22ce] to-[#3b0764] text-[#4ade80]">
                  <Disc3 size={24} className={musicState.isPlaying && !musicState.muted ? 'animate-spin' : ''} />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-black text-white">
                  {musicState.track.title}
                </div>
                <div className="truncate text-xs font-bold text-[#4ade80]">
                  {musicState.track.artist}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {musicState.track.source !== 'theme' && (
                <button
                  type="button"
                  onClick={() => handlePickTrack(DEFAULT_THEME_TRACK)}
                  title="Volver a Stumble Jonbtc Theme"
                  className="stumble-btn flex items-center gap-1 rounded-xl border border-purple-400/40 bg-[#1f1357] px-2.5 py-1.5 text-[11px] font-black text-purple-100"
                >
                  <RotateCcw size={13} />
                  <span>Tema</span>
                </button>
              )}

              {!isSpotifyEmbed && (
                <>
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    disabled={musicState.resolvingFull}
                    className="stumble-btn flex h-9 items-center gap-1.5 rounded-xl border-2 border-[#14532d] bg-[#1db954] px-3 text-xs font-black uppercase text-[#04120a] shadow-[0_2px_0_#14532d] disabled:opacity-60"
                  >
                    {musicState.resolvingFull ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : musicState.isPlaying ? (
                      <Pause size={15} fill="currentColor" />
                    ) : (
                      <Play size={15} fill="currentColor" />
                    )}
                    <span>
                      {musicState.resolvingFull
                        ? 'Cargando...'
                        : musicState.isPlaying
                          ? 'Pausar'
                          : 'Sonar'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      musicPlayer.toggleRepeat();
                    }}
                    title={musicState.repeat ? 'Repetición activada' : 'Repetición desactivada'}
                    aria-label="Alternar repetición"
                    className={`stumble-btn flex h-9 items-center gap-1 rounded-xl border-2 px-2.5 text-[11px] font-black uppercase ${
                      musicState.repeat
                        ? 'border-[#14532d] bg-[#16a34a] text-white'
                        : 'border-purple-400/35 bg-[#1b1047] text-purple-200/80'
                    }`}
                  >
                    <Repeat size={14} />
                    <span className="hidden sm:inline">{musicState.repeat ? 'Bucle' : '1 vez'}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  musicPlayer.toggleMute();
                }}
                aria-label={musicState.muted ? 'Activar sonido' : 'Silenciar'}
                className={`stumble-btn flex h-9 w-9 items-center justify-center rounded-xl border-2 ${
                  musicState.muted
                    ? 'border-[#7f1d1d] bg-[#991b1b] text-white'
                    : 'border-[#14532d] bg-[#15803d] text-[#86efac]'
                }`}
              >
                {musicState.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
            </div>
          </div>

          {/* Seek / Progress Bar for full-length songs */}
          {!isSpotifyEmbed && musicState.track.source !== 'theme' && musicState.durationSec > 0 && (
            <div className="mt-2.5 flex items-center gap-2 text-[11px] font-bold text-purple-200">
              <span className="w-9 tabular-nums text-purple-100">
                {formatSeconds(musicState.currentTimeSec)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(1, Math.floor(musicState.durationSec))}
                value={Math.min(
                  Math.floor(musicState.durationSec),
                  Math.floor(musicState.currentTimeSec)
                )}
                onChange={(e) => musicPlayer.seekTo(Number(e.target.value))}
                aria-label="Progreso de la canción"
                className="h-1.5 flex-1 cursor-pointer accent-[#4ade80]"
              />
              <span className="w-9 text-right tabular-nums text-purple-100">
                {formatSeconds(musicState.durationSec)}
              </span>
            </div>
          )}

          {/* Volume Slider */}
          <div className="mt-2.5 flex items-center gap-2.5 text-xs font-bold text-purple-200">
            <Volume2 size={14} className="shrink-0 text-[#4ade80]" />
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(musicState.volume * 100)}
              onChange={(e) => musicPlayer.setVolume(Number(e.target.value) / 100)}
              aria-label="Volumen de la música"
              className="h-1.5 flex-1 cursor-pointer accent-[#1db954]"
            />
            <span className="w-9 text-right tabular-nums text-[11px] text-purple-100">
              {Math.round(musicState.volume * 100)}%
            </span>
          </div>

          {!isSpotifyEmbed && musicState.track.source !== 'theme' && musicState.track.spotifyUrl?.startsWith('https://open.spotify.com/') && (
            <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-purple-200/80">
              <span>
                {musicState.resolvingFull
                  ? 'Preparando canción completa...'
                  : 'Reproduciendo canción completa en segundo plano'}
              </span>
              <a
                href={musicState.track.spotifyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-[#4ade80] hover:underline"
              >
                <span>Abrir en Spotify</span>
                <ExternalLink size={12} />
              </a>
            </div>
          )}

          {/* Reserve visible space for the persistent Spotify Embed iframe (albums/playlists) */}
          {isSpotifyEmbed && (
            <div className="mt-3 rounded-xl border border-[#1db954]/40 bg-[#050311] p-2">
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-purple-200">
                <span>Pulsa ▶ en Spotify — seguirá sonando aunque cierres esta ventana</span>
                {musicState.track.spotifyUrl?.startsWith('https://open.spotify.com/') && (
                  <a
                    href={musicState.track.spotifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-[#4ade80] hover:underline"
                  >
                    <span>Abrir en Spotify</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
              <div
                ref={embedSlotRef}
                className="h-[80px] w-full overflow-hidden rounded-lg bg-[#0b0624]"
                aria-hidden="true"
              />
            </div>
          )}
        </div>

        {/* Paste Spotify Link Form */}
        <form onSubmit={handleResolveSpotifyLink} className="mb-2.5 flex gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-2 border-[#3b2d80] bg-[#08041c] px-3 py-1.5">
            <Link2 size={16} className="shrink-0 text-[#1db954]" />
            <input
              type="text"
              value={spotifyLink}
              onChange={(e) => setSpotifyLink(e.target.value)}
              placeholder="Pega enlace o URI de Spotify (ej. open.spotify.com/track/...)"
              className="min-w-0 flex-1 bg-transparent text-xs font-bold text-white outline-none placeholder:text-purple-300/50"
            />
          </div>
          <button
            type="submit"
            disabled={resolvingLink || !spotifyLink.trim()}
            className="stumble-btn flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#14532d] bg-[#1db954] px-3.5 py-1.5 text-xs font-black uppercase text-[#04120a] disabled:opacity-50"
          >
            {resolvingLink ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} fill="currentColor" />}
            <span>Poner</span>
          </button>
        </form>

        {/* Search Song by Name / Artist */}
        <form onSubmit={handleSearch} className="mb-3 flex gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-2 border-[#5b21b6] bg-[#08041c] px-3 py-2">
            <Search size={16} className="shrink-0 text-purple-300" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Busca cualquier canción o artista (ej. Bad Bunny, Daft Punk, Queen)..."
              className="min-w-0 flex-1 bg-transparent text-sm font-bold text-white outline-none placeholder:text-purple-300/50"
            />
          </div>
          <button
            type="submit"
            disabled={searching || !query.trim()}
            className="stumble-btn flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#78350f] bg-gradient-to-b from-[#fde047] to-[#eab308] px-4 py-2 text-xs font-black uppercase text-[#0e1e47] shadow-[0_3px_0_#78350f] disabled:opacity-50"
          >
            {searching ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
            <span>Buscar</span>
          </button>
        </form>

        {spotifyApiConfigured === false && (
          <p className="mb-2 text-[11px] font-bold text-purple-200/75">
            Pega cualquier enlace de Spotify arriba para reproducirlo con el reproductor oficial de Spotify, o busca aquí por título/artista para reproducir al instante.
          </p>
        )}

        {(errorMsg || musicState.error) && (
          <div className="mb-2 rounded-xl border border-[#ef4444]/60 bg-[#7f1d1d]/50 px-3 py-2 text-xs font-bold text-[#fecaca]">
            {errorMsg || musicState.error}
          </div>
        )}

        {/* Search Results */}
        <div className="custom-scroll flex-1 space-y-2 overflow-y-auto pr-1 min-h-[150px]">
          {results.length === 0 && !searching && (
            <div className="flex h-full min-h-[140px] flex-col items-center justify-center rounded-2xl border border-purple-400/25 bg-[#090521]/60 p-5 text-center">
              <Music2 size={28} className="mb-1.5 text-[#1db954]" />
              <p className="text-sm font-black text-white">Pon tu canción favorita en el menú</p>
              <p className="mt-1 text-xs font-bold text-purple-200/75">
                Escribe el nombre de cualquier tema o pega un link de Spotify.
              </p>
            </div>
          )}

          {results.map((item) => {
            const active = musicState.track.id === item.id;
            return (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-2.5 transition ${
                  active
                    ? 'border-[#1db954] bg-[#1db954]/15'
                    : 'border-[#31236d] bg-[#0b0624]/85 hover:border-[#6d28d9]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {item.coverUrl ? (
                    <img
                      src={item.coverUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 shrink-0 rounded-lg object-cover shadow"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#2e1065] text-purple-200">
                      <Music2 size={20} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-black text-white">{item.title}</div>
                    <div className="flex items-center gap-1.5 truncate text-xs font-bold text-purple-200/80">
                      <span className="truncate">{item.artist}</span>
                      {item.durationMs ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatDuration(item.durationMs)}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {item.spotifyUrl?.startsWith('https://open.spotify.com/') && (
                    <a
                      href={item.spotifyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Ver en Spotify"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-purple-400/35 bg-[#1b1047] text-[#4ade80] hover:bg-[#2a196e]"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handlePickTrack(item)}
                    disabled={active && musicState.resolvingFull}
                    className={`stumble-btn flex items-center gap-1 rounded-xl border-2 px-3 py-1.5 text-xs font-black uppercase disabled:opacity-70 ${
                      active
                        ? 'border-[#14532d] bg-[#1db954] text-[#04120a]'
                        : 'border-[#3b82f6] bg-[#1d4ed8] text-white'
                    }`}
                  >
                    {active && musicState.resolvingFull ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Play size={13} fill="currentColor" />
                    )}
                    <span>
                      {active && musicState.resolvingFull
                        ? 'Cargando...'
                        : active
                          ? 'Activa'
                          : 'Poner'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
