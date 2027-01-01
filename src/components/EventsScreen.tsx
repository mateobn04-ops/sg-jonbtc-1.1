import React, { useState } from 'react';
import { CalendarDays, Trophy, X } from 'lucide-react';
import { sfx } from '../game/audio';
import { EVENTS } from '../game/catalog';
import {
  filterEventsByCategory,
  getChessPieceGlyph,
  getEventTags,
  isChessEvent,
  type EventCategoryFilter,
} from '../game/chessEvents';
import { EventDef, PlayerProfile, ScreenId } from '../game/types';
import { CrownIcon, GemIcon, SkinAvatar } from './UiAtoms';

interface EventsScreenProps {
  profile: PlayerProfile;
  onBack: () => void;
  onNavigate: (screen: ScreenId) => void;
  onPlayEvent: (ev: EventDef) => void;
  onClaimEventReward: (ev: EventDef) => void;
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

const CornerRibbon: React.FC<{ label: string; color: string }> = ({ label, color }) => (
  <span
    className="block -skew-x-12 rounded-sm border border-[#0b132b] px-2.5 py-0.5 text-[10px] font-black italic text-white shadow-[0_2px_0_rgba(0,0,0,0.45)]"
    style={{ background: color }}
  >
    <span className="inline-block skew-x-12">{label}</span>
  </span>
);

const EventMiniVisual: React.FC<{ ev: EventDef; featured?: boolean }> = ({ ev, featured }) => {
  const chess = isChessEvent(ev);
  const icon = getChessPieceGlyph(ev);

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
      style={{ background: `linear-gradient(155deg, ${ev.bgFrom}, ${ev.bgTo})` }}
    >
      {/* Subtle chessboard pattern overlay on chess events */}
      {chess && (
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(45deg, #f5ecd9 25%, transparent 25%), linear-gradient(-45deg, #f5ecd9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f5ecd9 75%), linear-gradient(-45deg, transparent 75%, #f5ecd9 75%)',
            backgroundSize: '36px 36px',
            backgroundPosition: '0 0, 0 18px, 18px -18px, -18px 0',
          }}
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.28),transparent_70%)]" />

      {featured ? (
        <div className="relative flex flex-col items-center justify-center gap-1">
          <div className="flex items-end -space-x-4">
            <SkinAvatar skinId="ms_stumble" size={76} className="-rotate-6 border-white/80 shadow-xl" />
            <SkinAvatar skinId={ev.skinPreview || 'mr_stumble'} size={92} className="z-10 border-[#fde047] shadow-2xl" />
          </div>
          <span
            className={`mt-1 leading-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)] ${
              chess ? 'text-6xl font-black text-[#fde047]' : 'text-4xl'
            }`}
            style={chess ? { WebkitTextStroke: '2px #0b132b', paintOrder: 'stroke fill' } : undefined}
          >
            {icon}
          </span>
        </div>
      ) : (
        <div className="relative flex items-center justify-center gap-3">
          <SkinAvatar skinId={ev.skinPreview || 'mr_stumble'} size={62} className="border-white/75 shadow-lg" />
          <span
            className={`leading-none drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)] ${
              chess ? 'text-5xl font-black text-[#fde047]' : 'text-4xl'
            }`}
            style={chess ? { WebkitTextStroke: '1.5px #0b132b', paintOrder: 'stroke fill' } : undefined}
          >
            {icon}
          </span>
        </div>
      )}
    </div>
  );
};

export const EventsScreen: React.FC<EventsScreenProps> = ({
  profile,
  onBack,
  onNavigate,
  onPlayEvent,
  onClaimEventReward,
}) => {
  const [category, setCategory] = useState<EventCategoryFilter>('all');
  const [infoEvent, setInfoEvent] = useState<EventDef | null>(null);

  const visibleEvents = filterEventsByCategory(EVENTS, category);
  const chessCount = filterEventsByCategory(EVENTS, 'chess').length;
  const featured = visibleEvents[0];
  const discoverEvents = visibleEvents.slice(1, 5);
  const extraEvents = visibleEvents.slice(5);

  const countLabel = (idx: number) => `${Math.max(48, 477 - idx * 38).toLocaleString('en-US')}K`;

  const filterTabs: { id: EventCategoryFilter; label: string }[] = [
    { id: 'all', label: `Todos (${EVENTS.length})` },
    { id: 'chess', label: `♔ Ajedrez (${chessCount})` },
    { id: 'newyear', label: 'Año Nuevo 2027' },
  ];

  return (
    <div
      className="absolute inset-0 flex flex-col justify-between overflow-hidden select-none"
      style={{
        background: 'linear-gradient(180deg, #1b78d6 0%, #3ba4f7 45%, #5dc6ff 100%)',
      }}
    >
      {/* Stylized white puffy clouds backdrop */}
      <div className="pointer-events-none absolute inset-x-0 top-6 overflow-hidden opacity-35">
        <div className="mx-auto flex max-w-6xl justify-between px-4">
          <div className="h-28 w-56 rounded-full bg-white" />
          <div className="-mt-8 h-36 w-72 rounded-full bg-white" />
          <div className="-mt-4 h-32 w-64 rounded-full bg-white" />
          <div className="h-28 w-52 rounded-full bg-white" />
        </div>
      </div>

      {/* Top Header with Category Filter */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 pt-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <AngledBackButton onClick={onBack} />
          <h1
            className="text-3xl font-black italic uppercase tracking-wide text-white drop-shadow-[0_3px_0_#0b132b] sm:text-4xl"
            style={{ WebkitTextStroke: '1.8px #0b132b', paintOrder: 'stroke fill' }}
          >
            EVENTOS
          </h1>
        </div>

        <nav aria-label="Filtrar eventos" className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((t) => {
            const active = category === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  sfx.click();
                  setCategory(t.id);
                }}
                className={`stumble-btn rounded-lg border-2 px-3 py-1 text-xs font-black transition-colors sm:text-sm ${
                  active
                    ? t.id === 'chess'
                      ? 'border-[#fde047] bg-gradient-to-b from-[#065f46] to-[#0f2922] text-[#fde047] shadow-[0_3px_0_#0b132b]'
                      : 'border-[#fde047] bg-gradient-to-b from-[#facc15] to-[#d97706] text-[#0b132b] shadow-[0_3px_0_#78350f]'
                    : 'border-[#0b132b] bg-[#0a2d7c]/85 text-white hover:bg-[#1342ab]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content: Featured Card | Discover 2x2 Grid | Scrollable More Events */}
      <div className="custom-scroll relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 overflow-y-auto px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-5">
          {/* Left Featured Card */}
          {featured && (
            <div className="flex shrink-0 flex-col lg:w-[295px]">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onPlayEvent(featured);
                }}
                className="stumble-btn group relative flex h-[325px] w-full flex-col overflow-hidden rounded-md border-[3px] border-[#0b132b] bg-[#0a2d7c] text-left shadow-[0_7px_0_rgba(9,20,49,0.55)] sm:h-[355px]"
              >
                <span className="absolute left-2 top-2 z-20 rounded-sm border border-white/30 bg-[#091533]/90 px-2 py-0.5 text-[11px] font-black text-white">
                  {featured.timerLabel || '6d 20h'}
                </span>

                <div className="absolute -right-1 top-2 z-20 flex flex-col items-end gap-1">
                  {getEventTags(featured).map((tag) => (
                    <CornerRibbon key={tag.label} label={tag.label} color={tag.color} />
                  ))}
                </div>

                <div className="relative flex-1">
                  <EventMiniVisual ev={featured} featured />
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 -skew-x-12 rounded-sm border border-[#0b132b] bg-gradient-to-r from-[#fb923c] to-[#f43f5e] px-5 py-0.5 shadow">
                    <span className="inline-block skew-x-12 text-xs font-black italic text-white">
                      {isChessEvent(featured) ? 'Edición Ajedrez' : 'Destacado'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col justify-between bg-gradient-to-b from-[#0f348b] to-[#08225e] px-3.5 py-2.5">
                  <h2 className="truncate text-lg font-black italic text-white drop-shadow">
                    {featured.name}
                  </h2>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-sky-200">
                      +{featured.rewardGems} gemas · +{featured.rewardCrowns} coronas
                    </span>
                    <span className="flex items-center gap-1 text-sm font-black italic text-white">
                      {countLabel(0)}
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#38bdf8] text-[10px]">
                        ◆
                      </span>
                    </span>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Vertical divider line */}
          {discoverEvents.length > 0 && (
            <div className="hidden h-[320px] w-[2px] shrink-0 bg-white/55 lg:block" />
          )}

          {/* Right Discover 2x2 Grid */}
          {discoverEvents.length > 0 && (
            <div className="flex flex-1 flex-col">
              <div className="mb-1.5 flex items-center justify-between">
                <h2
                  className="text-xl font-black italic text-white drop-shadow-[0_2px_0_#0b132b] sm:text-2xl"
                  style={{ WebkitTextStroke: '1px #0b132b', paintOrder: 'stroke fill' }}
                >
                  {category === 'chess' ? 'Eventos de Ajedrez' : 'Descubre'}
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {discoverEvents.map((ev, idx) => {
                  const tags = getEventTags(ev);
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onPlayEvent(ev);
                      }}
                      className="stumble-btn relative flex h-[155px] flex-col overflow-hidden rounded-md border-[3px] border-[#0b132b] bg-[#0a2d7c] text-left shadow-[0_6px_0_rgba(9,20,49,0.5)] sm:h-[164px]"
                    >
                      <span className="absolute left-2 top-2 z-20 rounded-sm border border-white/25 bg-[#091533]/90 px-2 py-0.5 text-[10px] font-black text-white">
                        {ev.timerLabel}
                      </span>

                      <div className="absolute -right-1 top-2 z-20 flex flex-col items-end gap-0.5">
                        {tags.map((tag) => (
                          <CornerRibbon key={tag.label} label={tag.label} color={tag.color} />
                        ))}
                      </div>

                      <div className="flex-1">
                        <EventMiniVisual ev={ev} />
                      </div>

                      <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#0e328a] to-[#08225e] px-3 py-2">
                        <span className="truncate text-sm font-black italic text-white">
                          {ev.name}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-xs font-black italic text-white">
                          {countLabel(idx + 1)}
                          <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#38bdf8] text-[9px]">
                            ◆
                          </span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Additional Events Grid so all events are directly playable without hidden menus */}
        {extraEvents.length > 0 && (
          <div className="flex flex-col pb-2">
            <h2
              className="mb-2 text-lg font-black italic text-white drop-shadow-[0_2px_0_#0b132b]"
              style={{ WebkitTextStroke: '1px #0b132b', paintOrder: 'stroke fill' }}
            >
              Más eventos ({extraEvents.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {extraEvents.map((ev, idx) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setInfoEvent(ev);
                  }}
                  className="stumble-btn relative flex h-[138px] flex-col overflow-hidden rounded-md border-[3px] border-[#0b132b] bg-[#0a2d7c] text-left shadow-[0_5px_0_rgba(9,20,49,0.45)]"
                >
                  <span className="absolute left-2 top-2 z-20 rounded-sm border border-white/25 bg-[#091533]/90 px-2 py-0.5 text-[10px] font-black text-white">
                    {ev.timerLabel}
                  </span>
                  <div className="flex-1">
                    <EventMiniVisual ev={ev} />
                  </div>
                  <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#0e328a] to-[#08225e] px-3 py-1.5">
                    <span className="truncate text-xs font-black italic text-white">{ev.name}</span>
                    <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-black">
                      <span className="text-[#fde047]">+{ev.rewardGems} gemas</span>
                      <span className="text-sky-200">{countLabel(idx + 5)}</span>
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tab Bar: [ Events ]  Ranked  Tournaments */}
      <footer className="relative z-10 flex items-center justify-center gap-10 bg-gradient-to-b from-transparent to-[#0447a6]/85 px-4 pb-3 pt-2 sm:gap-24">
        <div className="flex items-center gap-2 rounded-lg border-x-[3px] border-[#f43f5e] bg-[#0b2a72]/35 px-4 py-1">
          <CalendarDays size={24} className="text-[#fde047]" />
          <span
            className="text-xl font-black italic text-[#fde047]"
            style={{ WebkitTextStroke: '1px #0b132b', paintOrder: 'stroke fill' }}
          >
            Events
          </span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('ranked')}
          className="stumble-btn flex items-center gap-2 opacity-90 hover:opacity-100"
        >
          <Trophy size={24} className="text-[#facc15]" />
          <span
            className="text-xl font-black italic text-white"
            style={{ WebkitTextStroke: '1px #0b132b', paintOrder: 'stroke fill' }}
          >
            Ranked
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tournaments')}
          className="stumble-btn flex items-center gap-2 opacity-90 hover:opacity-100"
        >
          <CrownIcon size={24} />
          <span
            className="text-xl font-black italic text-white"
            style={{ WebkitTextStroke: '1px #0b132b', paintOrder: 'stroke fill' }}
          >
            Tournaments
          </span>
        </button>
      </footer>

      {infoEvent && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060f2a]/75 p-4">
          <div className="relative w-full max-w-sm rounded-2xl border-[3px] border-[#38bdf8] bg-[#102d73] p-5 text-center shadow-[0_8px_0_#091431]">
            <button
              type="button"
              aria-label="Cerrar detalle del evento"
              onClick={() => setInfoEvent(null)}
              className="stumble-btn absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg bg-[#ef4444] text-white"
            >
              <X size={18} />
            </button>
            <h3 className="stumble-text-lg text-2xl text-[#fde047]">{infoEvent.name}</h3>
            <p className="mt-2 text-sm font-bold text-sky-100">{infoEvent.desc}</p>
            <div className="mt-3 flex justify-center gap-4 text-sm font-black text-white">
              <span className="flex items-center gap-1">
                <GemIcon size={20} /> +{infoEvent.rewardGems}
              </span>
              <span className="flex items-center gap-1">
                <CrownIcon size={20} /> +{infoEvent.rewardCrowns}
              </span>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const ev = infoEvent;
                  setInfoEvent(null);
                  onPlayEvent(ev);
                }}
                className="stumble-btn flex-1 rounded-xl border-2 border-[#78350f] bg-gradient-to-b from-[#fef08a] to-[#f59e0b] py-2 font-black text-[#0e1e47]"
              >
                ¡JUGAR!
              </button>
              {!profile.claimedEvents.includes(infoEvent.id) && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.buy();
                    onClaimEventReward(infoEvent);
                    setInfoEvent(null);
                  }}
                  className="stumble-btn rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-3 py-2 font-black text-white"
                >
                  Premio
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
