import React, { useEffect, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { sfx } from '../game/audio';
import { BOT_NAMES, getAbilityById, getRankTier, RANK_TIERS } from '../game/catalog';
import { DEFAULT_CONTROLS, formatKeyCode, formatSeasonRemaining, RANKED_SEASON_DAYS } from '../game/storage';
import { RichNameText, stripRichTags } from '../game/richText';
import { MapId, PlayerProfile, RankTier, ScreenId } from '../game/types';
import { AbilityCurIcon, AbilityIcon, RankShieldIcon, SkinAvatar, XpHexIcon } from './UiAtoms';

interface RankedScreenProps {
  profile: PlayerProfile;
  onBack: () => void;
  onNavigate: (screen: ScreenId) => void;
  onPlayRanked: (mapId?: MapId) => void;
  onEditAbilities: () => void;
  onClaimRankReward?: (tier: RankTier) => void;
}

const AngledBackButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    type="button"
    onClick={() => {
      sfx.click();
      onClick();
    }}
    aria-label="Volver"
    className="stumble-btn flex h-10 w-14 -skew-x-12 items-center justify-center rounded-md border-[2.5px] border-[#1e293b] bg-gradient-to-b from-[#e2e8f0] via-[#fb923c] to-[#ea580c] shadow-[0_3px_0_#0b132b]"
  >
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="skew-x-12">
      <path d="M15 5L8 12L15 19" stroke="#ffffff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </button>
);

export const RankedScreen: React.FC<RankedScreenProps> = ({
  profile,
  onBack,
  onPlayRanked,
  onEditAbilities,
  onClaimRankReward,
}) => {
  const [modal, setModal] = useState<'none' | 'rewards' | 'leaderboard' | 'info'>('none');
  const [seasonLabel, setSeasonLabel] = useState(() => formatSeasonRemaining(profile.rankedSeasonEndMs));

  useEffect(() => {
    setSeasonLabel(formatSeasonRemaining(profile.rankedSeasonEndMs));
    const timer = window.setInterval(() => {
      setSeasonLabel(formatSeasonRemaining(profile.rankedSeasonEndMs));
    }, 30000);
    return () => window.clearInterval(timer);
  }, [profile.rankedSeasonEndMs]);

  const tier = getRankTier(profile.rp);
  const progress = Math.min(100, Math.max(0, ((profile.rp - tier.minRp) / Math.max(1, tier.maxRp - tier.minRp)) * 100));
  const rpSpan = Math.max(1, tier.maxRp - tier.minRp);
  const q1 = Math.round(tier.minRp + rpSpan * 0.33);
  const q2 = Math.round(tier.minRp + rpSpan * 0.66);
  const ctrl = profile.controls || DEFAULT_CONTROLS;
  const abilityKeys = [ctrl.ability1, ctrl.ability2, ctrl.ability3, ctrl.ability4].map(formatKeyCode);
  const claimedTiers = profile.claimedRankRewards || [];

  const leaders = [
    { name: 'Lucas482', rp: 8420 },
    { name: 'Sofi73', rp: 6910 },
    { name: 'Mateo91', rp: 5450 },
    { name: 'Valen204', rp: 4230 },
    { name: profile.name, rp: profile.rp, me: true },
    ...BOT_NAMES.slice(0, 4).map((n, i) => ({ name: n, rp: Math.max(10, 620 - i * 115) })),
  ].sort((a, b) => b.rp - a.rp);

  const reversedTiers = [...RANK_TIERS].reverse();

  return (
    <div
      className="absolute inset-0 flex flex-col justify-between overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 45%, rgba(163,230,53,0.12) 0%, rgba(14,116,144,0.12) 32%, transparent 62%), linear-gradient(180deg, #0b4fb5 0%, #1158c4 45%, #07388a 100%)',
      }}
    >
      {/* Stadium Spotlights strip across top */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-around pt-1 opacity-75">
        {Array.from({ length: 14 }).map((_, i) => (
          <div key={i} className="h-5 w-5 rounded-full bg-white shadow-[0_0_22px_10px_rgba(255,255,255,0.55)]" />
        ))}
      </div>

      {/* Header */}
      <header className="relative z-10 flex items-center gap-3 px-4 pt-2.5 sm:px-6">
        <AngledBackButton onClick={onBack} />
        <h1
          className="text-3xl font-black italic tracking-wide text-white drop-shadow-[0_3px_0_#0b132b] sm:text-4xl"
          style={{ WebkitTextStroke: '1.8px #0b132b', paintOrder: 'stroke fill' }}
        >
          Clasificatorio
        </h1>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setModal('info');
          }}
          aria-label="Información"
          className="stumble-btn flex h-8 w-8 -skew-x-6 items-center justify-center rounded-sm border-2 border-[#0b132b] bg-[#3b82f6] text-base font-black italic text-white shadow"
        >
          i
        </button>
      </header>

      {/* Main Content Layout */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-between px-4 py-2 sm:flex-row sm:items-center sm:px-6">
        {/* LEFT COLUMN */}
        <div className="flex flex-1 flex-col gap-2.5 sm:max-w-[540px]">
          <div className="inline-block w-fit rounded-sm bg-[#091533]/85 px-2.5 py-0.5 text-xs font-extrabold italic text-white">
            Season ends in: {seasonLabel}
          </div>

          <h2
            className="text-4xl font-black italic leading-none text-white drop-shadow-[0_4px_0_#0b132b] sm:text-5xl"
            style={{ WebkitTextStroke: '2px #0b132b', paintOrder: 'stroke fill' }}
          >
            Temporada {profile.rankedSeason}
          </h2>

          <div className="flex items-center gap-2 text-xs font-black">
            <span className="rounded-sm bg-[#091533]/55 px-2 py-0.5 text-sky-100">Ranked</span>
            <span className="rounded-sm bg-[#091533]/55 px-2 py-0.5 text-white">16 Players</span>
          </div>

          {/* 4 Ability slots + pencil edit button */}
          <div className="flex items-center gap-2">
            {profile.equippedAbilities.map((abId, idx) => (
              <div
                key={`${abId}_${idx}`}
                title={`${getAbilityById(abId).name} (${abilityKeys[idx]})`}
                className="relative flex h-12 w-12 items-center justify-center rounded-md border-2 border-[#7dd3fc] bg-gradient-to-b from-[#1e40af] to-[#0f224f] p-0.5 shadow-[0_3px_0_#091533] sm:h-14 sm:w-14"
              >
                <AbilityIcon id={abId} size={42} />
                <span className="absolute right-0.5 top-0 text-[9px] font-black text-white drop-shadow-[0_1px_0_#000]">
                  {profile.abilityLevels[abId] || 15}
                </span>
              </div>
            ))}
            <button
              type="button"
              onClick={onEditAbilities}
              aria-label="Editar habilidades"
              className="stumble-btn flex h-12 w-12 items-center justify-center rounded-md border-2 border-[#1e40af] bg-gradient-to-b from-[#f8fafc] to-[#cbd5e1] text-[#0f2a6b] shadow-[0_3px_0_#091533] sm:h-14 sm:w-14"
            >
              <Pencil size={20} strokeWidth={2.8} />
            </button>
          </div>

          {/* Dark blue rank card with active shield + RP progress bar */}
          <div className="mt-1 rounded-md border-2 border-[#1d4ed8]/70 bg-gradient-to-r from-[#06246f]/95 via-[#0a2f82]/92 to-[#0b3999]/80 p-3 shadow-[0_6px_16px_rgba(0,0,0,0.4)]">
            <div className="flex items-center gap-3">
              <div className="shrink-0">
                <RankShieldIcon tierId={tier.id} color={tier.color} secondary={tier.secondary} size={74} />
              </div>
              <div className="flex-1">
                <div
                  className="inline-block py-1 pl-6 pr-8 shadow"
                  style={{
                    background: `linear-gradient(90deg, ${tier.bannerFrom}, ${tier.bannerTo})`,
                    clipPath: 'polygon(0 0, 100% 0, 91% 50%, 100% 100%, 0 100%)',
                  }}
                >
                  <span
                    className="inline-block text-lg font-black italic uppercase tracking-wide text-white"
                    style={{ WebkitTextStroke: '1px #0b132b', paintOrder: 'stroke fill' }}
                  >
                    {tier.name}
                  </span>
                </div>

                {/* RP bar with milestone icons */}
                <div className="relative mt-4 flex items-center gap-2">
                  <div className="z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-white bg-[#2563eb] text-[11px] font-black text-white shadow">
                    RP
                  </div>
                  <div className="relative h-5 flex-1 rounded-sm border-2 border-[#091533] bg-[#081533]">
                    <div
                      className="h-full bg-gradient-to-r from-[#38bdf8] via-[#22d3ee] to-[#facc15] transition-all duration-300"
                      style={{ width: `${Math.max(4, progress)}%` }}
                    />
                    {/* Milestone icons floating above bar */}
                    <div className="pointer-events-none absolute inset-x-0 -top-6 flex justify-around px-2">
                      <span className="flex h-6 w-6 items-center justify-center">
                        <XpHexIcon size={22} />
                      </span>
                      <span className="flex h-6 w-6 items-center justify-center">
                        <img
                          src="/assets/aistudio/ranks/star.png"
                          alt="Estrellas"
                          width={22}
                          height={22}
                          draggable={false}
                          className="h-[22px] w-[22px] select-none object-contain drop-shadow"
                        />
                      </span>
                      <span className="flex h-6 w-6 items-center justify-center">
                        <AbilityCurIcon size={22} />
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-1 flex justify-between pl-10 pr-2 text-[10px] font-black tabular-nums text-sky-100">
                  <span>{profile.rp} RP</span>
                  <span>{q1}</span>
                  <span>{q2}</span>
                  <span>{tier.maxRp}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Center subtle character showcase */}
        <div className="pointer-events-none hidden flex-1 items-end justify-center self-end pb-14 lg:flex">
          <div className="flex items-end -space-x-3 opacity-95">
            <SkinAvatar skinId="ms_stumble" size={76} className="-rotate-6 border-white/70 shadow-2xl" />
            <SkinAvatar skinId={profile.equippedSkin || 'mr_stumble'} size={100} className="z-10 border-[#fde047] shadow-2xl" />
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="mt-3 flex flex-col items-end justify-between gap-3 sm:mt-0 sm:h-[310px]">
          <div className="flex flex-col items-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setModal('rewards');
              }}
              className="stumble-btn w-52 -skew-x-12 rounded-sm border-[2.5px] border-white bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-5 py-2 shadow-[0_4px_0_#091533]"
            >
              <span className="inline-block skew-x-12 text-base font-black italic uppercase tracking-wide text-white">
                REWARDS
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setModal('leaderboard');
              }}
              className="stumble-btn w-52 -skew-x-12 rounded-sm border-[2.5px] border-white bg-gradient-to-r from-[#1d4ed8] to-[#0284c7] px-5 py-2 shadow-[0_4px_0_#091533]"
            >
              <span className="inline-block skew-x-12 text-base font-black italic uppercase tracking-wide text-white">
                LEADERBOARDS
              </span>
            </button>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2 rounded-md bg-[#091533]/55 px-3 py-1">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#2563eb] text-[10px] font-black text-white">
                RP
              </span>
              <div className="flex flex-col">
                <span className="text-[10px] font-black italic text-white">Daily Friend Bonus</span>
                <div className="flex items-center gap-1 text-sm">
                  <span className="text-[#f472b6]">◆</span>
                  <span className="text-[#f472b6]">◆</span>
                  <span className="text-[#f472b6]">◆</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onPlayRanked();
                }}
                className="stumble-btn -skew-x-12 rounded-sm border-[2.5px] border-white bg-gradient-to-b from-[#0ea5e9] via-[#1d4ed8] to-[#1e3a8a] px-9 py-2.5 shadow-[0_5px_0_#091533]"
              >
                <span
                  className="inline-block skew-x-12 text-xl font-black italic uppercase text-white"
                  style={{ WebkitTextStroke: '1px #0b132b', paintOrder: 'stroke fill' }}
                >
                  PLAY
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onPlayRanked();
                }}
                className="stumble-btn -skew-x-12 rounded-sm border-[2.5px] border-white bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#f59e0b] px-5 py-2.5 shadow-[0_5px_0_#78350f]"
              >
                <span
                  className="inline-block skew-x-12 text-base font-black italic uppercase text-white"
                  style={{ WebkitTextStroke: '1px #78350f', paintOrder: 'stroke fill' }}
                >
                  WITH FRIENDS
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Diagonal Yellow-Orange Bottom Ticker Banner */}
      <div className="relative z-10 -mx-4 mt-1 flex h-14 shrink-0 -rotate-1 items-center justify-center border-t-4 border-[#fff7ed] bg-gradient-to-r from-[#facc15] via-[#fbbf24] to-[#f59e0b] shadow-[0_-4px_14px_rgba(0,0,0,0.35)]">
        <span
          className="whitespace-nowrap text-2xl font-black italic uppercase tracking-wider text-white drop-shadow-[0_4px_0_#0b132b] sm:text-4xl"
          style={{ WebkitTextStroke: '2.5px #0b132b', paintOrder: 'stroke fill' }}
        >
          ¡TEMPORADA {profile.rankedSeason} CLASIFICATORIA!
        </span>
      </div>

      {/* Modals */}
      {modal !== 'none' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060f2a]/80 p-3 sm:p-5">
          <div
            className={`relative w-full rounded-2xl border-[3px] border-[#38bdf8] bg-[#081a4a] p-4 shadow-[0_8px_0_#040c24] sm:p-5 ${
              modal === 'rewards' ? 'max-w-2xl' : 'max-w-md'
            }`}
          >
            <button
              type="button"
              onClick={() => setModal('none')}
              className="stumble-btn absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-lg bg-[#ef4444] text-white"
            >
              <X size={18} />
            </button>

            {modal === 'rewards' && (
              <>
                <div className="mb-3 flex items-center justify-between pr-10">
                  <h3 className="stumble-text-lg text-xl italic sm:text-2xl">RANGOS COMPETITIVOS</h3>
                  <span className="rounded-md border border-[#38bdf8]/50 bg-[#0d2a6e] px-2.5 py-0.5 text-xs font-black text-sky-200">
                    Tu RP: {profile.rp.toLocaleString('es-ES')}
                  </span>
                </div>

                {/* Exact 7-tier Competitive Ranks table matching image_a5273eb9.png */}
                <div className="custom-scroll flex max-h-[72vh] flex-col gap-2 overflow-y-auto pr-1">
                  {reversedTiers.map((t) => {
                    const unlocked = profile.rp >= t.minRp;
                    const claimed = claimedTiers.includes(t.id);
                    const hasClaimableRewards = t.rewardXp > 0 || t.rewardStars > 0 || t.rewardAbilityTokens > 0;
                    const canClaim = unlocked && !claimed && hasClaimableRewards && Boolean(onClaimRankReward);

                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          if (canClaim && onClaimRankReward) {
                            sfx.buy();
                            onClaimRankReward(t);
                          }
                        }}
                        className={`relative flex items-center justify-between gap-2 overflow-hidden rounded-lg border px-2 py-1.5 transition-transform sm:px-3 sm:py-2 ${
                          canClaim ? 'cursor-pointer hover:brightness-110 active:scale-[0.99]' : ''
                        } ${
                          unlocked
                            ? 'border-[#38bdf8]/80 bg-gradient-to-r from-[#0e3282] via-[#133e9e] to-[#0d2e7c]'
                            : 'border-[#16347a] bg-gradient-to-r from-[#091c52] via-[#0b2363] to-[#081948]'
                        }`}
                      >
                        {/* Left: Shield overlapping notched colored rank ribbon */}
                        <div className="relative flex min-w-[165px] items-center sm:min-w-[235px]">
                          <div className="relative z-10 -mr-4 shrink-0">
                            <RankShieldIcon
                              tierId={t.id}
                              color={t.color}
                              secondary={t.secondary}
                              size={t.id === 'champion' ? 58 : 48}
                            />
                          </div>
                          <div
                            className="flex min-w-[125px] items-center justify-between py-1.5 pl-6 pr-5 shadow-[0_2px_6px_rgba(0,0,0,0.45)] sm:min-w-[185px] sm:pr-7"
                            style={{
                              background: `linear-gradient(90deg, ${t.bannerFrom} 0%, ${t.bannerTo} 100%)`,
                              clipPath: 'polygon(0 0, 100% 0, 91% 50%, 100% 100%, 0 100%)',
                            }}
                          >
                            <span
                              className="text-sm font-black italic uppercase tracking-wide text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.7)] sm:text-lg"
                              style={{ WebkitTextStroke: '1px #0b132b', paintOrder: 'stroke fill' }}
                            >
                              {t.name}
                            </span>
                            <span className="ml-1 text-[9px] font-black text-white/85 drop-shadow">
                              {t.minRp > 0 ? `${t.minRp} RP` : '0 RP'}
                            </span>
                          </div>
                        </div>

                        {/* Right: Special Champion banner OR 3 Reward Columns (XP / Star / AbilityTokens) */}
                        {t.specialLabel ? (
                          <div className="flex flex-1 items-center justify-center px-2 text-center">
                            <span
                              className="text-xs font-black italic uppercase tracking-wider text-white drop-shadow-[0_2px_0_#07143a] sm:text-base"
                              style={{ WebkitTextStroke: '0.8px #07143a', paintOrder: 'stroke fill' }}
                            >
                              {t.specialLabel}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-1 items-center justify-end gap-3 sm:gap-7">
                            {/* XP */}
                            <div className="flex flex-col items-center">
                              <XpHexIcon size={28} />
                              <span
                                className="-mt-1 text-xs font-black italic tabular-nums text-white sm:text-sm"
                                style={{ WebkitTextStroke: '1.4px #091431', paintOrder: 'stroke fill' }}
                              >
                                {t.rewardXp}
                              </span>
                            </div>

                            {/* Stars */}
                            <div className="flex flex-col items-center">
                              <img
                                src="/assets/aistudio/ranks/star.png"
                                alt="Estrellas"
                                width={28}
                                height={28}
                                draggable={false}
                                className="h-[28px] w-[28px] shrink-0 select-none object-contain drop-shadow-[0_2px_0_rgba(14,30,71,0.7)]"
                              />
                              <span
                                className="-mt-1 text-xs font-black italic tabular-nums text-white sm:text-sm"
                                style={{ WebkitTextStroke: '1.4px #091431', paintOrder: 'stroke fill' }}
                              >
                                {t.rewardStars}
                              </span>
                            </div>

                            {/* Ability Tokens */}
                            <div className="flex flex-col items-center">
                              <AbilityCurIcon size={28} />
                              <span
                                className="-mt-1 text-xs font-black italic tabular-nums text-white sm:text-sm"
                                style={{ WebkitTextStroke: '1.4px #091431', paintOrder: 'stroke fill' }}
                              >
                                {t.rewardAbilityTokens}
                              </span>
                            </div>

                            {/* Claim / Claimed status badge */}
                            {claimed ? (
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#22c55e] text-white shadow">
                                <Check size={14} strokeWidth={3.5} />
                              </span>
                            ) : canClaim ? (
                              <span className="shrink-0 rounded border border-white bg-[#22c55e] px-2 py-0.5 text-[10px] font-black uppercase text-white shadow">
                                Reclamar
                              </span>
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {modal === 'leaderboard' && (
              <>
                <h3 className="stumble-text-lg mb-3 text-2xl">Clasificación Global</h3>
                <div className="custom-scroll flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
                  {leaders.map((row, idx) => (
                    <div
                      key={`${row.name}-${idx}`}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 ${
                        row.me ? 'border-[#facc15] bg-[#1d4ed8]' : 'border-[#1e3a8a] bg-[#0a1d4d]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5 pr-2">
                        <span className="w-6 shrink-0 text-center text-sm font-black text-[#facc15]">#{idx + 1}</span>
                        <span title={stripRichTags(row.name)} className="stumble-text-sm truncate pt-1 text-sm">
                          <RichNameText text={row.name} />
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-black tabular-nums text-sky-200">{row.rp} RP</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {modal === 'info' && (
              <>
                <h3 className="stumble-text-lg mb-2 text-2xl">Información Ranked</h3>
                <p className="text-sm font-bold leading-relaxed text-sky-100">
                  Compite contra 15 rivales por RP en partidas de 16 jugadores. Sube desde{' '}
                  <span className="text-[#fbbf24]">WOOD</span> hasta{' '}
                  <span className="text-[#ef4444]">CHAMPION</span> para desbloquear la Clasificación Global y
                  recompensas de temporada cada{' '}
                  <span className="text-[#fde047]">{RANKED_SEASON_DAYS} días</span>.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

