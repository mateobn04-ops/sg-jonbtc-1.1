import React, { useEffect, useRef, useState } from 'react';
import { Box, Check, RotateCw, Upload } from 'lucide-react';
import { sfx } from '../game/audio';
import type { CustomGlbSkinSummary } from '../game/customGlbStore';
import { formatGlbProgressLabel, type GlbUploadProgress } from '../game/glbUpload';
import {
  ABILITIES,
  ANIMATIONS,
  EMOTES,
  FOOTSTEPS,
  getAbilityById,
  getEmoteById,
  getSkinById,
  RARITY_META,
  SKIN_TONES,
  SKINS,
} from '../game/catalog';
import { DEFAULT_CONTROLS, formatKeyCode } from '../game/storage';
import { AbilityId, AnimId, CustomizeTab, EmoteId, FootstepId, PlayerProfile, Rarity } from '../game/types';
import { AbilityIcon, EmoteIcon, SkinAvatar } from './UiAtoms';

interface CustomizeScreenProps {
  profile: PlayerProfile;
  initialTab?: CustomizeTab;
  onBack: () => void;
  onSelectSkin: (skinId: string) => void;
  onSelectColor: (color: string) => void;
  onEquipEmote: (slotIdx: number, emoteId: EmoteId) => void;
  onEquipAbility: (slotIdx: number, abilityId: AbilityId) => void;
  onSelectAnim: (anim: AnimId) => void;
  onSelectFootstep: (fs: FootstepId) => void;
  onPreviewShield: (active: boolean) => void;
  onPreviewAnim: (anim: AnimId | null) => void;
  customSkins?: CustomGlbSkinSummary[];
  activeCustomSkinId?: string | null;
  loadingCustomSkinId?: string | null;
  loadingGlbSkin?: boolean;
  glbUploadProgress?: GlbUploadProgress | null;
  onSelectCustomSkin?: (id: string) => void;
  onUploadGlbSkins?: (files: File[]) => void;
  onRotateActiveCustomSkin?: (axis: 'x' | 'y') => void;
}

/* Exact 6 sidebar icons extracted from official Stumble Guys Personalizar reference */
const NAV_ITEMS: { id: CustomizeTab; label: string; iconSrc: string }[] = [
  { id: 'skins', label: 'Aspectos', iconSrc: '/assets/aistudio/customize/aspectos.png' },
  { id: 'color', label: 'Color', iconSrc: '/assets/aistudio/customize/color.png' },
  { id: 'emotes', label: 'Gestos', iconSrc: '/assets/aistudio/customize/gestos.png' },
  { id: 'abilities', label: 'Habilidades', iconSrc: '/assets/aistudio/customize/habilidades.png' },
  { id: 'animations', label: 'Animaciones', iconSrc: '/assets/aistudio/customize/animaciones.png' },
  { id: 'footsteps', label: 'Pisadas', iconSrc: '/assets/aistudio/customize/pisadas.png' },
];

export const CustomizeScreen: React.FC<CustomizeScreenProps> = ({
  profile,
  initialTab,
  onBack,
  onSelectSkin,
  onSelectColor,
  onEquipEmote,
  onEquipAbility,
  onSelectAnim,
  onSelectFootstep,
  onPreviewShield,
  onPreviewAnim,
  customSkins = [],
  activeCustomSkinId = null,
  loadingCustomSkinId = null,
  loadingGlbSkin = false,
  glbUploadProgress = null,
  onSelectCustomSkin,
  onUploadGlbSkins,
  onRotateActiveCustomSkin,
}) => {
  const [tab, setTab] = useState<CustomizeTab>(initialTab || 'skins');
  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [activeEmoteSlot, setActiveEmoteSlot] = useState<number>(0);
  const [activeAbilitySlot, setActiveAbilitySlot] = useState<number>(0);
  const [isDraggingGlb, setIsDraggingGlb] = useState(false);
  const glbInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  const ctrl = profile.controls || DEFAULT_CONTROLS;
  const emoteKeys = [ctrl.emote1, ctrl.emote2, ctrl.emote3, ctrl.emote4].map(formatKeyCode);
  const abilityKeys = [ctrl.ability1, ctrl.ability2, ctrl.ability3, ctrl.ability4].map(formatKeyCode);

  const selectedLabel = (() => {
    if (tab === 'skins') {
      if (activeCustomSkinId) {
        const cs = customSkins.find((s) => s.id === activeCustomSkinId);
        return { name: cs?.name || 'Skin 3D', rarity: 'epico' as Rarity };
      }
      const sk = getSkinById(profile.equippedSkin);
      return { name: sk.name, rarity: sk.rarity };
    }
    if (tab === 'color') {
      const tone = SKIN_TONES.find((t) => t.color === profile.equippedColor) || SKIN_TONES[0];
      return { name: tone.name, rarity: 'comun' as Rarity };
    }
    if (tab === 'emotes') {
      const em = getEmoteById(profile.equippedEmotes[activeEmoteSlot] || profile.equippedEmotes[0]);
      return { name: em.name, rarity: 'raro' as Rarity };
    }
    if (tab === 'abilities') {
      const ab = getAbilityById(profile.equippedAbilities[activeAbilitySlot] || profile.equippedAbilities[0]);
      return { name: ab.name, rarity: ab.rarity };
    }
    if (tab === 'animations') {
      const an = ANIMATIONS.find((a) => a.id === profile.equippedAnim) || ANIMATIONS[0];
      return { name: an.name, rarity: 'poco_comun' as Rarity };
    }
    const fs = FOOTSTEPS.find((f) => f.id === profile.equippedFootstep) || FOOTSTEPS[0];
    return { name: fs.name, rarity: 'raro' as Rarity };
  })();

  const rarityMeta = RARITY_META[selectedLabel.rarity] || RARITY_META.comun;

  const filteredAbilities =
    rarityFilter === 'all'
      ? ABILITIES
      : ABILITIES.filter((a) => a.rarity === rarityFilter || (rarityFilter === 'epico' && a.rarity === 'especial'));

  const filteredSkins =
    rarityFilter === 'all'
      ? SKINS
      : SKINS.filter((s) =>
          s.rarity === rarityFilter ||
          (rarityFilter === 'epico' && (s.rarity === 'legendario' || s.rarity === 'especial'))
        );

  const showCustomGlbSkins = rarityFilter === 'all' || rarityFilter === 'epico';

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col overflow-hidden select-none">
      {/* Top Blue Header matching image_4524a48d.png */}
      <header className="pointer-events-auto relative z-20 flex h-14 shrink-0 items-center justify-between border-b-[3px] border-[#0b132b] bg-gradient-to-b from-[#0b68d8] via-[#0455bf] to-[#03429c] px-3 shadow-[0_4px_0_rgba(9,20,49,0.3)] sm:h-16 sm:px-5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onPreviewShield(false);
              onPreviewAnim(null);
              onBack();
            }}
            aria-label="Volver"
            className="stumble-btn flex h-10 w-14 items-center justify-center rounded-lg border-[2.5px] border-[#0b132b] bg-gradient-to-b from-[#ff6b52] via-[#ef4444] to-[#b91c1c] shadow-[0_3px_0_#7f1d1d]"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M15 5L8 12L15 19" stroke="#ffffff" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h1
            className="text-2xl font-black tracking-wide text-white drop-shadow-[0_3px_0_#0b132b] sm:text-4xl"
            style={{ WebkitTextStroke: '1.8px #0b132b', paintOrder: 'stroke fill' }}
          >
            Personalizar
          </h1>
        </div>

        {/* Top-Right Currency Pills */}
        <div className="hidden items-center gap-2 sm:flex">
          <div className="flex items-center gap-1.5 rounded-full border-2 border-[#0b132b] bg-[#091c3a] px-3 py-1 text-sm font-black tabular-nums text-white shadow">
            <span className="h-3.5 w-3.5 rounded-full bg-gradient-to-b from-[#e879f9] to-[#38bdf8]" />
            {profile.abilityTokens.toLocaleString('es-ES')}
          </div>
          <div className="flex items-center gap-1.5 rounded-full border-2 border-[#0b132b] bg-[#091c3a] px-3 py-1 text-sm font-black tabular-nums text-white shadow">
            <span className="h-3.5 w-3.5 rounded-full bg-gradient-to-b from-[#4ade80] to-[#16a34a]" />
            {profile.gems.toLocaleString('es-ES')}
          </div>
        </div>
      </header>

      {/* Main Split Layout: Left 6 Icon Sidebar | Center Non-Spinning 3D Hero | Right Equipped Bar + Item Grid */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* LEFT VERTICAL 6 BLUE BUTTONS matching image_00e135c3.png / image_4524a48d.png */}
        <nav className="pointer-events-auto z-10 flex w-[92px] shrink-0 flex-col items-center justify-center gap-2.5 px-1.5 pb-2 pt-3 sm:w-[118px] sm:gap-3 sm:px-2.5">
          {NAV_ITEMS.map(({ id, label, iconSrc }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  sfx.click();
                  onPreviewShield(false);
                  if (id !== 'animations' && id !== 'emotes') onPreviewAnim(null);
                  setTab(id);
                }}
                className={`stumble-btn relative flex w-full flex-col items-center rounded-[8px] border-[2px] shadow-[0_3px_0_#071b3f] transition-transform ${
                  active
                    ? 'scale-[1.05] border-[#fde047] ring-2 ring-[#fde047]/65'
                    : 'border-[#071f47]'
                }`}
              >
                {/* Inner clipped blue/cyan bevel + dark navy bottom bar */}
                <div
                  className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[6px] ${
                    active
                      ? 'bg-gradient-to-b from-[#23adff] via-[#0987e3] to-[#0464bd] ring-[1.5px] ring-inset ring-[#fef08a]/85'
                      : 'bg-gradient-to-b from-[#0d9cf9] via-[#0782dd] to-[#0363bd] ring-[1.5px] ring-inset ring-[#7dd3fc]/85'
                  }`}
                >
                  <div className="absolute inset-x-0 bottom-0 h-[19px] bg-[#062961] sm:h-[21px]" />
                </div>

                {/* Official extracted icon popping slightly above the top border */}
                <div className="relative z-10 -mt-2.5 flex h-11 w-full items-center justify-center px-1 sm:-mt-3 sm:h-12">
                  <img
                    src={iconSrc}
                    alt={label}
                    draggable={false}
                    className="h-full max-h-[46px] w-auto object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)] sm:max-h-[52px]"
                  />
                </div>
                <span className="relative z-10 w-full truncate px-1 pb-[3px] pt-[1px] text-center text-[10px] font-black leading-tight text-white drop-shadow-[0_1.5px_0_#05193d] sm:text-[11px]">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* CENTER OPEN AREA FOR LIVE 3D HERO + BOTTOM WHITE TILTED NAMEPLATE CARD */}
        <div className="relative flex flex-1 flex-col items-center justify-end pb-4 sm:pb-6">
          <div className="pointer-events-auto relative flex -rotate-1 flex-col items-center">
            <div className="flex items-center gap-2 rounded-sm bg-white px-7 py-2 shadow-[0_6px_14px_rgba(9,20,49,0.28)] sm:px-10">
              <span className="max-w-[200px] truncate text-xl font-black uppercase tracking-wide text-[#0b132b] sm:max-w-[260px] sm:text-2xl">
                {selectedLabel.name}
              </span>
            </div>
            {/* Rarity badge bar below white label */}
            <div
              className="-mt-1.5 rounded-sm px-6 py-0.5 text-xs font-black text-white shadow"
              style={{ backgroundColor: rarityMeta.border }}
            >
              {rarityMeta.label}
            </div>
            {/* Green checkmark badge on right corner matching image_4524a48d.png */}
            <div className="absolute -right-4 top-1 flex h-9 w-9 items-center justify-center rounded-md border-[2.5px] border-[#0b132b] bg-gradient-to-b from-[#4ade80] to-[#16a34a] shadow">
              <Check size={22} strokeWidth={4} className="text-white" />
            </div>
          </div>
        </div>

        {/* RIGHT VERTICAL EQUIPPED SLOTS (for Abilities & Emotes) + BLUE GRID PANEL */}
        <div className="pointer-events-auto z-10 flex shrink-0 items-center gap-2 pr-0 sm:gap-3">
          {/* Vertical 4-slot equipped bar matching image_4524a48d.png */}
          {(tab === 'abilities' || tab === 'emotes') && (
            <div className="flex flex-col gap-2 rounded-md border-[3px] border-[#0b132b] bg-[#d6c29f]/90 p-1.5 shadow-[0_6px_14px_rgba(0,0,0,0.35)]">
              {tab === 'abilities'
                ? profile.equippedAbilities.map((abId, idx) => (
                    <button
                      key={`v_ab_${idx}`}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setActiveAbilitySlot(idx);
                        onPreviewShield(abId === 'shield');
                      }}
                      title={`${getAbilityById(abId).name} (${abilityKeys[idx]})`}
                      className={`stumble-btn relative flex h-12 w-12 items-center justify-center rounded-md border-2 bg-gradient-to-b from-[#38bdf8] to-[#0369a1] p-0.5 sm:h-14 sm:w-14 ${
                        activeAbilitySlot === idx ? 'border-[#fde047] ring-2 ring-white' : 'border-[#0b132b]'
                      }`}
                    >
                      <AbilityIcon id={abId} size={44} />
                    </button>
                  ))
                : profile.equippedEmotes.map((emId, idx) => (
                    <button
                      key={`v_em_${idx}`}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setActiveEmoteSlot(idx);
                        const slotEm = getEmoteById(emId);
                        onPreviewAnim(slotEm.danceAnim || null);
                      }}
                      title={`${getEmoteById(emId).name} (${emoteKeys[idx]})`}
                      className={`stumble-btn relative flex h-12 w-12 items-center justify-center rounded-md border-2 bg-gradient-to-b from-[#38bdf8] to-[#0369a1] p-0.5 sm:h-14 sm:w-14 ${
                        activeEmoteSlot === idx ? 'border-[#fde047] ring-2 ring-white' : 'border-[#0b132b]'
                      }`}
                    >
                      <EmoteIcon id={emId} size={44} />
                    </button>
                  ))}
            </div>
          )}

          {/* Right Blue Item Grid Panel matching image_4524a48d.png */}
          <aside className="flex h-full w-[225px] flex-col border-l-[3px] border-[#0b132b] bg-gradient-to-b from-[#2f6cc9]/95 via-[#1c4fa8]/96 to-[#133b84]/98 sm:w-[270px]">
            {/* Top Filter Tabs: Todo | Raro | Épico */}
            <div className="grid shrink-0 grid-cols-3 border-b-[3px] border-[#0b132b] bg-[#0e3275]">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setRarityFilter('all');
                }}
                className={`py-2 text-xs font-black transition-colors sm:text-sm ${
                  rarityFilter === 'all'
                    ? 'bg-gradient-to-b from-[#38bdf8] to-[#0284c7] text-white'
                    : 'text-sky-200 hover:bg-white/10'
                }`}
              >
                Todo
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setRarityFilter('raro');
                }}
                className={`py-2 text-xs font-black transition-colors sm:text-sm ${
                  rarityFilter === 'raro'
                    ? 'bg-gradient-to-b from-[#38bdf8] to-[#0284c7] text-white'
                    : 'text-sky-200 hover:bg-white/10'
                }`}
              >
                Raro
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setRarityFilter('epico');
                }}
                className={`py-2 text-xs font-black transition-colors sm:text-sm ${
                  rarityFilter === 'epico'
                    ? 'bg-gradient-to-b from-[#a855f7] to-[#7e22ce] text-white'
                    : 'text-sky-200 hover:bg-white/10'
                }`}
              >
                Épico
              </button>
            </div>

            {/* Custom .GLB/.3D multi-file upload & orientation bar directly in Aspectos */}
            {tab === 'skins' && (
              <div
                onDragOver={(e) => {
                  if (!onUploadGlbSkins) return;
                  e.preventDefault();
                  if (!isDraggingGlb) setIsDraggingGlb(true);
                }}
                onDragLeave={() => {
                  if (isDraggingGlb) setIsDraggingGlb(false);
                }}
                onDrop={(e) => {
                  if (!onUploadGlbSkins) return;
                  e.preventDefault();
                  setIsDraggingGlb(false);
                  if (loadingGlbSkin) return;
                  const dropped = Array.from(e.dataTransfer.files || []);
                  if (dropped.length > 0) onUploadGlbSkins(dropped);
                }}
                className={`flex flex-col gap-1.5 border-b border-white/15 px-2 py-2 transition-colors ${
                  isDraggingGlb ? 'bg-[#14532d]/90 ring-2 ring-inset ring-[#4ade80]' : 'bg-[#091f4d]'
                }`}
              >
                {onUploadGlbSkins && (
                  <>
                    <input
                      ref={glbInputRef}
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
                      onClick={() => {
                        sfx.click();
                        glbInputRef.current?.click();
                      }}
                      className="stumble-btn flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-md border-2 border-[#0b132b] bg-gradient-to-b from-[#4ade80] via-[#22c55e] to-[#16a34a] px-2.5 py-1.5 text-[11px] font-black uppercase text-white shadow-[0_2px_0_#14532d] disabled:opacity-70"
                    >
                      <Upload size={13} strokeWidth={3} />
                      {loadingGlbSkin
                        ? glbUploadProgress
                          ? formatGlbProgressLabel(glbUploadProgress)
                          : 'Cargando .GLB...'
                        : 'Subir Skins .GLB / .3D'}
                    </button>

                    {loadingGlbSkin && glbUploadProgress && glbUploadProgress.total > 1 ? (
                      <div className="flex flex-col gap-1">
                        <div className="h-2 w-full overflow-hidden rounded-full border border-[#0b132b] bg-[#0f2964]">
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
                        <span className="truncate text-center text-[9px] font-bold text-sky-200">
                          {glbUploadProgress.currentName}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-1 text-[9px] font-bold text-sky-200">
                        <span className="truncate">
                          {isDraggingGlb ? 'Suelta aquí tus archivos' : 'Selección múltiple sin límite'}
                        </span>
                        {customSkins.length > 0 && (
                          <span className="shrink-0 font-black text-[#fde047]" data-testid="custom-glb-count">
                            {customSkins.length} .GLB
                          </span>
                        )}
                      </div>
                    )}
                  </>
                )}

                {activeCustomSkinId && onRotateActiveCustomSkin && (
                  <div className="flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onRotateActiveCustomSkin('x');
                      }}
                      className="stumble-btn flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded border border-[#38bdf8] bg-[#1e3a8a] px-2 py-0.5 text-[10px] font-black uppercase text-white"
                    >
                      <RotateCw size={11} /> Parar X
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onRotateActiveCustomSkin('y');
                      }}
                      className="stumble-btn flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded border border-[#38bdf8] bg-[#1e3a8a] px-2 py-0.5 text-[10px] font-black uppercase text-white"
                    >
                      <RotateCw size={11} /> Girar Y
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Grid Body */}
            <div className="custom-scroll flex-1 overflow-y-auto p-2 sm:p-2.5">
              {tab === 'skins' && (
                <div className="grid grid-cols-2 gap-2">
                  {showCustomGlbSkins &&
                    customSkins.map((cs) => {
                      const eq = activeCustomSkinId === cs.id;
                      const downloading = loadingCustomSkinId === cs.id;
                      return (
                        <button
                          key={cs.id}
                          type="button"
                          disabled={downloading}
                          onClick={() => {
                            sfx.click();
                            onSelectCustomSkin?.(cs.id);
                          }}
                          className={`stumble-btn relative flex flex-col items-center overflow-hidden rounded-md border-[3px] p-1.5 transition-all ${
                            eq
                              ? 'border-white bg-gradient-to-b from-[#38bdf8] to-[#1d4ed8] shadow-[0_0_0_2px_#0b132b]'
                              : 'border-[#0b132b] bg-gradient-to-b from-[#4c1d95] to-[#1e1b4b]'
                          } ${downloading ? 'opacity-65' : ''}`}
                        >
                          <span className="absolute left-1 top-1 rounded bg-[#091431]/85 px-1 py-0.5 text-[8px] font-black uppercase text-[#fde047]">
                            .GLB
                          </span>
                          <div className="flex h-[74px] w-[74px] items-center justify-center rounded-lg bg-[#091431]/55">
                            <Box size={38} className={eq ? 'text-[#fde047]' : 'text-sky-200'} />
                          </div>
                          <span className="mt-1 w-full truncate text-center text-[10px] font-black text-white">
                            {cs.name}
                          </span>
                          {downloading && (
                            <span className="mt-0.5 text-[9px] font-bold text-sky-200">Cargando...</span>
                          )}
                          {eq && (
                            <span className="mt-1 w-full rounded-sm bg-white py-0.5 text-center text-[9px] font-black uppercase text-[#0b132b]">
                              SELECCIONADO
                            </span>
                          )}
                        </button>
                      );
                    })}

                  {filteredSkins.map((s) => {
                    const eq = !activeCustomSkinId && profile.equippedSkin === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onSelectSkin(s.id);
                        }}
                        className={`stumble-btn relative flex flex-col items-center overflow-hidden rounded-md border-[3px] p-1.5 transition-all ${
                          eq
                            ? 'border-white bg-gradient-to-b from-[#38bdf8] to-[#1d4ed8] shadow-[0_0_0_2px_#0b132b]'
                            : 'border-[#0b132b] bg-gradient-to-b from-[#1e40af] to-[#0f224f]'
                        }`}
                      >
                        <SkinAvatar skinId={s.id} size={74} className="border-0 bg-transparent" />
                        <span className="mt-1 w-full truncate text-center text-[10px] font-black text-white">
                          {s.name}
                        </span>
                        {eq && (
                          <span className="mt-1 w-full rounded-sm bg-white py-0.5 text-center text-[9px] font-black uppercase text-[#0b132b]">
                            SELECCIONADO
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {tab === 'color' && (
                <div className="grid grid-cols-2 gap-2">
                  {SKIN_TONES.map((t) => {
                    const eq = profile.equippedColor === t.color;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onSelectColor(t.color);
                        }}
                        className={`stumble-btn flex flex-col items-center rounded-md border-[3px] p-2 ${
                          eq
                            ? 'border-white bg-gradient-to-b from-[#38bdf8] to-[#1d4ed8]'
                            : 'border-[#0b132b] bg-[#0f224f]'
                        }`}
                      >
                        <div
                          className="h-12 w-12 rounded-full border-2 border-white shadow"
                          style={{ backgroundColor: t.color }}
                        />
                        <span className="mt-1.5 text-[10px] font-black text-white">{t.name}</span>
                        {eq && (
                          <span className="mt-1 w-full rounded-sm bg-white py-0.5 text-center text-[9px] font-black uppercase text-[#0b132b]">
                            SELECCIONADO
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {tab === 'emotes' && (
                <div className="grid grid-cols-2 gap-2">
                  {EMOTES.map((em) => {
                    const owned = !em.lockedByCode || profile.ownedEmotes.includes(em.id);
                    const eqIdx = profile.equippedEmotes.indexOf(em.id);
                    const eq = owned && eqIdx >= 0;
                    return (
                      <button
                        key={em.id}
                        type="button"
                        disabled={!owned}
                        onClick={() => {
                          if (!owned) return;
                          sfx.click();
                          onEquipEmote(activeEmoteSlot, em.id);
                          onPreviewAnim(em.danceAnim || null);
                        }}
                        title={em.shortDesc}
                        className={`stumble-btn relative flex flex-col items-center overflow-hidden rounded-md border-[3px] p-1.5 ${
                          !owned
                            ? 'border-[#334155] bg-[#0f172a] opacity-55'
                            : eq
                              ? 'border-white bg-gradient-to-b from-[#38bdf8] to-[#1d4ed8]'
                              : 'border-[#0b132b] bg-gradient-to-b from-[#2563eb] to-[#1e3a8a]'
                        }`}
                      >
                        <EmoteIcon id={em.id} size={58} />
                        <span className="mt-1 w-full truncate text-center text-[10px] font-black text-white">
                          {em.name}
                        </span>
                        {em.danceAnim && (
                          <span className="mt-0.5 rounded bg-[#ef4444] px-1.5 py-0.2 text-[8px] font-black uppercase text-white">
                            BAILE · FRENA
                          </span>
                        )}
                        {eq && (
                          <span className="mt-1 w-full rounded-sm bg-white py-0.5 text-center text-[9px] font-black uppercase text-[#0b132b]">
                            SELECCIONADO
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {tab === 'abilities' && (
                <div className="grid grid-cols-2 gap-2">
                  {filteredAbilities.map((ab) => {
                    const eqIdx = profile.equippedAbilities.indexOf(ab.id);
                    const eq = eqIdx >= 0;
                    const bgClass =
                      ab.rarity === 'epico' || ab.rarity === 'legendario'
                        ? 'from-[#9333ea] to-[#581c87]'
                        : 'from-[#2563eb] to-[#1e3a8a]';
                    return (
                      <button
                        key={ab.id}
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onEquipAbility(activeAbilitySlot, ab.id);
                          onPreviewShield(ab.id === 'shield');
                        }}
                        title={ab.shortDesc}
                        className={`stumble-btn relative flex flex-col items-center overflow-hidden rounded-md border-[3px] bg-gradient-to-b p-1.5 ${bgClass} ${
                          eq ? 'border-white ring-2 ring-[#fde047]' : 'border-[#0b132b]'
                        }`}
                      >
                        <span className="absolute right-1 top-0.5 text-[10px] font-black text-white drop-shadow-[0_1px_0_#000]">
                          {profile.abilityLevels[ab.id] || 6}
                        </span>
                        <AbilityIcon id={ab.id} size={56} />
                        <span className="mt-1 w-full truncate text-center text-[10px] font-black text-white">
                          {ab.name}
                        </span>
                        {eq && (
                          <span className="mt-1 w-full rounded-sm bg-white py-0.5 text-center text-[9px] font-black uppercase text-[#0b132b]">
                            SELECCIONADO
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {tab === 'animations' && (
                <div className="grid grid-cols-2 gap-2">
                  {ANIMATIONS.map((an) => {
                    const eq = profile.equippedAnim === an.id;
                    return (
                      <button
                        key={an.id}
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onSelectAnim(an.id);
                          onPreviewAnim(an.id);
                        }}
                        className={`stumble-btn flex flex-col items-center rounded-md border-[3px] p-2 ${
                          eq
                            ? 'border-white bg-gradient-to-b from-[#38bdf8] to-[#1d4ed8]'
                            : 'border-[#0b132b] bg-[#0f224f]'
                        }`}
                      >
                        <span className="text-xs font-black text-white">{an.name}</span>
                        <span className="mt-0.5 text-center text-[9px] font-bold text-sky-200">{an.desc}</span>
                        {eq && (
                          <span className="mt-1.5 w-full rounded-sm bg-white py-0.5 text-center text-[9px] font-black uppercase text-[#0b132b]">
                            SELECCIONADO
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {tab === 'footsteps' && (
                <div className="grid grid-cols-2 gap-2">
                  {FOOTSTEPS.map((fs) => {
                    const eq = profile.equippedFootstep === fs.id;
                    return (
                      <button
                        key={fs.id}
                        type="button"
                        onClick={() => {
                          sfx.click();
                          onSelectFootstep(fs.id);
                        }}
                        className={`stumble-btn flex flex-col items-center rounded-md border-[3px] p-2 ${
                          eq
                            ? 'border-white bg-gradient-to-b from-[#38bdf8] to-[#1d4ed8]'
                            : 'border-[#0b132b] bg-[#0f224f]'
                        }`}
                      >
                        <div className="flex gap-1">
                          {fs.colors.map((c, i) => (
                            <span
                              key={i}
                              className="h-4 w-4 rounded-full border border-white"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <span className="mt-1.5 text-[10px] font-black text-white">{fs.name}</span>
                        {eq && (
                          <span className="mt-1 w-full rounded-sm bg-white py-0.5 text-center text-[9px] font-black uppercase text-[#0b132b]">
                            SELECCIONADO
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
