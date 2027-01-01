import React, { useEffect, useRef, useState } from 'react';
import { LogOut, Volume2, VolumeX } from 'lucide-react';
import { getAbilityById, getEmoteById, JONBTC_LOGO_URL } from '../game/catalog';
import { MatchHudSnapshot, MatchResult } from '../game/types';
import { AbilityIcon, CrownIcon, EmoteIcon, GemIcon, TokenIcon } from './UiAtoms';

interface MatchHudProps {
  hud: MatchHudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onExitToLobby: () => void;
  onEmote: (slotIdx: number) => void;
  onAbility: (slotIdx: number) => void;
  onJump: () => void;
  onDive: () => void;
  onPunch?: () => void;
  onKick?: () => void;
  onTouchMove: (dx: number, dy: number) => void;
  result: MatchResult | null;
  onPlayAgain: () => void;
  onNextRound?: () => void;
}

const VirtualJoystick: React.FC<{ onMove: (dx: number, dy: number) => void }> = ({ onMove }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(24, rect.width * 0.36);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const nx = dx / maxR;
    const ny = dy / maxR;
    const mag = Math.hypot(nx, ny);
    setKnob({ x: dx, y: dy, active: true });
    if (mag < 0.08) {
      onMove(0, 0);
    } else {
      onMove(nx, ny);
    }
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        if (pointerIdRef.current !== null) return;
        e.preventDefault();
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore pointer capture failure
        }
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        resetStick();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        resetStick();
      }}
      className={`touch-none select-none relative flex h-24 w-24 items-center justify-center rounded-full border-[3px] shadow-[0_4px_14px_rgba(4,12,38,0.6)] backdrop-blur-[2px] sm:h-28 sm:w-28 ${
        knob.active
          ? 'border-[#7dd3fc] bg-[#0e2661]/70'
          : 'border-white/55 bg-[#091431]/55'
      }`}
    >
      <div className="pointer-events-none h-10 w-10 rounded-full border border-white/25 bg-white/10" />
      <div
        className="pointer-events-none absolute h-11 w-11 rounded-full border-[2.5px] border-white bg-gradient-to-b from-[#38bdf8] to-[#1d4ed8] shadow-[0_3px_8px_rgba(0,0,0,0.6)] sm:h-12 sm:w-12"
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      />
    </div>
  );
};

export const MatchHud: React.FC<MatchHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onExitToLobby,
  onEmote,
  onAbility,
  onJump,
  onDive,
  onPunch,
  onKick,
  onTouchMove,
  result,
  onPlayAgain,
  onNextRound,
}) => {
  const onTouchMoveRef = useRef(onTouchMove);
  onTouchMoveRef.current = onTouchMove;

  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const coarsePrimary = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const fineAny = window.matchMedia?.('(any-pointer: fine)').matches ?? false;
    return coarsePrimary || (!fineAny && window.innerWidth < 1024) || window.innerWidth < 640;
  });

  useEffect(() => {
    const checkViewport = () => {
      const coarsePrimary = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const fineAny = window.matchMedia?.('(any-pointer: fine)').matches ?? false;
      setShowTouchControls(
        coarsePrimary || (!fineAny && window.innerWidth < 1024) || window.innerWidth < 640
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setShowTouchControls(true);
      } else if (e.pointerType === 'mouse') {
        setShowTouchControls(false);
        onTouchMoveRef.current(0, 0);
      }
    };
    const onKeyDown = () => {
      const coarsePrimary = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      if (!coarsePrimary) {
        setShowTouchControls(false);
        onTouchMoveRef.current(0, 0);
      }
    };
    window.addEventListener('resize', checkViewport);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, []);

  const isRespawn = hud.mapId.endsWith('_respawn');
  const displayMapName = hud.mapName.replace(/\s*Respawn$/i, '');
  const objectiveText = isRespawn
    ? 'No te caigas'
    : hud.mode === 'race'
      ? 'Corre para terminar!'
      : 'No te elimines';
  const counterLabel = isRespawn
    ? 'Eliminados'
    : hud.mode === 'race'
      ? 'Clasificado/s'
      : 'Eliminado/s';
  const counterValue = isRespawn
    ? '0/0'
    : hud.mode === 'race'
      ? `${hud.qualifiedCount}/${hud.qualifyTarget}`
      : `${hud.eliminatedCount}/${hud.elimTarget}`;
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2 sm:p-4">
      {/* Subtle hit flash border */}
      {hud.hitFlash > 0 && (
        <div
          className="pointer-events-none absolute inset-0 border-[10px] border-[#ef4444]"
          style={{ opacity: hud.hitFlash * 0.65 }}
        />
      )}

      {/* Top Area: Centered Title + Map/Rank & Timer/Actions */}
      <div className="flex flex-col gap-1">
        <div className="flex justify-center md:hidden">
          <img
            src={JONBTC_LOGO_URL}
            alt="Stumble JonBTC"
            className="hidden h-9 w-9 rounded-xl border-2 border-[#0e1e47] object-cover shadow-[0_3px_0_#091431] min-[480px]:block"
          />
        </div>

        <div className="flex items-start justify-between gap-2">
          {/* Top-Left Perimeter Cluster */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#0e1e47] bg-[#0e2661]/90 px-2.5 py-1 shadow-[0_3px_0_#091431] sm:gap-2 sm:px-3 sm:py-1.5">
              <span className="stumble-text-sm text-sm sm:text-base">{displayMapName}</span>
              {hud.contextType === 'ranked' && (
                <span className="rounded bg-[#facc15] px-1.5 py-0.5 text-[9px] font-black text-[#0e1e47] sm:text-[10px]">
                  RANKED T{hud.rankedSeason || 1}
                </span>
              )}
              {hud.contextType === 'creative' && (
                <span className="rounded bg-[#fde047] px-1.5 py-0.5 text-[9px] font-black uppercase text-[#0e1e47] sm:text-[10px]">
                  CREATIVO · NO OFICIAL
                </span>
              )}
              {hud.groupMode && (
                <span className="rounded bg-[#22d3ee] px-1.5 py-0.5 text-[9px] font-black uppercase text-[#0e1e47] sm:text-[10px]">
                  {hud.groupMode === 'grandprix'
                    ? 'GRAND PRIX'
                    : hud.groupMode === 'teams'
                      ? 'TEAMS'
                      : 'CLASSIC'}
                </span>
              )}
              {hud.totalRounds > 1 && (
                <span className="rounded bg-[#facc15] px-1.5 py-0.5 text-[9px] font-black text-[#0e1e47] sm:text-[10px]">
                  R{hud.roundNumber}/{hud.totalRounds}
                </span>
              )}
            </div>
            {hud.groupMode === 'teams' && (
              <div className="flex items-center gap-2 rounded-lg border-2 border-[#0e1e47] bg-[#091431]/90 px-2.5 py-0.5 text-[11px] font-black sm:py-1 sm:text-xs">
                <span className="text-[#38bdf8]">AZUL {hud.blueAlive ?? 0}</span>
                <span className="text-white/60">VS</span>
                <span className="text-[#f87171]">ROJO {hud.redAlive ?? 0}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div className="rounded-lg border-2 border-[#0e1e47] bg-[#0f2964]/90 px-2 py-0.5 shadow-[0_3px_0_#091431] sm:px-2.5 sm:py-1">
                <span className="text-[10px] font-black uppercase text-sky-300 sm:text-[11px]">
                  Objetivo
                </span>{' '}
                <span className="stumble-text-sm text-xs text-white sm:text-base">
                  {objectiveText}
                </span>
              </div>
              <div className="rounded-lg border-2 border-[#0e1e47] bg-[#0f2964]/90 px-2 py-0.5 shadow-[0_3px_0_#091431] sm:px-2.5 sm:py-1">
                <span className="text-[10px] font-black uppercase text-[#fde047] sm:text-[11px]">
                  {counterLabel}
                </span>{' '}
                <span className="stumble-text-sm tabular-nums text-sm text-white sm:text-lg">
                  {counterValue}
                </span>
              </div>
              {hud.mode === 'race' && (
                <div className="hidden h-4 w-28 overflow-hidden rounded-full border-2 border-[#0e1e47] bg-[#091431]/90 sm:block">
                  <div
                    className="h-full bg-gradient-to-r from-[#22c55e] to-[#facc15] transition-all duration-100"
                    style={{ width: `${hud.progressPct}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Top-Center Brand Logo (Desktop / Tablet) */}
          <div className="hidden md:flex md:items-center md:justify-center">
            <img
              src={JONBTC_LOGO_URL}
              alt="Stumble JonBTC"
              className="h-14 w-14 rounded-xl border-2 border-[#0e1e47] object-cover shadow-[0_3px_0_#091431]"
            />
          </div>

          {/* Top-Right Perimeter Cluster (Mute + Mobile Exit) */}
          <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={onToggleMute}
              className="stumble-btn flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#0e1e47] bg-[#2563eb] text-white shadow-[0_3px_0_#091431] sm:h-10 sm:w-10"
              aria-label="Audio"
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            {showTouchControls && (
              <button
                onClick={onExitToLobby}
                className="stumble-btn flex h-9 items-center gap-1 rounded-xl border-2 border-[#0e1e47] bg-[#dc2626] px-2 text-xs font-black text-white shadow-[0_3px_0_#091431] sm:h-10 sm:px-2.5"
                aria-label="Salir al menú"
                title="Salir al menú"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">SALIR</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Center Countdown / Status Banner */}
      <div className="flex flex-col items-center justify-center">
        {hud.phase === 'countdown' && hud.countdownValue > 0 && (
          <div className="stumble-text-play text-7xl text-[#fde047] sm:text-9xl">
            {hud.countdownValue}
          </div>
        )}
        {hud.statusBanner && hud.phase === 'playing' && (
          <div className="rounded-2xl border-2 border-[#fde047] bg-[#0e1e47]/85 px-4 py-1 shadow-[0_4px_0_#091431] sm:px-5 sm:py-1.5">
            <span className="stumble-text text-lg italic text-[#fde047] sm:text-2xl">{hud.statusBanner}</span>
          </div>
        )}
      </div>

      {/* Bottom Controls Row */}
      <div className="flex items-end justify-between gap-2">
        {/* Smooth 360° Touch Analog Joystick (shown on phones in portrait & landscape + tablets) */}
        {showTouchControls ? (
          <div className="pointer-events-auto">
            <VirtualJoystick onMove={onTouchMove} />
          </div>
        ) : (
          /* Flat single-line desktop control hint */
          <div className="rounded-lg bg-[#091431]/72 px-3 py-1 text-xs font-bold text-sky-100">
            WASD Mover · Espacio Saltar · {hud.combatLabels?.dive || 'SHIFT'} Plancha ·{' '}
            {hud.emoteControlLabels?.join('/') || 'M/G/Y/T'} Gestos ·{' '}
            {hud.controlLabels?.join('/') || 'E/F/Q/R'} Habilidades · F10 Salir
          </div>
        )}

        {/* Right: Stacked Gestos + Habilidades + Touch Jump/Dive/Combat Cluster */}
        <div
          className={`pointer-events-auto flex ${
            showTouchControls ? 'flex-col items-end gap-1.5' : 'items-end gap-3'
          }`}
        >
          {/* Two independent rows: Gestos & Habilidades */}
          <div className="flex flex-col items-end gap-1 sm:gap-1.5">
            {/* Top row: 4 Visual-Only Gestos */}
            {hud.emotes.length > 0 && (
              <div className="touch-none flex items-center gap-1 rounded-xl border border-[#38bdf8]/45 bg-[#091431]/55 p-1 backdrop-blur-[2px] sm:gap-1.5">
                {!showTouchControls && (
                  <span className="px-1 text-[9px] font-black uppercase tracking-wider text-[#7dd3fc]">
                    Gestos
                  </span>
                )}
                {hud.emotes.map((em, idx) => {
                  const def = getEmoteById(em.id);
                  const onCd = em.cooldownRemaining > 0;
                  const cdPct = em.maxCooldown > 0 ? Math.min(100, (em.cooldownRemaining / em.maxCooldown) * 100) : 0;
                  const keyLabel = hud.emoteControlLabels?.[idx] || String(idx + 1);
                  return (
                    <button
                      key={`em_${em.id}_${idx}`}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onEmote(idx);
                      }}
                      disabled={onCd}
                      title={`${def.name} (${keyLabel}) — Solo visual`}
                      className={`touch-none stumble-btn relative flex items-center justify-center overflow-hidden rounded-lg border-2 shadow-[0_3px_0_#091431] ${
                        showTouchControls ? 'h-8 w-8 sm:h-9 sm:w-9' : 'h-11 w-11'
                      } ${
                        em.active
                          ? 'border-[#fde047] bg-gradient-to-b from-[#7dd3fc] to-[#0284c7]'
                          : onCd
                            ? 'border-[#334155] bg-[#1e293b]'
                            : 'border-[#7dd3fc] bg-gradient-to-b from-[#38bdf8] to-[#1d4ed8]'
                      }`}
                    >
                      <EmoteIcon id={em.id} size={showTouchControls ? 24 : 30} />
                      {!showTouchControls && (
                        <span className="absolute left-0.5 top-0 rounded bg-[#091431]/85 px-1 text-[8px] font-black text-[#fde047]">
                          {keyLabel}
                        </span>
                      )}
                      {onCd && (
                        <>
                          <div
                            className="absolute inset-x-0 bottom-0 bg-[#38bdf8]/35"
                            style={{ height: `${cdPct}%` }}
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-[#091431]/75 text-[9px] font-black tabular-nums text-white sm:text-[10px]">
                            {em.cooldownRemaining.toFixed(1)}s
                          </div>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Bottom row: 4 Playable Habilidades */}
            {hud.abilities.length > 0 && (
              <div className="touch-none flex items-center gap-1 rounded-xl border border-[#fde047]/45 bg-[#091431]/55 p-1 backdrop-blur-[2px] sm:gap-1.5">
                {!showTouchControls && (
                  <span className="px-1 text-[9px] font-black uppercase tracking-wider text-[#fde047]">
                    Habil.
                  </span>
                )}
                {hud.abilities.map((ab, idx) => {
                  const def = getAbilityById(ab.id);
                  const onCd = ab.cooldownRemaining > 0;
                  const cdPct = ab.maxCooldown > 0 ? Math.min(100, (ab.cooldownRemaining / ab.maxCooldown) * 100) : 0;
                  const keyLabel = hud.controlLabels?.[idx] || ['E', 'F', 'Q', 'R'][idx];
                  return (
                    <button
                      key={`ab_${ab.id}_${idx}`}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onAbility(idx);
                      }}
                      disabled={onCd}
                      title={`${def.name} (${keyLabel})`}
                      className={`touch-none stumble-btn relative flex items-center justify-center overflow-hidden rounded-xl border-[2.5px] shadow-[0_3px_0_#091431] sm:border-[3px] sm:shadow-[0_4px_0_#091431] ${
                        showTouchControls ? 'h-10 w-10 sm:h-11 sm:w-11' : 'h-14 w-14'
                      } ${
                        ab.active
                          ? 'border-[#4ade80] bg-gradient-to-b from-[#facc15] to-[#ea580c]'
                          : onCd
                            ? 'border-[#334155] bg-[#1e293b]'
                            : 'border-[#fde047] bg-gradient-to-b from-[#fb923c] to-[#ea580c]'
                      }`}
                    >
                      <AbilityIcon id={ab.id} size={showTouchControls ? 28 : 38} />
                      {!showTouchControls && (
                        <span className="absolute left-1 top-0.5 rounded bg-[#091431]/85 px-1 text-[9px] font-black text-[#fde047]">
                          {keyLabel}
                        </span>
                      )}
                      {onCd && (
                        <>
                          <div
                            className="absolute inset-x-0 bottom-0 bg-[#f97316]/35"
                            style={{ height: `${cdPct}%` }}
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-[#091431]/75 text-[10px] font-black tabular-nums text-white sm:text-xs">
                            {ab.cooldownRemaining.toFixed(1)}s
                          </div>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mobile Jump / Dive / Block Dash Combat Cluster */}
          {showTouchControls && (
            <div className="touch-none flex items-end gap-1.5 sm:gap-2">
              {hud.isBlockDash && onPunch && onKick && (
                <>
                  <button
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onPunch();
                    }}
                    disabled={(hud.punchCooldown ?? 0) > 0}
                    className="touch-none stumble-btn relative flex h-10 w-12 items-center justify-center rounded-xl border-2 border-[#0e1e47] bg-gradient-to-b from-[#f87171] to-[#dc2626] text-[10px] font-black text-white shadow-[0_3px_0_#0e1e47] disabled:opacity-60"
                  >
                    PUÑO
                    {(hud.punchCooldown ?? 0) > 0 && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-[#091431]/75 text-[10px] tabular-nums">
                        {(hud.punchCooldown ?? 0).toFixed(1)}
                      </span>
                    )}
                  </button>
                  <button
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onKick();
                    }}
                    disabled={(hud.kickCooldown ?? 0) > 0}
                    className="touch-none stumble-btn relative flex h-10 w-12 items-center justify-center rounded-xl border-2 border-[#0e1e47] bg-gradient-to-b from-[#38bdf8] to-[#0284c7] text-[10px] font-black text-white shadow-[0_3px_0_#0e1e47] disabled:opacity-60"
                  >
                    PATADA
                    {(hud.kickCooldown ?? 0) > 0 && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-[#091431]/75 text-[10px] tabular-nums">
                        {(hud.kickCooldown ?? 0).toFixed(1)}
                      </span>
                    )}
                  </button>
                </>
              )}
              <button
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onDive();
                }}
                className="touch-none stumble-btn flex h-11 px-3 items-center justify-center rounded-2xl border-[2.5px] border-[#0e1e47] bg-gradient-to-b from-[#c084fc] to-[#7e22ce] text-[10px] font-black text-white shadow-[0_4px_0_#0e1e47] sm:h-12 sm:px-3.5 sm:text-xs"
              >
                PLANCHA
              </button>
              <button
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onJump();
                }}
                className="touch-none stumble-btn flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-[#0e1e47] bg-gradient-to-b from-[#fef08a] to-[#f59e0b] text-xs font-black text-[#0e1e47] shadow-[0_4px_0_#0e1e47] sm:h-16 sm:w-16 sm:text-sm"
              >
                SALTO
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Match Result Modal */}
      {result && (
        <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#060f2a]/82 p-4">
          <div className="flex w-full max-w-sm flex-col items-center rounded-2xl border-[3px] border-[#facc15] bg-gradient-to-b from-[#1d4ed8] to-[#0f224f] p-6 text-center shadow-[0_10px_0_#091431]">
            <div className="mb-1 text-5xl">{result.won ? '👑' : result.qualified ? '🎉' : '💥'}</div>
            <h2 className="stumble-text-play text-4xl text-[#fde047]">
              {result.won ? '¡VICTORIA!' : result.qualified ? '¡CLASIFICADO!' : 'ELIMINADO'}
            </h2>
            <div className="mt-1 text-sm font-black text-sky-200">
              Puesto #{result.rank} de {result.totalPlayers}
            </div>

            {result.context.type === 'creative' ? (
              <div className="mt-4 w-full rounded-xl border border-[#fde047]/50 bg-[#091431]/75 p-3 text-center">
                <div className="text-xs font-black uppercase tracking-wide text-[#fde047]">
                  Modo Creativo · Mapa No Oficial
                </div>
                <div className="mt-1 text-[11px] font-bold text-sky-200">
                  Sin coronas, RP, fichas ni progreso de misiones
                </div>
              </div>
            ) : (
              <div className="mt-4 grid w-full grid-cols-2 gap-2.5 rounded-xl bg-[#091431]/70 p-3">
                <div className="flex items-center justify-center gap-1.5 text-sm font-black text-[#86efac]">
                  <GemIcon size={20} /> +{result.gemsEarned}
                </div>
                <div className="flex items-center justify-center gap-1.5 text-sm font-black text-fuchsia-200">
                  <TokenIcon size={20} /> +{result.tokensEarned}
                </div>
                <div className="flex items-center justify-center gap-1.5 text-sm font-black text-[#fde047]">
                  <CrownIcon size={20} /> +{result.crownsEarned}
                </div>
                <div className="flex items-center justify-center gap-1.5 text-sm font-black text-sky-200">
                  {result.rpDelta !== 0
                    ? `${result.rpDelta > 0 ? '+' : ''}${result.rpDelta} RP`
                    : `+${result.xpEarned} XP`}
                </div>
              </div>
            )}

            <div className="mt-5 flex w-full flex-col gap-2.5">
              {onNextRound ? (
                <button
                  onClick={onNextRound}
                  className="stumble-btn w-full rounded-xl border-2 border-[#14532d] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-3 shadow-[0_4px_0_#14532d]"
                >
                  <span className="stumble-text text-xl">SIGUIENTE RONDA</span>
                </button>
              ) : (
                <button
                  onClick={onPlayAgain}
                  className="stumble-btn w-full rounded-xl border-2 border-[#78350f] bg-gradient-to-b from-[#fef08a] to-[#f59e0b] py-3 shadow-[0_4px_0_#78350f]"
                >
                  <span className="stumble-text text-xl">JUGAR OTRA</span>
                </button>
              )}
              <button
                onClick={onExitToLobby}
                className="stumble-btn w-full rounded-xl border-2 border-[#0e1e47] bg-[#2563eb] py-2.5 shadow-[0_4px_0_#091431]"
              >
                <span className="stumble-text text-base">
                  {result.context.type === 'creative' ? 'VOLVER AL WORKSHOP' : 'VOLVER AL MENÚ'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
