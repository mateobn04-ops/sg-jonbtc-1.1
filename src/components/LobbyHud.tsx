import React, { useEffect, useState } from 'react';
import { Plus, Volume2, VolumeX } from 'lucide-react';
import { musicPlayer } from '../game/musicPlayer';
import { RichNameText, stripRichTags } from '../game/richText';
import { XP_PER_LEVEL } from '../game/storage';
import { PlayerProfile, ScreenId } from '../game/types';
import { SkinAvatar } from './UiAtoms';

export type LobbyModalId =
  | 'spin'
  | 'friends'
  | 'group'
  | 'workshop'
  | 'pass'
  | 'leaderboard'
  | 'missions'
  | 'news'
  | 'settings'
  | 'skins_test'
  | 'music'
  | 'replays'
  | 'season2027';

interface LobbyHudProps {
  profile: PlayerProfile;
  friendsBadgeCount?: number;
  onNavigate: (screen: ScreenId) => void;
  onPlay: () => void;
  onOpenModal: (modal: LobbyModalId) => void;
  onOpenEmotes: () => void;
  onOpenAbilities?: () => void;
  onEditName: () => void;
  onUploadGlbSkins?: (files: File[]) => void;
  loadingGlbSkin?: boolean;
}

const CalendarSpriteIcon: React.FC = () => (
  <svg viewBox="0 0 48 48" className="h-full w-full drop-shadow-[0_2px_2px_rgba(4,12,42,0.55)]">
    <rect x="6" y="10" width="36" height="32" rx="6" fill="#e0f2fe" stroke="#04153d" strokeWidth="3.2" />
    <rect x="6" y="10" width="36" height="10" rx="4" fill="#0ea5e9" stroke="#04153d" strokeWidth="3.2" />
    <rect x="14" y="5" width="5" height="9" rx="2.5" fill="#ffffff" stroke="#04153d" strokeWidth="2.4" />
    <rect x="29" y="5" width="5" height="9" rx="2.5" fill="#ffffff" stroke="#04153d" strokeWidth="2.4" />
    <g fill="#38bdf8">
      <rect x="11" y="24" width="5" height="4" rx="1" />
      <rect x="18" y="24" width="5" height="4" rx="1" />
      <rect x="25" y="24" width="5" height="4" rx="1" />
      <rect x="32" y="24" width="5" height="4" rx="1" />
      <rect x="11" y="31" width="5" height="4" rx="1" />
      <rect x="18" y="31" width="5" height="4" rx="1" />
      <rect x="25" y="31" width="5" height="4" rx="1" />
      <rect x="32" y="31" width="5" height="4" rx="1" fill="#facc15" />
    </g>
  </svg>
);

export const LobbyHud: React.FC<LobbyHudProps> = ({
  profile,
  friendsBadgeCount = 0,
  onNavigate,
  onPlay,
  onOpenModal,
  onEditName,
}) => {
  const [musicState, setMusicState] = useState(() => musicPlayer.getState());

  useEffect(() => {
    return musicPlayer.subscribe(() => {
      setMusicState(musicPlayer.getState());
    });
  }, []);

  const xpCurrent = Math.max(0, Math.min(XP_PER_LEVEL, profile.xp % XP_PER_LEVEL));
  const xpPct = Math.round((xpCurrent / XP_PER_LEVEL) * 100);
  const passGoal = 250;
  const passProgress = Math.max(0, profile.passXp % passGoal);
  const passPct = Math.min(100, Math.max(10, Math.round((passProgress / passGoal) * 100)));
  const passTier = Math.max(1, Math.floor(profile.passXp / passGoal) + 1);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none">
      {/* TOP BAR - Dark Charcoal Diagonal-Striped Header matching reference image_41e05714.png */}
      <header
        className="pointer-events-auto relative z-20 flex h-[min(10.4vh,88px)] min-h-[50px] w-full items-center justify-between border-b-[2px] border-[#090b10] px-[min(1.4vw,22px)] shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
        style={{
          background:
            'repeating-linear-gradient(128deg, rgba(255,255,255,0.055) 0px, rgba(255,255,255,0.055) 48px, transparent 48px, transparent 98px), linear-gradient(180deg, #272a33 0%, #1d2027 58%, #13151a 100%)',
        }}
      >
        {/* Top Left: Avatar Box | Level Hex + Name + XP Bar (+ TITLES badge below) | Calendar */}
        <div className="relative flex min-w-0 items-center gap-[min(1.1vw,16px)]">
          <button
            type="button"
            onClick={onEditName}
            title="Ver estadísticas y perfil"
            className="stumble-btn flex h-[min(7.8vh,68px)] w-[min(7.8vh,68px)] min-h-[36px] min-w-[36px] shrink-0 items-center justify-center overflow-hidden rounded-[8px] border-[2.5px] border-[#04153d] bg-gradient-to-b from-[#38bdf8] via-[#0ea5e9] to-[#0284c7] shadow-[0_2px_0_#04153d]"
          >
            <SkinAvatar
              skinId={profile.equippedSkin}
              size={62}
              unstyledBg
              className="h-full w-full"
            />
          </button>

          {/* Level Hex + Name + XP Box + Hanging TITLES Banner */}
          <div className="relative ml-[min(1.2vw,18px)] flex shrink-0 flex-col">
            <button
              type="button"
              onClick={onEditName}
              title={`Ver estadísticas de ${stripRichTags(profile.name)}`}
              className="stumble-btn relative flex h-[min(7.2vh,62px)] min-h-[34px] w-[clamp(142px,17.8vw,285px)] shrink-0 items-center rounded-[7px] border-[2.5px] border-[#04153d] bg-[#0b3b75] shadow-[0_2px_0_#04153d]"
            >
              {/* Cyan Hexagon Badge */}
              <div
                className="absolute -left-[min(1.9vw,28px)] z-10 flex h-[min(8.0vh,70px)] w-[min(8.0vh,70px)] min-h-[38px] min-w-[38px] shrink-0 items-center justify-center bg-[#04153d]"
                style={{
                  clipPath: 'polygon(50% 0%, 94% 25%, 94% 75%, 50% 100%, 6% 75%, 6% 25%)',
                }}
              >
                <div
                  className="flex h-[88%] w-[88%] items-center justify-center bg-gradient-to-b from-[#7dd3fc] via-[#0ea5e9] to-[#0369a1]"
                  style={{
                    clipPath: 'polygon(50% 0%, 94% 25%, 94% 75%, 50% 100%, 6% 75%, 6% 25%)',
                  }}
                >
                  <span
                    className="font-black leading-none text-white drop-shadow-[0_1.5px_0_#04153d]"
                    style={{
                      fontSize: 'clamp(13px, min(1.65vw, 2.8vh), 24px)',
                      WebkitTextStroke: '1.2px #04153d',
                      paintOrder: 'stroke fill',
                    }}
                  >
                    {profile.level}
                  </span>
                </div>
              </div>

              {/* Name + XP Bar */}
              <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden rounded-r-[4px]">
                <div className="flex flex-1 items-center bg-[#0c3f84] pl-[min(2.6vw,42px)] pr-2">
                  <span
                    className="truncate font-player-name font-black tracking-wide text-white"
                    style={{
                      fontSize: 'clamp(11px, min(1.28vw, 2.15vh), 20px)',
                      WebkitTextStroke: '1.1px #04153d',
                      paintOrder: 'stroke fill',
                    }}
                  >
                    <RichNameText text={profile.name} />
                  </span>
                </div>
                <div className="relative flex h-[43%] w-full items-center justify-center border-t-[2px] border-[#04153d] bg-[#041230] pl-[min(2.2vw,36px)] pr-1">
                  <div
                    className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#0ea5e9] via-[#38bdf8] to-[#7dd3fc]"
                    style={{ width: `${Math.max(12, xpPct)}%` }}
                  />
                  <span
                    className="relative z-10 font-black leading-none text-white"
                    style={{
                      fontSize: 'clamp(9px, min(0.95vw, 1.65vh), 15px)',
                      WebkitTextStroke: '0.9px #041230',
                      paintOrder: 'stroke fill',
                    }}
                  >
                    {xpCurrent}/{XP_PER_LEVEL}
                  </span>
                </div>
              </div>
            </button>

            {/* TITLES Ribbon Badge directly under Name/XP bar (matching image_04a9a1c2.png) */}
            <button
              type="button"
              onClick={onEditName}
              title="Títulos y perfil"
              className="stumble-btn absolute -bottom-[min(4.6vh,38px)] left-[min(1.4vw,20px)] flex items-center gap-1.5 rounded-[4px] border-[1.5px] border-[#7c3aed]/80 bg-gradient-to-r from-[#2e1065] via-[#4c1d95] to-[#1e1b4b] px-3 py-0.5 shadow-[0_3px_8px_rgba(4,2,20,0.65)]"
              style={{ transform: 'skewX(-12deg)' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" className="shrink-0" style={{ transform: 'skewX(12deg)' }}>
                <path
                  d="M3 18 L5 7 L10 12 L12 5 L14 12 L19 7 L21 18 Z"
                  fill="#facc15"
                  stroke="#78350f"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
              <span
                className="text-[11px] font-black italic tracking-wider text-[#fde047]"
                style={{ transform: 'skewX(12deg)' }}
              >
                TITLES
              </span>
            </button>
          </div>

          {/* Calendar Icon Button (Misiones) */}
          <button
            type="button"
            onClick={() => onOpenModal('missions')}
            aria-label="Misiones y calendario"
            title="Misiones diarias"
            className="stumble-btn ml-[min(0.4vw,6px)] flex aspect-square h-[min(6.8vh,58px)] min-h-[28px] shrink-0 items-center justify-center"
          >
            <CalendarSpriteIcon />
          </button>
        </div>

        {/* Top Right: Tokens | Gems | White Gear */}
        <div className="flex shrink-0 items-center gap-[min(1.4vw,22px)]">
          {/* Tokens */}
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="stumble-btn relative flex h-[min(4.8vh,42px)] min-h-[24px] min-w-[clamp(74px,10.2vw,164px)] items-center justify-center rounded-[7px] border border-[#4b5263]/65 bg-[#0c0e13]/88 pl-[min(2.3vw,36px)] pr-[min(1.5vw,24px)] shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)]"
          >
            <img
              src="/assets/aistudio/menu/coin.png"
              alt="Fichas"
              draggable={false}
              className="absolute -left-[min(1.3vw,20px)] aspect-[47/45] h-[min(6.2vh,54px)] min-h-[26px] object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.65)]"
            />
            <span
              className="font-black tabular-nums text-white"
              style={{
                fontSize: 'clamp(11px, min(1.3vw, 2.2vh), 20px)',
                WebkitTextStroke: '1px #040c22',
                paintOrder: 'stroke fill',
              }}
            >
              {profile.tokens.toLocaleString('es-ES')}
            </span>
            <span className="absolute -right-2 -top-2 flex h-[min(2.8vh,24px)] w-[min(2.8vh,24px)] min-h-[15px] min-w-[15px] items-center justify-center rounded-full border-[1.5px] border-[#052e16] bg-gradient-to-b from-[#4ade80] to-[#16a34a] text-white shadow-[0_2px_0_#052e16]">
              <Plus size={11} strokeWidth={4} />
            </span>
          </button>

          {/* Gems */}
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="stumble-btn relative flex h-[min(4.8vh,42px)] min-h-[24px] min-w-[clamp(74px,10.2vw,164px)] items-center justify-center rounded-[7px] border border-[#4b5263]/65 bg-[#0c0e13]/88 pl-[min(2.3vw,36px)] pr-[min(1.5vw,24px)] shadow-[inset_0_2px_6px_rgba(0,0,0,0.6)]"
          >
            <img
              src="/assets/aistudio/menu/gem.png"
              alt="Gemas"
              draggable={false}
              className="absolute -left-[min(1.3vw,20px)] aspect-[42/43] h-[min(6.2vh,54px)] min-h-[26px] object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.65)]"
            />
            <span
              className="font-black tabular-nums text-white"
              style={{
                fontSize: 'clamp(11px, min(1.3vw, 2.2vh), 20px)',
                WebkitTextStroke: '1px #040c22',
                paintOrder: 'stroke fill',
              }}
            >
              {profile.gems.toLocaleString('es-ES')}
            </span>
            <span className="absolute -right-2 -top-2 flex h-[min(2.8vh,24px)] w-[min(2.8vh,24px)] min-h-[15px] min-w-[15px] items-center justify-center rounded-full border-[1.5px] border-[#052e16] bg-gradient-to-b from-[#4ade80] to-[#16a34a] text-white shadow-[0_2px_0_#052e16]">
              <Plus size={11} strokeWidth={4} />
            </span>
          </button>

          {/* Gear */}
          <button
            type="button"
            onClick={() => onOpenModal('settings')}
            aria-label="Ajustes"
            className="stumble-btn flex aspect-square h-[min(6.2vh,54px)] min-h-[28px] shrink-0 items-center justify-center"
          >
            <img
              src="/assets/aistudio/menu_v2/gear.png"
              alt="Ajustes"
              draggable={false}
              className="h-full w-full object-contain drop-shadow-[0_2px_2px_rgba(2,12,42,0.5)]"
            />
          </button>
        </div>
      </header>

      {/* LEFT RAIL: ¡Premios gratis! · Personalizar · Amigos */}
      <div
        style={{ top: 'calc(max(50px, min(10.4vh, 88px)) + min(1.3vh, 11px))' }}
        className="pointer-events-auto absolute left-[min(1.15vw,18px)] z-10 flex flex-col items-start gap-[min(1.0vh,9px)]"
      >
        {/* ¡Premios gratis! */}
        <button
          type="button"
          onClick={() => onOpenModal('spin')}
          aria-label="¡Premios gratis!"
          className="stumble-btn block aspect-[116/165] w-[clamp(58px,min(7.8vw,13.8vh),132px)] shrink-0"
        >
          <img
            src="/assets/aistudio/menu_v2/premios_gratis.png"
            alt="¡Premios gratis!"
            draggable={false}
            className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
          />
        </button>

        {/* Personalizar */}
        <button
          type="button"
          onClick={() => onNavigate('customize')}
          aria-label="Personalizar"
          className="stumble-btn block aspect-[112/101] w-[clamp(58px,min(7.8vw,13.8vh),132px)] shrink-0"
        >
          <img
            src="/assets/aistudio/menu_v2/personalizar.png"
            alt="Personalizar"
            draggable={false}
            className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
          />
        </button>

        {/* Amigos */}
        <button
          type="button"
          onClick={() => onOpenModal('friends')}
          aria-label="Amigos"
          className="stumble-btn relative block aspect-[112/99] w-[clamp(58px,min(7.8vw,13.8vh),132px)] shrink-0"
        >
          <img
            src="/assets/aistudio/menu_v2/amigos.png"
            alt="Amigos"
            draggable={false}
            className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
          />
          {friendsBadgeCount > 0 && (
            <span className="absolute -right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#ef4444] px-1 text-[10px] font-black tabular-nums text-white shadow">
              {friendsBadgeCount}
            </span>
          )}
        </button>
      </div>

      {/* SPOTIFY MUSIC PICKER PILL BUTTON (matching image_b1332c03.png & image_04a9a1c2.png) */}
      <button
        type="button"
        onClick={() => onOpenModal('music')}
        title="Cambiar canción con Spotify"
        style={{
          top: 'calc(max(50px, min(10.4vh, 88px)) + min(1.5vh, 13px))',
          right: 'calc(clamp(58px, min(7.8vw, 13.8vh), 132px) + min(2.1vw, 28px))',
        }}
        className="stumble-btn pointer-events-auto absolute z-20 flex items-center gap-2.5 rounded-xl border border-[#3f4552]/65 bg-[#101217]/86 px-3.5 py-1.5 text-left shadow-[0_6px_16px_rgba(0,0,0,0.55)] backdrop-blur-xs"
      >
        <div className="flex max-w-[175px] sm:max-w-[205px] flex-col leading-tight">
          <span className="truncate text-[12px] sm:text-[13px] font-black text-white">
            {musicState.track.source === 'theme' ? 'Stumble Jonbtc' : musicState.track.title}
          </span>
          <span className="truncate text-[11px] font-extrabold text-white/95">
            {musicState.track.source === 'theme' ? 'Theme' : musicState.track.artist}
          </span>
        </div>
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center ${
            musicState.muted ? 'text-[#f87171]' : 'text-[#22c55e]'
          }`}
        >
          {musicState.muted ? (
            <VolumeX size={24} strokeWidth={2.6} />
          ) : (
            <Volume2 size={24} strokeWidth={2.6} fill="currentColor" />
          )}
        </span>
      </button>

      {/* RIGHT RAIL: Group · Leaderboard · Workshop · Replays */}
      <div
        style={{ top: 'calc(max(50px, min(10.4vh, 88px)) + min(1.3vh, 11px))' }}
        className="pointer-events-auto absolute right-[min(1.15vw,18px)] z-10 flex flex-col items-end gap-[min(0.85vh,8px)]"
      >
        <button
          type="button"
          onClick={() => onOpenModal('group')}
          aria-label="Group"
          className="stumble-btn block aspect-[113/97] w-[clamp(58px,min(7.8vw,13.8vh),132px)] shrink-0"
        >
          <img
            src="/assets/aistudio/menu_v2/group_card.png"
            alt="Group"
            draggable={false}
            className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
          />
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('leaderboard')}
          aria-label="Leaderboard"
          className="stumble-btn block aspect-[113/102] w-[clamp(58px,min(7.8vw,13.8vh),132px)] shrink-0"
        >
          <img
            src="/assets/aistudio/menu_v2/leaderboard_card.png"
            alt="Leaderboard"
            draggable={false}
            className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
          />
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('workshop')}
          aria-label="Workshop"
          className="stumble-btn block aspect-[113/99] w-[clamp(58px,min(7.8vw,13.8vh),132px)] shrink-0"
        >
          <img
            src="/assets/aistudio/menu_v2/workshop_card.png"
            alt="Workshop"
            draggable={false}
            className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
          />
        </button>

        <button
          type="button"
          onClick={() => onOpenModal('replays')}
          aria-label="Replays"
          className="stumble-btn block aspect-[113/103] w-[clamp(58px,min(7.8vw,13.8vh),132px)] shrink-0"
        >
          <img
            src="/assets/aistudio/menu_v2/replays_card.png"
            alt="Replays"
            draggable={false}
            className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
          />
        </button>
      </div>

      {/* BOTTOM LEFT: STUMBLE PASS Card + Yellow PASS Ticket + Beta Version Footer */}
      <div className="pointer-events-auto absolute bottom-[min(0.9vh,8px)] left-[min(1.15vw,16px)] z-10 flex flex-col items-start gap-1">
        <button
          type="button"
          onClick={() => onOpenModal('pass')}
          aria-label="Stumble Pass"
          className="stumble-btn relative flex w-[clamp(180px,22vw,310px)] flex-col rounded-[4px] border-t border-[#7dd3fc] border-x border-[#0369a1]/70 bg-gradient-to-b from-[#0891e6] via-[#0284c7] to-[#0277bd] px-3.5 pb-2.5 pt-2 shadow-[0_3px_0_#021b42,0_6px_16px_rgba(4,2,18,0.55)]"
        >
          {/* Exact Notched Yellow PASS Ticket */}
          <img
            src="/assets/aistudio/menu_v2/pass_ticket.png"
            alt="PASS"
            draggable={false}
            className="pointer-events-none absolute -right-[21%] -top-[34%] z-20 aspect-[142/71] h-[clamp(38px,6.8vh,62px)] w-auto object-contain drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)]"
          />

          <div className="text-left leading-none">
            <span
              className="font-black tracking-wide text-white drop-shadow-[0_2px_0_#021d47]"
              style={{
                fontSize: 'clamp(13px, min(1.55vw, 2.5vh), 22px)',
              }}
            >
              STUMBLE PASS
            </span>
          </div>

          {/* 3D Star + Sleek Black Capsule Bar + Tier Circle */}
          <div className="relative mt-2 flex w-full items-center">
            {/* Glossy 3D Gold Star overlapping bar left */}
            <svg
              viewBox="0 0 36 36"
              className="relative z-20 -mr-4 h-[clamp(26px,4.0vh,34px)] w-[clamp(26px,4.0vh,34px)] shrink-0 drop-shadow-[0_2px_2px_rgba(0,0,0,0.65)]"
            >
              <defs>
                <linearGradient id="passStarFill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fef9c3" />
                  <stop offset="45%" stopColor="#facc15" />
                  <stop offset="100%" stopColor="#ca8a04" />
                </linearGradient>
              </defs>
              <path
                d="M18 3.2 L22.1 11.9 L31.6 13.1 L24.6 19.7 L26.4 29.1 L18 24.5 L9.6 29.1 L11.4 19.7 L4.4 13.1 L13.9 11.9 Z"
                fill="url(#passStarFill)"
                stroke="#713f12"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path
                d="M18 5.8 L20.8 11.8 L26.5 12.6 L19.5 16.5 L14.2 14.5 Z"
                fill="#ffffff"
                opacity="0.45"
              />
            </svg>

            {/* Black Capsule Track with Yellow Fill */}
            <div className="relative flex h-[clamp(18px,2.7vh,23px)] flex-1 items-center justify-center overflow-hidden rounded-l-full bg-[#020617] pl-4 pr-2">
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#eab308]"
                style={{ width: `${Math.max(12, passPct)}%` }}
              />
              <span
                className="relative z-10 font-black leading-none tabular-nums text-white drop-shadow-[0_1.5px_0_#000]"
                style={{ fontSize: 'clamp(10px, min(1.05vw, 1.8vh), 15px)' }}
              >
                {passProgress}/{passGoal}
              </span>
            </div>

            {/* Rounded Black Tier Pill on Right */}
            <div className="relative z-10 -ml-1 flex h-[clamp(24px,3.6vh,31px)] min-w-[clamp(24px,3.6vh,31px)] shrink-0 items-center justify-center rounded-full bg-[#020617] px-1.5">
              <span
                className="font-black leading-none tabular-nums text-white"
                style={{ fontSize: 'clamp(12px, min(1.25vw, 2.1vh), 17px)' }}
              >
                {passTier}
              </span>
            </div>
          </div>
        </button>

        {/* Version label matching image_04a9a1c2.png */}
        <span className="text-[10px] font-bold tracking-wide text-purple-100/90 drop-shadow-[0_1px_2px_#000]">
          Stumble Jonbtc v1.1 &quot;2027 Beta&quot;
        </span>
      </div>

      {/* BOTTOM RIGHT: Temporada 2027 LIVE Banner + Big Slanted Yellow Jugar Button */}
      <div className="pointer-events-auto absolute bottom-[min(1.4vh,12px)] right-[min(1.3vw,18px)] z-10 flex items-end gap-[min(1.1vw,14px)]">
        <button
          type="button"
          onClick={() => onOpenModal('season2027')}
          aria-label="Temporada 2027"
          className="stumble-btn hidden shrink-0 sm:block"
        >
          <img
            src="/assets/aistudio/menu_v2/temporada_2027.png"
            alt="Temporada 2027 LIVE"
            draggable={false}
            className="h-[clamp(56px,9.6vh,86px)] w-auto object-contain drop-shadow-[0_6px_14px_rgba(4,2,18,0.6)]"
          />
        </button>

        <button
          type="button"
          onClick={onPlay}
          aria-label="Jugar"
          className="stumble-btn block shrink-0"
        >
          <img
            src="/assets/aistudio/menu_v2/jugar_btn.png"
            alt="Jugar"
            draggable={false}
            className="h-[clamp(54px,9.4vh,84px)] w-auto object-contain drop-shadow-[0_6px_16px_rgba(4,2,18,0.65)]"
          />
        </button>
      </div>
    </div>
  );
};
