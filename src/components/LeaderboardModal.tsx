import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Trophy } from 'lucide-react';
import { fetchGlobalLeaderboard, type LeaderboardEntry } from '../firebase';
import { sfx } from '../game/audio';
import { getRankTier } from '../game/catalog';
import { RichNameText } from '../game/richText';
import { PlayerProfile } from '../game/types';
import { CrownIcon, RankShieldIcon, SkinAvatar } from './UiAtoms';

type LeaderboardTab = 'crowns' | 'rp';

interface LeaderboardModalProps {
  profile: PlayerProfile;
  authUid: string | null;
  authLoading: boolean;
  onSignIn: () => Promise<void>;
  onSyncMyStats: () => Promise<void>;
  onOpenPass?: () => void;
  onClose: () => void;
}

export function LeaderboardModal({
  profile,
  authUid,
  authLoading,
  onSignIn,
  onSyncMyStats,
  onOpenPass,
  onClose,
}: LeaderboardModalProps) {
  const [tab, setTab] = useState<LeaderboardTab>('crowns');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBoard = useCallback(
    async (selectedTab: LeaderboardTab, syncFirst = false) => {
      if (!authUid) {
        setEntries([]);
        setErrorMsg(null);
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        if (syncFirst) {
          await onSyncMyStats().catch(() => undefined);
        }
        const res = await fetchGlobalLeaderboard(selectedTab, 50);
        if (res.error) {
          setErrorMsg(res.error);
          setEntries([]);
        } else {
          setEntries(res.entries);
        }
      } catch {
        setErrorMsg('No se pudo cargar la clasificación global en este momento.');
        setEntries([]);
      } finally {
        setLoading(false);
      }
    },
    [authUid, onSyncMyStats]
  );

  useEffect(() => {
    void loadBoard(tab, true);
  }, [tab, authUid, loadBoard]);

  // Merge local latest stats for the current authenticated user so their own row is always up-to-date
  const mergedEntries = useMemo(() => {
    if (!authUid) return [];
    const list = entries.map((e) =>
      e.uid === authUid
        ? {
            ...e,
            name: profile.name,
            equippedSkin: profile.equippedSkin,
            crowns: Math.max(0, profile.crowns),
            rp: Math.max(0, profile.rp),
            level: profile.level,
            rankedSeason: profile.rankedSeason,
          }
        : e
    );
    if (!list.some((e) => e.uid === authUid)) {
      list.push({
        uid: authUid,
        name: profile.name,
        equippedSkin: profile.equippedSkin,
        crowns: Math.max(0, profile.crowns),
        rp: Math.max(0, profile.rp),
        level: profile.level,
        rankedSeason: profile.rankedSeason,
      });
    }
    list.sort((a, b) =>
      tab === 'crowns'
        ? b.crowns - a.crowns || b.rp - a.rp
        : b.rp - a.rp || b.crowns - a.crowns
    );
    return list.slice(0, 50);
  }, [entries, authUid, profile, tab]);

  const myRank = useMemo(() => {
    if (!authUid) return 1;
    const idx = mergedEntries.findIndex((e) => e.uid === authUid);
    return idx >= 0 ? idx + 1 : null;
  }, [mergedEntries, authUid]);

  const top3 = mergedEntries.slice(0, 3);
  const restList = mergedEntries.slice(3);
  const myTier = getRankTier(profile.rp);

  const renderMetric = (entry: LeaderboardEntry, large = false) => {
    if (tab === 'crowns') {
      return (
        <div className="flex items-center gap-1.5">
          <CrownIcon size={large ? 22 : 18} />
          <span
            className={`tabular-nums font-black text-[#fde047] ${large ? 'text-lg sm:text-xl' : 'text-sm sm:text-base'}`}
          >
            {entry.crowns.toLocaleString('es-ES')}
          </span>
        </div>
      );
    }
    const tier = getRankTier(entry.rp);
    return (
      <div className="flex items-center gap-1.5">
        <RankShieldIcon tierId={tier.id} size={large ? 24 : 20} />
        <Trophy size={large ? 18 : 15} className="shrink-0 text-[#facc15]" />
        <span
          className={`tabular-nums font-black text-[#fde047] ${large ? 'text-base sm:text-lg' : 'text-sm sm:text-base'}`}
        >
          {entry.rp.toLocaleString('es-ES')}
        </span>
      </div>
    );
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#082475] select-none">
      {/* Radiant Royal Blue Backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'repeating-linear-gradient(125deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 56px, transparent 56px, transparent 118px), radial-gradient(circle at 50% 24%, #1e62d8 0%, #092478 65%, #041242 100%)',
        }}
      />

      {/* Top Header */}
      <header className="relative z-20 flex h-[64px] shrink-0 items-center justify-between border-b-[3px] border-[#eab308] bg-gradient-to-b from-[#111942] to-[#0a102e] px-3 shadow-[0_4px_16px_rgba(0,0,0,0.45)] sm:px-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            aria-label="Volver"
            className="stumble-btn flex h-11 w-14 items-center justify-center rounded-lg border-[3px] border-[#0f172a] bg-gradient-to-b from-[#ff5a4f] to-[#d92626] text-3xl font-black leading-none text-white shadow-[0_4px_0_#660f0f] sm:w-16"
          >
            ‹
          </button>
          {onOpenPass && (
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onOpenPass();
              }}
              className="stumble-btn hidden h-10 items-center justify-center rounded-lg border-[2.5px] border-[#0f172a] bg-gradient-to-b from-[#a855f7] to-[#7e22ce] px-3 shadow-[0_3px_0_#4c1d95] sm:flex"
            >
              <span className="stumble-text-sm text-xs text-white">Stumble Pass</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <img
            src="/assets/aistudio/menu_v2/pass.png"
            alt="Podio"
            draggable={false}
            className="h-10 w-10 object-contain drop-shadow-[0_2px_0_#041336]"
          />
          <h1 className="stumble-text text-2xl tracking-tight text-[#ffd52b] drop-shadow-[0_3px_0_#4a2800] sm:text-3xl">
            Clasificación
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              void loadBoard(tab, true);
            }}
            disabled={!authUid || loading}
            title="Actualizar tabla"
            className="stumble-btn flex h-11 w-12 items-center justify-center rounded-lg border-[3px] border-[#0f172a] bg-gradient-to-b from-[#2596ff] to-[#0e5ed4] text-white shadow-[0_4px_0_#072969] disabled:opacity-50"
          >
            <RefreshCw size={20} className={loading ? 'animate-spin' : ''} strokeWidth={3} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col overflow-hidden px-3 pt-3 sm:px-6">
        {/* Category Switcher: Coronas vs Trofeos */}
        <div className="flex items-center justify-center gap-3 pb-3">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setTab('crowns');
            }}
            className={`stumble-btn flex h-12 flex-1 max-w-[230px] items-center justify-center gap-2 rounded-xl border-[3px] border-[#0f172a] transition-transform ${
              tab === 'crowns'
                ? 'bg-gradient-to-b from-[#ffe047] to-[#f2a000] shadow-[0_4px_0_#7c3f00]'
                : 'bg-gradient-to-b from-[#2596ff] to-[#0e5ed4] shadow-[0_4px_0_#072969]'
            }`}
          >
            <CrownIcon size={24} />
            <span className="stumble-text-sm text-base text-white sm:text-lg">Coronas</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              setTab('rp');
            }}
            className={`stumble-btn flex h-12 flex-1 max-w-[230px] items-center justify-center gap-2 rounded-xl border-[3px] border-[#0f172a] transition-transform ${
              tab === 'rp'
                ? 'bg-gradient-to-b from-[#ffe047] to-[#f2a000] shadow-[0_4px_0_#7c3f00]'
                : 'bg-gradient-to-b from-[#2596ff] to-[#0e5ed4] shadow-[0_4px_0_#072969]'
            }`}
          >
            <Trophy size={22} className="text-white drop-shadow-[0_2px_0_#0f172a]" strokeWidth={2.8} />
            <span className="stumble-text-sm text-base text-white sm:text-lg">Trofeos</span>
          </button>
        </div>

        {/* Unauthenticated State */}
        {!authUid ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 pb-8 text-center">
            <div className="w-full max-w-md rounded-2xl border-[3px] border-[#38bdf8] bg-[#0b2560]/90 p-5 shadow-[0_8px_0_#05163a]">
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#facc15] bg-[#1e3a8a]">
                <img
                  src="/assets/aistudio/menu_v2/pass.png"
                  alt="Clasificación"
                  className="h-12 w-12 object-contain"
                />
              </div>
              <h2 className="stumble-text-sm text-xl text-[#fde047]">
                Tabla Global Online
              </h2>
              <p className="mt-1.5 text-xs font-bold text-sky-100">
                Conecta tu cuenta de Google para ver a todos los jugadores reales ordenados por{' '}
                {tab === 'crowns' ? 'Coronas' : 'Trofeos (RP)'} y publicar tu récord.
              </p>

              {/* Player's own local stats preview */}
              <div className="mt-4 flex items-center justify-between rounded-xl border-2 border-[#facc15]/60 bg-[#071847] px-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border-2 border-[#38bdf8] bg-[#0c4a6e]">
                    <SkinAvatar skinId={profile.equippedSkin} size={40} unstyledBg className="h-full w-full" />
                  </div>
                  <div className="min-w-0 text-left">
                    <div className="truncate text-sm font-black text-white">
                      <RichNameText text={profile.name} />
                    </div>
                    <div className="text-[10px] font-bold text-sky-300">
                      Tu progreso local · Nivel {profile.level}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 pl-2">
                  {tab === 'crowns' ? (
                    <div className="flex items-center gap-1">
                      <CrownIcon size={20} />
                      <span className="text-base font-black tabular-nums text-[#fde047]">
                        {profile.crowns.toLocaleString('es-ES')}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <RankShieldIcon tierId={myTier.id} size={22} />
                      <span className="text-base font-black tabular-nums text-[#fde047]">
                        {profile.rp.toLocaleString('es-ES')}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={authLoading}
                onClick={() => {
                  sfx.click();
                  void onSignIn();
                }}
                className="stumble-btn mt-4 w-full rounded-xl border-[3px] border-[#0f172a] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-2.5 text-base font-black text-white shadow-[0_4px_0_#14532d] disabled:opacity-60"
              >
                {authLoading ? 'Conectando...' : 'Conectar Google y ver Top 50'}
              </button>
            </div>
          </div>
        ) : loading && mergedEntries.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-white">
            <RefreshCw size={34} className="animate-spin text-[#fde047]" />
            <span className="stumble-text-sm text-lg">Cargando clasificación...</span>
          </div>
        ) : errorMsg ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
            <div className="max-w-md rounded-2xl border-[3px] border-[#ef4444] bg-[#450a0a]/90 p-5">
              <p className="text-sm font-black text-white">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void loadBoard(tab, false)}
                className="stumble-btn mt-3 rounded-xl border-2 border-[#0f172a] bg-[#2563eb] px-5 py-2 text-xs font-black text-white"
              >
                Reintentar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Scrollable Podium + Rankings List */}
            <div className="flex-1 overflow-y-auto pb-3 pr-1">
              {/* Top 3 Visual Podium */}
              {top3.length > 0 && (
                <div className="mb-4 mt-2 flex items-end justify-center gap-2 sm:gap-5">
                  {[
                    { idx: 1, place: 2, height: 'h-[110px] sm:h-[126px]', color: 'from-[#cbd5e1] to-[#64748b]', ring: 'border-[#e2e8f0]', badge: 'bg-[#94a3b8]' },
                    { idx: 0, place: 1, height: 'h-[138px] sm:h-[158px]', color: 'from-[#fde047] via-[#f59e0b] to-[#b45309]', ring: 'border-[#fef08a]', badge: 'bg-[#facc15]' },
                    { idx: 2, place: 3, height: 'h-[94px] sm:h-[110px]', color: 'from-[#fdba74] to-[#9a3412]', ring: 'border-[#fed7aa]', badge: 'bg-[#ea580c]' },
                  ].map((slot) => {
                    const entry = top3[slot.idx];
                    if (!entry) return <div key={slot.place} className="w-[104px] sm:w-[148px]" />;
                    const isMe = entry.uid === authUid;
                    return (
                      <div key={entry.uid} className="flex w-[104px] flex-col items-center sm:w-[148px]">
                        {/* Avatar + Crown for #1 */}
                        <div className="relative mb-1.5 flex flex-col items-center">
                          {slot.place === 1 && (
                            <div className="-mb-2 z-10 animate-bounce">
                              <CrownIcon size={28} />
                            </div>
                          )}
                          <div
                            className={`relative h-14 w-14 overflow-hidden rounded-xl border-[3px] ${slot.ring} bg-gradient-to-b from-[#0ea5e9] to-[#0369a1] shadow-lg sm:h-16 sm:w-16 ${
                              isMe ? 'ring-2 ring-[#4ade80] ring-offset-2 ring-offset-[#092478]' : ''
                            }`}
                          >
                            <SkinAvatar
                              skinId={entry.equippedSkin}
                              size={64}
                              unstyledBg
                              className="h-full w-full"
                            />
                          </div>
                          <span
                            className={`-mt-2 z-10 rounded-full border-2 border-[#0f172a] px-2 py-0.5 text-[10px] font-black leading-none text-[#0f172a] ${slot.badge}`}
                          >
                            #{slot.place}
                          </span>
                        </div>

                        {/* Podium Pillar */}
                        <div
                          className={`flex w-full flex-col items-center justify-between rounded-t-xl border-[3px] border-b-0 border-[#0f172a] bg-gradient-to-b ${slot.color} px-2 py-2 shadow-[0_-4px_12px_rgba(0,0,0,0.2)] ${slot.height}`}
                        >
                          <div className="w-full text-center">
                            <p className="truncate text-xs font-black text-[#0f172a] sm:text-sm">
                              <RichNameText text={entry.name} />
                            </p>
                            <p className="text-[10px] font-black text-[#0f172a]/70">
                              Nv. {entry.level}
                            </p>
                          </div>

                          <div className="flex w-full items-center justify-center rounded-lg border-2 border-[#0f172a] bg-[#091842]/90 px-1.5 py-1">
                            {renderMetric(entry, false)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Remaining Ranks (#4..#50) */}
              <div className="space-y-1.5">
                {restList.map((entry, idx) => {
                  const rank = idx + 4;
                  const isMe = entry.uid === authUid;
                  return (
                    <div
                      key={entry.uid}
                      className={`flex items-center justify-between rounded-xl border-[2.5px] px-3 py-2 shadow ${
                        isMe
                          ? 'border-[#facc15] bg-gradient-to-r from-[#1d4ed8] to-[#0ea5e9]'
                          : 'border-[#0f172a] bg-[#0a2360]/85'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                        <span className="w-7 shrink-0 text-center text-sm font-black tabular-nums text-sky-200 sm:w-8 sm:text-base">
                          #{rank}
                        </span>
                        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border-2 border-[#38bdf8] bg-[#0c4a6e]">
                          <SkinAvatar skinId={entry.equippedSkin} size={36} unstyledBg className="h-full w-full" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-black text-white">
                              <RichNameText text={entry.name} />
                            </span>
                            {isMe && (
                              <span className="shrink-0 rounded bg-[#facc15] px-1.5 py-0.5 text-[9px] font-black text-[#0f172a]">
                                TÚ
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-bold text-sky-300">
                            Nivel {entry.level} · Temp. {entry.rankedSeason}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 pl-2">{renderMetric(entry, false)}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sticky Bottom Bar: Player's Current Position */}
            <div className="mb-3 mt-1 flex shrink-0 items-center justify-between rounded-xl border-[3px] border-[#facc15] bg-gradient-to-r from-[#0e3aa8] via-[#1351d8] to-[#0e3aa8] px-3 py-2.5 shadow-[0_5px_0_#061438] sm:px-4">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <div className="flex h-9 min-w-[42px] items-center justify-center rounded-lg border-2 border-[#0f172a] bg-[#facc15] px-1.5">
                  <span className="text-sm font-black tabular-nums text-[#0f172a]">
                    {myRank ? `#${myRank}` : '—'}
                  </span>
                </div>
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border-2 border-[#fde047] bg-[#0c4a6e]">
                  <SkinAvatar skinId={profile.equippedSkin} size={40} unstyledBg className="h-full w-full" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-black text-white">
                    <RichNameText text={profile.name} />
                  </div>
                  <div className="text-[10px] font-bold text-sky-200">
                    Tu posición · {myTier.name}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3 pl-2">
                <div className="flex items-center gap-1 rounded-lg bg-[#071847]/80 px-2 py-1">
                  <CrownIcon size={17} />
                  <span className="text-xs font-black tabular-nums text-[#fde047] sm:text-sm">
                    {profile.crowns.toLocaleString('es-ES')}
                  </span>
                </div>
                <div className="flex items-center gap-1 rounded-lg bg-[#071847]/80 px-2 py-1">
                  <Trophy size={15} className="text-[#facc15]" />
                  <span className="text-xs font-black tabular-nums text-[#fde047] sm:text-sm">
                    {profile.rp.toLocaleString('es-ES')}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
