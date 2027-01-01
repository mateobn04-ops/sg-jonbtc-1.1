import { useMemo, useState } from 'react';
import { sfx } from '../game/audio';
import {
  calculateLevelBudget,
  createBlankWorkshopMap,
  decodeCustomMapCode,
  encodeCustomMapCode,
  FEATURED_WORKSHOP_MAPS,
  WORKSHOP_BUDGET_LIMIT,
  WORKSHOP_MAX_LEVELS,
} from '../game/customMaps';
import { CustomMapDef, MapId, WorkshopTemplate } from '../game/types';
import { WorkshopEditor3D } from './WorkshopEditor3D';

type WorkshopHubTab = 'featured' | 'mine' | 'favorites' | 'recents';

interface WorkshopModalProps {
  authorName: string;
  customMaps: CustomMapDef[];
  favoriteIds: string[];
  recentIds: string[];
  initialDraftMap?: CustomMapDef | null;
  onSaveMaps: (next: CustomMapDef[]) => void;
  onToggleFavorite: (mapId: string) => void;
  onRecordRecent: (mapId: string) => void;
  onPlayCustomMap: (map: CustomMapDef) => void;
  onPickBetaMap: (mapId: MapId, newYearTheme?: boolean) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const TEMPLATE_LABELS: Record<WorkshopTemplate, string> = {
  blank: 'Lienzo en blanco',
  turbo: 'Pista Turbo',
  arena: 'Arena de Juguetes',
};

function CheckeredDiamond({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'h-6 w-6' : 'h-8 w-8';
  return (
    <div
      className={`${dim} relative flex shrink-0 rotate-45 items-center justify-center overflow-hidden rounded-[5px] border-[2.5px] border-[#0f172a] bg-white shadow`}
    >
      <div className="grid h-full w-full grid-cols-3 grid-rows-3 border-2 border-[#38bdf8]">
        {Array.from({ length: 9 }).map((_, idx) => (
          <div key={idx} className={idx % 2 === 0 ? 'bg-[#0f172a]' : 'bg-white'} />
        ))}
      </div>
    </div>
  );
}

export function WorkshopModal({
  authorName,
  customMaps,
  favoriteIds,
  recentIds,
  initialDraftMap = null,
  onSaveMaps,
  onToggleFavorite,
  onRecordRecent,
  onPlayCustomMap,
  onClose,
  onNotify,
}: WorkshopModalProps) {
  const [hubTab, setHubTab] = useState<WorkshopHubTab>('featured');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedCardMap, setSelectedCardMap] = useState<CustomMapDef | null>(null);
  const [editorDraft, setEditorDraft] = useState<CustomMapDef | null>(initialDraftMap);

  // Create Level Modal state
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newTemplate, setNewTemplate] = useState<WorkshopTemplate>('blank');
  const [showTemplateDropdown, setShowTemplateDropdown] = useState(false);

  // Share Code / Import state
  const [importCode, setImportCode] = useState('');
  const [exportCodeModal, setExportCodeModal] = useState<{ title: string; code: string } | null>(null);

  const allKnownMaps = useMemo(() => {
    const byId = new Map<string, CustomMapDef>();
    for (const m of FEATURED_WORKSHOP_MAPS) byId.set(m.id, m);
    for (const m of customMaps) byId.set(m.id, m);
    return byId;
  }, [customMaps]);

  const visibleMaps = useMemo(() => {
    let list: CustomMapDef[] = [];
    if (hubTab === 'featured') list = FEATURED_WORKSHOP_MAPS;
    else if (hubTab === 'mine') list = customMaps;
    else if (hubTab === 'favorites') {
      list = favoriteIds.map((id) => allKnownMaps.get(id)).filter((m): m is CustomMapDef => Boolean(m));
    } else if (hubTab === 'recents') {
      list = recentIds.map((id) => allKnownMaps.get(id)).filter((m): m is CustomMapDef => Boolean(m));
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.author.toLowerCase().includes(q) ||
        (m.description || '').toLowerCase().includes(q)
    );
  }, [hubTab, customMaps, favoriteIds, recentIds, allKnownMaps, searchQuery]);

  const saveDraftIntoList = (draftToSave: CustomMapDef) => {
    const normalized: CustomMapDef = {
      ...draftToSave,
      featured: false,
      unofficial: true,
      updatedAt: Date.now(),
    };
    const exists = customMaps.some((m) => m.id === normalized.id);
    if (!exists && customMaps.length >= WORKSHOP_MAX_LEVELS) {
      onNotify(`Límite alcanzado (${WORKSHOP_MAX_LEVELS} niveles).`);
      return;
    }
    const next = exists
      ? customMaps.map((m) => (m.id === normalized.id ? normalized : m))
      : [normalized, ...customMaps];
    onSaveMaps(next);
    onRecordRecent(normalized.id);
  };

  const handleDuplicateToMine = (source: CustomMapDef) => {
    if (customMaps.length >= WORKSHOP_MAX_LEVELS) {
      onNotify(`Límite máximo de ${WORKSHOP_MAX_LEVELS} niveles alcanzado.`);
      return;
    }
    const copy: CustomMapDef = {
      ...source,
      id: `cmap_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`,
      name: `${source.name.slice(0, 28)} (Copia)`,
      author: authorName || 'Jugador',
      featured: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      blocks: source.blocks.map((b) => ({ ...b, id: `b_${Math.random().toString(36).slice(2, 8)}` })),
      unofficial: true,
    };
    onSaveMaps([copy, ...customMaps]);
    onRecordRecent(copy.id);
    setSelectedCardMap(null);
    setHubTab('mine');
    sfx.buy();
    onNotify(`"${copy.name}" añadido a Mis niveles.`);
  };

  const handleDeleteMap = (mapId: string) => {
    const next = customMaps.filter((m) => m.id !== mapId);
    onSaveMaps(next);
    setSelectedCardMap(null);
    sfx.click();
    onNotify('Nivel eliminado de Mis niveles.');
  };

  const handleCreateSubmit = () => {
    if (customMaps.length >= WORKSHOP_MAX_LEVELS) {
      onNotify(`Límite de ${WORKSHOP_MAX_LEVELS} niveles alcanzado.`);
      return;
    }
    const created = createBlankWorkshopMap({
      name: newName.trim() || `Nivel ${customMaps.length + 1}`,
      description: newDesc.trim(),
      author: authorName || 'Jugador',
      mode: 'race',
      template: newTemplate,
    });
    const next = [created, ...customMaps];
    onSaveMaps(next);
    onRecordRecent(created.id);
    setShowCreateModal(false);
    setShowTemplateDropdown(false);
    setNewName('');
    setNewDesc('');
    setNewTemplate('blank');
    setEditorDraft(created);
    sfx.buy();
  };

  const handleExportCode = (map: CustomMapDef) => {
    const code = encodeCustomMapCode(map);
    setExportCodeModal({ title: map.name, code });
    sfx.click();
  };

  const handleImportCode = () => {
    const decoded = decodeCustomMapCode(importCode, authorName || 'Jugador');
    if (!decoded) {
      onNotify('Código inválido. Debe comenzar con SJWM1-');
      return;
    }
    if (customMaps.length >= WORKSHOP_MAX_LEVELS) {
      onNotify(`Límite de ${WORKSHOP_MAX_LEVELS} niveles alcanzado.`);
      return;
    }
    onSaveMaps([decoded, ...customMaps]);
    onRecordRecent(decoded.id);
    setImportCode('');
    setShowRulesModal(false);
    setHubTab('mine');
    sfx.buy();
    onNotify(`¡Mapa "${decoded.name}" importado a Mis niveles!`);
  };

  // Active 3D Level Editor viewport
  if (editorDraft) {
    return (
      <>
        <WorkshopEditor3D
          draft={editorDraft}
          onChangeDraft={setEditorDraft}
          onSaveDraft={saveDraftIntoList}
          onPlayTest={(saved) => {
            saveDraftIntoList(saved);
            onRecordRecent(saved.id);
            onPlayCustomMap(saved);
          }}
          onExitEditor={() => {
            setEditorDraft(null);
            setHubTab('mine');
          }}
          onExportCode={handleExportCode}
          onNotify={onNotify}
        />

        {exportCodeModal && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-md rounded-2xl border-[3px] border-[#facc15] bg-[#0b2560] p-4 shadow-[0_8px_0_#061438]">
              <div className="mb-2 flex items-center justify-between">
                <span className="stumble-text-sm text-base text-[#fef08a]">
                  Código · {exportCodeModal.title}
                </span>
                <button
                  type="button"
                  onClick={() => setExportCodeModal(null)}
                  className="rounded-lg border-2 border-[#7f1d1d] bg-[#ef4444] px-2.5 py-0.5 text-sm font-black text-white"
                >
                  X
                </button>
              </div>
              <textarea
                readOnly
                value={exportCodeModal.code}
                className="h-28 w-full resize-none rounded-xl border-2 border-[#38bdf8] bg-[#071947] p-2.5 font-mono text-[11px] text-sky-100"
              />
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(exportCodeModal.code).catch(() => undefined);
                    onNotify('Código copiado al portapapeles');
                  }}
                  className="stumble-btn flex-1 rounded-xl border-2 border-[#14532d] bg-[#22c55e] py-2 text-sm font-black text-white"
                >
                  Copiar código
                </button>
                <button
                  type="button"
                  onClick={() => setExportCodeModal(null)}
                  className="stumble-btn rounded-xl border-2 border-[#0a2356] bg-[#2563eb] px-4 py-2 text-sm font-black text-white"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // Main Full-Screen Taller Stumble Screen
  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#0a22a8] select-none">
      {/* Perspective Blue Blueprint Grid Background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, #1648e8 0%, #092099 68%, #051159 100%)',
        }}
      />
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
        viewBox="0 0 1200 680"
        preserveAspectRatio="none"
      >
        {Array.from({ length: 18 }).map((_, i) => {
          const x = (i / 17) * 1200;
          return (
            <path
              key={`v_${i}`}
              d={`M ${x} 0 Q ${600 + (x - 600) * 1.16} 340 ${x} 680`}
              fill="none"
              stroke="#60a5fa"
              strokeWidth="1.4"
            />
          );
        })}
        {Array.from({ length: 11 }).map((_, i) => {
          const y = (i / 10) * 680;
          return (
            <path
              key={`h_${i}`}
              d={`M 0 ${y} Q 600 ${340 + (y - 340) * 1.12} 1200 ${y}`}
              fill="none"
              stroke="#60a5fa"
              strokeWidth="1.4"
            />
          );
        })}
      </svg>

      {/* TOP BAR */}
      <header className="relative z-20 flex h-[66px] shrink-0 items-center justify-between border-b-[3px] border-[#eab308] bg-gradient-to-b from-[#111942] to-[#0a102e] px-3 shadow-[0_4px_16px_rgba(0,0,0,0.45)] sm:px-5">
        {/* Left: red < back + blue Reglas */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            className="stumble-btn flex h-11 w-14 items-center justify-center rounded-lg border-[3px] border-[#0f172a] bg-gradient-to-b from-[#ff5a4f] to-[#d92626] text-3xl font-black leading-none text-white shadow-[0_4px_0_#660f0f] sm:w-16"
            title="Volver al menú"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setShowRulesModal(true);
            }}
            className="stumble-btn flex h-11 items-center justify-center rounded-lg border-[3px] border-[#0f172a] bg-gradient-to-b from-[#2596ff] to-[#0e5ed4] px-3.5 shadow-[0_4px_0_#072969] sm:px-5"
          >
            <span className="stumble-text-sm text-base text-white sm:text-lg">Reglas</span>
          </button>
        </div>

        {/* Center: yellow outlined title */}
        <h1 className="stumble-text pointer-events-none hidden text-3xl tracking-tight text-[#ffd52b] drop-shadow-[0_4px_0_#4a2800] sm:block md:text-4xl">
          Taller Stumble
        </h1>

        {/* Right: yellow Crear + blue search magnifying glass */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setShowCreateModal(true);
            }}
            className="stumble-btn flex h-11 items-center justify-center rounded-lg border-[3px] border-[#0f172a] bg-gradient-to-b from-[#ffe047] to-[#f2a000] px-4 shadow-[0_4px_0_#7c3f00] sm:px-6"
          >
            <span className="stumble-text-sm text-base text-white sm:text-lg">Crear</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setSearchOpen((o) => !o);
              if (searchOpen) setSearchQuery('');
            }}
            className="stumble-btn flex h-11 w-12 items-center justify-center rounded-lg border-[3px] border-[#0f172a] bg-gradient-to-b from-[#2596ff] to-[#0e5ed4] shadow-[0_4px_0_#072969]"
            title="Buscar niveles"
          >
            <svg viewBox="0 0 28 28" className="h-6 w-6">
              <circle cx="12" cy="12" r="7" fill="none" stroke="#ffffff" strokeWidth="3.5" />
              <line x1="17.5" y1="17.5" x2="24" y2="24" stroke="#ffffff" strokeWidth="3.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      {/* Live Search Overlay Bar */}
      {searchOpen && (
        <div className="relative z-30 flex items-center justify-center bg-[#081952]/95 px-4 py-2 border-b-2 border-[#38bdf8]">
          <input
            autoFocus
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, autor o descripción..."
            className="w-full max-w-lg rounded-lg border-2 border-[#facc15] bg-[#06123a] px-3 py-1.5 text-sm font-bold text-white placeholder-sky-300/60 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="ml-2 rounded-lg bg-[#ef4444] px-2.5 py-1 text-xs font-black text-white"
            >
              Limpiar
            </button>
          )}
        </div>
      )}

      {/* MAIN CONTENT */}
      <main className="relative z-10 flex flex-1 flex-col overflow-y-auto px-3 pb-4 pt-2 sm:px-5">
        {/* Sub-header Banner + Levels Counter Badge */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-3 rounded-xl bg-[#272472]/80 px-3 py-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.3)] backdrop-blur-xs">
            <img
              src="/assets/aistudio/menu_v2/workshop_banner_icon.png"
              alt="Taller"
              className="h-11 w-14 shrink-0 rounded-md object-cover shadow"
              draggable={false}
            />
            <div className="leading-tight">
              <p className="text-sm font-black text-[#facc15] sm:text-base">Build. Share. Play.</p>
              <p className="text-[11px] font-bold text-white sm:text-xs">
                Make your own levels and share them with a code!
              </p>
            </div>
          </div>

          <div className="rounded-lg border-2 border-[#1e1b4b] bg-[#2a2768]/90 px-3.5 py-1.5 shadow-md">
            <span className="stumble-text-sm text-sm text-white sm:text-base">
              Niveles: {customMaps.length}/{WORKSHOP_MAX_LEVELS}
            </span>
          </div>
        </div>

        {/* Tilted Section Label */}
        {visibleMaps.length > 0 && (
          <div className="mt-2 inline-flex self-start -rotate-2 rounded-md border-2 border-[#082257] bg-[#1e80e8] px-3 py-0.5 shadow-[0_3px_0_#061a44]">
            <span className="stumble-text-sm text-sm text-white">
              {hubTab === 'featured'
                ? 'Most Popular · Destacados'
                : hubTab === 'mine'
                  ? 'Mis niveles'
                  : hubTab === 'favorites'
                    ? 'Favoritos'
                    : 'Recientes'}
            </span>
          </div>
        )}

        {/* Cards Grid OR Empty State */}
        {visibleMaps.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <p className="stumble-text-sm max-w-md text-2xl leading-snug text-white drop-shadow-[0_4px_0_#061438] sm:text-3xl">
              {hubTab === 'mine'
                ? '¡Dale a «Crear» para empezar a hacer niveles!'
                : hubTab === 'favorites'
                  ? 'Aún no tienes niveles favoritos.'
                  : hubTab === 'recents'
                    ? 'Todavía no has jugado ni editado ningún nivel.'
                    : 'No se encontraron niveles con esa búsqueda.'}
            </p>
            {searchQuery && (
              <p className="mt-2 text-xs font-bold text-sky-200">
                Prueba con otro filtro de búsqueda.
              </p>
            )}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 justify-items-center gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleMaps.map((m) => {
              const isFav = favoriteIds.includes(m.id);
              return (
                <div
                  key={m.id}
                  onClick={() => {
                    sfx.click();
                    setSelectedCardMap(m);
                  }}
                  className="group relative w-full max-w-[270px] cursor-pointer transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98]"
                >
                  {/* Top-left white tilted title tab */}
                  <div className="relative z-10 -mb-2.5 ml-1 inline-block max-w-[85%] -rotate-1 rounded-t-md border-[3px] border-[#0f172a] bg-white px-2.5 py-0.5 shadow">
                    <span className="block truncate text-xs font-black uppercase tracking-tight text-[#0f172a]">
                      {m.name}
                    </span>
                  </div>

                  {/* Favorite Star / Heart Toggle Top-Right */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      sfx.click();
                      onToggleFavorite(m.id);
                    }}
                    className={`absolute -right-1 top-3 z-20 flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#0f172a] text-sm shadow transition-transform active:scale-90 ${
                      isFav ? 'bg-[#facc15] text-[#7f1d1d]' : 'bg-[#0b2560]/85 text-white'
                    }`}
                    title={isFav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                  >
                    {isFav ? '★' : '☆'}
                  </button>

                  {/* Card Body */}
                  <div className="overflow-hidden rounded-xl border-[4px] border-[#38bdf8] bg-[#0a3c9e] shadow-[0_7px_0_#041347]">
                    <div className="relative aspect-[16/10] w-full overflow-hidden">
                      <img
                        src="/assets/aistudio/menu_v2/workshop_card_thumb.png"
                        alt={m.name}
                        className="h-full w-full object-cover"
                        draggable={false}
                      />
                    </div>

                    {/* Footer: Author + Carrera Badge */}
                    <div className="relative flex items-center justify-between bg-gradient-to-r from-[#0e4cc2] to-[#0a2d7d] px-2.5 py-1.5">
                      <div className="min-w-0 pr-2">
                        <p className="truncate text-[10px] font-black leading-tight text-white">
                          {m.author}
                        </p>
                        <p className="text-[9px] font-bold text-sky-200">
                          {m.blocks.length} obj · {calculateLevelBudget(m.blocks)}/{WORKSHOP_BUDGET_LIMIT}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-full border-2 border-[#0f172a] bg-[#0b3a91] px-2 py-0.5 pr-1">
                        <span className="text-[11px] font-black text-white">
                          {m.mode === 'survival' ? 'Superv.' : 'Carrera'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Overlapping Rotated Checkered Diamond Flag */}
                  <div className="pointer-events-none absolute -bottom-1 -right-2 z-20">
                    <CheckeredDiamond size="sm" />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Discreet Build / Firebase Status Indicator */}
        <div className="mt-auto flex justify-end pt-3">
          <span className="rounded bg-[#061547]/65 px-2 py-0.5 text-[10px] font-bold text-sky-200/80">
            1.1-CB · Firebase (Local) · Solo Modo Creativo No Oficial
          </span>
        </div>
      </main>

      {/* BOTTOM TABS */}
      <footer className="relative z-20 flex h-[68px] shrink-0 items-center justify-around gap-2 border-t-[3px] border-[#eab308] bg-gradient-to-b from-[#0b133d] to-[#060a24] px-2 sm:gap-5 sm:px-8">
        {(
          [
            { id: 'featured', label: 'Destacados' },
            { id: 'mine', label: 'Mis niveles' },
            { id: 'favorites', label: 'Favoritos' },
            { id: 'recents', label: 'Recientes' },
          ] as { id: WorkshopHubTab; label: string }[]
        ).map((tab) => {
          const active = hubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                sfx.click();
                setHubTab(tab.id);
              }}
              className={`stumble-btn flex h-11 flex-1 max-w-[190px] items-center justify-center rounded-lg border-[3px] border-[#0f172a] transition-transform ${
                active
                  ? 'bg-gradient-to-b from-[#ffe047] to-[#f2a000] shadow-[0_4px_0_#7c3f00]'
                  : 'bg-gradient-to-b from-[#2596ff] to-[#0e5ed4] shadow-[0_4px_0_#072969]'
              }`}
            >
              <span className="stumble-text-sm text-sm text-white sm:text-base">{tab.label}</span>
            </button>
          );
        })}
      </footer>

      {/* ================================================================= */}
      {/* MODAL: Crear nivel nuevo (exact match to reference screenshot)    */}
      {/* ================================================================= */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3">
          <div className="w-full max-w-[680px] overflow-hidden rounded-xl border-[4px] border-[#0f172a] bg-[#0c68d6] shadow-[0_10px_0_#05163a]">
            {/* Modal Header */}
            <div className="relative flex items-center justify-center bg-gradient-to-b from-[#17204d] to-[#0f1636] py-3">
              <h2 className="stumble-text-sm text-xl text-white sm:text-2xl">Crear nivel nuevo</h2>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setShowCreateModal(false);
                }}
                className="stumble-btn absolute right-2.5 top-2 flex h-9 w-9 items-center justify-center rounded-lg border-[3px] border-[#0f172a] bg-gradient-to-b from-[#ff5a4f] to-[#d92626] text-lg font-black text-white shadow-[0_3px_0_#660f0f]"
              >
                X
              </button>
            </div>

            {/* Modal Form Body */}
            <div className="space-y-4 px-4 py-4 sm:px-6">
              {/* Nombre */}
              <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2 sm:gap-4">
                <div className="text-center">
                  <div className="rounded-lg bg-[#0b3f8c] py-1.5 shadow-inner">
                    <span className="stumble-text-sm text-base text-white sm:text-lg">Nombre</span>
                  </div>
                  <p className="mt-1 text-[11px] font-black text-white/95">
                    Dale a tu nivel un nombre memorable.
                  </p>
                </div>
                <input
                  type="text"
                  maxLength={36}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="NOMBRE_DEL_MAPA"
                  className="h-12 w-full rounded-lg border-[2.5px] border-[#092b66] bg-[#0d3b7d] px-3 text-base font-black text-white placeholder-white/65 shadow-inner focus:border-[#facc15] focus:outline-none"
                />
              </div>

              {/* Descripción */}
              <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2 sm:gap-4">
                <div className="text-center">
                  <div className="rounded-lg bg-[#0b3f8c] py-1.5 shadow-inner">
                    <span className="stumble-text-sm text-base text-white sm:text-lg">Descripción</span>
                  </div>
                  <p className="mt-1 text-[11px] font-black text-white/95">
                    Añade una descripción divertida.
                  </p>
                </div>
                <textarea
                  maxLength={140}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="DESCRIPCIÓN_DEL_MAPA"
                  className="h-20 w-full resize-none rounded-lg border-[2.5px] border-[#092b66] bg-[#0d3b7d] px-3 py-2 text-sm font-black text-white placeholder-white/65 shadow-inner focus:border-[#facc15] focus:outline-none"
                />
              </div>

              {/* Modo de juego */}
              <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2 sm:gap-4">
                <div className="text-center">
                  <div className="rounded-lg bg-[#0b3f8c] py-1.5 shadow-inner">
                    <span className="stumble-text-sm text-base text-white sm:text-lg">Modo de juego</span>
                  </div>
                  <p className="mt-1 text-[11px] font-black text-white/95">
                    ¿Qué modo de juego quieres crear?
                  </p>
                </div>
                <div className="flex flex-col items-center">
                  <div className="flex w-full items-center justify-between rounded-lg border-[2.5px] border-[#0f172a] bg-[#0d1c3d] px-1 py-1">
                    <button
                      type="button"
                      onClick={() => onNotify('¡Pronto llegarán nuevos modos de juego!')}
                      className="flex h-8 w-8 items-center justify-center rounded border-2 border-[#0f172a] bg-[#94a3b8] text-lg font-black text-white opacity-80"
                    >
                      ‹
                    </button>
                    <div className="flex items-center gap-2">
                      <CheckeredDiamond size="sm" />
                      <span className="stumble-text-sm text-base text-white">Carrera</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNotify('¡Pronto llegarán nuevos modos de juego!')}
                      className="flex h-8 w-8 items-center justify-center rounded border-2 border-[#0f172a] bg-[#94a3b8] text-lg font-black text-white opacity-80"
                    >
                      ›
                    </button>
                  </div>
                  <p className="mt-1 text-center text-[11px] font-black text-white/95">
                    ¡Pronto llegarán nuevos modos de juego!
                  </p>
                </div>
              </div>

              {/* Plantilla */}
              <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-2 sm:gap-4">
                <div className="text-center">
                  <div className="rounded-lg bg-[#0b3f8c] py-1.5 shadow-inner">
                    <span className="stumble-text-sm text-base text-white sm:text-lg">Plantilla</span>
                  </div>
                  <p className="mt-1 text-[11px] font-black text-white/95">
                    Para empezar, selecciona una plantilla.
                  </p>
                </div>
                <div className="relative">
                  <div className="flex items-center gap-1.5">
                    <div className="flex h-10 flex-1 items-center justify-center rounded-lg border-[2.5px] border-[#0f172a] bg-[#0b1936] px-3">
                      <span className="stumble-text-sm text-sm text-white">
                        {TEMPLATE_LABELS[newTemplate]}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setShowTemplateDropdown((v) => !v);
                      }}
                      className="stumble-btn flex h-10 w-11 items-center justify-center rounded-lg border-[2.5px] border-[#0f172a] bg-gradient-to-b from-[#38bdf8] to-[#0284c7] shadow-[0_3px_0_#072969]"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="h-1 w-5 rounded bg-white" />
                        <span className="h-1 w-5 rounded bg-white" />
                        <span className="h-1 w-5 rounded bg-white" />
                      </div>
                    </button>
                  </div>
                  {showTemplateDropdown && (
                    <div className="absolute right-0 top-11 z-20 flex w-full flex-col gap-1 rounded-lg border-2 border-[#0f172a] bg-[#092356] p-1.5 shadow-xl">
                      {(['blank', 'turbo', 'arena'] as WorkshopTemplate[]).map((tpl) => (
                        <button
                          key={tpl}
                          type="button"
                          onClick={() => {
                            setNewTemplate(tpl);
                            setShowTemplateDropdown(false);
                            sfx.click();
                          }}
                          className={`rounded-md px-3 py-1.5 text-left text-xs font-black ${
                            newTemplate === tpl
                              ? 'bg-[#facc15] text-[#0f172a]'
                              : 'text-white hover:bg-[#1e40af]'
                          }`}
                        >
                          {TEMPLATE_LABELS[tpl]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Disclaimer */}
              <p className="pt-1 text-center text-[11px] font-black text-white/95 sm:text-xs">
                Las opciones «Modo de juego» y «Plantilla» no se pueden editar tras su creación.
              </p>

              {/* Bottom Yellow Crear Button */}
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={handleCreateSubmit}
                  className="stumble-btn flex h-12 w-60 items-center justify-center rounded-lg border-[3px] border-[#0f172a] bg-gradient-to-b from-[#ffe047] to-[#f2a000] shadow-[0_4px_0_#7c3f00]"
                >
                  <span className="stumble-text-sm text-xl text-white">Crear</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: Level Quick Actions (Play / Edit / Duplicate / Export)     */}
      {/* ================================================================= */}
      {selectedCardMap && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setSelectedCardMap(null)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-2xl border-[4px] border-[#38bdf8] bg-[#0b2560] shadow-[0_10px_0_#05163a]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-36 w-full overflow-hidden">
              <img
                src="/assets/aistudio/menu_v2/workshop_card_thumb.png"
                alt={selectedCardMap.name}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedCardMap(null)}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg border-2 border-[#0f172a] bg-[#ef4444] font-black text-white"
              >
                X
              </button>
              <div className="absolute bottom-2 left-2 rounded-md border-2 border-[#0f172a] bg-white px-2.5 py-0.5">
                <span className="text-xs font-black text-[#0f172a]">{selectedCardMap.name}</span>
              </div>
            </div>
            <div className="space-y-2.5 p-4">
              <p className="text-xs font-bold text-sky-100">
                {selectedCardMap.description || 'Nivel creado en Taller Stumble (No oficial).'}
              </p>
              <p className="text-[11px] font-black text-[#facc15]">
                Autor: {selectedCardMap.author} · {selectedCardMap.blocks.length} objetos · Solo Modo Creativo
              </p>

              <button
                type="button"
                onClick={() => {
                  onRecordRecent(selectedCardMap.id);
                  setSelectedCardMap(null);
                  sfx.buy();
                  onPlayCustomMap(selectedCardMap);
                }}
                className="stumble-btn w-full rounded-xl border-[3px] border-[#0f172a] bg-gradient-to-b from-[#4ade80] to-[#16a34a] py-2.5 text-base font-black text-white shadow-[0_4px_0_#14532d]"
              >
                Jugar en Modo Creativo
              </button>

              <div className="grid grid-cols-2 gap-2">
                {!selectedCardMap.featured ? (
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedCardMap;
                      setSelectedCardMap(null);
                      onRecordRecent(target.id);
                      setEditorDraft(target);
                    }}
                    className="stumble-btn rounded-lg border-2 border-[#0f172a] bg-[#facc15] py-2 text-xs font-black text-[#0f172a]"
                  >
                    Editar en 3D
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleDuplicateToMine(selectedCardMap)}
                    className="stumble-btn rounded-lg border-2 border-[#0f172a] bg-[#facc15] py-2 text-xs font-black text-[#0f172a]"
                  >
                    Duplicar y editar
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleExportCode(selectedCardMap)}
                  className="stumble-btn rounded-lg border-2 border-[#0f172a] bg-[#0284c7] py-2 text-xs font-black text-white"
                >
                  Exportar código
                </button>
              </div>

              {!selectedCardMap.featured && (
                <button
                  type="button"
                  onClick={() => handleDeleteMap(selectedCardMap.id)}
                  className="w-full rounded-lg border-2 border-[#7f1d1d] bg-[#dc2626] py-1.5 text-xs font-black text-white"
                >
                  Eliminar nivel
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: Reglas + Importar código de nivel                          */}
      {/* ================================================================= */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border-[4px] border-[#0f172a] bg-[#0c68d6] shadow-[0_10px_0_#05163a]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative flex items-center justify-center bg-[#0f1636] py-3">
              <h2 className="stumble-text-sm text-xl text-white">Reglas del Taller</h2>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="absolute right-2.5 top-2 h-8 w-8 rounded-lg border-2 border-[#0f172a] bg-[#ef4444] font-black text-white"
              >
                X
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs font-bold text-white">
              <div className="rounded-xl border-2 border-[#092b66] bg-[#0b3f8c] p-3 space-y-1.5">
                <p>1. Los mapas del Taller Stumble son <span className="text-[#facc15]">no oficiales</span> y solo se juegan en Modo Creativo.</p>
                <p>2. No otorgan coronas, RP, gemas, fichas, XP ni progreso de misiones.</p>
                <p>3. Respeta el presupuesto máximo de <span className="text-[#facc15]">{WORKSHOP_BUDGET_LIMIT}</span> por nivel.</p>
                <p>4. Controles del editor: <span className="text-sky-200">WASD/Flechas</span> mover cámara, <span className="text-sky-200">Shift/Ctrl</span> altura, <span className="text-sky-200">R</span> rotar, <span className="text-sky-200">Supr</span> borrar, clic derecho girar vista.</p>
              </div>

              <div className="rounded-xl border-2 border-[#092b66] bg-[#0b3f8c] p-3">
                <p className="mb-1.5 text-xs font-black text-[#facc15]">Importar código de mapa (SJWM1-...)</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={importCode}
                    onChange={(e) => setImportCode(e.target.value)}
                    placeholder="Pega el código SJWM1-..."
                    className="flex-1 rounded-lg border-2 border-[#38bdf8] bg-[#061844] px-2.5 py-1.5 text-xs text-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleImportCode}
                    className="stumble-btn rounded-lg border-2 border-[#14532d] bg-[#22c55e] px-3 py-1.5 text-xs font-black text-white"
                  >
                    Importar
                  </button>
                </div>
              </div>
              <p className="text-center text-[10px] font-bold text-sky-200/80">
                Build 1.1-CB · Almacenamiento local activo
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Export Code Modal (when triggered from main screen card) */}
      {exportCodeModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border-[3px] border-[#facc15] bg-[#0b2560] p-4 shadow-[0_8px_0_#061438]">
            <div className="mb-2 flex items-center justify-between">
              <span className="stumble-text-sm text-base text-[#fef08a]">
                Código · {exportCodeModal.title}
              </span>
              <button
                type="button"
                onClick={() => setExportCodeModal(null)}
                className="rounded-lg border-2 border-[#7f1d1d] bg-[#ef4444] px-2.5 py-0.5 text-sm font-black text-white"
              >
                X
              </button>
            </div>
            <textarea
              readOnly
              value={exportCodeModal.code}
              className="h-28 w-full resize-none rounded-xl border-2 border-[#38bdf8] bg-[#071947] p-2.5 font-mono text-[11px] text-sky-100"
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(exportCodeModal.code).catch(() => undefined);
                  onNotify('Código copiado al portapapeles');
                }}
                className="stumble-btn flex-1 rounded-xl border-2 border-[#14532d] bg-[#22c55e] py-2 text-sm font-black text-white"
              >
                Copiar código
              </button>
              <button
                type="button"
                onClick={() => setExportCodeModal(null)}
                className="stumble-btn rounded-xl border-2 border-[#0a2356] bg-[#2563eb] px-4 py-2 text-sm font-black text-white"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
