import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Box, Check, ChevronLeft, ChevronRight, Cloud, Copy, Download, Gamepad2, Gift, Keyboard, Link2, Maximize2, Minimize2, Pencil, Percent, RefreshCw, RotateCw, Send, Shield, Sparkles, Upload, UserPlus, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { sfx } from '../game/audio';
import { getRankTier, JONBTC_LOGO_URL, MAPS, MISSIONS, SKINS } from '../game/catalog';
import { type CustomGlbSkinSummary } from '../game/customGlbStore';
import { formatGlbProgressLabel, type GlbUploadProgress } from '../game/glbUpload';
import { RichNameText } from '../game/richText';
import { DEFAULT_CONTROLS, formatKeyCode, generateRoomCode, generateShuffledBotRoster, mouseButtonToCode, XP_PER_LEVEL } from '../game/storage';
import { downloadWindowsZip, GAME_SHARE_URL, getClientOs } from '../game/windowsZip';
import { BotRosterEntry, ControlBindings, FriendRecord, GroupConfig, GroupMode, MapId, MissionDef, OnlineRoomState, PlayerProfile, RoomPlayerState } from '../game/types';
import { CrownIcon, GemIcon, SkinAvatar, TokenIcon } from './UiAtoms';
import { InstallPlatformsModal } from './PWAInstallButton';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ title, onClose, maxWidth = 'max-w-lg', children }) => (
  <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#060f2a]/78 p-4">
    <div
      className={`relative flex max-h-[88vh] w-full ${maxWidth} flex-col rounded-2xl border-[3px] border-[#38bdf8] bg-gradient-to-b from-[#1d4ed8] to-[#0f224f] p-5 shadow-[0_10px_0_#091431]`}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="stumble-text-lg text-2xl sm:text-3xl">{title}</h2>
        <button
          onClick={() => {
            sfx.click();
            onClose();
          }}
          className="stumble-btn flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#7f1d1d] bg-[#ef4444] text-white shadow-[0_3px_0_#7f1d1d]"
        >
          <X size={20} />
        </button>
      </div>
      <div className="custom-scroll flex-1 overflow-y-auto pr-1">{children}</div>
    </div>
  </div>
);

export const WorkshopModal: React.FC<{
  onClose: () => void;
  onPickMap: (id: MapId, newYearTheme?: boolean) => void;
}> = ({ onClose, onPickMap }) => {
  const [newYearTheme, setNewYearTheme] = useState(true);
  return (
    <ModalShell title="Probar Mapas Beta 2027" onClose={onClose} maxWidth="max-w-4xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#facc15]/65 bg-[#091431]/85 px-3 py-2">
        <span className="text-xs font-black text-[#fde047]">
          Ambientación Nocturna con Fuegos Artificiales Año Nuevo 2027
        </span>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setNewYearTheme((v) => !v);
          }}
          className={`stumble-btn rounded-lg border-2 px-3 py-1 text-xs font-black uppercase ${
            newYearTheme
              ? 'border-[#78350f] bg-gradient-to-b from-[#fde047] to-[#f59e0b] text-[#0e1e47]'
              : 'border-white/30 bg-[#1e293b] text-sky-200'
          }`}
        >
          {newYearTheme ? '🎆 Año Nuevo: ACTIVO' : 'Modo Estándar'}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {MAPS.filter(
          (m) =>
            m.id === 'midnight_arena_2027' ||
            m.id === 'firework_dash_2027' ||
            m.id === 'starlight_tiles_2027'
        ).map((m) => (
          <button
            key={m.id}
            onClick={() => {
              sfx.click();
              onPickMap(m.id, newYearTheme);
            }}
            style={{ background: `linear-gradient(155deg, ${m.bgFrom}, ${m.bgTo})` }}
            className="stumble-btn flex h-36 flex-col justify-between rounded-2xl border-2 border-white/80 p-3 text-left shadow-[0_5px_0_#091431]"
          >
            <div className="flex w-full items-center justify-between gap-1">
              <span className="w-fit rounded bg-[#091431]/80 px-2 py-0.5 text-[10px] font-black uppercase text-[#fde047]">
                {m.id.endsWith('_respawn')
                  ? 'PRÁCTICA'
                  : m.mode === 'race'
                    ? 'CARRERA'
                    : 'SUPERVIVENCIA'}
              </span>
              <span className="rounded bg-[#091431]/75 px-1.5 py-0.5 text-[10px] font-black tabular-nums text-sky-200">
                {m.durationSec >= 86400
                  ? `${Math.round(m.durationSec / 86400)}d`
                  : `${Math.round(m.durationSec / 60)}m`}
              </span>
            </div>
            <div>
              <div className="stumble-text text-lg leading-tight">{m.name}</div>
              <div className="mt-0.5 line-clamp-2 text-[10px] font-bold text-white/95">{m.subtitle}</div>
            </div>
          </button>
        ))}
      </div>
    </ModalShell>
  );
};

export const BetaSkinsModal: React.FC<{
  onClose: () => void;
  customSkins: CustomGlbSkinSummary[];
  activeCustomSkinId: string | null;
  loadingCustomSkinId: string | null;
  loadingGlbSkin: boolean;
  glbUploadProgress?: GlbUploadProgress | null;
  equippedSkinId: string;
  onSelectCustomSkin: (id: string) => void;
  onResetBaseSkin: () => void;
  onSelectStandardSkin: (id: string) => void;
  onUploadGlbSkins: (files: File[]) => void;
  onRotateActiveCustomSkin: (axis: 'x' | 'y') => void;
}> = ({
  onClose,
  customSkins,
  activeCustomSkinId,
  loadingCustomSkinId,
  loadingGlbSkin,
  glbUploadProgress = null,
  equippedSkinId,
  onSelectCustomSkin,
  onResetBaseSkin,
  onSelectStandardSkin,
  onUploadGlbSkins,
  onRotateActiveCustomSkin,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  return (
    <ModalShell title="Probador Rápido de Skins (.glb / .3d)" onClose={onClose} maxWidth="max-w-3xl">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDragging) setIsDragging(true);
        }}
        onDragLeave={() => {
          if (isDragging) setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (loadingGlbSkin) return;
          const dropped = Array.from(e.dataTransfer.files || []);
          if (dropped.length > 0) onUploadGlbSkins(dropped);
        }}
        className={`mb-3 flex flex-col gap-2 rounded-xl border-2 p-3 transition-colors ${
          isDragging ? 'border-[#4ade80] bg-[#14532d]/85' : 'border-[#facc15]/60 bg-[#091431]/85'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".glb,.3d"
            multiple
            aria-label="Subir archivos de skin .glb o .3d"
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              if (files.length > 0) onUploadGlbSkins(files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={loadingGlbSkin}
            onClick={() => fileRef.current?.click()}
            className="stumble-btn flex items-center gap-1.5 rounded-lg border-2 border-[#14532d] bg-[#22c55e] px-3 py-1.5 text-xs font-black uppercase text-white shadow-[0_3px_0_#14532d] disabled:opacity-70"
          >
            <Upload size={14} />
            {loadingGlbSkin
              ? glbUploadProgress
                ? formatGlbProgressLabel(glbUploadProgress)
                : 'Cargando...'
              : 'Subir Skins .glb/.3d'}
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onResetBaseSkin();
            }}
            className={`stumble-btn rounded-lg border-2 px-3 py-1.5 text-xs font-black uppercase ${
              !activeCustomSkinId && equippedSkinId === 'mr_stumble'
                ? 'border-[#fde047] bg-[#2563eb] text-white'
                : 'border-white/30 bg-[#1e293b] text-sky-100'
            }`}
          >
            Mr. Stumble
          </button>
        </div>
        {activeCustomSkinId && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onRotateActiveCustomSkin('x');
              }}
              className="stumble-btn flex items-center gap-1 rounded-lg border border-[#38bdf8] bg-[#1e3a8a] px-2.5 py-1 text-[11px] font-black uppercase text-white"
            >
              <RotateCw size={12} />
              Parar X
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onRotateActiveCustomSkin('y');
              }}
              className="stumble-btn flex items-center gap-1 rounded-lg border border-[#38bdf8] bg-[#1e3a8a] px-2.5 py-1 text-[11px] font-black uppercase text-white"
            >
              <RotateCw size={12} />
              Girar Y
            </button>
          </div>
        )}
        </div>
        {loadingGlbSkin && glbUploadProgress && glbUploadProgress.total > 1 && (
          <div className="flex flex-col gap-1">
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#0b132b] bg-[#0f2964]">
              <div
                className="h-full bg-gradient-to-r from-[#38bdf8] to-[#4ade80] transition-all duration-150"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(
                      ((glbUploadProgress.completed + (glbUploadProgress.phase === 'saving' ? 0.5 : 0)) /
                        Math.max(1, glbUploadProgress.total)) *
                        100
                    )
                  )}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-bold text-sky-200">
              <span className="truncate">{glbUploadProgress.currentName}</span>
              <span className="shrink-0 font-black text-[#fde047]">
                {glbUploadProgress.completed}/{glbUploadProgress.total}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {customSkins.map((cs) => {
          const active = activeCustomSkinId === cs.id;
          const downloading = loadingCustomSkinId === cs.id;
          return (
            <button
              key={cs.id}
              type="button"
              disabled={downloading}
              onClick={() => {
                sfx.click();
                onSelectCustomSkin(cs.id);
              }}
              className={`stumble-btn relative flex flex-col items-center rounded-2xl border-2 p-3 ${
                active ? 'border-[#fde047] bg-[#1d4ed8]' : 'border-[#38bdf8] bg-[#0a1d4d]'
              } ${downloading ? 'opacity-65' : ''}`}
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-xl border-2 border-[#38bdf8]/60 bg-[#091431]">
                <Box size={32} className={active ? 'text-[#fde047]' : 'text-sky-200'} />
              </div>
              <span className="mt-2 w-full truncate text-center text-xs font-black text-white">
                {cs.name}
              </span>
              {downloading && (
                <span className="mt-0.5 text-[10px] font-bold text-sky-300">Cargando...</span>
              )}
              {active && (
                <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#4ade80] text-[#052e16]">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}

        {SKINS.map((s) => {
          const active = !activeCustomSkinId && equippedSkinId === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                sfx.click();
                onSelectStandardSkin(s.id);
              }}
              className={`stumble-btn relative flex flex-col items-center rounded-2xl border-2 p-3 ${
                active ? 'border-[#fde047] bg-[#1d4ed8]' : 'border-[#60a5fa] bg-[#0a1d4d]'
              }`}
            >
              <SkinAvatar skinId={s.id} size={64} />
              <span className="mt-2 w-full truncate text-center text-xs font-black text-white">
                {s.name}
              </span>
              {active && (
                <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#4ade80] text-[#052e16]">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-center text-xs font-bold text-sky-200">
        Sube o arrastra todos los archivos .glb o .3d que quieras a la vez (sin límite de cantidad) para probarlos y compartirlos en el podio 3D.
      </p>
    </ModalShell>
  );
};

export const SpinWheelModal: React.FC<{
  onClose: () => void;
  onSpinWin: (reward: { type: 'gems' | 'tokens' | 'skin'; amount: number; label: string }) => void;
}> = ({ onClose, onSpinWin }) => {
  const prizes: { type: 'gems' | 'tokens' | 'skin'; amount: number; label: string; color: string }[] = [
    { type: 'gems', amount: 150, label: '150 Gemas', color: '#22c55e' },
    { type: 'tokens', amount: 25, label: '25 Tokens S', color: '#a855f7' },
    { type: 'skin', amount: 1, label: 'Skin Épica', color: '#ec4899' },
    { type: 'gems', amount: 300, label: '300 Gemas', color: '#0ea5e9' },
    { type: 'tokens', amount: 40, label: '40 Tokens S', color: '#f59e0b' },
    { type: 'gems', amount: 100, label: '100 Gemas', color: '#ef4444' },
  ];

  const [spinning, setSpinning] = useState(false);
  const [angle, setAngle] = useState(0);
  const [wonLabel, setWonLabel] = useState<string | null>(null);

  const spin = () => {
    if (spinning) return;
    setSpinning(true);
    setWonLabel(null);
    const idx = Math.floor(Math.random() * prizes.length);
    const target = angle + 1440 + idx * 60 + 25;
    setAngle(target);

    let ticks = 0;
    const ti = window.setInterval(() => {
      sfx.wheelTick();
      ticks++;
      if (ticks > 12) window.clearInterval(ti);
    }, 150);

    window.setTimeout(() => {
      setSpinning(false);
      sfx.win();
      const prize = prizes[(prizes.length - idx) % prizes.length];
      setWonLabel(prize.label);
      onSpinWin(prize);
    }, 2200);
  };

  return (
    <ModalShell title="Ruleta de Premios" onClose={onClose} maxWidth="max-w-sm">
      <div className="flex flex-col items-center py-2">
        <div className="relative flex h-56 w-56 items-center justify-center">
          <div className="absolute -top-2 z-10 h-0 w-0 border-x-[12px] border-t-[20px] border-x-transparent border-t-[#fde047] drop-shadow" />
          <div
            className="flex h-52 w-52 items-center justify-center rounded-full border-[6px] border-white shadow-xl transition-transform duration-[2200ms] ease-out"
            style={{
              transform: `rotate(${angle}deg)`,
              background:
                'conic-gradient(#22c55e 0 60deg, #a855f7 60deg 120deg, #ec4899 120deg 180deg, #0ea5e9 180deg 240deg, #f59e0b 240deg 300deg, #ef4444 300deg 360deg)',
            }}
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#0e1e47] bg-[#facc15]">
              <Gift size={26} className="text-[#0e1e47]" />
            </div>
          </div>
        </div>

        {wonLabel && (
          <div className="mt-3 rounded-xl border-2 border-[#4ade80] bg-[#14532d]/90 px-4 py-1.5 text-sm font-black text-[#fef08a]">
            ¡Ganaste: {wonLabel}!
          </div>
        )}

        <button
          onClick={spin}
          disabled={spinning}
          className="stumble-btn mt-4 w-full rounded-xl border-2 border-[#14532d] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-3 shadow-[0_4px_0_#14532d] disabled:opacity-55"
        >
          <span className="stumble-text text-xl">{spinning ? 'GIRANDO...' : '¡GIRAR GRATIS!'}</span>
        </button>
      </div>
    </ModalShell>
  );
};

export const MissionsModal: React.FC<{
  profile: PlayerProfile;
  onClose: () => void;
  onClaim: (m: MissionDef) => void;
}> = ({ profile, onClose, onClaim }) => (
  <ModalShell title="Misiones Diarias" onClose={onClose}>
    <div className="flex flex-col gap-2.5">
      {MISSIONS.map((m) => {
        const prog = Math.min(m.target, profile.missionsProgress[m.id] || 0);
        const done = prog >= m.target;
        const claimed = profile.missionsClaimed.includes(m.id);
        return (
          <div
            key={m.id}
            className="flex items-center justify-between gap-3 rounded-xl border-2 border-[#3b82f6] bg-[#0a1d4d] p-3"
          >
            <div className="flex-1">
              <div className="stumble-text-sm text-sm">{m.title}</div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#060f2a]">
                <div
                  className="h-full bg-gradient-to-r from-[#38bdf8] to-[#4ade80]"
                  style={{ width: `${(prog / m.target) * 100}%` }}
                />
              </div>
              <div className="mt-1 flex items-center gap-3 text-[11px] font-bold text-sky-200">
                <span className="tabular-nums">{prog}/{m.target}</span>
                <span className="flex items-center gap-0.5 text-[#86efac]"><GemIcon size={13} /> {m.rewardGems}</span>
                <span className="flex items-center gap-0.5 text-fuchsia-300"><TokenIcon size={13} /> {m.rewardTokens}</span>
              </div>
            </div>
            <button
              onClick={() => {
                if (done && !claimed) {
                  sfx.buy();
                  onClaim(m);
                }
              }}
              disabled={!done || claimed}
              className="stumble-btn rounded-lg border-2 border-[#14532d] bg-[#22c55e] px-3 py-2 text-xs font-black uppercase text-white disabled:opacity-45"
            >
              {claimed ? 'OK' : done ? 'Reclamar' : 'En curso'}
            </button>
          </div>
        );
      })}
    </div>
  </ModalShell>
);

export const StumblePassModal: React.FC<{
  profile: PlayerProfile;
  onClose: () => void;
  onClaimTier: (tier: number) => void;
}> = ({ profile, onClose, onClaimTier }) => {
  const currentTier = Math.min(10, Math.floor(profile.passXp / 100) + 1);
  return (
    <ModalShell title="Stumble Pass" onClose={onClose} maxWidth="max-w-xl">
      <div className="mb-3 rounded-xl bg-[#091431]/80 p-3 text-center">
        <div className="stumble-text text-lg text-[#fde047]">Nivel del Pase: {currentTier}</div>
        <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[#1e293b]">
          <div className="h-full bg-gradient-to-r from-[#facc15] to-[#f97316]" style={{ width: `${profile.passXp % 100}%` }} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((t) => {
          const unlocked = currentTier >= t;
          const claimed = profile.passTierClaimed >= t;
          return (
            <div
              key={t}
              className={`flex flex-col items-center rounded-xl border-2 p-3 ${
                unlocked ? 'border-[#facc15] bg-[#1e3a8a]' : 'border-[#334155] bg-[#0f172a] opacity-65'
              }`}
            >
              <span className="text-xs font-black text-[#fde047]">NIVEL {t}</span>
              <div className="my-2 flex items-center gap-1.5">
                {t % 2 === 0 ? <CrownIcon size={24} /> : <GemIcon size={24} />}
                <span className="stumble-text-sm text-base">{t % 2 === 0 ? '+1' : `+${t * 80}`}</span>
              </div>
              <button
                onClick={() => onClaimTier(t)}
                disabled={!unlocked || claimed}
                className="stumble-btn w-full rounded-lg bg-[#22c55e] py-1.5 text-xs font-black text-white disabled:opacity-40"
              >
                {claimed ? 'Reclamado' : unlocked ? 'Reclamar' : 'Bloqueado'}
              </button>
            </div>
          );
        })}
      </div>
    </ModalShell>
  );
};

const BlueDieIcon: React.FC = () => (
  <svg viewBox="0 0 32 32" className="h-6 w-6 drop-shadow-[0_2px_0_rgba(15,23,42,0.7)]">
    <polygon points="16,3 28,9 16,15 4,9" fill="#60a5fa" stroke="#0f172a" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="4,9 16,15 16,29 4,23" fill="#2563eb" stroke="#0f172a" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="28,9 16,15 16,29 28,23" fill="#1d4ed8" stroke="#0f172a" strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="16" cy="9" r="1.6" fill="#ffffff" />
    <circle cx="8" cy="14" r="1.4" fill="#ffffff" />
    <circle cx="12" cy="21" r="1.4" fill="#ffffff" />
    <circle cx="20" cy="17" r="1.4" fill="#ffffff" />
    <circle cx="24" cy="22" r="1.4" fill="#ffffff" />
    <circle cx="22" cy="19.5" r="1.4" fill="#ffffff" />
  </svg>
);

export const FriendsModal: React.FC<{
  initialJoinCode?: string;
  authUid?: string | null;
  authLoading?: boolean;
  activeRoom?: OnlineRoomState | null;
  roomPlayers?: RoomPlayerState[];
  acceptedFriends?: FriendRecord[];
  friendships?: FriendRecord[];
  onSignIn?: () => Promise<void>;
  onClose: () => void;
  onStartParty: (config: GroupConfig, code: string) => Promise<{ ok: boolean; error?: string }> | void;
  onJoinByCode: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onStartOnlineRoom?: () => Promise<void>;
  onLeaveOnlineRoom?: () => Promise<void>;
  onInviteFriendToRoom?: (friend: FriendRecord) => Promise<{ ok: boolean; error?: string }>;
  onAddPlayerAsFriend?: (uid: string, name: string, skinId: string) => Promise<{ ok: boolean; error?: string }>;
}> = ({
  initialJoinCode = '',
  authUid = null,
  authLoading = false,
  activeRoom = null,
  roomPlayers = [],
  acceptedFriends = [],
  friendships = [],
  onSignIn,
  onClose,
  onStartParty,
  onJoinByCode,
  onStartOnlineRoom,
  onLeaveOnlineRoom,
  onInviteFriendToRoom,
  onAddPlayerAsFriend,
}) => {
  const [rounds, setRounds] = useState<number>(3);
  const [playerCount, setPlayerCount] = useState<number>(32);
  const [useBots, setUseBots] = useState<boolean>(true);
  const [roundMaps, setRoundMaps] = useState<(MapId | 'random')[]>(['random', 'random', 'random']);
  const [selectingRoundIdx, setSelectingRoundIdx] = useState<number | null>(null);
  const [showJoinModal, setShowJoinModal] = useState<boolean>(Boolean(initialJoinCode));
  const [code, setCode] = useState<string>(() => generateRoomCode());
  const [joinInput, setJoinInput] = useState(initialJoinCode);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [creating, setCreating] = useState(false);
  const [starting, setStarting] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [showFriendInvitePicker, setShowFriendInvitePicker] = useState(false);
  const [invitedFriendUids, setInvitedFriendUids] = useState<Record<string, boolean>>({});
  const [addedPlayerUids, setAddedPlayerUids] = useState<Record<string, boolean>>({});

  const displayedCode = activeRoom ? activeRoom.code : code;
  const roomLink = `${GAME_SHARE_URL}?room=${encodeURIComponent(displayedCode)}`;
  const isHost = Boolean(activeRoom && authUid && activeRoom.hostUid === authUid);

  const getRoundMapLabel = (val: MapId | 'random') => {
    if (val === 'random') return 'Todos los mapas';
    return MAPS.find((m) => m.id === val)?.name || 'Todos los mapas';
  };

  const handleRandomizeRound = (idx: number) => {
    sfx.click();
    const cur = roundMaps[idx];
    const candidates = MAPS.filter((m) => m.id !== cur);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || MAPS[0];
    setRoundMaps((prev) => prev.map((v, i) => (i === idx ? pick.id : v)));
  };

  const handleJoin = async () => {
    const clean = joinInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) {
      setJoinError('Introduce un código válido (mínimo 4 caracteres).');
      return;
    }
    setJoining(true);
    setJoinError(null);
    try {
      const res = await onJoinByCode(clean);
      if (!res.ok) {
        setJoinError(res.error || 'No se encontró esa partida.');
      }
    } finally {
      setJoining(false);
    }
  };

  // Live paired room waiting lobby view matching image_c7131ddc.png
  if (activeRoom) {
    const firstRoundLabel =
      activeRoom.mapId && activeRoom.mapId !== 'random'
        ? getRoundMapLabel(activeRoom.mapId)
        : 'Selección personalizada';

    return (
      <div className="fixed inset-0 z-40 flex flex-col bg-gradient-to-br from-[#6d28d9] via-[#5b21b6] to-[#4c1d95] select-none overflow-hidden">
        {/* Top royal-purple header bar */}
        <header className="flex shrink-0 items-center justify-between border-b-[3px] border-[#1e1b4b]/80 bg-gradient-to-r from-[#581c87] via-[#6d28d9] to-[#581c87] px-3 py-2 sm:px-6 sm:py-2.5 shadow-lg">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              if (onLeaveOnlineRoom) void onLeaveOnlineRoom();
              else onClose();
            }}
            className="stumble-btn rounded-xl border-[3px] border-[#7f1d1d] bg-gradient-to-b from-[#f87171] via-[#ef4444] to-[#b91c1c] px-5 py-1.5 shadow-[0_4px_0_#7f1d1d] sm:px-8 sm:py-2"
          >
            <span className="stumble-text text-base sm:text-xl">Salir</span>
          </button>

          <h1 className="stumble-text text-xl tracking-wide sm:text-4xl">Grupo personalizado</h1>

          <div className="flex flex-col items-end leading-tight">
            <span className="text-[11px] font-black text-[#4ade80] drop-shadow-[0_1px_0_#000] sm:text-sm">
              Versión: 1.1-CB
            </span>
            <span className="text-[11px] font-black text-[#facc15] drop-shadow-[0_1px_0_#000] sm:text-sm">
              Servidor: EU
            </span>
          </div>
        </header>

        {/* Main Jugadores container */}
        <div className="flex min-h-0 flex-1 flex-col gap-3 px-3 py-3 sm:px-5 sm:py-3.5">
          <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border-[3px] border-[#1e1b4b] bg-gradient-to-b from-[#5b21b6] via-[#5e22cc] to-[#7c3aed] shadow-2xl">
            {/* Soft bottom-center radial glow inside panel */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-[radial-gradient(ellipse_at_bottom,rgba(233,213,255,0.42),transparent_70%)]" />

            {/* Dark navy header strip */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 bg-[#17194a] px-4 py-2 sm:px-5">
              <span className="text-base font-black tracking-wide text-white drop-shadow-[0_2px_0_#000] sm:text-xl">
                Jugadores
              </span>

              <div className="flex items-center gap-2.5 sm:gap-4">
                <span className="text-base font-black tabular-nums text-white drop-shadow-[0_2px_0_#000] sm:text-xl">
                  {Math.max(1, roomPlayers.length)}/{activeRoom.playerCount}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(activeRoom.code).catch(() => {});
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                    sfx.click();
                  }}
                  title="Copiar código de la sala"
                  className="flex items-center gap-2 rounded-full border-2 border-[#312e81] bg-[#0b0e2e] px-3.5 py-1 shadow-inner transition active:scale-95"
                >
                  <span className="text-xs font-black text-white sm:text-sm">
                    Código de la sala:
                  </span>
                  <span className="text-sm font-black tracking-wider text-[#facc15] sm:text-lg">
                    {activeRoom.code}
                  </span>
                  {copiedCode ? (
                    <Check size={14} strokeWidth={3} className="text-[#4ade80]" />
                  ) : (
                    <Copy size={13} className="text-sky-300" />
                  )}
                </button>
              </div>
            </div>

            {/* Right-aligned Listo & Invitar amigos bar */}
            <div className="relative z-10 flex items-center justify-between px-4 pt-1.5 pb-1 sm:px-5">
              {onInviteFriendToRoom && acceptedFriends.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setShowFriendInvitePicker((v) => !v);
                  }}
                  className="stumble-btn flex items-center gap-1.5 rounded-lg border-2 border-[#14532d] bg-[#22c55e] px-3 py-1 text-xs font-black text-white shadow-[0_2px_0_#14532d]"
                >
                  <Send size={13} />
                  {showFriendInvitePicker ? 'Cerrar lista de amigos' : `Invitar amigo (${acceptedFriends.length})`}
                </button>
              ) : (
                <span />
              )}
              <span className="text-xs font-black text-white drop-shadow-[0_1px_1px_#000] sm:text-sm">
                Listo
              </span>
            </div>

            {showFriendInvitePicker && onInviteFriendToRoom && (
              <div className="relative z-10 mx-3 mb-2 flex flex-wrap gap-2 rounded-xl border-2 border-[#38bdf8] bg-[#0f173d]/90 p-2.5 sm:mx-4">
                {acceptedFriends.map((friend) => {
                  const alreadyInRoom = roomPlayers.some((rp) => rp.uid === friend.friendUid);
                  const sent = Boolean(invitedFriendUids[friend.friendUid]);
                  return (
                    <button
                      key={friend.pairId}
                      type="button"
                      disabled={alreadyInRoom || sent}
                      onClick={() => {
                        sfx.click();
                        void onInviteFriendToRoom(friend).then((res) => {
                          if (res.ok) {
                            setInvitedFriendUids((prev) => ({ ...prev, [friend.friendUid]: true }));
                          }
                        });
                      }}
                      className="stumble-btn flex items-center gap-2 rounded-lg border border-[#3b82f6] bg-[#1e3a8a] px-2.5 py-1.5 text-xs font-black text-white disabled:opacity-55"
                    >
                      <span className="max-w-[130px] truncate">
                        <RichNameText text={friend.friendName} />
                      </span>
                      <span className="text-[#fde047]">
                        {alreadyInRoom ? 'En sala' : sent ? 'Enviada' : '+ Invitar'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Player list */}
            <div className="custom-scroll relative z-10 flex flex-1 flex-col gap-2 overflow-y-auto px-3 pb-3 sm:px-4">
              {roomPlayers.map((rp) => {
                const rowIsHost = rp.uid === activeRoom.hostUid;
                const isSelf = Boolean(authUid && rp.uid === authUid);
                const relation = friendships.find((f) => f.friendUid === rp.uid);
                const reqSent = Boolean(addedPlayerUids[rp.uid]);
                return (
                  <div
                    key={rp.uid}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#6366f1]/45 bg-gradient-to-r from-[#282b8f] via-[#3d44bd] to-[#282b8f] px-3.5 py-2 shadow-md sm:px-5 sm:py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="truncate font-black italic text-base text-white drop-shadow-[0_2px_0_#0f172a] sm:text-xl">
                        <RichNameText text={rp.name} />
                        {rowIsHost && <span className="ml-1.5 text-white">(Anfitrión)</span>}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5 sm:gap-3.5">
                      {!isSelf && (
                        relation?.status === 'accepted' ? (
                          <span className="rounded-lg border border-[#4ade80]/50 bg-[#14532d]/60 px-2.5 py-1 text-[11px] font-black text-[#bbf7d0]">
                            Amigo
                          </span>
                        ) : relation?.status === 'pending' || reqSent ? (
                          <span className="rounded-lg border border-[#facc15]/50 bg-[#713f12]/60 px-2.5 py-1 text-[11px] font-black text-[#fef08a]">
                            Solicitud enviada
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              sfx.click();
                              if (onAddPlayerAsFriend) {
                                void onAddPlayerAsFriend(rp.uid, rp.name, rp.skinId).then((res) => {
                                  if (res.ok) {
                                    setAddedPlayerUids((prev) => ({ ...prev, [rp.uid]: true }));
                                  }
                                });
                              } else {
                                navigator.clipboard?.writeText(roomLink).catch(() => {});
                              }
                            }}
                            className="stumble-btn flex items-center gap-1 rounded-lg border-2 border-[#14532d] bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#16a34a] px-2.5 py-1.5 text-[11px] font-black uppercase text-white shadow-[0_3px_0_#14532d] sm:px-3"
                          >
                            <UserPlus size={13} />
                            <span>Agregar amigo</span>
                          </button>
                        )
                      )}

                      {/* Glossy green checkmark */}
                      <div className="flex h-8 w-8 items-center justify-center sm:h-10 sm:w-10">
                        <svg viewBox="0 0 36 36" className="h-8 w-8 drop-shadow-[0_3px_0_#14532d] sm:h-9 sm:w-9">
                          <path
                            d="M5 19 L14 28 L31 8"
                            fill="none"
                            stroke="#14532d"
                            strokeWidth="8.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d="M5 19 L14 28 L31 8"
                            fill="none"
                            stroke="#4ade80"
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    </div>
                  </div>
                );
              })}

              {roomPlayers.length === 0 && (
                <div className="py-6 text-center text-sm font-black text-purple-100">
                  Sincronizando jugadores...
                </div>
              )}
            </div>

            {/* Bottom yellow warning strip inside panel */}
            <div className="relative z-10 mx-2.5 mb-2.5 rounded-lg bg-[#17194a] px-3 py-1.5 text-center sm:mx-3.5 sm:mb-3">
              <span className="text-[11px] font-black text-[#facc15] sm:text-sm">
                Atención: las partidas personalizadas no otorgan recompensas.
              </span>
            </div>
          </div>

          {/* Bottom footer bar matching image_c7131ddc.png */}
          <div className="grid shrink-0 grid-cols-1 items-end gap-2.5 md:grid-cols-[auto_1fr_1.35fr_auto] md:gap-4">
            {/* Left stacked badges: Ronda 1 & BOTS */}
            <div className="flex flex-col gap-1.5">
              <div className="flex overflow-hidden rounded-lg border-2 border-[#1e1b4b] bg-white shadow-md">
                <div className="flex w-20 items-center justify-center bg-[#17194a] px-2.5 py-1.5 text-xs font-black text-white sm:w-24">
                  Ronda 1
                </div>
                <div className="flex min-w-[140px] flex-1 items-center justify-center bg-white px-3 py-1.5 text-xs font-black text-[#0f172a] sm:min-w-[168px]">
                  <span className="truncate">{firstRoundLabel}</span>
                </div>
              </div>

              <div className="flex overflow-hidden rounded-lg border-2 border-[#1e1b4b] bg-white shadow-md">
                <div className="flex w-20 items-center justify-center bg-[#17194a] px-2.5 py-1.5 text-xs font-black text-white sm:w-24">
                  BOTS
                </div>
                <div className="flex min-w-[140px] flex-1 items-center justify-center bg-white px-3 py-1.5 text-xs font-black text-[#0f172a] sm:min-w-[168px]">
                  {activeRoom.useBots ? 'Activado' : 'Desactivado'}
                </div>
              </div>
            </div>

            {/* Center-left: Habilidades card */}
            <div className="flex flex-col items-center gap-1">
              <span className="text-xs font-black text-white drop-shadow-[0_1px_1px_#000] sm:text-sm">
                Habilidades
              </span>
              <div className="flex h-16 w-full items-center justify-center rounded-xl border border-white/15 bg-white/15 px-4 text-center backdrop-blur-sm sm:h-[74px]">
                <span className="text-base font-black text-white drop-shadow-[0_2px_0_rgba(15,23,42,0.75)] sm:text-xl">
                  Todas permitidas
                </span>
              </div>
            </div>

            {/* Center-right: Group start notice card */}
            <div className="flex h-16 items-center justify-center rounded-xl border border-white/15 bg-white/15 px-4 text-center backdrop-blur-sm sm:h-[82px]">
              <p className="text-xs font-black leading-snug text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.85)] sm:text-sm">
                Tu grupo se reunirá una vez pulses «Jugar». Solo el anfitrión del grupo puede
                empezar la partida.
              </p>
            </div>

            {/* Right: Golden Jugar button */}
            <button
              type="button"
              onClick={() => {
                if (!isHost || !onStartOnlineRoom) return;
                setStarting(true);
                sfx.click();
                void onStartOnlineRoom().finally(() => setStarting(false));
              }}
              disabled={!isHost || starting}
              className="stumble-btn h-14 min-w-[140px] rounded-xl border-[3px] border-[#78350f] bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] px-7 shadow-[0_5px_0_#78350f] disabled:cursor-not-allowed disabled:opacity-65 sm:h-[68px] sm:min-w-[175px]"
            >
              <span className="stumble-text text-2xl sm:text-3xl">
                {!isHost ? 'Esperando' : starting ? 'Iniciando...' : 'Jugar'}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const sliderPct = ((playerCount - 2) / 30) * 100;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-gradient-to-br from-[#6d28d9] via-[#5b21b6] to-[#4f46e5] select-none">
      {/* Top Bar matching Grupo personalizado */}
      <header className="flex shrink-0 items-center justify-between border-b-2 border-[#a855f7]/35 bg-[#4c1d95]/85 px-3 py-2 sm:px-6 sm:py-2.5">
        <button
          onClick={() => {
            sfx.click();
            onClose();
          }}
          className="stumble-btn flex h-10 w-12 items-center justify-center rounded-xl border-2 border-[#7f1d1d] bg-gradient-to-b from-[#fb923c] via-[#ef4444] to-[#dc2626] text-white shadow-[0_4px_0_#7f1d1d]"
          aria-label="Volver"
        >
          <ChevronLeft size={26} strokeWidth={3.5} />
        </button>

        <h1 className="stumble-text text-xl sm:text-3xl tracking-wide">Grupo personalizado</h1>

        <div className="flex flex-col items-end leading-tight">
          <span className="text-[11px] sm:text-xs font-black text-[#38bdf8] drop-shadow-[0_1px_0_#000]">
            Versión: 1.1-CB
          </span>
          <span className="text-[11px] sm:text-xs font-black text-[#facc15] drop-shadow-[0_1px_0_#000]">
            Server: EU
          </span>
        </div>
      </header>

      {/* Main Custom Group Panel */}
      <div className="custom-scroll flex flex-1 flex-col items-center justify-center overflow-y-auto px-3 py-3 sm:px-6">
        <div className="flex w-full max-w-4xl flex-col gap-2.5 rounded-2xl border border-white/15 bg-[#4c1d95]/55 p-3 shadow-2xl sm:gap-3 sm:p-5">
          {/* Máximo de jugadores + IA checkbox */}
          <div className="flex flex-col gap-2 rounded-xl bg-[#5b21b6]/55 p-2.5 sm:p-3">
            <div className="flex items-center gap-3">
              <div className="w-36 shrink-0 rounded-lg bg-[#0f173d] px-2.5 py-2 text-center sm:w-52">
                <span className="text-xs font-black text-white sm:text-sm">Máximo de jugadores</span>
              </div>

              <div className="relative flex flex-1 items-center py-2">
                <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-[#78350f] bg-[#1e1b4b]">
                  <div
                    className="h-full bg-gradient-to-r from-[#f59e0b] to-[#fde047]"
                    style={{ width: `${sliderPct}%` }}
                  />
                </div>
                <div
                  className="pointer-events-none absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-[#78350f] bg-gradient-to-b from-[#fde047] to-[#f59e0b] shadow-[0_3px_0_#78350f]"
                  style={{ left: `${sliderPct}%` }}
                />
                <input
                  type="range"
                  min={2}
                  max={32}
                  value={playerCount}
                  onChange={(e) => setPlayerCount(Number(e.target.value))}
                  aria-label="Máximo de jugadores"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </div>

              <div className="w-14 shrink-0 rounded-lg border-2 border-[#cbd5e1] bg-white py-1 text-center shadow-inner sm:w-16">
                <span className="text-base font-black tabular-nums text-[#0f172a] sm:text-lg">
                  {playerCount}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pr-0.5">
              <span className="text-xs font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.85)] sm:text-sm">
                Llena las posiciones abiertas con Stumblers de la IA
              </span>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setUseBots((v) => !v);
                }}
                aria-label="Llena las posiciones abiertas con Stumblers de la IA"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-[#94a3b8] bg-white shadow-inner"
              >
                {useBots && <Check size={18} strokeWidth={3.5} className="text-[#16a34a]" />}
              </button>
            </div>
          </div>

          {/* Rondas: 1, 2, 3 */}
          <div className="flex items-center gap-3 rounded-xl bg-[#5b21b6]/55 px-2.5 py-2 sm:px-3">
            <div className="w-36 shrink-0 rounded-lg bg-[#0f173d] px-2.5 py-2 text-center sm:w-52">
              <span className="text-xs font-black text-white sm:text-sm">Rondas</span>
            </div>
            <div className="flex flex-1 items-center justify-center gap-2.5 sm:gap-4">
              {[1, 2, 3].map((n) => {
                const active = rounds === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setRounds(n);
                    }}
                    className={`stumble-btn h-9 w-20 rounded-lg border-2 sm:w-28 ${
                      active
                        ? 'border-[#854d0e] bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#eab308] shadow-[0_3px_0_#713f12]'
                        : 'border-[#334155] bg-gradient-to-b from-[#94a3b8] to-[#64748b] shadow-[0_3px_0_#1e293b]'
                    }`}
                  >
                    <span className="stumble-text-sm text-base sm:text-lg">{n}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Ronda 1..3 rows */}
          <div className="flex flex-col gap-2">
            {Array.from({ length: rounds }).map((_, idx) => {
              const chosen = roundMaps[idx] ?? 'random';
              return (
                <div
                  key={idx}
                  className="flex items-center gap-2 rounded-xl bg-[#5b21b6]/55 px-2.5 py-1.5 sm:gap-3 sm:px-3 sm:py-2"
                >
                  <div className="w-24 shrink-0 rounded-lg bg-[#0f173d] px-2 py-2 text-center sm:w-52">
                    <span className="text-xs font-black text-white sm:text-sm">Ronda {idx + 1}</span>
                  </div>

                  <div className="flex-1 truncate rounded-lg border-2 border-[#cbd5e1] bg-white px-3 py-1.5 text-center shadow-inner">
                    <span className="text-xs font-black text-[#0f172a] sm:text-sm">
                      {getRoundMapLabel(chosen)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setSelectingRoundIdx(idx);
                    }}
                    className="stumble-btn shrink-0 rounded-lg border-2 border-[#854d0e] bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#f59e0b] px-3 py-1.5 shadow-[0_3px_0_#78350f] sm:px-4"
                  >
                    <span className="text-xs font-black text-[#0f172a] sm:text-sm">Seleccionar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRandomizeRound(idx)}
                    title="Mapa aleatorio"
                    className="stumble-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-[#1e3a8a] bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] shadow-[0_3px_0_#172554]"
                  >
                    <BlueDieIcon />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Nota bar */}
          <div className="rounded-lg bg-[#0f173d] px-3 py-1.5 text-center">
            <span className="text-[11px] font-black text-[#facc15] sm:text-xs">
              Nota: las partidas personalizadas no otorgan recompensas.
            </span>
          </div>

          {joinError && !showJoinModal && (
            <p className="text-center text-xs font-black text-[#fca5a5]">{joinError}</p>
          )}
        </div>

        {/* Bottom Footer Actions */}
        <div className="mt-3 flex w-full max-w-4xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setShowJoinModal(true);
            }}
            className="stumble-btn rounded-xl border-2 border-[#1e3a8a] bg-[#0f173d]/90 px-4 py-2.5 text-xs font-black uppercase text-sky-200 shadow-[0_4px_0_#091431]"
          >
            Unirse con código
          </button>

          <button
            type="button"
            disabled={creating}
            onClick={() => {
              sfx.click();
              setCreating(true);
              setJoinError(null);
              const activeRoundMaps = roundMaps.slice(0, rounds);
              const maybePromise = onStartParty(
                {
                  mode: 'classic',
                  rounds,
                  playerCount: useBots ? playerCount : Math.max(1, playerCount),
                  useBots,
                  mapId: activeRoundMaps[0] || 'random',
                  roundMaps: activeRoundMaps,
                },
                code
              );
              if (maybePromise && typeof maybePromise.then === 'function') {
                void maybePromise
                  .then((res) => {
                    if (res && !res.ok) {
                      setJoinError(res.error || 'No se pudo crear la sala.');
                    }
                  })
                  .finally(() => setCreating(false));
              } else {
                setCreating(false);
              }
            }}
            className="stumble-btn min-w-[165px] rounded-xl border-2 border-[#854d0e] bg-gradient-to-b from-[#fde047] via-[#facc15] to-[#eab308] px-8 py-2.5 shadow-[0_5px_0_#78350f] disabled:opacity-55 sm:min-w-[215px] sm:py-3"
          >
            <span className="stumble-text text-2xl sm:text-3xl">
              {creating ? 'Creando...' : 'Crear'}
            </span>
          </button>
        </div>
      </div>

      {/* Round Map Picker Modal */}
      {selectingRoundIdx !== null && (
        <ModalShell
          title={`Mapa · Ronda ${selectingRoundIdx + 1}`}
          onClose={() => setSelectingRoundIdx(null)}
          maxWidth="max-w-3xl"
        >
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setRoundMaps((prev) =>
                  prev.map((v, i) => (i === selectingRoundIdx ? 'random' : v))
                );
                setSelectingRoundIdx(null);
              }}
              className="stumble-btn flex h-24 flex-col justify-between rounded-xl border-2 border-[#fde047] bg-gradient-to-br from-[#6d28d9] to-[#1e1b4b] p-3 text-left shadow-[0_4px_0_#091431]"
            >
              <span className="w-fit rounded bg-[#091431]/80 px-2 py-0.5 text-[10px] font-black uppercase text-[#fde047]">
                ALEATORIO
              </span>
              <span className="stumble-text text-base">Todos los mapas</span>
            </button>

            {MAPS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  sfx.click();
                  setRoundMaps((prev) =>
                    prev.map((v, i) => (i === selectingRoundIdx ? m.id : v))
                  );
                  setSelectingRoundIdx(null);
                }}
                style={{ background: `linear-gradient(155deg, ${m.bgFrom}, ${m.bgTo})` }}
                className="stumble-btn flex h-24 flex-col justify-between rounded-xl border-2 border-white/80 p-3 text-left shadow-[0_4px_0_#091431]"
              >
                <span className="w-fit rounded bg-[#091431]/80 px-2 py-0.5 text-[10px] font-black uppercase text-[#fde047]">
                  {m.id.endsWith('_respawn')
                    ? 'PRÁCTICA'
                    : m.mode === 'race'
                      ? 'CARRERA'
                      : 'SUPERVIVENCIA'}
                </span>
                <span className="stumble-text text-base leading-tight">{m.name}</span>
              </button>
            ))}
          </div>
        </ModalShell>
      )}

      {/* Join by Code / Online Auth Sub-Modal */}
      {showJoinModal && (
        <ModalShell title="Unirse a sala" onClose={() => setShowJoinModal(false)} maxWidth="max-w-md">
          <div className="flex flex-col gap-3">

            <div className="rounded-xl border-2 border-[#38bdf8] bg-[#0a1d4d] p-3">
              <label className="text-xs font-black uppercase text-sky-200">
                Código de sala
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  value={joinInput}
                  onChange={(e) => {
                    setJoinInput(e.target.value.toUpperCase());
                    if (joinError) setJoinError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleJoin();
                  }}
                  placeholder="Ej: K7M9XP"
                  className="flex-1 rounded-lg border-2 border-[#2563eb] bg-[#091431] px-3 py-2 text-sm font-black uppercase tracking-widest text-[#fde047] outline-none placeholder:text-sky-400/50"
                />
                <button
                  onClick={() => {
                    void handleJoin();
                  }}
                  disabled={joining}
                  className="stumble-btn shrink-0 rounded-lg border-2 border-[#14532d] bg-[#22c55e] px-4 py-2 text-xs font-black uppercase text-white disabled:opacity-50"
                >
                  {joining ? '...' : 'Unirse'}
                </button>
              </div>
              {joinError && (
                <p className="mt-1.5 text-xs font-bold text-[#fca5a5]">{joinError}</p>
              )}
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
};

export const NewsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <ModalShell title="Beta Cerrada Año Nuevo 2027" onClose={onClose} maxWidth="max-w-md">
    <img src={JONBTC_LOGO_URL} alt="Stumble JonBTC" className="mb-3 h-40 w-full rounded-xl border-2 border-[#facc15] object-cover" />
    <ul className="space-y-2 text-sm font-bold text-sky-100">
      <li>• <span className="text-[#fde047]">Esta versión NO ES FINAL</span> — Stumble Jonbtc - Beta Cerrada 2027 (Versión 1.1-CB).</li>
      <li>• Nuevo Lobby Nocturno de Año Nuevo 2027 con estrellas, letrero luminoso dorado, partículas y fuegos artificiales.</li>
      <li>• Nuevo Evento <span className="text-[#fde047]">Celebración Año Nuevo 2027</span> en Block Dash Respawn nocturno con pirotecnia.</li>
      <li>• Código de Creador secreto <span className="text-[#fde047]">2027</span> en la Tienda: +2.027 Gemas y gesto exclusivo <span className="text-[#fde047]">Feliz 2027 🎆</span> (barra M, G, Y, T).</li>
      <li>• Botones rápidos en el lobby para probar skins .glb y todos los mapas de la beta.</li>
    </ul>
  </ModalShell>
);

export const ProfileStatsModal: React.FC<{
  profile: PlayerProfile;
  onClose: () => void;
  onOpenSettings: () => void;
  onUpdateName: (name: string) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
}> = ({ profile, onClose, onOpenSettings, onUpdateName }) => {
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setNameInput(profile.name);
  }, [profile.name]);

  const handleSaveName = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError('Escribe un nombre.');
      return;
    }
    setSavingName(true);
    setNameError(null);
    try {
      const result = await onUpdateName(trimmed);
      if (!result.ok) {
        setNameError(result.error || 'Ese nombre ya está en uso.');
      } else {
        setNameInput(trimmed);
        setEditingName(false);
        sfx.click();
      }
    } finally {
      setSavingName(false);
    }
  };

  const handleCopyName = () => {
    sfx.click();
    try {
      void navigator.clipboard?.writeText(profile.name);
    } catch {
      // Ignore clipboard permission failures
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const tier = getRankTier(profile.rp);
  const xpCurrent = Math.max(0, Math.min(XP_PER_LEVEL, profile.xp % XP_PER_LEVEL));
  const xpPct = Math.round((xpCurrent / XP_PER_LEVEL) * 100);
  const winRate =
    profile.totalMatches > 0 ? Math.round((profile.totalWins / profile.totalMatches) * 100) : 0;
  const totalJumps = profile.missionsProgress?.m_jmp20 || 0;
  const totalAbilities = profile.missionsProgress?.m_ab5 || 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex flex-col overflow-hidden select-none">
      {/* Blue Header matching image_ab241539.png */}
      <header className="pointer-events-auto relative z-10 flex h-16 shrink-0 items-center justify-center border-b-[3px] border-[#0b132b] bg-gradient-to-b from-[#0b68d8] via-[#0455bf] to-[#03429c] px-4 shadow-[0_4px_0_rgba(9,20,49,0.3)]">
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onClose();
          }}
          aria-label="Volver"
          className="stumble-btn absolute left-3 flex h-10 w-14 items-center justify-center rounded-lg border-[2.5px] border-[#0b132b] bg-gradient-to-b from-[#ff6b52] via-[#ef4444] to-[#b91c1c] shadow-[0_3px_0_#7f1d1d] sm:left-5"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M15 5L8 12L15 19" stroke="#ffffff" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1
          className="text-3xl font-black tracking-wide text-white drop-shadow-[0_3px_0_#0b132b] sm:text-4xl"
          style={{ WebkitTextStroke: '2px #0b132b', paintOrder: 'stroke fill' }}
        >
          Perfil
        </h1>
      </header>

      {/* Main Split: Transparent Left (Live 3D character visible!) | Right Dark Slate-Blue Card */}
      <div className="relative flex flex-1 items-center justify-end p-4 sm:pr-10">
        <div className="pointer-events-auto flex max-h-[84vh] w-full max-w-[540px] flex-col overflow-hidden rounded-xl border-[3px] border-[#0b132b] bg-[#2a5680]/88 shadow-[0_12px_28px_rgba(0,0,0,0.4)]">
          {/* Card Header Bar: Copy | Name | Edit Pencil */}
          <div className="flex items-center justify-between gap-2 bg-[#071f3f] px-4 py-3">
            <button
              type="button"
              onClick={handleCopyName}
              title={copied ? '¡Copiado!' : 'Copiar nombre'}
              className="stumble-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/10 text-slate-200 hover:bg-white/20"
            >
              {copied ? <Check size={18} className="text-[#4ade80]" /> : <Copy size={18} />}
            </button>

            <span
              className="max-w-full truncate text-center text-2xl font-black uppercase tracking-wide text-white sm:text-3xl"
              style={{ WebkitTextStroke: '1px #040c24', paintOrder: 'stroke fill' }}
            >
              <RichNameText text={profile.name} />
            </span>

            <button
              type="button"
              onClick={() => {
                sfx.click();
                setNameInput(profile.name);
                setNameError(null);
                setEditingName((v) => !v);
              }}
              aria-label="Editar nombre"
              className="stumble-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/10 text-slate-200 hover:bg-white/20"
            >
              <Pencil size={18} />
            </button>
          </div>

          {/* Inline Name Editor */}
          {editingName && (
            <div className="border-b-2 border-[#0b132b] bg-[#0b264d] px-4 py-3">
              <div className="flex items-center justify-between text-[10px] font-black uppercase">
                <span className="text-sky-200">Nombre de jugador</span>
                <span className="text-emerald-400">Nombre único global Online</span>
              </div>
              <div className="mt-1.5 flex gap-2">
                <input
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      void handleSaveName();
                    }
                  }}
                  placeholder="TuNombrePro"
                  className="min-w-0 flex-1 rounded-lg border-2 border-[#38bdf8] bg-[#06152e] px-3 py-1.5 text-sm font-bold text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveName()}
                  disabled={savingName}
                  className="stumble-btn shrink-0 rounded-lg border-2 border-[#14532d] bg-[#22c55e] px-3.5 py-1.5 text-xs font-black uppercase text-white disabled:opacity-50"
                >
                  {savingName ? '...' : 'Guardar'}
                </button>
              </div>
              {nameError && <p className="mt-1 text-xs font-bold text-[#fca5a5]">{nameError}</p>}
            </div>
          )}

          {/* Level Hexagon Badge + Cyan Glossy XP Bar */}
          <div className="flex items-center gap-3 border-b-2 border-[#0c2647] bg-[#164a7c]/95 px-5 py-4">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center border-[3px] border-white bg-gradient-to-b from-[#67e8f9] via-[#06b6d4] to-[#0284c7] shadow-lg"
              style={{
                clipPath: 'polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)',
              }}
            >
              <span
                className="text-2xl font-black text-white drop-shadow"
                style={{ WebkitTextStroke: '1.2px #0b132b', paintOrder: 'stroke fill' }}
              >
                {profile.level}
              </span>
            </div>

            <div className="relative h-7 flex-1 overflow-hidden rounded-md border-[2.5px] border-[#0b132b] bg-[#08172b] shadow-inner">
              <div
                className="h-full bg-gradient-to-r from-[#06b6d4] via-[#22d3ee] to-[#7dd3fc] transition-all"
                style={{ width: `${Math.max(4, xpPct)}%` }}
              />
              <span
                className="absolute inset-0 flex items-center justify-center text-sm font-black tabular-nums text-white"
                style={{ WebkitTextStroke: '1px #0b132b', paintOrder: 'stroke fill' }}
              >
                {xpCurrent}/{XP_PER_LEVEL}
              </span>
            </div>
          </div>

          {/* Trophies (Copas) & Crowns (Coronas) Row matching image_ab241539.png */}
          <div className="flex flex-wrap items-center justify-center gap-5 border-b-2 border-[#0c2647]/60 bg-[#133b69]/80 px-5 py-3.5 sm:gap-8">
            <div className="flex items-center gap-2">
              <Award size={30} className="text-[#facc15] drop-shadow-[0_2px_0_#78350f]" />
              <div className="rounded-md bg-[#071a33] px-4 py-1 text-center text-sm font-black tabular-nums text-white">
                {profile.rp.toLocaleString('es-ES')}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <CrownIcon size={30} />
              <div className="rounded-md bg-[#071a33] px-4 py-1 text-center text-sm font-black tabular-nums text-white">
                {profile.crowns.toLocaleString('es-ES')}
              </div>
            </div>
          </div>

          {/* Clean Secondary Stats inside card */}
          <div className="custom-scroll flex flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-lg bg-[#0d294a]/75 p-2.5">
                <div className="text-lg font-black tabular-nums text-[#4ade80]">
                  {profile.totalWins.toLocaleString('es-ES')}
                </div>
                <div className="text-[10px] font-black uppercase text-sky-200">Victorias</div>
              </div>
              <div className="rounded-lg bg-[#0d294a]/75 p-2.5">
                <div className="text-lg font-black tabular-nums text-white">
                  {profile.totalMatches.toLocaleString('es-ES')}
                </div>
                <div className="text-[10px] font-black uppercase text-sky-200">Partidas</div>
              </div>
              <div className="rounded-lg bg-[#0d294a]/75 p-2.5">
                <div className="text-lg font-black tabular-nums text-[#67e8f9]">{winRate}%</div>
                <div className="text-[10px] font-black uppercase text-sky-200">% Win</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-black text-white">
              <div className="flex items-center justify-between rounded-lg bg-[#0a203b]/80 px-3 py-2">
                <span className="flex items-center gap-1.5 text-sky-200">
                  <GemIcon size={15} /> Gemas
                </span>
                <span className="tabular-nums text-[#4ade80]">{profile.gems.toLocaleString('es-ES')}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#0a203b]/80 px-3 py-2">
                <span className="flex items-center gap-1.5 text-sky-200">
                  <TokenIcon size={15} /> Fichas
                </span>
                <span className="tabular-nums text-[#e879f9]">{profile.tokens.toLocaleString('es-ES')}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#0a203b]/80 px-3 py-2">
                <span className="flex items-center gap-1.5 text-sky-200">
                  <Shield size={14} style={{ color: tier.color }} /> Rango
                </span>
                <span>{tier.name}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#0a203b]/80 px-3 py-2">
                <span className="flex items-center gap-1.5 text-sky-200">
                  <Zap size={14} className="text-[#facc15]" /> XP Pase
                </span>
                <span className="tabular-nums">{profile.passXp.toLocaleString('es-ES')}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#0a203b]/80 px-3 py-2">
                <span className="text-sky-200">Saltos</span>
                <span className="tabular-nums">{totalJumps.toLocaleString('es-ES')}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#0a203b]/80 px-3 py-2">
                <span className="text-sky-200">Habilidades usadas</span>
                <span className="tabular-nums">{totalAbilities.toLocaleString('es-ES')}</span>
              </div>
            </div>

            <div className="mt-auto flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onOpenSettings();
                }}
                className="stumble-btn rounded-lg border-2 border-[#0b132b] bg-[#2563eb] px-4 py-1.5 text-xs font-black uppercase text-white shadow-[0_3px_0_#0b132b]"
              >
                Ajustes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const CONTROL_FIELDS: { key: keyof ControlBindings; label: string }[] = [
  { key: 'up', label: 'Arriba' },
  { key: 'down', label: 'Abajo' },
  { key: 'left', label: 'Izquierda' },
  { key: 'right', label: 'Derecha' },
  { key: 'jump', label: 'Saltar / Salvada' },
  { key: 'dive', label: 'Plancha / Dive' },
  { key: 'emote1', label: 'Gesto 1' },
  { key: 'emote2', label: 'Gesto 2' },
  { key: 'emote3', label: 'Gesto 3' },
  { key: 'emote4', label: 'Gesto 4' },
  { key: 'ability1', label: 'Habilidad 1' },
  { key: 'ability2', label: 'Habilidad 2' },
  { key: 'ability3', label: 'Habilidad 3' },
  { key: 'ability4', label: 'Habilidad 4' },
];

type SettingsTab = 'general' | 'sound' | 'graphics' | 'interface' | 'input' | 'camera';

const SETTINGS_PREFS_KEY = 'stumble_jonbtc_ui_prefs_v1';
const LANGUAGES = ['Español', 'English', 'Português'] as const;
const SERVER_REGIONS = ['EU', 'NA', 'SA', 'AS'] as const;
const CAMERA_SENS = ['Baja', 'Media', 'Alta'] as const;

interface UiPrefs {
  language: string;
  serverRegion: string;
  inGameNotifications: boolean;
  cameraSensitivity: string;
  cameraShake: boolean;
}

function loadUiPrefs(): UiPrefs {
  try {
    const raw = window.localStorage.getItem(SETTINGS_PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<UiPrefs>;
      return {
        language: typeof p.language === 'string' ? p.language : 'Español',
        serverRegion: typeof p.serverRegion === 'string' ? p.serverRegion : 'EU',
        inGameNotifications: Boolean(p.inGameNotifications),
        cameraSensitivity: typeof p.cameraSensitivity === 'string' ? p.cameraSensitivity : 'Media',
        cameraShake: p.cameraShake !== false,
      };
    }
  } catch {
    // Ignore storage issues
  }
  return {
    language: 'Español',
    serverRegion: 'EU',
    inGameNotifications: false,
    cameraSensitivity: 'Media',
    cameraShake: true,
  };
}

const FirebaseFlameIcon: React.FC = () => (
  <svg viewBox="0 0 32 32" className="h-9 w-9 shrink-0 drop-shadow-[0_2px_2px_rgba(0,0,0,0.45)]" aria-hidden="true">
    <path d="M8.5 23.8 11.4 5.2c.15-.9 1.38-1.08 1.78-.25l3.08 6.42-7.76 12.43z" fill="#ffa000" />
    <path d="M8.5 23.8 16.26 11.37l4.22 8.8-11.98 3.63z" fill="#f57c00" />
    <path d="M23.5 23.8l-1.9-12.1c-.14-.88-1.25-1.18-1.82-.48L8.5 23.8l7.02 3.94a1.9 1.9 0 0 0 1.86 0L23.5 23.8z" fill="#ffca28" />
  </svg>
);

const YellowActionBtn: React.FC<{
  label: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'yellow' | 'red';
}> = ({ label, onClick, disabled, variant = 'yellow' }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={() => {
      sfx.click();
      onClick();
    }}
    className={`stumble-btn flex h-10 min-w-[126px] shrink-0 items-center justify-center rounded-lg border-2 px-5 shadow-[0_3px_0_rgba(0,0,0,0.4)] disabled:opacity-55 sm:h-11 sm:min-w-[152px] ${
      variant === 'red'
        ? 'border-[#5c1111] bg-gradient-to-b from-[#f87171] via-[#ef4444] to-[#b91c1c]'
        : 'border-[#5c3605] bg-gradient-to-b from-[#ffe94d] via-[#fbbf24] to-[#d97706]'
    }`}
  >
    <span className="stumble-text text-base tracking-wide [paint-order:stroke_fill] sm:text-lg">
      {label}
    </span>
  </button>
);

const ArrowSelector: React.FC<{
  value: string;
  onPrev: () => void;
  onNext: () => void;
}> = ({ value, onPrev, onNext }) => (
  <div className="flex shrink-0 items-center overflow-hidden rounded-lg border-2 border-[#08224f] bg-[#02050d] shadow-[0_3px_0_rgba(0,0,0,0.4)]">
    <button
      type="button"
      onClick={() => {
        sfx.click();
        onPrev();
      }}
      aria-label="Anterior"
      className="stumble-btn flex h-10 w-11 items-center justify-center border-r-2 border-[#5c3605] bg-gradient-to-b from-[#ffe94d] via-[#fbbf24] to-[#d97706] sm:h-11 sm:w-12"
    >
      <ChevronLeft size={24} strokeWidth={3.5} className="text-white drop-shadow-[0_1.5px_0_#0e1e47]" />
    </button>
    <div className="flex h-10 min-w-[92px] items-center justify-center px-3 sm:h-11 sm:min-w-[130px]">
      <span className="stumble-text text-base [paint-order:stroke_fill] sm:text-lg">{value}</span>
    </div>
    <button
      type="button"
      onClick={() => {
        sfx.click();
        onNext();
      }}
      aria-label="Siguiente"
      className="stumble-btn flex h-10 w-11 items-center justify-center border-l-2 border-[#5c3605] bg-gradient-to-b from-[#ffe94d] via-[#fbbf24] to-[#d97706] sm:h-11 sm:w-12"
    >
      <ChevronRight size={24} strokeWidth={3.5} className="text-white drop-shadow-[0_1.5px_0_#0e1e47]" />
    </button>
  </div>
);

const SETTINGS_TABS: { id: SettingsTab; label: string }[] = [
  { id: 'general', label: 'GENERAL' },
  { id: 'sound', label: 'SONIDO' },
  { id: 'graphics', label: 'GRÁFICOS' },
  { id: 'interface', label: 'INTERFAZ' },
  { id: 'input', label: 'ENTRADA' },
  { id: 'camera', label: 'CÁMARA' },
];

export const SettingsModal: React.FC<{
  profile: PlayerProfile;
  authEmail: string | null;
  authLoading: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onClose: () => void;
  onUpdateControls: (next: ControlBindings) => void;
  onToggleMute: () => void;
  onToggleQuality: () => void;
  onResetProfile: () => void;
}> = ({
  profile,
  authEmail,
  authLoading,
  onSignIn,
  onSignOut,
  onClose,
  onUpdateControls,
  onToggleMute,
  onToggleQuality,
  onResetProfile,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [prefs, setPrefs] = useState<UiPrefs>(loadUiPrefs);
  const [listeningKey, setListeningKey] = useState<keyof ControlBindings | null>(null);
  const [zipMsg, setZipMsg] = useState<string | null>(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => Boolean(document.fullscreenElement));
  const [fsError, setFsError] = useState<string | null>(null);
  const controls = profile.controls || DEFAULT_CONTROLS;

  const updatePrefs = (patch: Partial<UiPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(SETTINGS_PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    setFsError(null);
    try {
      if (!document.fullscreenElement) {
        if (!document.documentElement.requestFullscreen) {
          setFsError('Tu navegador no admite pantalla completa aquí.');
          return;
        }
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setFsError('No se pudo activar pantalla completa en esta vista.');
    }
  };

  useEffect(() => {
    if (!listeningKey) return;
    let suppressNextClick = false;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningKey(null);
        return;
      }
      onUpdateControls({ ...controls, [listeningKey]: e.code });
      setListeningKey(null);
      sfx.click();
    };
    const onMouseDown = (e: MouseEvent) => {
      const mCode = mouseButtonToCode(e.button);
      if (!mCode) return;
      e.preventDefault();
      e.stopPropagation();
      suppressNextClick = true;
      onUpdateControls({ ...controls, [listeningKey]: mCode });
      setListeningKey(null);
      sfx.click();
    };
    const onClickCapture = (e: MouseEvent) => {
      if (!suppressNextClick) return;
      suppressNextClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const onSuppress = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('mousedown', onMouseDown, true);
    window.addEventListener('click', onClickCapture, true);
    window.addEventListener('contextmenu', onSuppress, true);
    window.addEventListener('auxclick', onSuppress, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('mousedown', onMouseDown, true);
      window.removeEventListener('click', onClickCapture, true);
      window.removeEventListener('contextmenu', onSuppress, true);
      window.removeEventListener('auxclick', onSuppress, true);
    };
  }, [listeningKey, controls, onUpdateControls]);

  const cycleLanguage = () => {
    const idx = LANGUAGES.indexOf(prefs.language as (typeof LANGUAGES)[number]);
    updatePrefs({ language: LANGUAGES[(idx + 1) % LANGUAGES.length] });
  };

  const cycleRegion = () => {
    const idx = SERVER_REGIONS.indexOf(prefs.serverRegion as (typeof SERVER_REGIONS)[number]);
    updatePrefs({ serverRegion: SERVER_REGIONS[(idx + 1) % SERVER_REGIONS.length] });
  };

  const cycleCamSens = (dir: 1 | -1) => {
    const idx = CAMERA_SENS.indexOf(prefs.cameraSensitivity as (typeof CAMERA_SENS)[number]);
    const base = idx === -1 ? 1 : idx;
    const next = (base + dir + CAMERA_SENS.length) % CAMERA_SENS.length;
    updatePrefs({ cameraSensitivity: CAMERA_SENS[next] });
  };

  const activeTabLabel = SETTINGS_TABS.find((t) => t.id === activeTab)?.label || 'GENERAL';

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-40 flex flex-col overflow-hidden select-none"
      style={{
        background:
          'radial-gradient(circle at 12% 16%, rgba(124, 92, 245, 0.72) 0%, rgba(124, 92, 245, 0) 48%), linear-gradient(180deg, #5663e8 0%, #2c91e6 55%, #46ccf2 100%)',
      }}
    >
      {/* Top glossy royal-blue header matching reference image_b8e8c930.png */}
      <header
        className="relative flex h-[60px] shrink-0 items-center justify-between border-b-[3px] border-[#03184a] px-3 shadow-[0_4px_12px_rgba(2,12,42,0.55)] sm:h-[68px] sm:px-5"
        style={{
          background:
            'repeating-linear-gradient(125deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 56px, transparent 56px, transparent 118px), linear-gradient(180deg, #0b73f5 0%, #0653c4 58%, #03378c 100%)',
        }}
      >
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onClose();
          }}
          aria-label="Volver"
          className="stumble-btn flex h-10 w-16 items-center justify-center rounded-lg border-2 border-[#4f0d0d] bg-gradient-to-b from-[#ff6955] via-[#ef4444] to-[#b91c1c] shadow-[0_3px_0_#4f0d0d] sm:h-11 sm:w-[74px]"
        >
          <ChevronLeft size={28} strokeWidth={3.5} className="text-white drop-shadow-[0_1.5px_0_#0e1e47]" />
        </button>

        <h2 className="stumble-text-lg absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-3xl tracking-wide [paint-order:stroke_fill] sm:text-4xl">
          Ajustes
        </h2>

        <span className="stumble-text-sm text-sm font-black text-[#fde047] [paint-order:stroke_fill] sm:text-base">
          Versión: 1.1-CB
        </span>
      </header>

      {/* Main scrollable content area */}
      <div className="custom-scroll flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5">
        <div className="mx-auto flex w-full max-w-[680px] flex-col gap-3">
          {/* Translucent Section Header Pill */}
          <div className="mx-auto flex w-full items-center justify-center rounded-md bg-[#0a2f6e]/55 py-1.5 shadow-inner backdrop-blur-[2px]">
            <span className="stumble-text text-lg tracking-wider [paint-order:stroke_fill] sm:text-xl">
              {activeTabLabel}
            </span>
          </div>

          {activeTab === 'general' && (
            <div className="mx-auto flex w-full max-w-[540px] flex-col gap-3">
              {/* Firebase Progress Row */}
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#083066] bg-gradient-to-r from-[#0e4280] via-[#124b8d] to-[#0c3c74] px-4 py-2.5 shadow-[0_3px_0_rgba(3,24,74,0.45)]">
                <div className="flex min-w-0 items-center gap-3">
                  <FirebaseFlameIcon />
                  <div className="min-w-0">
                    {authEmail ? (
                      <>
                        <div className="stumble-text-sm text-sm leading-tight text-white [paint-order:stroke_fill] sm:text-base">
                          Progreso sincronizado con Firebase
                        </div>
                        <div className="truncate text-xs font-black text-[#fde047]">{authEmail}</div>
                      </>
                    ) : (
                      <>
                        <div className="stumble-text-sm text-sm leading-tight text-white [paint-order:stroke_fill] sm:text-base">
                          Modo Online activo (Invitado)
                        </div>
                        <div className="text-[11px] font-bold text-[#bae6fd]">
                          Conecta Google (opcional) para respaldo entre dispositivos
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <YellowActionBtn
                  label={authLoading ? '...' : authEmail ? 'Salir' : 'Conectar'}
                  disabled={authLoading}
                  variant={authEmail ? 'red' : 'yellow'}
                  onClick={() => {
                    void (authEmail ? onSignOut() : onSignIn());
                  }}
                />
              </div>

              {/* Idioma */}
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#0e6b9c] bg-gradient-to-b from-[#34bce8] to-[#1d92cc] px-4 py-2.5 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="min-w-0">
                  <div className="stumble-text text-lg leading-tight [paint-order:stroke_fill] sm:text-xl">
                    Idioma
                  </div>
                  <div className="text-xs font-black text-[#fef08a] drop-shadow-[0_1.5px_0_#0e1e47] sm:text-sm">
                    {prefs.language}
                  </div>
                </div>
                <YellowActionBtn label="Cambiar" onClick={cycleLanguage} />
              </div>

              {/* Región del servidor */}
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#0e6b9c] bg-gradient-to-b from-[#34bce8] to-[#1d92cc] px-4 py-2.5 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="min-w-0">
                  <div className="stumble-text text-lg leading-tight [paint-order:stroke_fill] sm:text-xl">
                    Región del servidor
                  </div>
                  <div className="text-xs font-black text-[#fef08a] drop-shadow-[0_1.5px_0_#0e1e47] sm:text-sm">
                    Servidor: {prefs.serverRegion}
                  </div>
                </div>
                <YellowActionBtn label="Cambiar" onClick={cycleRegion} />
              </div>

              {/* Notificaciones en el juego */}
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#1d7db0] bg-gradient-to-b from-[#5acbe8] to-[#32a8cf] px-4 py-2.5 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="stumble-text text-base leading-tight [paint-order:stroke_fill] sm:text-xl">
                  Notificaciones en el juego
                </div>
                <ArrowSelector
                  value={prefs.inGameNotifications ? 'Sí' : 'No'}
                  onPrev={() => updatePrefs({ inGameNotifications: !prefs.inGameNotifications })}
                  onNext={() => updatePrefs({ inGameNotifications: !prefs.inGameNotifications })}
                />
              </div>

              {/* Enlace del juego */}
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#0e6b9c] bg-gradient-to-b from-[#34bce8] to-[#1d92cc] px-4 py-2.5 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 stumble-text text-lg leading-tight [paint-order:stroke_fill] sm:text-xl">
                    <Link2 size={18} /> Enlace del juego
                  </div>
                  <div className="text-xs font-black text-[#fef08a] drop-shadow-[0_1.5px_0_#0e1e47] sm:text-sm">
                    {copiedLink ? '¡Enlace copiado!' : 'Compartir con amigos'}
                  </div>
                </div>
                <YellowActionBtn
                  label={copiedLink ? 'Copiado' : 'Copiar'}
                  onClick={() => {
                    navigator.clipboard?.writeText(GAME_SHARE_URL).catch(() => {});
                    setCopiedLink(true);
                  }}
                />
              </div>

              {/* Instalar en iOS, Android y Windows .ZIP */}
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#0e6b9c] bg-gradient-to-b from-[#34bce8] to-[#1d92cc] px-4 py-2.5 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 stumble-text text-lg leading-tight [paint-order:stroke_fill] sm:text-xl">
                    <Download size={18} /> Instalar (iOS · Android · Win)
                  </div>
                  <div className="text-xs font-black text-[#fef08a] drop-shadow-[0_1.5px_0_#0e1e47]">
                    {zipMsg || 'App móvil iOS/Android + Windows .ZIP'}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <YellowActionBtn
                    label="Instalar"
                    onClick={() => setShowInstallModal(true)}
                  />
                  <YellowActionBtn
                    label=".ZIP"
                    onClick={() => {
                      void (async () => {
                        setZipMsg('Preparando Stumble_JonBTC_Windows.zip...');
                        const res = await downloadWindowsZip();
                        setZipMsg(
                          res.ok
                            ? '¡Listo! Extrae el .ZIP y ejecuta Instalar.vbs'
                            : res.error || 'Error al descargar.'
                        );
                      })();
                    }}
                  />
                </div>
              </div>
              {showInstallModal && (
                <InstallPlatformsModal onClose={() => setShowInstallModal(false)} />
              )}

              {/* Reiniciar Progreso */}
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#0e6b9c] bg-gradient-to-b from-[#34bce8] to-[#1d92cc] px-4 py-2.5 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="min-w-0">
                  <div className="stumble-text text-lg leading-tight [paint-order:stroke_fill] sm:text-xl">
                    Reiniciar progreso
                  </div>
                  <div className="text-xs font-black text-[#fef08a] drop-shadow-[0_1.5px_0_#0e1e47]">
                    Restablece estadísticas locales
                  </div>
                </div>
                <YellowActionBtn label="Reiniciar" variant="red" onClick={onResetProfile} />
              </div>
            </div>
          )}

          {activeTab === 'sound' && (
            <div className="mx-auto flex w-full max-w-[540px] flex-col gap-3">
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#1d7db0] bg-gradient-to-b from-[#5acbe8] to-[#32a8cf] px-4 py-3 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="flex items-center gap-2 stumble-text text-lg [paint-order:stroke_fill] sm:text-xl">
                  {profile.muted ? <VolumeX size={22} /> : <Volume2 size={22} />}
                  Sonido / Efectos
                </div>
                <ArrowSelector
                  value={profile.muted ? 'No' : 'Sí'}
                  onPrev={onToggleMute}
                  onNext={onToggleMute}
                />
              </div>
            </div>
          )}

          {activeTab === 'graphics' && (
            <div className="mx-auto flex w-full max-w-[540px] flex-col gap-3">
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#1d7db0] bg-gradient-to-b from-[#5acbe8] to-[#32a8cf] px-4 py-3 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="stumble-text text-lg [paint-order:stroke_fill] sm:text-xl">
                  Calidad sombras 3D
                </div>
                <ArrowSelector
                  value={profile.highQuality ? 'Alta' : 'Rápida'}
                  onPrev={onToggleQuality}
                  onNext={onToggleQuality}
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#1d7db0] bg-gradient-to-b from-[#5acbe8] to-[#32a8cf] px-4 py-3 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="flex items-center gap-2 stumble-text text-lg [paint-order:stroke_fill] sm:text-xl">
                  {isFullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
                  Pantalla completa
                </div>
                <ArrowSelector
                  value={isFullscreen ? 'Sí' : 'No'}
                  onPrev={() => {
                    void toggleFullscreen();
                  }}
                  onNext={() => {
                    void toggleFullscreen();
                  }}
                />
              </div>
              {fsError && (
                <p className="text-center text-xs font-black text-[#fef08a] drop-shadow-[0_1px_0_#000]">
                  {fsError}
                </p>
              )}
            </div>
          )}

          {activeTab === 'interface' && (
            <div className="mx-auto flex w-full max-w-[540px] flex-col gap-3">
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#1d7db0] bg-gradient-to-b from-[#5acbe8] to-[#32a8cf] px-4 py-3 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="stumble-text text-lg [paint-order:stroke_fill] sm:text-xl">
                  Notificaciones en el juego
                </div>
                <ArrowSelector
                  value={prefs.inGameNotifications ? 'Sí' : 'No'}
                  onPrev={() => updatePrefs({ inGameNotifications: !prefs.inGameNotifications })}
                  onNext={() => updatePrefs({ inGameNotifications: !prefs.inGameNotifications })}
                />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#0e6b9c] bg-gradient-to-b from-[#34bce8] to-[#1d92cc] px-4 py-2.5 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div>
                  <div className="stumble-text text-lg leading-tight [paint-order:stroke_fill] sm:text-xl">
                    Idioma de la interfaz
                  </div>
                  <div className="text-xs font-black text-[#fef08a] drop-shadow-[0_1.5px_0_#0e1e47]">
                    {prefs.language}
                  </div>
                </div>
                <YellowActionBtn label="Cambiar" onClick={cycleLanguage} />
              </div>
            </div>
          )}

          {activeTab === 'input' && (
            <div className="mx-auto flex w-full max-w-[580px] flex-col gap-3">
              <div className="flex items-center justify-between rounded-lg border-2 border-[#0e6b9c] bg-gradient-to-b from-[#34bce8] to-[#1d92cc] px-4 py-2.5 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <span className="flex items-center gap-2 stumble-text text-lg [paint-order:stroke_fill]">
                  <Keyboard size={20} /> Controles de teclado
                </span>
                <YellowActionBtn
                  label="Restablecer"
                  onClick={() => {
                    onUpdateControls({ ...DEFAULT_CONTROLS });
                    setListeningKey(null);
                  }}
                />
              </div>
              <div className="rounded-lg border border-[#1d7db0] bg-[#0a2f6e]/75 px-3 py-2 text-[11px] font-bold text-sky-100">
                Combo: pon la misma tecla en un <span className="font-black text-[#fde047]">Gesto</span> (o <span className="font-black text-[#fde047]">Baile</span>) y una <span className="font-black text-[#fde047]">Habilidad</span> para activarlos juntos y poder moverte o hacer doble salto mientras bailas.
              </div>
              <div className="grid grid-cols-2 gap-2">
                {CONTROL_FIELDS.map((field) => {
                  const active = listeningKey === field.key;
                  const keyCode = controls[field.key];
                  const isEmoteField = field.key.startsWith('emote');
                  const isAbilityField = field.key.startsWith('ability');
                  const hasCombo =
                    (isEmoteField &&
                      (['ability1', 'ability2', 'ability3', 'ability4'] as const).some(
                        (ak) => controls[ak] === keyCode
                      )) ||
                    (isAbilityField &&
                      (['emote1', 'emote2', 'emote3', 'emote4'] as const).some(
                        (ek) => controls[ek] === keyCode
                      ));
                  return (
                    <button
                      key={field.key}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setListeningKey(active ? null : field.key);
                      }}
                      className={`stumble-btn flex items-center justify-between rounded-lg border-2 px-3 py-2 text-xs font-black shadow-[0_2px_0_rgba(3,24,74,0.35)] ${
                        active
                          ? 'border-[#5c3605] bg-gradient-to-b from-[#ffe94d] to-[#f59e0b] text-[#0e1e47]'
                          : hasCombo
                            ? 'border-[#fde047] bg-[#0d3b86]/90 text-white'
                            : 'border-[#0e4280] bg-[#0a2f6e]/85 text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate pr-1 text-left">
                        <span className="truncate">{field.label}</span>
                        {hasCombo && !active && (
                          <span className="shrink-0 rounded bg-[#fde047] px-1 py-0.2 text-[9px] font-black text-[#0e1e47]">
                            COMBO
                          </span>
                        )}
                      </span>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-[11px] ${
                          active ? 'bg-[#0e1e47] text-[#fde047]' : 'bg-[#1d4ed8] text-sky-100'
                        }`}
                      >
                        {active ? 'PULSA...' : formatKeyCode(keyCode)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'camera' && (
            <div className="mx-auto flex w-full max-w-[540px] flex-col gap-3">
              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#1d7db0] bg-gradient-to-b from-[#5acbe8] to-[#32a8cf] px-4 py-3 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="stumble-text text-lg [paint-order:stroke_fill] sm:text-xl">
                  Sensibilidad de cámara
                </div>
                <ArrowSelector
                  value={prefs.cameraSensitivity}
                  onPrev={() => cycleCamSens(-1)}
                  onNext={() => cycleCamSens(1)}
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-lg border-2 border-[#1d7db0] bg-gradient-to-b from-[#5acbe8] to-[#32a8cf] px-4 py-3 shadow-[0_3px_0_rgba(3,24,74,0.3)]">
                <div className="stumble-text text-lg [paint-order:stroke_fill] sm:text-xl">
                  Sacudida de cámara
                </div>
                <ArrowSelector
                  value={prefs.cameraShake ? 'Sí' : 'No'}
                  onPrev={() => updatePrefs({ cameraShake: !prefs.cameraShake })}
                  onNext={() => updatePrefs({ cameraShake: !prefs.cameraShake })}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom 6-tab royal-blue navigation bar matching reference image_b8e8c930.png */}
      <nav
        className="flex h-[54px] shrink-0 items-center justify-around gap-1 border-t-[3px] border-[#032363] px-2 shadow-[0_-3px_10px_rgba(2,12,42,0.45)] sm:h-[60px] sm:px-6"
        style={{
          background: 'linear-gradient(180deg, #0b63d9 0%, #0648a8 100%)',
        }}
      >
        {SETTINGS_TABS.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                sfx.click();
                setActiveTab(t.id);
                setListeningKey(null);
              }}
              className={`stumble-btn flex h-9 flex-1 items-center justify-center rounded-md px-1.5 text-[11px] font-black uppercase tracking-wide transition-colors sm:h-11 sm:max-w-[155px] sm:text-sm ${
                isActive
                  ? 'bg-[#1991eb] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_0_#073278]'
                  : 'bg-transparent text-white/90 hover:bg-white/10'
              }`}
            >
              <span className="stumble-text-sm truncate [paint-order:stroke_fill]">{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export const OnlineAuthModal: React.FC<{
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => Promise<void>;
  onOfflineFallback: () => void;
  onClose: () => void;
}> = ({ authLoading, authError, onSignIn, onOfflineFallback, onClose }) => (
  <ModalShell title="Conexión Online" onClose={onClose} maxWidth="max-w-md">
    <div className="flex flex-col gap-3 text-center">
      <div className="rounded-xl border-2 border-[#38bdf8] bg-[#0a1d4d] p-4">
        <p className="text-sm font-black text-white">
          ¡Stumble JonBTC es Online en tiempo real!
        </p>
        <p className="mt-1.5 text-xs font-bold text-sky-200">
          Conecta tu cuenta de Google para entrar a salas públicas con otros jugadores y guardar tu nombre único.
        </p>
      </div>

      {authError && (
        <div className="rounded-lg border border-[#f87171] bg-[#7f1d1d]/70 px-3 py-2 text-xs font-bold text-[#fecaca]">
          {authError}
        </div>
      )}

      <button
        type="button"
        disabled={authLoading}
        onClick={() => {
          sfx.click();
          void onSignIn();
        }}
        className="stumble-btn flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#854d0e] bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308] py-3 shadow-[0_4px_0_#78350f] disabled:opacity-55"
      >
        <span className="stumble-text text-xl">
          {authLoading ? 'Conectando...' : 'Conectar con Google'}
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          sfx.click();
          onOfflineFallback();
        }}
        className="text-xs font-bold text-sky-300/80 underline hover:text-white"
      >
        Entrar en modo local (Solo Bots)
      </button>
    </div>
  </ModalShell>
);

export const OnlineQueueModal: React.FC<{
  room: OnlineRoomState;
  players: RoomPlayerState[];
  authUid: string | null;
  modeLabel: string;
  acceptedFriends?: FriendRecord[];
  holdCountdown?: boolean;
  onInviteFriendToQueue?: (friend: FriendRecord) => Promise<{ ok: boolean; error?: string }>;
  onStartNow: (botRoster?: BotRosterEntry[]) => Promise<void>;
  onCancel: () => Promise<void>;
}> = ({
  room,
  players,
  authUid,
  modeLabel,
  acceptedFriends = [],
  holdCountdown = false,
  onInviteFriendToQueue,
  onStartNow,
  onCancel,
}) => {
  const isHost = Boolean(authUid && room.hostUid === authUid);
  const [countdown, setCountdown] = useState(5);
  const [pausedForInvite, setPausedForInvite] = useState(holdCountdown);
  const [showInviteList, setShowInviteList] = useState(false);
  const [invitedUids, setInvitedUids] = useState<Record<string, boolean>>({});
  const [starting, setStarting] = useState(false);

  const realCount = Math.max(1, players.length);
  const targetBotCount = room.useBots ? Math.max(0, room.playerCount - realCount) : 0;
  const botPoolKey = useMemo(() => `${room.code}`, [room.code]);
  const [botSeedPool, setBotSeedPool] = useState<BotRosterEntry[]>(() =>
    room.useBots
      ? generateShuffledBotRoster(
          Math.max(0, room.playerCount - 1),
          players.map((p) => p.name),
          SKINS.map((s) => s.id)
        )
      : []
  );

  useEffect(() => {
    setBotSeedPool(
      room.useBots
        ? generateShuffledBotRoster(
            Math.max(0, room.playerCount - 1),
            players.map((p) => p.name),
            SKINS.map((s) => s.id)
          )
        : []
    );
    // Re-roll bots only when entering a different room or changing useBots/capacity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [botPoolKey, room.useBots, room.playerCount]);

  const activeBots = useMemo(() => {
    const taken = new Set(players.map((p) => p.name.trim().toLowerCase()));
    return botSeedPool
      .filter((b) => !taken.has(b.name.trim().toLowerCase()))
      .slice(0, targetBotCount);
  }, [botSeedPool, players, targetBotCount]);

  const totalLobbyCount = realCount + activeBots.length;

  useEffect(() => {
    setPausedForInvite(holdCountdown);
  }, [holdCountdown, room.code]);

  useEffect(() => {
    setCountdown(5);
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (pausedForInvite) return prev;
        return prev > 0 ? prev - 1 : 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [room.code, pausedForInvite]);

  useEffect(() => {
    if (!isHost || pausedForInvite || countdown > 0 || starting || room.status !== 'waiting') return;
    setStarting(true);
    void onStartNow(activeBots).finally(() => setStarting(false));
  }, [activeBots, countdown, isHost, onStartNow, pausedForInvite, room.status, starting]);

  return (
    <ModalShell
      title={modeLabel}
      onClose={() => {
        void onCancel();
      }}
      maxWidth="max-w-md"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between rounded-xl border-2 border-[#38bdf8] bg-[#0a1d4d] px-4 py-2.5">
          <div>
            <div className="text-[11px] font-black uppercase text-sky-300">Sala Online</div>
            <div className="stumble-text text-lg text-[#fde047]">{room.code}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-black uppercase text-[#4ade80]">Jugadores</div>
            <div className="stumble-text text-xl tabular-nums text-white">
              {totalLobbyCount}/{room.playerCount}
            </div>
          </div>
        </div>

        <div className="custom-scroll flex max-h-48 flex-col gap-1.5 overflow-y-auto rounded-xl border-2 border-[#1e3a8a] bg-[#091431]/80 p-2.5">
          {players.map((p) => (
            <div
              key={p.uid}
              className="flex items-center gap-2 rounded-lg bg-[#1d4ed8]/45 px-2.5 py-1.5 text-sm font-black text-white"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#38bdf8]/70 bg-[#0ea5e9]/35">
                <SkinAvatar skinId={p.skinId || ''} size={26} />
              </div>
              <span className="truncate">
                <RichNameText text={p.name} />
                {p.uid === room.hostUid && (
                  <span className="ml-1.5 text-[10px] text-[#fde047]">(Anfitrión)</span>
                )}
              </span>
            </div>
          ))}
          {players.length === 0 && (
            <div className="py-2 text-center text-xs font-bold text-sky-200">
              Conectando jugadores a la sala...
            </div>
          )}
          {activeBots.map((bot, idx) => (
            <div
              key={`bot_${bot.name}_${idx}`}
              className="flex items-center gap-2 rounded-lg bg-[#1d4ed8]/45 px-2.5 py-1.5 text-sm font-black text-white"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#38bdf8]/70 bg-[#0ea5e9]/35">
                <SkinAvatar skinId={bot.skinId} size={26} />
              </div>
              <span className="truncate">{bot.name}</span>
            </div>
          ))}
        </div>

        {isHost && onInviteFriendToQueue && acceptedFriends.length > 0 && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setPausedForInvite(true);
                setShowInviteList((v) => !v);
              }}
              className="stumble-btn flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#38bdf8] bg-[#1e3a8a] py-2 text-xs font-black text-white"
            >
              <Send size={14} />
              {showInviteList ? 'Ocultar lista de amigos' : `Invitar amigo a esta partida (${acceptedFriends.length})`}
            </button>

            {showInviteList && (
              <div className="custom-scroll flex max-h-28 flex-col gap-1.5 overflow-y-auto rounded-xl border border-[#38bdf8]/60 bg-[#091431] p-2">
                {acceptedFriends.map((friend) => {
                  const inRoom = players.some((p) => p.uid === friend.friendUid);
                  const sent = Boolean(invitedUids[friend.friendUid]);
                  return (
                    <div
                      key={friend.pairId}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#0f2568] px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate font-black text-white">
                        <RichNameText text={friend.friendName} />
                      </span>
                      <button
                        type="button"
                        disabled={inRoom || sent}
                        onClick={() => {
                          sfx.click();
                          setPausedForInvite(true);
                          void onInviteFriendToQueue(friend).then((res) => {
                            if (res.ok) {
                              setInvitedUids((prev) => ({ ...prev, [friend.friendUid]: true }));
                            }
                          });
                        }}
                        className="stumble-btn shrink-0 rounded-lg border border-[#14532d] bg-[#22c55e] px-2.5 py-1 text-[11px] font-black text-white disabled:opacity-50"
                      >
                        {inRoom ? 'En sala' : sent ? 'Invitado' : 'Invitar'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="rounded-lg bg-[#091431] px-3 py-2 text-center text-xs font-black text-[#fde047]">
          {isHost
            ? starting
              ? 'Iniciando partida online...'
              : pausedForInvite
                ? 'Esperando a tus amigos · Pulsa ¡Empezar ya! cuando estén listos'
                : `La partida empieza en ${countdown}s (o pulsa Empezar ya)`
            : 'Esperando a que el anfitrión inicie la partida...'}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              void onCancel();
            }}
            className="stumble-btn flex-1 rounded-xl border-2 border-[#7f1d1d] bg-[#ef4444] py-2.5 text-sm font-black text-white shadow-[0_3px_0_#7f1d1d]"
          >
            Cancelar
          </button>
          {isHost && (
            <button
              type="button"
              disabled={starting}
              onClick={() => {
                if (starting) return;
                setStarting(true);
                sfx.click();
                void onStartNow(activeBots).finally(() => setStarting(false));
              }}
              className="stumble-btn flex-[1.4] rounded-xl border-2 border-[#14532d] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-2.5 shadow-[0_3px_0_#14532d] disabled:opacity-55"
            >
              <span className="stumble-text text-lg">
                {starting ? 'Iniciando...' : '¡Empezar ya!'}
              </span>
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
};

export const ReplaysModal: React.FC<{
  replays: import('../game/storage').MatchReplayRecord[];
  onClose: () => void;
  onReplayMap: (mapId: MapId) => void;
  onQuickPlay: () => void;
}> = ({ replays, onClose, onReplayMap, onQuickPlay }) => (
  <ModalShell title="Repeticiones (Replays)" onClose={onClose} maxWidth="max-w-xl">
    {replays.length === 0 ? (
      <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#38bdf8]/40 bg-[#091431]/80 p-6 text-center">
        <Gamepad2 size={36} className="mb-2 text-[#fde047]" />
        <p className="stumble-text text-lg text-white">Aún no tienes repeticiones guardadas</p>
        <p className="mt-1 text-xs font-bold text-sky-200/85">
          Juega una partida y aparecerán aquí tus últimas carreras y victorias para repetirlas al instante.
        </p>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onClose();
            onQuickPlay();
          }}
          className="stumble-btn mt-4 rounded-xl border-2 border-[#78350f] bg-gradient-to-b from-[#fde047] to-[#eab308] px-5 py-2 text-sm font-black uppercase text-[#0e1e47] shadow-[0_3px_0_#78350f]"
        >
          Jugar ahora
        </button>
      </div>
    ) : (
      <div className="space-y-2.5">
        {replays.map((rep) => {
          const mins = Math.floor(rep.elapsedSec / 60);
          const secs = Math.floor(rep.elapsedSec % 60);
          const durText = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
          return (
            <div
              key={rep.id}
              className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#38bdf8]/50 bg-[#091431]/90 p-3 shadow"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-black uppercase ${
                      rep.isWinner
                        ? 'bg-[#facc15] text-[#0f172a]'
                        : rep.qualified
                          ? 'bg-[#22c55e] text-[#052e16]'
                          : 'bg-[#ef4444] text-white'
                    }`}
                  >
                    {rep.isWinner ? 'Victoria #1' : rep.qualified ? `Puesto #${rep.rank}` : 'Eliminado'}
                  </span>
                  <span className="text-[11px] font-bold text-sky-300">
                    {rep.modeLabel} · {durText}
                  </span>
                </div>
                <div className="mt-1 truncate text-sm font-black text-white">{rep.mapName}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onClose();
                  onReplayMap(rep.mapId);
                }}
                className="stumble-btn shrink-0 rounded-xl border-2 border-[#14532d] bg-[#22c55e] px-3 py-1.5 text-xs font-black uppercase text-[#052e16] shadow-[0_2px_0_#14532d]"
              >
                Repetir mapa
              </button>
            </div>
          );
        })}
      </div>
    )}
  </ModalShell>
);

export const Season2027Modal: React.FC<{
  rankName: string;
  rp: number;
  onClose: () => void;
  onOpenEvents: () => void;
  onOpenRanked: () => void;
  onOpenTournaments: () => void;
}> = ({ rankName, rp, onClose, onOpenEvents, onOpenRanked, onOpenTournaments }) => (
  <ModalShell title="Temporada 2027 · En Vivo" onClose={onClose} maxWidth="max-w-lg">
    <div className="space-y-3">
      <div className="rounded-2xl border-2 border-[#e879f9]/70 bg-gradient-to-r from-[#581c87] via-[#7e22ce] to-[#9d174d] p-3.5 text-center shadow">
        <div className="text-xs font-black uppercase tracking-wider text-[#fde047]">
          Eventos Especiales · Competitivo · Torneos
        </div>
        <p className="mt-1 text-xs font-bold text-purple-100">
          Elige un modo de Temporada 2027 para competir por coronas, gemas y trofeos.
        </p>
      </div>

      <button
        type="button"
        onClick={() => {
          sfx.click();
          onClose();
          onOpenEvents();
        }}
        className="stumble-btn flex w-full items-center justify-between rounded-2xl border-2 border-[#38bdf8] bg-[#0a235c] p-3.5 text-left shadow-[0_4px_0_#04102b]"
      >
        <div>
          <div className="stumble-text text-lg text-[#fde047]">Eventos Temporada 2027</div>
          <div className="text-xs font-bold text-sky-200">
            Mapas nocturnos, fuegos artificiales y recompensas exclusivas
          </div>
        </div>
        <span className="rounded-xl bg-[#dc2626] px-2.5 py-1 text-xs font-black uppercase text-white">
          LIVE
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          sfx.click();
          onClose();
          onOpenRanked();
        }}
        className="stumble-btn flex w-full items-center justify-between rounded-2xl border-2 border-[#facc15] bg-[#14255c] p-3.5 text-left shadow-[0_4px_0_#04102b]"
      >
        <div>
          <div className="stumble-text text-lg text-white">Competitivo (Ranked)</div>
          <div className="text-xs font-bold text-sky-200">
            Tu rango actual: <span className="text-[#fde047]">{rankName}</span> ({rp} RP)
          </div>
        </div>
        <span className="rounded-xl bg-[#eab308] px-3 py-1 text-xs font-black uppercase text-[#0f172a]">
          Entrar
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          sfx.click();
          onClose();
          onOpenTournaments();
        }}
        className="stumble-btn flex w-full items-center justify-between rounded-2xl border-2 border-[#a855f7] bg-[#1e124d] p-3.5 text-left shadow-[0_4px_0_#04102b]"
      >
        <div>
          <div className="stumble-text text-lg text-white">Torneos Oficiales</div>
          <div className="text-xs font-bold text-purple-200">
            Eliminatorias de varias rondas con premios en gemas
          </div>
        </div>
        <span className="rounded-xl bg-[#9333ea] px-3 py-1 text-xs font-black uppercase text-white">
          Ver
        </span>
      </button>
    </div>
  </ModalShell>
);


