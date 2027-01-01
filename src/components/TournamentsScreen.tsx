import React from 'react';
import { CalendarDays, Clock, Trophy } from 'lucide-react';
import { sfx } from '../game/audio';
import { JONBTC_LOGO_URL, TOURNAMENTS } from '../game/catalog';
import { PlayerProfile, ScreenId, TournamentDef } from '../game/types';
import { CrownIcon, GemIcon } from './UiAtoms';

interface TournamentsScreenProps {
  profile: PlayerProfile;
  onBack: () => void;
  onNavigate: (screen: ScreenId) => void;
  onEnterTournament: (t: TournamentDef) => void;
}

const CARD_THEMES = [
  { border: '#d946ef', title: '#d946ef', glow: 'rgba(217,70,239,0.28)' },
  { border: '#22c55e', title: '#4ade80', glow: 'rgba(34,197,94,0.25)' },
  { border: '#06b6d4', title: '#e0f2fe', glow: 'rgba(6,182,212,0.24)' },
  { border: '#ef4444', title: '#f87171', glow: 'rgba(239,68,68,0.24)' },
];

const RedBackButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    type="button"
    onClick={() => {
      sfx.click();
      onClick();
    }}
    aria-label="Volver"
    className="stumble-btn flex h-10 w-14 items-center justify-center rounded-lg border-[2.5px] border-[#0b132b] bg-gradient-to-b from-[#ff6b52] via-[#ef4444] to-[#b91c1c] shadow-[0_3px_0_#7f1d1d]"
  >
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path d="M15 5L8 12L15 19" stroke="#ffffff" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </button>
);

const TournamentArtwork: React.FC<{ idx: number; t: TournamentDef }> = ({ idx, t }) => {
  if (idx === 0) {
    return (
      <div
        className="relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-xl border-[3px] border-[#f0abfc] shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
        style={{ background: `linear-gradient(155deg, ${t.accentFrom}, ${t.accentTo})` }}
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,0.28),transparent_70%)]" />
        <div className="relative flex flex-col items-center">
          <span
            className="text-[11px] font-black uppercase tracking-tight text-white drop-shadow-[0_2px_0_#3b0764]"
            style={{ WebkitTextStroke: '0.6px #3b0764', paintOrder: 'stroke fill' }}
          >
            {t.modeLabel}
          </span>
          <CrownIcon size={64} />
          <div className="mt-0.5 flex items-center gap-1 rounded-full bg-[#091431]/80 px-2 py-0.5">
            <GemIcon size={13} />
            <span className="text-[10px] font-black text-[#4ade80]">{t.prizeGems.toLocaleString('es-ES')}</span>
          </div>
        </div>
      </div>
    );
  }
  if (idx === 1) {
    return (
      <div className="relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-full border-[3px] border-[#93c5fd] bg-gradient-to-br from-[#60a5fa] via-[#93c5fd] to-[#f8fafc] shadow-lg">
        <div className="h-[2px] w-full -rotate-12 bg-[#fde047]" />
        <div className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#78350f] bg-[#f59e0b] text-2xl shadow">
          ⚔️
        </div>
        <div className="absolute bottom-4 left-4 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#7f1d1d] bg-[#ef4444] text-2xl shadow">
          🔥
        </div>
      </div>
    );
  }
  if (idx === 2) {
    return (
      <div className="flex h-32 w-40 items-center justify-center p-1">
        <img
          src={JONBTC_LOGO_URL}
          alt={t.name}
          draggable={false}
          className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
        />
      </div>
    );
  }
  return (
    <div
      className="flex h-32 w-32 items-center justify-center rounded-3xl border-[3px] border-white/60 shadow-lg"
      style={{ background: `linear-gradient(155deg, ${t.accentFrom}, ${t.accentTo})` }}
    >
      <Trophy size={62} className="text-[#fde047] drop-shadow-[0_3px_0_#091431]" />
    </div>
  );
};

export const TournamentsScreen: React.FC<TournamentsScreenProps> = ({
  onBack,
  onNavigate,
  onEnterTournament,
}) => {
  return (
    <div
      className="absolute inset-0 flex flex-col justify-between overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(circle at 22% 38%, rgba(232,121,249,0.52) 0%, rgba(168,85,247,0.18) 28%, transparent 52%), radial-gradient(circle at 52% 82%, rgba(186,230,253,0.75) 0%, rgba(56,189,248,0.35) 38%, transparent 65%), linear-gradient(180deg, #60a5fa 0%, #38bdf8 55%, #2563eb 100%)',
      }}
    >
      {/* Blue Header Bar matching image_e692975d.png */}
      <header className="relative z-10 flex h-16 shrink-0 items-center justify-center border-b-[3px] border-[#0e1e47] bg-gradient-to-b from-[#0b68d8] via-[#0455bf] to-[#03429c] px-4 shadow-[0_4px_0_rgba(9,20,49,0.35)]">
        <div className="absolute left-3 sm:left-5">
          <RedBackButton onClick={onBack} />
        </div>
        <h1
          className="text-3xl font-black tracking-wide text-white drop-shadow-[0_3px_0_#0b132b] sm:text-4xl"
          style={{ WebkitTextStroke: '2px #0b132b', paintOrder: 'stroke fill' }}
        >
          Torneos
        </h1>
      </header>

      {/* Horizontal row of tall dark royal-blue cards */}
      <div className="custom-scroll relative z-10 flex flex-1 items-center gap-6 overflow-x-auto px-6 py-4 sm:justify-center sm:gap-10 sm:px-10">
        {TOURNAMENTS.map((t, idx) => {
          const theme = CARD_THEMES[idx % CARD_THEMES.length];
          const isFeatured = idx === 0;
          const poolValue = isFeatured ? t.prizeGems * 14 : t.prizeGems;

          return (
            <div
              key={t.id}
              className="relative flex h-[405px] w-[238px] shrink-0 flex-col items-center justify-between pt-4 pb-3.5 sm:h-[430px] sm:w-[252px]"
            >
              {/* Card Body with thick colored border */}
              <div
                className="relative flex h-full w-full flex-col items-center justify-between rounded-md bg-gradient-to-b from-[#17469f] via-[#123d8f] to-[#0b2a6b] px-3 pt-9 pb-3 shadow-[0_10px_24px_rgba(9,20,49,0.45)]"
                style={{
                  border: `5px solid ${theme.border}`,
                  boxShadow: `0 8px 0 rgba(9,20,49,0.4), 0 0 22px ${theme.glow}`,
                }}
              >
                {/* Top Pill overlapping top border */}
                <div className="absolute -top-5 left-1/2 flex -translate-x-1/2 flex-col items-center">
                  {isFeatured ? (
                    <div className="whitespace-nowrap rounded-sm border-2 border-[#0b132b] bg-[#fef08a] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-tight text-white shadow"
                      style={{ WebkitTextStroke: '0.9px #0b132b', paintOrder: 'stroke fill' }}
                    >
                      EVENTO PRINCIPAL
                    </div>
                  ) : (
                    <div className="whitespace-nowrap rounded-sm border-2 border-[#0b132b] bg-[#0d1f47] px-3 py-0.5 text-[11px] font-black uppercase tracking-wide text-white shadow">
                      EMPIEZA EN:
                    </div>
                  )}
                  <div className="-mt-0.5 flex items-center gap-1 whitespace-nowrap rounded-sm border border-[#0b132b] bg-[#091533] px-3 py-0.5 text-[12px] font-black tabular-nums text-white shadow">
                    <Clock size={12} strokeWidth={3} />
                    <span>{t.timerLabel || (isFeatured ? '23H 58M' : `0${idx}D 21H`)}</span>
                  </div>
                </div>

                {/* Colored Title */}
                <h2
                  className="mt-1 line-clamp-2 text-center text-[19px] font-black leading-tight drop-shadow-[0_2px_0_#091533]"
                  style={{
                    color: theme.title,
                    WebkitTextStroke: '1px #091533',
                    paintOrder: 'stroke fill',
                  }}
                >
                  {t.name}
                </h2>

                {/* Artwork */}
                <div className="my-auto flex items-center justify-center">
                  <TournamentArtwork idx={idx} t={t} />
                </div>

                {/* PRIZEPOOL section */}
                <div className="relative flex w-full flex-col items-center gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-white drop-shadow-[0_1px_0_#091533]">
                    PRIZEPOOL
                  </span>

                  {isFeatured ? (
                    /* Red Ribbon Banner overlapping card edges for featured tournament */
                    <div className="relative z-10 -mx-7 flex w-[calc(100%+56px)] items-center justify-center py-2">
                      {/* Ribbon tails */}
                      <div
                        className="absolute left-0 top-3 h-9 w-8 -rotate-12 bg-gradient-to-r from-[#991b1b] to-[#dc2626] shadow"
                        style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 28% 50%)' }}
                      />
                      <div
                        className="absolute right-0 top-3 h-9 w-8 rotate-12 bg-gradient-to-l from-[#991b1b] to-[#dc2626] shadow"
                        style={{ clipPath: 'polygon(0 0, 100% 0, 72% 50%, 100% 100%, 0 100%)' }}
                      />
                      <div className="relative flex h-11 w-[82%] items-center justify-center rounded-sm border-y-2 border-[#fca5a5] bg-gradient-to-b from-[#ef4444] via-[#dc2626] to-[#b91c1c] shadow-[0_4px_10px_rgba(0,0,0,0.4)]">
                        <div className="flex items-center gap-2 rounded-sm bg-[#091533]/85 px-4 py-1">
                          <GemIcon size={19} />
                          <span className="text-sm font-black tabular-nums text-white">
                            {poolValue}
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="my-2 flex min-w-[110px] items-center justify-center gap-2 rounded-sm border border-[#1e3a8a] bg-[#091533]/90 px-4 py-1.5 shadow-inner">
                      <GemIcon size={19} />
                      <span className="text-sm font-black tabular-nums text-white">
                        {poolValue}
                      </span>
                    </div>
                  )}

                  {/* Bright blue ABRIR CTA button */}
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      onEnterTournament(t);
                    }}
                    className="stumble-btn mt-1 w-[72%] rounded-md border-[2.5px] border-[#0b132b] bg-gradient-to-b from-[#38bdf8] via-[#1d8df7] to-[#0b66c3] py-2 shadow-[0_4px_0_#092d6b]"
                  >
                    <span
                      className="text-lg font-black uppercase tracking-wide text-white"
                      style={{ WebkitTextStroke: '1px #0b132b', paintOrder: 'stroke fill' }}
                    >
                      ABRIR
                    </span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Subtle Bottom Navigation Switcher */}
      <div className="relative z-10 flex items-center justify-center gap-8 border-t-2 border-[#0e1e47]/50 bg-[#074299]/80 py-2 sm:gap-16">
        <button
          type="button"
          onClick={() => onNavigate('events')}
          className="stumble-btn flex items-center gap-1.5 opacity-85 hover:opacity-100"
        >
          <CalendarDays size={20} className="text-[#7dd3fc]" />
          <span className="stumble-text text-base italic">Eventos</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('ranked')}
          className="stumble-btn flex items-center gap-1.5 opacity-85 hover:opacity-100"
        >
          <Trophy size={20} className="text-[#facc15]" />
          <span className="stumble-text text-base italic">Ranked</span>
        </button>
        <div className="flex items-center gap-1.5 rounded-lg border-2 border-[#38bdf8] bg-[#0b2a72] px-3.5 py-0.5">
          <CrownIcon size={20} />
          <span className="stumble-text text-base italic text-[#fde047]">Torneos</span>
        </div>
      </div>
    </div>
  );
};
