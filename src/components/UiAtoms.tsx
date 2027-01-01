import React from 'react';
import { Box } from 'lucide-react';
import { ABILITY_SPRITE_CROPS, getEmoteById, getSkinById, RARITY_META } from '../game/catalog';
import { AbilityId, EmoteId } from '../game/types';

export const TokenIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
    <circle cx="16" cy="16" r="14" fill="#c026d3" stroke="#fdf4ff" strokeWidth="2.5" />
    <circle cx="16" cy="16" r="10.5" fill="#9333ea" />
    <text
      x="16"
      y="21.5"
      textAnchor="middle"
      fill="#ffffff"
      fontSize="16"
      fontWeight="900"
      fontFamily="Fredoka, sans-serif"
    >
      S
    </text>
  </svg>
);

export const GemIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
    <polygon
      points="16,2 28,10 28,22 16,30 4,22 4,10"
      fill="#22c55e"
      stroke="#dcfce7"
      strokeWidth="2.2"
    />
    <polygon points="16,5 25,11 16,17 7,11" fill="#86efac" />
    <polygon points="16,17 25,11 25,21 16,27" fill="#15803d" />
  </svg>
);

export const CrownIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
    <path
      d="M4 23 L7 9 L13 15 L16 6 L19 15 L25 9 L28 23 Z"
      fill="#facc15"
      stroke="#78350f"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <rect x="4" y="23" width="24" height="4" rx="1.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.8" />
    <circle cx="16" cy="19" r="2" fill="#ef4444" />
  </svg>
);

export const AbilityTokenIcon: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
    <polygon
      points="16,2 29,12 24,29 8,29 3,12"
      fill="#38bdf8"
      stroke="#e0f2fe"
      strokeWidth="2"
    />
    <polygon points="16,7 23,14 16,24 9,14" fill="#9333ea" />
    <circle cx="16" cy="14" r="3" fill="#fde047" />
  </svg>
);

export const BackButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    onClick={onClick}
    aria-label="Volver"
    className="stumble-btn flex h-11 w-14 items-center justify-center rounded-lg border-2 border-[#7c2d12] bg-gradient-to-b from-[#fb923c] to-[#ea580c] shadow-[0_4px_0_#7c2d12]"
  >
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <path d="M15 5L8 12L15 19" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </button>
);

export const CurrencyPill: React.FC<{
  icon: React.ReactNode;
  value: number;
  onPlus?: () => void;
}> = ({ icon, value, onPlus }) => (
  <div className="flex items-center gap-1.5 rounded-lg border-2 border-[#0e1e47] bg-[#0f224f]/90 px-2.5 py-1 shadow-[0_3px_0_#091431]">
    {icon}
    <span className="stumble-text-sm tabular-nums text-base leading-none">{value.toLocaleString('es-ES')}</span>
    {onPlus && (
      <button
        onClick={onPlus}
        className="stumble-btn ml-1 flex h-6 w-6 items-center justify-center rounded border border-[#14532d] bg-gradient-to-b from-[#4ade80] to-[#16a34a] text-base font-black leading-none text-white shadow-[0_2px_0_#14532d]"
      >
        +
      </button>
    )}
  </div>
);

export const EmoteIcon: React.FC<{ id: EmoteId; size?: number }> = ({ id, size = 40 }) => {
  const def = getEmoteById(id);
  if (def.imageUrl) {
    const isTransparent = def.bg === 'transparent';
    return (
      <div
        style={{ width: size, height: size, backgroundColor: def.bg }}
        className={`relative shrink-0 overflow-hidden ${isTransparent ? '' : 'rounded-lg border-2 border-[#0e1e47]/50'}`}
      >
        <img
          src={def.imageUrl}
          alt={def.name}
          draggable={false}
          className="h-full w-full select-none object-contain p-0.5"
        />
        {id === 'dice_2027_triple' && (
          <span className="absolute bottom-0 right-0 rounded bg-red-600 px-1 text-[9px] font-black text-white shadow">
            3X
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      style={{ width: size, height: size, backgroundColor: def.danceAnim ? def.bg : '#f8fafc' }}
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-[#0e1e47]/50"
    >
      <svg viewBox="0 0 64 64" className="h-[88%] w-[88%]">
        {id === 'dance_happy' && (
          <g>
            <circle cx="32" cy="32" r="24" fill="#0284c7" stroke="#0e1e47" strokeWidth="3.5" />
            <circle cx="32" cy="18" r="6" fill="#fde047" stroke="#0e1e47" strokeWidth="2.5" />
            <path d="M22 30 L32 25 L43 20 M32 25 L32 40 L24 51 M32 40 L41 50" fill="none" stroke="#ffffff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M13 18 V27 M13 18 L19 16 V25" fill="none" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="11.5" cy="27.5" r="2.2" fill="#fde047" />
            <circle cx="17.5" cy="25.5" r="2.2" fill="#fde047" />
          </g>
        )}
        {id === 'dance_backflip' && (
          <g>
            <circle cx="32" cy="32" r="24" fill="#7e22ce" stroke="#0e1e47" strokeWidth="3.5" />
            <path d="M16 42 A18 18 0 1 1 48 40" fill="none" stroke="#fde047" strokeWidth="3.5" strokeDasharray="5 4" strokeLinecap="round" />
            <path d="M44 33 L49 41 L40 42" fill="none" stroke="#fde047" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="33" cy="24" r="6" fill="#f9a8d4" stroke="#0e1e47" strokeWidth="2.5" />
            <path d="M23 32 Q32 26 40 34 L34 44 L25 41" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        {id === 'dance_spin' && (
          <g>
            <circle cx="32" cy="32" r="24" fill="#ca8a04" stroke="#0e1e47" strokeWidth="3.5" />
            <ellipse cx="32" cy="44" rx="18" ry="6" fill="none" stroke="#fef08a" strokeWidth="3.2" />
            <path d="M16 34 C16 27 48 27 48 34" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
            <circle cx="32" cy="18" r="6" fill="#fde047" stroke="#0e1e47" strokeWidth="2.5" />
            <path d="M18 26 L46 26 M32 24 V42" fill="none" stroke="#ffffff" strokeWidth="4.2" strokeLinecap="round" />
          </g>
        )}
        {id === 'dance_shuffle' && (
          <g>
            <circle cx="32" cy="32" r="24" fill="#be185d" stroke="#0e1e47" strokeWidth="3.5" />
            <path d="M12 22 H22 M42 18 H52 M12 46 H20" stroke="#fbcfe8" strokeWidth="3" strokeLinecap="round" />
            <circle cx="34" cy="17" r="5.5" fill="#fde047" stroke="#0e1e47" strokeWidth="2.5" />
            <path d="M22 28 L34 24 L44 30 M34 24 L30 37 L20 49 M30 37 L44 47" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        {id === 'dance_robot' && (
          <g>
            <rect x="8" y="8" width="48" height="48" rx="14" fill="#0e7490" stroke="#0e1e47" strokeWidth="3.5" />
            <line x1="32" y1="12" x2="32" y2="19" stroke="#67e8f9" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="32" cy="11" r="3" fill="#fde047" stroke="#0e1e47" strokeWidth="2" />
            <rect x="17" y="19" width="30" height="22" rx="6" fill="#cffafe" stroke="#0e1e47" strokeWidth="3" />
            <rect x="22" y="25" width="7" height="6" rx="2" fill="#0284c7" />
            <rect x="35" y="25" width="7" height="6" rx="2" fill="#0284c7" />
            <path d="M23 36 H41" stroke="#0e1e47" strokeWidth="3" strokeLinecap="round" />
            <path d="M14 48 H24 V42 H40 V48 H50" fill="none" stroke="#67e8f9" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        {id === 'dance_cheer' && (
          <g>
            <circle cx="32" cy="32" r="24" fill="#15803d" stroke="#0e1e47" strokeWidth="3.5" />
            <circle cx="32" cy="21" r="6" fill="#fde047" stroke="#0e1e47" strokeWidth="2.5" />
            <path d="M16 14 L24 27 L40 27 L48 14 M32 27 V42 L24 51 M32 42 L40 51" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M13 28 L17 24 M51 28 L47 24" stroke="#86efac" strokeWidth="3" strokeLinecap="round" />
          </g>
        )}
        {id === 'dance_wave' && (
          <g>
            <circle cx="32" cy="32" r="24" fill="#1d4ed8" stroke="#0e1e47" strokeWidth="3.5" />
            <circle cx="30" cy="20" r="6" fill="#fde047" stroke="#0e1e47" strokeWidth="2.5" />
            <path d="M20 34 L30 27 L44 16 M30 27 V43 L23 52 M30 43 L38 52" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M48 12 Q53 19 48 26" fill="none" stroke="#93c5fd" strokeWidth="3" strokeLinecap="round" />
          </g>
        )}
        {id === 'dance_hero' && (
          <g>
            <circle cx="32" cy="32" r="24" fill="#c2410c" stroke="#0e1e47" strokeWidth="3.5" />
            <polygon points="32,8 35,15 42,15 36,19 38,26 32,22 26,26 28,19 22,15 29,15" fill="#fde047" stroke="#0e1e47" strokeWidth="2" />
            <path d="M19 35 L26 28 H38 L45 35 L39 40 M25 40 L21 51 M39 40 L43 51 M26 28 V41 H38 V28" fill="none" stroke="#ffffff" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
        {id === 'wave_hi' && (
          <g>
            <circle cx="32" cy="32" r="26" fill="#e0f2fe" />
            <path
              d="M24 38 V20 a3.5 3.5 0 0 1 7 0 v10 m0-12 a3.5 3.5 0 0 1 7 0 v12 m0-9 a3.5 3.5 0 0 1 7 0 v14 c0 10-7 16-15 16 s-14-6-14-14 v-7 a3.5 3.5 0 0 1 7 0 v6"
              fill="#fde047"
              stroke="#0e1e47"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M12 18 L18 13 M11 26 L16 24" stroke="#0284c7" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M52 18 L46 13 M53 26 L48 24" stroke="#0284c7" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        )}
        {id === 'gg' && (
          <g>
            <rect x="4" y="10" width="56" height="44" rx="14" fill="#22c55e" stroke="#0e1e47" strokeWidth="4" />
            <text
              x="32"
              y="40"
              textAnchor="middle"
              fill="#ffffff"
              stroke="#0e1e47"
              strokeWidth="2.5"
              paintOrder="stroke fill"
              fontSize="24"
              fontWeight="900"
              fontFamily="Fredoka, Nunito, sans-serif"
            >
              GG
            </text>
          </g>
        )}
        {id === 'heart' && (
          <g>
            <path
              d="M32 54 C32 54 10 39 10 23 C10 15 16 9 23.5 9 C28 9 31 12 32 15 C33 12 36 9 40.5 9 C48 9 54 15 54 23 C54 39 32 54 32 54 Z"
              fill="#ec4899"
              stroke="#0e1e47"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <ellipse cx="22" cy="21" rx="4.5" ry="3" fill="#fbcfe8" transform="rotate(-25 22 21)" />
          </g>
        )}
        {id === 'laugh' && (
          <g>
            <circle cx="32" cy="32" r="24" fill="#facc15" stroke="#0e1e47" strokeWidth="4" />
            <path d="M18 24 L26 28 L18 32" fill="none" stroke="#0e1e47" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M46 24 L38 28 L46 32" fill="none" stroke="#0e1e47" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M19 37 Q32 52 45 37 Z" fill="#ffffff" stroke="#0e1e47" strokeWidth="3.5" strokeLinejoin="round" />
            <path d="M14 33 C10 39 14 44 17 40" fill="#38bdf8" stroke="#0e1e47" strokeWidth="2.5" />
            <path d="M50 33 C54 39 50 44 47 40" fill="#38bdf8" stroke="#0e1e47" strokeWidth="2.5" />
          </g>
        )}
        {id === 'crown_win' && (
          <g>
            <path
              d="M8 46 L12 18 L24 30 L32 12 L40 30 L52 18 L56 46 Z"
              fill="#facc15"
              stroke="#0e1e47"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <rect x="8" y="45" width="48" height="8" rx="3" fill="#f59e0b" stroke="#0e1e47" strokeWidth="3.5" />
            <circle cx="32" cy="36" r="4" fill="#ef4444" stroke="#0e1e47" strokeWidth="2" />
            <circle cx="19" cy="38" r="2.8" fill="#38bdf8" />
            <circle cx="45" cy="38" r="2.8" fill="#22c55e" />
          </g>
        )}
        {id === 'cool' && (
          <g>
            <circle cx="32" cy="32" r="24" fill="#facc15" stroke="#0e1e47" strokeWidth="4" />
            <rect x="13" y="21" width="17" height="12" rx="4" fill="#0f172a" />
            <rect x="34" y="21" width="17" height="12" rx="4" fill="#0f172a" />
            <line x1="29" y1="25" x2="35" y2="25" stroke="#0f172a" strokeWidth="4" />
            <line x1="16" y1="25" x2="21" y2="25" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="37" y1="25" x2="42" y2="25" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M22 42 Q32 49 42 40" fill="none" stroke="#0e1e47" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        )}
        {id === 'angry' && (
          <g>
            <circle cx="32" cy="32" r="24" fill="#f97316" stroke="#0e1e47" strokeWidth="4" />
            <line x1="16" y1="20" x2="28" y2="26" stroke="#0e1e47" strokeWidth="4" strokeLinecap="round" />
            <line x1="48" y1="20" x2="36" y2="26" stroke="#0e1e47" strokeWidth="4" strokeLinecap="round" />
            <circle cx="22" cy="30" r="3.5" fill="#0e1e47" />
            <circle cx="42" cy="30" r="3.5" fill="#0e1e47" />
            <path d="M20 44 Q32 35 44 44" fill="none" stroke="#0e1e47" strokeWidth="4" strokeLinecap="round" />
            <path d="M46 10 L54 10 L54 18" fill="none" stroke="#dc2626" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        )}
        {id === 'fireworks_2027' && (
          <g>
            <rect x="4" y="6" width="56" height="52" rx="14" fill="#1e1b4b" stroke="#facc15" strokeWidth="4" />
            <path d="M18 16 L18 28 M12 22 L24 22 M14 18 L22 26 M22 18 L14 26" stroke="#facc15" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M46 14 L46 26 M40 20 L52 20 M42 16 L50 24 M50 16 L42 24" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M32 10 L32 20 M27 15 L37 15" stroke="#f472b6" strokeWidth="2.5" strokeLinecap="round" />
            <text
              x="32"
              y="47"
              textAnchor="middle"
              fill="#fde047"
              stroke="#451a03"
              strokeWidth="2.2"
              paintOrder="stroke fill"
              fontSize="16"
              fontWeight="900"
              fontFamily="Fredoka, Nunito, sans-serif"
            >
              2027
            </text>
          </g>
        )}
      </svg>
      {def.danceAnim && (
        <span className="absolute bottom-0 right-0 rounded-tl bg-[#ef4444] px-1 text-[8px] font-black leading-tight text-white shadow">
          FRENA
        </span>
      )}
    </div>
  );
};

export const AbilityIcon: React.FC<{ id: AbilityId; size?: number }> = ({ id, size = 40 }) => {
  const sprite = ABILITY_SPRITE_CROPS[id] || ABILITY_SPRITE_CROPS.punch;
  const scale = Math.min(size / sprite.w, size / sprite.h);
  const renderW = sprite.imgW * scale;
  const renderH = sprite.imgH * scale;
  const offsetX = -sprite.x * scale + (size - sprite.w * scale) / 2;
  const offsetY = -sprite.y * scale + (size - sprite.h * scale) / 2;
  return (
    <div
      style={{ width: size, height: size }}
      className="relative shrink-0 overflow-hidden rounded-lg"
    >
      <img
        src={sprite.src}
        alt={sprite.alt}
        draggable={false}
        style={{
          width: `${renderW}px`,
          height: `${renderH}px`,
          left: `${offsetX}px`,
          top: `${offsetY}px`,
        }}
        className="pointer-events-none absolute max-w-none select-none"
      />
    </div>
  );
};

export const SkinAvatar: React.FC<{ skinId: string; size?: number; className?: string; unstyledBg?: boolean }> = ({
  skinId,
  size = 56,
  className = '',
  unstyledBg = false,
}) => {
  const isGlb = skinId.startsWith('glb_');
  if (isGlb) {
    return (
      <div
        style={unstyledBg ? undefined : { width: size, height: size }}
        className={`relative flex items-center justify-center overflow-hidden ${unstyledBg ? '' : 'rounded-xl border-2 border-[#38bdf8] bg-gradient-to-b from-[#0ea5e9]/50 to-[#0f172a]'} ${className}`}
      >
        <Box size={Math.round(size * 0.52)} className="text-[#fde047] drop-shadow-sm" />
      </div>
    );
  }
  const skin = getSkinById(skinId);
  const meta = RARITY_META[skin.rarity];

  const renderSkinPortrait = () => {
    const s = '#0f172a';
    const sw = 2.4;
    return (
      <>
        {skin.accessory === 'ms_cap_bow' && (
          <ellipse cx="48" cy="36" rx="6" ry="9" transform="rotate(20 48 36)" fill="#7c2d12" stroke={s} strokeWidth={2} />
        )}
        <rect x="17" y="42" width="30" height="18" rx="9" fill={skin.bodyColor} stroke={s} strokeWidth={sw} />
        <rect x="17" y="53" width="30" height="7" rx="3" fill={skin.pantsColor} stroke={s} strokeWidth={2} />
        <circle cx="32" cy="32" r="15" fill={skin.skinTone} stroke={s} strokeWidth={sw} />
        <ellipse cx="26.5" cy="32.5" rx="2.1" ry="3.8" fill={s} />
        <ellipse cx="37.5" cy="32.5" rx="2.1" ry="3.8" fill={s} />
        {skin.accessory === 'ms_cap_bow' && (
          <>
            <line x1="22.5" y1="29.5" x2="25.5" y2="30.5" stroke={s} strokeWidth="2" strokeLinecap="round" />
            <line x1="41.5" y1="29.5" x2="38.5" y2="30.5" stroke={s} strokeWidth="2" strokeLinecap="round" />
          </>
        )}
        <path d="M27.5 39.5 Q32 43 36.5 39.5" stroke={s} strokeWidth="2" fill="none" strokeLinecap="round" />
        {(skin.accessory === 'mr_cap' || skin.accessory === 'ms_cap_bow') && (
          <>
            <path d="M16 26 C16 12, 48 12, 48 26 Z" fill={skin.hatColor} stroke={s} strokeWidth={sw} />
            <rect x="29" y="10.5" width="6" height="4" rx="2" fill={skin.accentColor} stroke={s} strokeWidth={1.6} />
            <path d="M14 25 Q32 21 53 26.5 Q32 30.5 14 27 Z" fill={skin.hatColor} stroke={s} strokeWidth={2.2} />
            {skin.accessory === 'ms_cap_bow' && (
              <g transform="translate(42,17) rotate(18)">
                <ellipse cx="-5" cy="0" rx="5" ry="3.5" fill={skin.accentColor} stroke={s} strokeWidth="1.6" />
                <ellipse cx="5" cy="0" rx="5" ry="3.5" fill={skin.accentColor} stroke={s} strokeWidth="1.6" />
                <circle cx="0" cy="0" r="2.6" fill={skin.hatColor} stroke={s} strokeWidth="1.4" />
              </g>
            )}
          </>
        )}
      </>
    );
  };

  return (
    <div
      style={
        unstyledBg
          ? undefined
          : {
              width: size,
              height: size,
              borderColor: meta.border,
              background: `radial-gradient(circle at 50% 35%, ${meta.border}66, ${meta.bg})`,
            }
      }
      className={`relative flex items-center justify-center overflow-hidden ${unstyledBg ? '' : 'rounded-xl border-2'} ${className}`}
    >
      <svg viewBox="0 0 64 64" className="h-[92%] w-[92%] drop-shadow-sm">
        {renderSkinPortrait()}
      </svg>
    </div>
  );
};

const RANK_ICON_PATHS: Record<string, string> = {
  champion: '/assets/aistudio/ranks/champion.png',
  master: '/assets/aistudio/ranks/master.png',
  platinum: '/assets/aistudio/ranks/platinum.png',
  gold: '/assets/aistudio/ranks/gold.png',
  silver: '/assets/aistudio/ranks/silver.png',
  bronze: '/assets/aistudio/ranks/bronze.png',
  wood: '/assets/aistudio/ranks/wood.png',
};

export const XpHexIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <img
    src="/assets/aistudio/ranks/xp.png"
    alt="XP"
    width={size}
    height={size}
    draggable={false}
    style={{ width: size, height: size }}
    className="shrink-0 select-none object-contain drop-shadow-[0_2px_0_rgba(14,30,71,0.7)]"
  />
);

export const AbilityCurIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <img
    src="/assets/aistudio/ranks/ability_token.png"
    alt="Fichas de habilidad"
    width={size}
    height={size}
    draggable={false}
    style={{ width: size, height: size }}
    className="shrink-0 select-none object-contain drop-shadow-[0_2px_0_rgba(14,30,71,0.7)]"
  />
);

export const RankShieldIcon: React.FC<{
  tierId?: string;
  color?: string;
  secondary?: string;
  size?: number;
  className?: string;
}> = ({ tierId, size = 64, className }) => {
  const id = (tierId || 'wood').toLowerCase();
  const src = RANK_ICON_PATHS[id] || RANK_ICON_PATHS.wood;

  return (
    <img
      src={src}
      alt={id}
      width={size}
      height={size}
      draggable={false}
      style={className ? undefined : { width: size, height: size }}
      className={
        className ||
        'shrink-0 select-none object-contain drop-shadow-[0_3px_4px_rgba(0,0,0,0.5)]'
      }
    />
  );
};

