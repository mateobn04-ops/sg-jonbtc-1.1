import * as THREE from 'three';
import { MapBuildResult, MovingObstacle, StaticPlatform } from './maps';
import { ProceduralTextures } from './textures';
import {
  CustomMapBlock,
  CustomMapBlockKind,
  CustomMapDef,
  CustomMapTheme,
  WorkshopTemplate,
} from './types';

export const CUSTOM_MAPS_STORAGE_KEY = 'stumble_jonbtc_custom_maps_v1';
export const WORKSHOP_FAVS_STORAGE_KEY = 'stumble_jonbtc_workshop_favs_v1';
export const WORKSHOP_RECENTS_STORAGE_KEY = 'stumble_jonbtc_workshop_recents_v1';

export const WORKSHOP_BUDGET_LIMIT = 1600;
export const WORKSHOP_BASE_BUDGET = 2;
export const WORKSHOP_MAX_LEVELS = 50;

export const GRID_MIN_X = -8;
export const GRID_MAX_X = 8;
export const GRID_MIN_Z = 0;
export const GRID_MAX_Z = 24;
export const CELL_SIZE = 4;

export const START_DECK_WIDTH = 16;
export const START_DECK_DEPTH = 14;
export const START_DECK_CENTER_Z = 2; // spans z from -5 to +9
export const FINISH_DECK_Z = -84; // distant finish arch matching Workshop viewport

export type WorkshopTabId = 'nuevo' | 'juguetes' | 'physics' | 'blocks' | 'flags' | 'decor';

export interface WorkshopCatalogItem {
  kind: CustomMapBlockKind;
  name: string;
  cost: number;
  tab: 'nuevo' | 'juguetes';
  subTabs: WorkshopTabId[];
  placeHeightOffset?: number;
  solidHeight?: number;
  footprintW?: number;
  footprintD?: number;
}

export const WORKSHOP_CATALOG: WorkshopCatalogItem[] = [
  // Nuevo (17 exact items from screenshots + prompt)
  { kind: 'explosive_crate', name: 'Caja explosiva', cost: 10, tab: 'nuevo', subTabs: ['nuevo', 'physics'], solidHeight: 2.2, footprintW: 2.4, footprintD: 2.4 },
  { kind: 'spray_nozzle', name: 'Boquilla de pulverización', cost: 10, tab: 'nuevo', subTabs: ['nuevo', 'physics', 'decor'], solidHeight: 1.4, footprintW: 2.4, footprintD: 2.4 },
  { kind: 'barrel', name: 'Barril', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'decor', 'physics'], solidHeight: 2.2, footprintW: 1.8, footprintD: 1.8 },
  { kind: 'building_wall', name: 'Muro de edificio', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'blocks'], solidHeight: 4.0, footprintW: 4.0, footprintD: 1.2 },
  { kind: 'building_corner', name: 'Esquina de edificio', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'blocks'], solidHeight: 4.0, footprintW: 2.4, footprintD: 2.4 },
  { kind: 'concrete_floor', name: 'Suelo de hormigón', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'blocks'], solidHeight: 1.0, footprintW: 4.0, footprintD: 4.0 },
  { kind: 'building_frame', name: 'Estructura de edificio', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'blocks'], solidHeight: 4.0, footprintW: 4.0, footprintD: 4.0 },
  { kind: 'interior_wall', name: 'Pared interior', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'blocks'], solidHeight: 3.6, footprintW: 4.0, footprintD: 0.9 },
  { kind: 'interior_door', name: 'Puerta interior', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'blocks'], solidHeight: 3.6, footprintW: 4.0, footprintD: 1.0 },
  { kind: 'wood_floor', name: 'Suelo', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'blocks'], solidHeight: 0.9, footprintW: 4.0, footprintD: 4.0 },
  { kind: 'scaffold_frame', name: 'Estructuras de andamio', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'blocks', 'decor'], solidHeight: 3.8, footprintW: 4.0, footprintD: 1.6 },
  { kind: 'scaffold_pole', name: 'Poste de andamio', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'decor'], solidHeight: 4.0, footprintW: 1.2, footprintD: 1.2 },
  { kind: 'iron_block', name: 'Bloque de hierro', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'blocks'], solidHeight: 4.0, footprintW: 2.2, footprintD: 2.2 },
  { kind: 'dumpster', name: 'Contenedor de escombros', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'decor'], solidHeight: 2.2, footprintW: 3.4, footprintD: 2.2 },
  { kind: 'arrow_sign', name: 'Cartel de flecha', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'flags', 'decor'], solidHeight: 2.8, footprintW: 3.2, footprintD: 0.7 },
  { kind: 'pipe_a', name: 'Tubería A', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'decor', 'blocks'], solidHeight: 2.4, footprintW: 3.2, footprintD: 2.4 },
  { kind: 'pipe_b', name: 'Tubería B', cost: 5, tab: 'nuevo', subTabs: ['nuevo', 'decor', 'blocks'], solidHeight: 3.0, footprintW: 2.8, footprintD: 2.8 },

  // Juguetes (12 exact items from screenshots + prompt)
  { kind: 'cannon', name: 'Cañón', cost: 40, tab: 'juguetes', subTabs: ['juguetes', 'physics'], solidHeight: 2.6, footprintW: 3.0, footprintD: 3.4 },
  { kind: 'hammer_a', name: 'Martillo A', cost: 10, tab: 'juguetes', subTabs: ['juguetes', 'physics'], solidHeight: 4.2, footprintW: 4.0, footprintD: 4.0 },
  { kind: 'spinner', name: 'Girador', cost: 15, tab: 'juguetes', subTabs: ['juguetes', 'physics'], solidHeight: 2.0, footprintW: 4.0, footprintD: 4.0 },
  { kind: 'hammer_b', name: 'Martillo B', cost: 10, tab: 'juguetes', subTabs: ['juguetes', 'physics'], solidHeight: 4.8, footprintW: 3.6, footprintD: 3.6 },
  { kind: 'bumper', name: 'Parachoques', cost: 5, tab: 'juguetes', subTabs: ['juguetes', 'physics'], solidHeight: 2.4, footprintW: 2.8, footprintD: 2.8 },
  { kind: 'trampoline', name: 'Trampolín', cost: 5, tab: 'juguetes', subTabs: ['juguetes', 'physics'], solidHeight: 1.0, footprintW: 3.8, footprintD: 3.8 },
  { kind: 'conveyor_tile', name: 'Baldosa de cinta', cost: 10, tab: 'juguetes', subTabs: ['juguetes', 'physics', 'blocks'], solidHeight: 0.9, footprintW: 4.0, footprintD: 4.0 },
  { kind: 'bonus_disc', name: 'Disco de bonificación', cost: 10, tab: 'juguetes', subTabs: ['juguetes', 'flags'], solidHeight: 1.2, footprintW: 2.8, footprintD: 2.8 },
  { kind: 'launcher', name: 'Lanzador', cost: 10, tab: 'juguetes', subTabs: ['juguetes', 'physics'], solidHeight: 1.0, footprintW: 3.4, footprintD: 3.4 },
  { kind: 'fan', name: 'Abanico', cost: 15, tab: 'juguetes', subTabs: ['juguetes', 'physics'], solidHeight: 3.6, footprintW: 3.6, footprintD: 1.8 },
  { kind: 'moving_platform', name: 'Plataforma en movimiento', cost: 10, tab: 'juguetes', subTabs: ['juguetes', 'blocks', 'physics'], solidHeight: 0.9, footprintW: 4.0, footprintD: 3.4 },
  { kind: 'moving_wall', name: 'Muro en movimiento', cost: 10, tab: 'juguetes', subTabs: ['juguetes', 'blocks', 'physics'], solidHeight: 3.2, footprintW: 3.6, footprintD: 1.2 },
];

export const WORKSHOP_TAB_META: Record<WorkshopTabId, { title: string; label: string }> = {
  nuevo: { title: 'Nuevo', label: 'Nuevo' },
  juguetes: { title: 'Juguetes', label: 'Juguetes' },
  physics: { title: 'Física', label: 'Física' },
  blocks: { title: 'Bloques', label: 'Bloques' },
  flags: { title: 'Metas', label: 'Metas' },
  decor: { title: 'Decoración', label: 'Decor' },
};

export function getCatalogItem(kind: CustomMapBlockKind): WorkshopCatalogItem | undefined {
  return WORKSHOP_CATALOG.find((i) => i.kind === kind);
}

export function getItemsForWorkshopTab(tab: WorkshopTabId): WorkshopCatalogItem[] {
  if (tab === 'flags') {
    return [
      ...WORKSHOP_CATALOG.filter((i) => i.subTabs.includes('flags')),
      { kind: 'spawn', name: 'Punto de inicio', cost: 2, tab: 'nuevo', subTabs: ['flags'] },
      { kind: 'finish', name: 'Línea de meta', cost: 2, tab: 'nuevo', subTabs: ['flags'] },
    ];
  }
  return WORKSHOP_CATALOG.filter((i) => i.subTabs.includes(tab));
}

export const CUSTOM_MAP_THEMES: Record<
  CustomMapTheme,
  {
    label: string;
    bgFrom: string;
    bgTo: string;
    skyTop: number;
    skyBottom: number;
    fogColor: number;
    fogNear: number;
    fogFar: number;
    ambientSky: number;
    ambientGround: number;
    keyColor: number;
    platColor: number;
    platEdgeColor: number;
    hasLava: boolean;
  }
> = {
  sky: {
    label: 'Cielo',
    bgFrom: '#38bdf8',
    bgTo: '#1d4ed8',
    skyTop: 0x2574f5,
    skyBottom: 0x5ab1ff,
    fogColor: 0x4ca3ff,
    fogNear: 75,
    fogFar: 220,
    ambientSky: 0xbae6fd,
    ambientGround: 0x1e3a8a,
    keyColor: 0xfff8dc,
    platColor: 0x2692d7,
    platEdgeColor: 0xf5b841,
    hasLava: false,
  },
  lava: {
    label: 'Lava',
    bgFrom: '#f97316',
    bgTo: '#7f1d1d',
    skyTop: 0x7f1d1d,
    skyBottom: 0xf97316,
    fogColor: 0xb91c1c,
    fogNear: 52,
    fogFar: 175,
    ambientSky: 0xfdba74,
    ambientGround: 0x450a0a,
    keyColor: 0xffedd5,
    platColor: 0x57534e,
    platEdgeColor: 0xf97316,
    hasLava: true,
  },
  neon: {
    label: 'Neón',
    bgFrom: '#c026d3',
    bgTo: '#0f172a',
    skyTop: 0x090d24,
    skyBottom: 0x6d28d9,
    fogColor: 0x1e1b4b,
    fogNear: 52,
    fogFar: 180,
    ambientSky: 0xc084fc,
    ambientGround: 0x0f172a,
    keyColor: 0x67e8f9,
    platColor: 0x1e293b,
    platEdgeColor: 0x22d3ee,
    hasLava: false,
  },
  ice: {
    label: 'Hielo',
    bgFrom: '#67e8f9',
    bgTo: '#0284c7',
    skyTop: 0x0369a1,
    skyBottom: 0xe0f2fe,
    fogColor: 0xbae6fd,
    fogNear: 60,
    fogFar: 195,
    ambientSky: 0xf0f9ff,
    ambientGround: 0x0c4a6e,
    keyColor: 0xffffff,
    platColor: 0x38bdf8,
    platEdgeColor: 0xe0f2fe,
    hasLava: false,
  },
  newyear: {
    label: 'Año Nuevo 2027',
    bgFrom: '#7e22ce',
    bgTo: '#0b1026',
    skyTop: 0x050918,
    skyBottom: 0x312e81,
    fogColor: 0x1e1b4b,
    fogNear: 56,
    fogFar: 190,
    ambientSky: 0xfef08a,
    ambientGround: 0x0f172a,
    keyColor: 0xfde047,
    platColor: 0x1e3a8a,
    platEdgeColor: 0xfacc15,
    hasLava: false,
  },
};

export const BLOCK_META: Record<
  CustomMapBlockKind,
  { label: string; short: string; color: string; cost: number }
> = {
  // Legacy
  spawn: { label: 'Inicio', short: 'INI', color: '#22c55e', cost: 2 },
  finish: { label: 'Meta', short: 'MET', color: '#facc15', cost: 2 },
  platform: { label: 'Bloque', short: 'BLQ', color: '#3b82f6', cost: 5 },
  boost: { label: 'Turbo', short: '>>>', color: '#f97316', cost: 5 },
  bounce: { label: 'Trampolín', short: 'SAL', color: '#ec4899', cost: 5 },
  ice: { label: 'Hielo', short: 'HIE', color: '#67e8f9', cost: 5 },
  falling: { label: 'Frágil', short: 'FRG', color: '#fbbf24', cost: 5 },
  sweeper: { label: 'Giratoria', short: 'GIR', color: '#ef4444', cost: 15 },
  hammer: { label: 'Bloque Móv.', short: 'MOV', color: '#a855f7', cost: 10 },
  wall: { label: 'Muro', short: 'MUR', color: '#475569', cost: 5 },
  laser: { label: 'Láser', short: 'LAS', color: '#dc2626', cost: 15 },
  // Nuevo (17)
  explosive_crate: { label: 'Caja explosiva', short: 'EXP', color: '#dc2626', cost: 10 },
  spray_nozzle: { label: 'Boquilla de pulverización', short: 'BOQ', color: '#0ea5e9', cost: 10 },
  barrel: { label: 'Barril', short: 'BAR', color: '#2563eb', cost: 5 },
  building_wall: { label: 'Muro de edificio', short: 'MRE', color: '#14b8a6', cost: 5 },
  building_corner: { label: 'Esquina de edificio', short: 'ESQ', color: '#0d9488', cost: 5 },
  concrete_floor: { label: 'Suelo de hormigón', short: 'HOR', color: '#cbd5e1', cost: 5 },
  building_frame: { label: 'Estructura de edificio', short: 'EST', color: '#2dd4bf', cost: 5 },
  interior_wall: { label: 'Pared interior', short: 'PAR', color: '#0f766e', cost: 5 },
  interior_door: { label: 'Puerta interior', short: 'PUE', color: '#d6d3d1', cost: 5 },
  wood_floor: { label: 'Suelo', short: 'SUE', color: '#eab308', cost: 5 },
  scaffold_frame: { label: 'Estructuras de andamio', short: 'AND', color: '#0891b2', cost: 5 },
  scaffold_pole: { label: 'Poste de andamio', short: 'POS', color: '#ef4444', cost: 5 },
  iron_block: { label: 'Bloque de hierro', short: 'HIE', color: '#94a3b8', cost: 5 },
  dumpster: { label: 'Contenedor de escombros', short: 'CON', color: '#f59e0b', cost: 5 },
  arrow_sign: { label: 'Cartel de flecha', short: 'FLE', color: '#38bdf8', cost: 5 },
  pipe_a: { label: 'Tubería A', short: 'TUA', color: '#22d3ee', cost: 5 },
  pipe_b: { label: 'Tubería B', short: 'TUB', color: '#06b6d4', cost: 5 },
  // Juguetes (12)
  cannon: { label: 'Cañón', short: 'CAN', color: '#ea580c', cost: 40 },
  hammer_a: { label: 'Martillo A', short: 'MRA', color: '#c026d3', cost: 10 },
  spinner: { label: 'Girador', short: 'GIR', color: '#ec4899', cost: 15 },
  hammer_b: { label: 'Martillo B', short: 'MRB', color: '#f97316', cost: 10 },
  bumper: { label: 'Parachoques', short: 'PRC', color: '#facc15', cost: 5 },
  trampoline: { label: 'Trampolín', short: 'TRM', color: '#22c55e', cost: 5 },
  conveyor_tile: { label: 'Baldosa de cinta', short: 'CIN', color: '#475569', cost: 10 },
  bonus_disc: { label: 'Disco de bonificación', short: 'BON', color: '#facc15', cost: 10 },
  launcher: { label: 'Lanzador', short: 'LNZ', color: '#3b82f6', cost: 10 },
  fan: { label: 'Abanico', short: 'ABA', color: '#38bdf8', cost: 15 },
  moving_platform: { label: 'Plataforma en movimiento', short: 'PMV', color: '#6366f1', cost: 10 },
  moving_wall: { label: 'Muro en movimiento', short: 'MMV', color: '#8b5cf6', cost: 10 },
};

export function calculateLevelBudget(blocks: CustomMapBlock[]): number {
  let sum = WORKSHOP_BASE_BUDGET;
  for (const b of blocks) {
    sum += BLOCK_META[b.kind]?.cost ?? 5;
  }
  return sum;
}

function uid(prefix = 'b'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

// ============================================================
// Shared textures & iconic Start Deck / Finish Arch builders
// ============================================================

export function createFinishBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, c.width - 10, c.height - 10);
  ctx.font = '900 76px "Titan One", "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#7c2d12';
  ctx.strokeText('FINISH', c.width / 2, c.height / 2 + 4);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('FINISH', c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createCheckerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const size = 32;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111827';
      ctx.fillRect(x * size, y * size, size, size);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Creates the iconic blue starting deck with golden rails and back bar */
export function buildStartDeckGroup(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[]
): THREE.Group {
  const grp = new THREE.Group();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const mkMat = (p: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(p);
    mats.push(m);
    return m;
  };

  const deckMat = mkMat({ color: 0x2692d7, roughness: 0.42, metalness: 0.08 });
  const sideMat = mkMat({ color: 0x1664a8, roughness: 0.55 });
  const railMat = mkMat({ color: 0xe3a84f, roughness: 0.28, metalness: 0.55 });

  // Main blue slab (flat chamfered look using stacked box + front taper)
  const main = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(START_DECK_WIDTH, 1.4, START_DECK_DEPTH)), deckMat);
  main.position.set(0, -0.7, START_DECK_CENTER_Z);
  main.receiveShadow = true;
  main.castShadow = true;
  grp.add(main);

  // Under skirt
  const skirt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(START_DECK_WIDTH - 0.6, 1.6, START_DECK_DEPTH - 0.6)), sideMat);
  skirt.position.set(0, -2.0, START_DECK_CENTER_Z);
  grp.add(skirt);

  // Tapered front lip facing the course (z = -5..-8.5)
  const lip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7.2, 8.8, 1.4, 4)), deckMat);
  lip.rotation.y = Math.PI / 4;
  lip.scale.set(1.26, 1, 0.55);
  lip.position.set(0, -0.7, START_DECK_CENTER_Z - START_DECK_DEPTH / 2 - 1.2);
  lip.receiveShadow = true;
  grp.add(lip);

  // Golden side rails + back rail + corner posts matching reference screenshots
  const leftX = -START_DECK_WIDTH / 2 + 0.35;
  const rightX = START_DECK_WIDTH / 2 - 0.35;
  const backZ = START_DECK_CENTER_Z + START_DECK_DEPTH / 2 - 0.35;
  const frontZ = START_DECK_CENTER_Z - START_DECK_DEPTH / 2 + 0.6;

  const sideGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.28, backZ - frontZ, 12));
  for (const sx of [leftX, rightX]) {
    const r = new THREE.Mesh(sideGeo, railMat);
    r.rotation.x = Math.PI / 2;
    r.position.set(sx, 0.72, (backZ + frontZ) / 2);
    r.castShadow = true;
    grp.add(r);

    // Front and rear posts
    for (const pz of [frontZ, backZ]) {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.42, 1.0, 12)), railMat);
      post.position.set(sx, 0.45, pz);
      grp.add(post);
    }
  }
  const backRail = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.28, rightX - leftX, 12)),
    railMat
  );
  backRail.rotation.z = Math.PI / 2;
  backRail.position.set(0, 0.72, backZ);
  backRail.castShadow = true;
  grp.add(backRail);

  return grp;
}

/** Creates the iconic orange FINISH arch platform with checkered line & two blue flags */
export function buildFinishArchGroup(
  geos: THREE.BufferGeometry[],
  mats: THREE.Material[],
  texs: THREE.Texture[],
  checkerTex?: THREE.Texture
): THREE.Group {
  const grp = new THREE.Group();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const mkMat = (p: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(p);
    mats.push(m);
    return m;
  };

  const orangeMat = mkMat({ color: 0xdf7b3d, roughness: 0.48 });
  const orangeDarkMat = mkMat({ color: 0xb95b26, roughness: 0.55 });
  const goldMat = mkMat({ color: 0xe3a84f, roughness: 0.28, metalness: 0.5 });
  const blueFlagMat = mkMat({ color: 0x1e40af, roughness: 0.4, side: THREE.DoubleSide });
  const finishTex = createFinishBannerTexture();
  texs.push(finishTex);
  const finishBannerMat = mkMat({ map: finishTex, roughness: 0.35 });

  let cTex = checkerTex;
  if (!cTex) {
    cTex = createCheckerTexture();
    texs.push(cTex);
  }
  const checkMat = mkMat({ map: cTex, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1 });

  // Orange main deck
  const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 1.6, 18)), orangeMat);
  deck.position.set(0, -0.8, 0);
  deck.receiveShadow = true;
  deck.castShadow = true;
  grp.add(deck);

  // Subtle decorative darker pads on orange surface
  const padGeo = trackGeo(new THREE.CylinderGeometry(1.8, 2.0, 0.08, 12));
  for (const [px, pz] of [[-4, 4], [4, 4], [0, 1]]) {
    const p = new THREE.Mesh(padGeo, orangeDarkMat);
    p.position.set(px, 0.02, pz);
    grp.add(p);
  }

  // Golden side rails
  for (const sx of [-7.7, 7.7]) {
    const rail = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 17.5, 10)), goldMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(sx, 0.65, 0);
    grp.add(rail);
  }

  // Checkered finish strip
  const strip = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(15.2, 2.2)), checkMat);
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(0, 0.05, 1.6);
  grp.add(strip);

  // Archway pillars & rounded top bridge with FINISH banner
  const archMat = mkMat({ color: 0x94a3b8, roughness: 0.4, metalness: 0.35 });
  for (const sx of [-6.4, 6.4]) {
    const p = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 8.6, 1.8)), archMat);
    p.position.set(sx, 4.3, -1.5);
    p.castShadow = true;
    grp.add(p);
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.9, 2.1)), goldMat);
    cap.position.set(sx, 8.6, -1.5);
    grp.add(cap);
  }
  const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14.6, 2.2, 1.6)), orangeMat);
  beam.position.set(0, 8.4, -1.5);
  beam.castShadow = true;
  grp.add(beam);

  const bannerFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10.6, 2.5)), finishBannerMat);
  bannerFront.position.set(0, 8.5, -0.62);
  grp.add(bannerFront);
  const bannerBack = bannerFront.clone();
  bannerBack.rotation.y = Math.PI;
  bannerBack.position.z = -2.38;
  grp.add(bannerBack);

  // Two side blue flags
  for (const sx of [-8.2, 8.2]) {
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 6.4, 8)), archMat);
    pole.position.set(sx, 3.2, 5.2);
    grp.add(pole);
    const flag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.8, 1.9, 0.14)), blueFlagMat);
    flag.position.set(sx + (sx < 0 ? -1.4 : 1.4), 5.1, 5.2);
    grp.add(flag);
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.45, 0.18)), goldMat);
    stripe.position.set(sx + (sx < 0 ? -1.4 : 1.4), 5.1, 5.2);
    grp.add(stripe);
  }

  return grp;
}

// ============================================================
// Reusable 3D object builders for all 29 Workshop items + legacy
// ============================================================

function createHazardCrateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(106, 98);
  ctx.lineTo(22, 98);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.font = '900 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 64, 72);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createArrowSignTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b45309';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(8, 8, 240, 112);
  ctx.fillStyle = '#22d3ee';
  ctx.strokeStyle = '#0c4a6e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(42, 64);
  ctx.lineTo(106, 22);
  ctx.lineTo(106, 46);
  ctx.lineTo(214, 46);
  ctx.lineTo(214, 82);
  ctx.lineTo(106, 82);
  ctx.lineTo(106, 106);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createChevronWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#99f6e4';
  ctx.lineWidth = 6;
  for (let x = -32; x < 160; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 28, 64);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createWorkshopObjectGroup(
  kind: CustomMapBlockKind,
  trackGeo?: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat?: (m: THREE.Material) => THREE.Material,
  trackTex?: (t: THREE.Texture) => THREE.Texture
): THREE.Group {
  const g = new THREE.Group();
  const geo = <T extends THREE.BufferGeometry>(x: T): T => (trackGeo ? trackGeo(x) : x);
  const mat = (p: THREE.MeshStandardMaterialParameters) => {
    const m = new THREE.MeshStandardMaterial(p);
    return (trackMat ? trackMat(m) : m) as THREE.MeshStandardMaterial;
  };
  const tex = (t: THREE.CanvasTexture) => (trackTex ? (trackTex(t) as THREE.CanvasTexture) : t);

  const addBox = (
    w: number,
    h: number,
    d: number,
    m: THREE.Material,
    x = 0,
    y = h / 2,
    z = 0
  ) => {
    const mesh = new THREE.Mesh(geo(new THREE.BoxGeometry(w, h, d)), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };

  switch (kind) {
    case 'explosive_crate': {
      const sideTex = tex(createHazardCrateTexture());
      const m = mat({ map: sideTex, roughness: 0.35 });
      addBox(2.4, 2.2, 2.4, m, 0, 1.1, 0);
      addBox(2.55, 0.25, 2.55, mat({ color: 0x991b1b, roughness: 0.4 }), 0, 2.15, 0);
      addBox(2.55, 0.25, 2.55, mat({ color: 0x991b1b, roughness: 0.4 }), 0, 0.12, 0);
      break;
    }
    case 'spray_nozzle': {
      const base = new THREE.Mesh(
        geo(new THREE.CylinderGeometry(1.15, 1.35, 0.38, 16)),
        mat({ color: 0x64748b, roughness: 0.45, metalness: 0.4 })
      );
      base.position.y = 0.19;
      g.add(base);
      const neck = new THREE.Mesh(
        geo(new THREE.CylinderGeometry(0.32, 0.45, 0.85, 12)),
        mat({ color: 0x334155, roughness: 0.35, metalness: 0.55 })
      );
      neck.position.y = 0.65;
      g.add(neck);
      const jet = new THREE.Mesh(
        geo(new THREE.ConeGeometry(1.25, 1.9, 14, 1, true)),
        mat({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.6,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        })
      );
      jet.rotation.x = Math.PI;
      jet.position.y = 1.95;
      g.add(jet);
      break;
    }
    case 'barrel': {
      const bMat = mat({ color: 0x2563eb, roughness: 0.35, metalness: 0.25 });
      const rimMat = mat({ color: 0x60a5fa, roughness: 0.3, metalness: 0.4 });
      const body = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.9, 0.9, 2.25, 16)), bMat);
      body.position.y = 1.125;
      body.castShadow = true;
      g.add(body);
      for (const ry of [0.25, 1.125, 2.0]) {
        const r = new THREE.Mesh(geo(new THREE.TorusGeometry(0.91, 0.08, 8, 18)), rimMat);
        r.rotation.x = Math.PI / 2;
        r.position.y = ry;
        g.add(r);
      }
      break;
    }
    case 'building_wall': {
      const wallM = mat({ color: 0x14b8a6, roughness: 0.45 });
      const trimM = mat({ color: 0x0f766e, roughness: 0.55 });
      addBox(4.0, 4.0, 1.0, wallM, 0, 2.0, 0);
      addBox(4.15, 0.4, 1.2, trimM, 0, 3.85, 0);
      addBox(1.4, 1.8, 1.12, mat({ color: 0x1e293b, roughness: 0.2, metalness: 0.5 }), 0, 2.2, 0);
      addBox(1.65, 0.2, 1.25, mat({ color: 0xe2e8f0, roughness: 0.4 }), 0, 1.25, 0);
      break;
    }
    case 'building_corner': {
      const wallM = mat({ color: 0x0d9488, roughness: 0.48 });
      const edgeM = mat({ color: 0x99f6e4, roughness: 0.4 });
      addBox(2.0, 4.0, 2.0, wallM, 0, 2.0, 0);
      addBox(2.2, 0.35, 2.2, edgeM, 0, 3.85, 0);
      addBox(2.2, 0.35, 2.2, edgeM, 0, 0.18, 0);
      break;
    }
    case 'concrete_floor': {
      addBox(4.0, 0.85, 4.0, mat({ color: 0xcbd5e1, roughness: 0.72 }), 0, 0.425, 0);
      addBox(4.06, 0.2, 4.06, mat({ color: 0x94a3b8, roughness: 0.6 }), 0, 0.12, 0);
      break;
    }
    case 'building_frame': {
      const m = mat({ color: 0x2dd4bf, roughness: 0.42 });
      const beam = mat({ color: 0xd9f99d, roughness: 0.5 });
      for (const sx of [-1.75, 1.75]) {
        for (const sz of [-1.75, 1.75]) addBox(0.45, 4.0, 0.45, m, sx, 2.0, sz);
      }
      addBox(4.0, 0.42, 4.0, m, 0, 3.8, 0);
      addBox(4.0, 0.38, 4.0, m, 0, 0.2, 0);
      const brace = addBox(4.2, 0.28, 0.28, beam, 0, 2.0, 1.75);
      brace.rotation.z = 0.76;
      const brace2 = addBox(4.2, 0.28, 0.28, beam, 0, 2.0, 1.75);
      brace2.rotation.z = -0.76;
      break;
    }
    case 'interior_wall': {
      const cTex = tex(createChevronWallTexture());
      addBox(4.0, 3.6, 0.75, mat({ map: cTex, roughness: 0.5 }), 0, 1.8, 0);
      addBox(4.08, 0.25, 0.88, mat({ color: 0x0f172a, roughness: 0.5 }), 0, 0.12, 0);
      break;
    }
    case 'interior_door': {
      const frameM = mat({ color: 0xe7e5e4, roughness: 0.55 });
      addBox(1.1, 3.6, 0.9, frameM, -1.45, 1.8, 0);
      addBox(1.1, 3.6, 0.9, frameM, 1.45, 1.8, 0);
      addBox(4.0, 0.95, 0.95, frameM, 0, 3.15, 0);
      addBox(0.25, 3.6, 1.05, mat({ color: 0xa8a29e }), -0.95, 1.8, 0);
      addBox(0.25, 3.6, 1.05, mat({ color: 0xa8a29e }), 0.95, 1.8, 0);
      break;
    }
    case 'wood_floor': {
      addBox(4.0, 0.65, 4.0, mat({ color: 0xdeb887, roughness: 0.65 }), 0, 0.325, 0);
      for (let i = -1.5; i <= 1.5; i += 1.0) {
        addBox(3.96, 0.08, 0.08, mat({ color: 0x92400e }), 0, 0.66, i);
      }
      break;
    }
    case 'scaffold_frame': {
      const pMat = mat({ color: 0x0891b2, roughness: 0.4, metalness: 0.4 });
      const jMat = mat({ color: 0xef4444, roughness: 0.35 });
      for (const sx of [-1.7, 1.7]) {
        const pole = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.16, 0.16, 3.8, 10)), pMat);
        pole.position.set(sx, 1.9, 0);
        g.add(pole);
        for (const jy of [0.4, 2.0, 3.5]) {
          addBox(0.45, 0.42, 0.45, jMat, sx, jy, 0);
        }
      }
      const bar = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.13, 0.13, 3.4, 10)), pMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = 2.6;
      g.add(bar);
      break;
    }
    case 'scaffold_pole': {
      const pMat = mat({ color: 0x0891b2, roughness: 0.4, metalness: 0.4 });
      const rMat = mat({ color: 0xef4444, roughness: 0.35 });
      const pole = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.2, 0.22, 4.0, 12)), pMat);
      pole.position.y = 2.0;
      g.add(pole);
      for (const ry of [0.3, 2.0, 3.65]) {
        const ring = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.32, 0.32, 0.38, 12)), rMat);
        ring.position.y = ry;
        g.add(ring);
      }
      break;
    }
    case 'iron_block': {
      const m = mat({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.6 });
      const d = mat({ color: 0x64748b, roughness: 0.4, metalness: 0.55 });
      addBox(1.8, 4.0, 1.8, m, 0, 2.0, 0);
      addBox(1.94, 0.28, 1.94, d, 0, 0.9, 0);
      addBox(1.94, 0.28, 1.94, d, 0, 2.9, 0);
      break;
    }
    case 'dumpster': {
      const yMat = mat({ color: 0xf59e0b, roughness: 0.42 });
      const rMat = mat({ color: 0x57534e, roughness: 0.9 });
      addBox(3.4, 1.65, 2.1, yMat, 0, 0.85, 0);
      addBox(3.65, 0.28, 2.35, mat({ color: 0xd97706 }), 0, 1.68, 0);
      const pile = new THREE.Mesh(geo(new THREE.DodecahedronGeometry(1.05)), rMat);
      pile.scale.set(1.3, 0.65, 0.78);
      pile.position.y = 1.8;
      g.add(pile);
      break;
    }
    case 'arrow_sign': {
      const aTex = tex(createArrowSignTexture());
      const post = new THREE.Mesh(
        geo(new THREE.CylinderGeometry(0.18, 0.22, 1.6, 10)),
        mat({ color: 0x78350f, roughness: 0.75 })
      );
      post.position.y = 0.8;
      g.add(post);
      addBox(3.2, 1.6, 0.32, mat({ map: aTex, roughness: 0.45 }), 0, 2.0, 0);
      break;
    }
    case 'pipe_a': {
      const pMat = mat({ color: 0x38bdf8, roughness: 0.25, metalness: 0.35 });
      const cyl = new THREE.Mesh(geo(new THREE.CylinderGeometry(1.0, 1.0, 3.0, 16)), pMat);
      cyl.rotation.z = Math.PI / 2;
      cyl.position.y = 1.1;
      cyl.castShadow = true;
      g.add(cyl);
      for (const sx of [-1.45, 1.45]) {
        const flange = new THREE.Mesh(geo(new THREE.CylinderGeometry(1.25, 1.25, 0.38, 16)), pMat);
        flange.rotation.z = Math.PI / 2;
        flange.position.set(sx, 1.1, 0);
        g.add(flange);
      }
      break;
    }
    case 'pipe_b': {
      const pMat = mat({ color: 0x22d3ee, roughness: 0.25, metalness: 0.35 });
      const elbow = new THREE.Mesh(geo(new THREE.TorusGeometry(1.1, 0.72, 12, 18, Math.PI / 2)), pMat);
      elbow.position.set(-0.6, 1.2, 0);
      elbow.castShadow = true;
      g.add(elbow);
      const collar = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.95, 0.95, 0.35, 16)), pMat);
      collar.position.set(-0.6, 2.35, 0);
      g.add(collar);
      break;
    }

    // ============== Juguetes (12) ==============
    case 'cannon': {
      const cMat = mat({ color: 0xea580c, roughness: 0.3, metalness: 0.25 });
      const gold = mat({ color: 0xfacc15, roughness: 0.25, metalness: 0.65 });
      const base = new THREE.Mesh(geo(new THREE.CylinderGeometry(1.2, 1.45, 0.75, 14)), mat({ color: 0x475569 }));
      base.position.y = 0.375;
      g.add(base);
      const barrel = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.72, 1.0, 2.8, 14)), cMat);
      barrel.rotation.x = Math.PI / 2 - 0.22;
      barrel.position.set(0, 1.65, -0.15);
      barrel.castShadow = true;
      g.add(barrel);
      const muzzle = new THREE.Mesh(geo(new THREE.TorusGeometry(0.75, 0.18, 10, 18)), gold);
      muzzle.position.set(0, 1.95, -1.48);
      muzzle.rotation.x = -0.22;
      g.add(muzzle);
      break;
    }
    case 'hammer_a': {
      const pMat = mat({ color: 0xc026d3, roughness: 0.28, metalness: 0.15 });
      const headMat = mat({ color: 0xe879f9, roughness: 0.25 });
      const stand = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.6, 0.85, 2.4, 12)), pMat);
      stand.position.set(-1.1, 1.2, 0);
      g.add(stand);
      const piv = new THREE.Group();
      piv.name = 'spinner_part';
      piv.position.set(0, 1.5, 0);
      const arm = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.24, 0.24, 2.6, 10)), pMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.x = 0.2;
      const head = new THREE.Mesh(geo(new THREE.SphereGeometry(1.15, 14, 12)), headMat);
      head.position.x = 1.6;
      head.castShadow = true;
      piv.add(arm, head);
      g.add(piv);
      break;
    }
    case 'spinner': {
      const pink = mat({ color: 0xec4899, roughness: 0.25, metalness: 0.15 });
      const hub = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.85, 1.0, 1.4, 14)), pink);
      hub.position.y = 0.7;
      g.add(hub);
      const piv = new THREE.Group();
      piv.name = 'spinner_part';
      piv.position.y = 1.0;
      const bar = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.32, 0.32, 7.6, 12)), pink);
      bar.rotation.z = Math.PI / 2;
      bar.castShadow = true;
      piv.add(bar);
      for (const sx of [-3.6, 3.6]) {
        const cap = new THREE.Mesh(geo(new THREE.SphereGeometry(0.45, 12, 10)), mat({ color: 0xf472b6 }));
        cap.position.x = sx;
        piv.add(cap);
      }
      g.add(piv);
      break;
    }
    case 'hammer_b': {
      const oMat = mat({ color: 0xf97316, roughness: 0.3 });
      const yMat = mat({ color: 0xfbbf24, roughness: 0.3 });
      addBox(0.9, 4.6, 0.9, mat({ color: 0x64748b }), 0, 2.3, 0);
      const piv = new THREE.Group();
      piv.name = 'swing_part';
      piv.position.set(0, 4.3, 0);
      const rod = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.2, 0.2, 3.1, 10)), oMat);
      rod.position.y = -1.55;
      const mallet = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.68, 0.68, 2.2, 12)), yMat);
      mallet.rotation.x = Math.PI / 2;
      mallet.position.y = -3.1;
      mallet.castShadow = true;
      piv.add(rod, mallet);
      g.add(piv);
      break;
    }
    case 'bumper': {
      const yMat = mat({ color: 0xfacc15, roughness: 0.25 });
      const wMat = mat({ color: 0xfefce8, roughness: 0.3 });
      const pMat = mat({ color: 0xec4899, roughness: 0.22 });
      const base = new THREE.Mesh(geo(new THREE.CylinderGeometry(1.15, 1.35, 1.9, 18)), yMat);
      base.position.y = 0.95;
      base.castShadow = true;
      g.add(base);
      const stripe = new THREE.Mesh(geo(new THREE.CylinderGeometry(1.24, 1.24, 0.48, 18)), wMat);
      stripe.position.y = 1.05;
      g.add(stripe);
      const cap = new THREE.Mesh(geo(new THREE.SphereGeometry(0.95, 16, 10)), pMat);
      cap.scale.set(1, 0.45, 1);
      cap.position.y = 1.95;
      g.add(cap);
      break;
    }
    case 'trampoline': {
      const fMat = mat({ color: 0x0ea5e9, roughness: 0.28 });
      const padMat = mat({ color: 0x22c55e, roughness: 0.25, emissive: 0x15803d, emissiveIntensity: 0.22 });
      addBox(3.8, 0.55, 3.8, fMat, 0, 0.275, 0);
      addBox(3.1, 0.2, 3.1, padMat, 0, 0.56, 0);
      for (const [cx, cz] of [[-1.65, -1.65], [1.65, -1.65], [-1.65, 1.65], [1.65, 1.65]]) {
        addBox(0.55, 0.65, 0.55, mat({ color: 0xfacc15 }), cx, 0.34, cz);
      }
      break;
    }
    case 'conveyor_tile': {
      addBox(4.0, 0.72, 4.0, mat({ color: 0x334155, roughness: 0.55 }), 0, 0.36, 0);
      for (let i = -1.2; i <= 1.2; i += 1.2) {
        const ch = new THREE.Mesh(
          geo(new THREE.ConeGeometry(0.6, 0.9, 3)),
          mat({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.3 })
        );
        ch.rotation.x = -Math.PI / 2;
        ch.scale.set(1.3, 1, 0.22);
        ch.position.set(0, 0.76, i);
        g.add(ch);
      }
      break;
    }
    case 'bonus_disc': {
      const disc = new THREE.Mesh(
        geo(new THREE.CylinderGeometry(1.35, 1.35, 0.35, 22)),
        mat({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.5, metalness: 0.65, roughness: 0.2 })
      );
      disc.position.y = 0.25;
      g.add(disc);
      const star = new THREE.Mesh(
        geo(new THREE.OctahedronGeometry(0.62)),
        mat({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.8 })
      );
      star.position.y = 1.25;
      star.name = 'spinner_part';
      g.add(star);
      break;
    }
    case 'launcher': {
      addBox(3.4, 0.45, 3.4, mat({ color: 0x1e40af, roughness: 0.4 }), 0, 0.225, 0);
      const pad = addBox(2.9, 0.35, 2.9, mat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35 }), 0, 0.62, 0);
      pad.rotation.x = -0.25;
      break;
    }
    case 'fan': {
      const ring = new THREE.Mesh(
        geo(new THREE.TorusGeometry(1.65, 0.28, 12, 22)),
        mat({ color: 0x38bdf8, roughness: 0.35, metalness: 0.4 })
      );
      ring.position.y = 1.9;
      g.add(ring);
      const blades = new THREE.Group();
      blades.name = 'fan_blades';
      blades.position.y = 1.9;
      const bMat = mat({ color: 0xfacc15, roughness: 0.3 });
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(geo(new THREE.BoxGeometry(0.55, 2.8, 0.14)), bMat);
        b.rotation.z = (i * Math.PI) / 4;
        blades.add(b);
      }
      g.add(blades);
      addBox(2.4, 0.38, 1.4, mat({ color: 0x475569 }), 0, 0.19, 0);
      break;
    }
    case 'moving_platform': {
      addBox(3.9, 0.8, 3.3, mat({ color: 0x6366f1, roughness: 0.32, emissive: 0x4338ca, emissiveIntensity: 0.25 }), 0, 0.4, 0);
      addBox(4.05, 0.2, 3.45, mat({ color: 0xa5b4fc }), 0, 0.72, 0);
      break;
    }
    case 'moving_wall': {
      addBox(3.5, 3.0, 1.1, mat({ color: 0x8b5cf6, roughness: 0.35, emissive: 0x6d28d9, emissiveIntensity: 0.25 }), 0, 1.5, 0);
      addBox(3.62, 0.35, 1.24, mat({ color: 0xfacc15 }), 0, 2.85, 0);
      break;
    }

    // ============== Legacy kinds ==============
    case 'spawn':
      addBox(4.0, 0.85, 4.0, mat({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.3 }), 0, 0.425, 0);
      break;
    case 'finish':
      addBox(4.0, 0.85, 4.0, mat({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.3 }), 0, 0.425, 0);
      break;
    case 'boost':
      addBox(4.0, 0.85, 4.0, mat({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.4 }), 0, 0.425, 0);
      break;
    case 'bounce':
      addBox(4.0, 0.85, 4.0, mat({ color: 0xec4899, emissive: 0xbe185d, emissiveIntensity: 0.3 }), 0, 0.425, 0);
      break;
    case 'ice':
      addBox(4.0, 0.85, 4.0, mat({ color: 0x7dd3fc, roughness: 0.08 }), 0, 0.425, 0);
      break;
    case 'falling':
      addBox(3.85, 0.6, 3.85, mat({ color: 0xfbbf24, roughness: 0.45 }), 0, 0.3, 0);
      break;
    case 'sweeper':
      addBox(0.9, 1.4, 0.9, mat({ color: 0xfacc15 }), 0, 0.7, 0);
      addBox(8.6, 0.5, 0.5, mat({ color: 0xef4444 }), 0, 1.0, 0);
      break;
    case 'hammer':
      addBox(2.6, 2.3, 1.8, mat({ color: 0xa855f7 }), 0, 1.15, 0);
      break;
    case 'wall':
      addBox(3.6, 3.2, 1.2, mat({ color: 0x475569 }), 0, 1.6, 0);
      break;
    case 'laser':
      addBox(1.1, 1.9, 1.1, mat({ color: 0x475569 }), 0, 0.95, 0);
      addBox(14, 0.3, 0.3, mat({ color: 0xff2d55, emissive: 0xff0044, emissiveIntensity: 1.2 }), 0, 1.0, 0);
      break;
    default:
      addBox(4.0, 0.9, 4.0, mat({ color: 0x3b82f6 }), 0, 0.45, 0);
      break;
  }

  return g;
}

// ============================================================
// Templates, Featured showcase maps & LocalStorage persistence
// ============================================================

export function createStarterRaceMap(author = 'Jugador'): CustomMapDef {
  const blocks: CustomMapBlock[] = [];
  const push = (kind: CustomMapBlockKind, gx: number, gz: number, levelY = 0, rotY = 0) => {
    blocks.push({ id: uid(), kind, gx, gz, levelY, rotY });
  };

  for (let gz = 2; gz <= 4; gz++) {
    push('concrete_floor', -1, gz, 0);
    push('conveyor_tile', 0, gz, 0);
    push('concrete_floor', 1, gz, 0);
  }
  push('arrow_sign', -2, 3, 0, 90);
  push('explosive_crate', 1, 3, 0.45);
  push('barrel', -1, 4, 0.45);

  // Mid toy gauntlet
  for (let gz = 5; gz <= 9; gz++) {
    push('wood_floor', -1, gz, 0);
    push('wood_floor', 0, gz, 0);
    push('wood_floor', 1, gz, 0);
  }
  push('spinner', 0, 7, 0.35);
  push('bumper', -1, 6, 0.35);
  push('bumper', 1, 8, 0.35);

  // Jump zone
  push('trampoline', 0, 10, 0);
  for (let gz = 12; gz <= 15; gz++) {
    push('concrete_floor', -1, gz, 0.5);
    push('concrete_floor', 0, gz, 0.5);
    push('concrete_floor', 1, gz, 0.5);
  }
  push('hammer_a', 0, 13, 0.95);
  push('cannon', -2, 14, 0.95, 90);

  // Final moving stretch to Finish Arch
  push('moving_platform', 0, 17, 0.5);
  push('moving_platform', 0, 19, 0.5);

  const now = Date.now();
  return {
    id: uid('cmap'),
    name: 'Pista Turbo Creativa',
    description: '¡Esquiva el girador, los cañones y cruza la meta!',
    author,
    mode: 'race',
    template: 'turbo',
    theme: 'sky',
    useBots: true,
    botCount: 5,
    createdAt: now,
    updatedAt: now,
    blocks,
    unofficial: true,
  };
}

export function createStarterSurvivalMap(author = 'Jugador'): CustomMapDef {
  const blocks: CustomMapBlock[] = [];
  const push = (kind: CustomMapBlockKind, gx: number, gz: number, levelY = 0) => {
    blocks.push({ id: uid(), kind, gx, gz, levelY });
  };
  for (let gz = 3; gz <= 8; gz++) {
    for (let gx = -2; gx <= 2; gx++) {
      push('concrete_floor', gx, gz, 0);
    }
  }
  push('spinner', 0, 5, 0.45);
  push('bumper', -2, 4, 0.45);
  push('bumper', 2, 7, 0.45);
  push('explosive_crate', -1, 7, 0.45);
  push('fan', 0, 3, 0.45);

  const now = Date.now();
  return {
    id: uid('cmap'),
    name: 'Arena de Juguetes',
    description: 'Aguanta el ritmo entre parachoques y el girador.',
    author,
    mode: 'race',
    template: 'arena',
    theme: 'sky',
    useBots: true,
    botCount: 6,
    createdAt: now,
    updatedAt: now,
    blocks,
    unofficial: true,
  };
}

export function createBlankWorkshopMap(opts: {
  name: string;
  description: string;
  author: string;
  mode: 'race' | 'survival';
  template: WorkshopTemplate;
}): CustomMapDef {
  const now = Date.now();
  const baseName = opts.name.trim() || 'NOMBRE_DEL_MAPA';
  if (opts.template === 'turbo') {
    const seeded = createStarterRaceMap(opts.author);
    return { ...seeded, id: uid('cmap'), name: baseName, description: opts.description.trim(), mode: opts.mode, createdAt: now, updatedAt: now };
  }
  if (opts.template === 'arena') {
    const seeded = createStarterSurvivalMap(opts.author);
    return { ...seeded, id: uid('cmap'), name: baseName, description: opts.description.trim(), mode: opts.mode, createdAt: now, updatedAt: now };
  }
  return {
    id: uid('cmap'),
    name: baseName,
    description: opts.description.trim(),
    author: opts.author,
    mode: opts.mode,
    template: 'blank',
    theme: 'sky',
    useBots: true,
    botCount: 4,
    createdAt: now,
    updatedAt: now,
    blocks: [],
    unofficial: true,
  };
}

/** 3 showcase levels shown on the Destacados tab (matching reference screenshot) */
export const FEATURED_WORKSHOP_MAPS: CustomMapDef[] = [
  {
    ...createStarterRaceMap('StumbleJonbtc'),
    id: 'featured_turbo_obra',
    name: 'Obra Explosiva',
    description: 'Cajas explosivas, andamios y un gran sprint final.',
    author: 'StumbleJonbtc',
    featured: true,
  },
  {
    ...createStarterSurvivalMap('ProBuilder_27'),
    id: 'featured_arena_juguetes',
    name: 'Parque de Juguetes',
    description: 'Trampolines, martillos y parachoques en el cielo.',
    author: 'ProBuilder_27',
    featured: true,
  },
  {
    id: 'featured_salto_caos',
    name: 'Salto del Cañón',
    description: 'Cinta aceleradora directa a los cañones y la meta.',
    author: 'CreatorLab',
    mode: 'race',
    template: 'blank',
    theme: 'sky',
    useBots: true,
    botCount: 5,
    createdAt: 1735000000000,
    updatedAt: 1735000000000,
    featured: true,
    unofficial: true,
    blocks: [
      { id: 'f1', kind: 'conveyor_tile', gx: 0, gz: 2, levelY: 0 },
      { id: 'f2', kind: 'conveyor_tile', gx: 0, gz: 3, levelY: 0 },
      { id: 'f3', kind: 'trampoline', gx: 0, gz: 5, levelY: 0 },
      { id: 'f4', kind: 'concrete_floor', gx: -1, gz: 7, levelY: 0.4 },
      { id: 'f5', kind: 'concrete_floor', gx: 0, gz: 7, levelY: 0.4 },
      { id: 'f6', kind: 'concrete_floor', gx: 1, gz: 7, levelY: 0.4 },
      { id: 'f7', kind: 'cannon', gx: -2, gz: 7, levelY: 0.8, rotY: 90 },
      { id: 'f8', kind: 'hammer_b', gx: 0, gz: 8, levelY: 0.8 },
      { id: 'f9', kind: 'wood_floor', gx: 0, gz: 10, levelY: 0.4 },
      { id: 'f10', kind: 'moving_platform', gx: 0, gz: 12, levelY: 0.4 },
      { id: 'f11', kind: 'bonus_disc', gx: 0, gz: 14, levelY: 0.4 },
      { id: 'f12', kind: 'launcher', gx: 0, gz: 16, levelY: 0 },
      { id: 'f13', kind: 'concrete_floor', gx: 0, gz: 18, levelY: 0 },
      { id: 'f14', kind: 'arrow_sign', gx: 1, gz: 18, levelY: 0.4, rotY: 90 },
    ],
  },
];

export function loadCustomMaps(): CustomMapDef[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_MAPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && Array.isArray(item.blocks))
      .slice(0, WORKSHOP_MAX_LEVELS)
      .map((item) => ({
        ...item,
        name: String(item.name || 'Mapa Creativo').slice(0, 36),
        description: typeof item.description === 'string' ? item.description.slice(0, 140) : '',
        mode: item.mode === 'survival' ? 'survival' : 'race',
        theme: CUSTOM_MAP_THEMES[item.theme as CustomMapTheme] ? item.theme : 'sky',
        useBots: Boolean(item.useBots),
        botCount: Math.max(0, Math.min(15, Number(item.botCount) || 0)),
        unofficial: true as const,
      }));
  } catch {
    return [];
  }
}

export function saveCustomMaps(maps: CustomMapDef[]): void {
  try {
    window.localStorage.setItem(CUSTOM_MAPS_STORAGE_KEY, JSON.stringify(maps.slice(0, WORKSHOP_MAX_LEVELS)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadWorkshopFavorites(): string[] {
  try {
    const raw = window.localStorage.getItem(WORKSHOP_FAVS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveWorkshopFavorites(ids: string[]): void {
  try {
    window.localStorage.setItem(WORKSHOP_FAVS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadWorkshopRecents(): string[] {
  try {
    const raw = window.localStorage.getItem(WORKSHOP_RECENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveWorkshopRecents(ids: string[]): void {
  try {
    window.localStorage.setItem(WORKSHOP_RECENTS_STORAGE_KEY, JSON.stringify(ids.slice(0, 20)));
  } catch {
    // Ignore storage quota errors
  }
}

export function pushWorkshopRecent(current: string[], mapId: string): string[] {
  const next = [mapId, ...current.filter((id) => id !== mapId)].slice(0, 20);
  saveWorkshopRecents(next);
  return next;
}

export function encodeCustomMapCode(map: CustomMapDef): string {
  const payload = {
    v: 2,
    n: map.name.slice(0, 36),
    d: (map.description || '').slice(0, 140),
    m: map.mode === 'survival' ? 's' : 'r',
    t: map.theme,
    b: map.blocks
      .slice(0, 400)
      .map((b) => [b.kind, b.gx, b.gz, b.levelY, Math.round(b.rotY || 0)]),
  };
  const json = JSON.stringify(payload);
  return 'SJWM1-' + btoa(unescape(encodeURIComponent(json)));
}

export function decodeCustomMapCode(code: string, author = 'Jugador'): CustomMapDef | null {
  try {
    const clean = code.trim();
    if (!clean.startsWith('SJWM1-')) return null;
    const json = decodeURIComponent(escape(atob(clean.slice(6))));
    const parsed = JSON.parse(json);
    if (!parsed || !Array.isArray(parsed.b)) return null;
    const validKinds = new Set<string>(Object.keys(BLOCK_META));
    const blocks: CustomMapBlock[] = parsed.b
      .filter((row: unknown) => Array.isArray(row) && row.length >= 4 && validKinds.has(String(row[0])))
      .slice(0, 400)
      .map((row: unknown[]) => ({
        id: uid(),
        kind: String(row[0]) as CustomMapBlockKind,
        gx: Math.max(GRID_MIN_X, Math.min(GRID_MAX_X, Number(row[1]) || 0)),
        gz: Math.max(GRID_MIN_Z, Math.min(GRID_MAX_Z, Number(row[2]) || 0)),
        levelY: Math.max(-2, Math.min(10, Number(row[3]) || 0)),
        rotY: Math.round(Number(row[4]) || 0) % 360,
      }));
    const now = Date.now();
    const theme = CUSTOM_MAP_THEMES[parsed.t as CustomMapTheme] ? (parsed.t as CustomMapTheme) : 'sky';
    return {
      id: uid('cmap'),
      name: String(parsed.n || 'Mapa Importado').slice(0, 36),
      description: String(parsed.d || '').slice(0, 140),
      author,
      mode: parsed.m === 's' ? 'survival' : 'race',
      template: 'blank',
      theme,
      useBots: true,
      botCount: 5,
      createdAt: now,
      updatedAt: now,
      blocks,
      unofficial: true,
    };
  } catch {
    return null;
  }
}

// ============================================================
// Playable Creative Mode builder (used by StumbleEngine)
// ============================================================

export function buildCustomMap(def: CustomMapDef, textures: ProceduralTextures): MapBuildResult {
  const theme = CUSTOM_MAP_THEMES[def.theme] || CUSTOM_MAP_THEMES.sky;
  const group = new THREE.Group();
  const platforms: StaticPlatform[] = [];
  const obstacles: MovingObstacle[] = [];
  const spawnPoints: THREE.Vector3[] = [];
  const sliderBases = new Map<MovingObstacle, number>();
  const movingPlatforms: { plat: StaticPlatform; mesh: THREE.Object3D; baseX: number; phase: number }[] = [];
  const animatedSpinners: THREE.Object3D[] = [];
  const animatedFans: THREE.Object3D[] = [];
  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = (m: THREE.Material) => {
    mats.push(m);
    return m;
  };
  const trackTex = (t: THREE.Texture) => {
    texs.push(t);
    return t;
  };

  // Iconic blue start deck with golden rails
  const startDeck = buildStartDeckGroup(geos, mats);
  group.add(startDeck);
  platforms.push({
    x: 0,
    y: 0,
    z: START_DECK_CENTER_Z,
    w: START_DECK_WIDTH,
    h: 1.4,
    d: START_DECK_DEPTH + 2.4,
  });
  for (let i = -2; i <= 2; i++) {
    spawnPoints.push(new THREE.Vector3(i * 2.2, 1.15, 3.0));
  }

  let finishZ: number | null = def.mode === 'race' ? FINISH_DECK_Z + 1.6 : null;
  let minY = 0;

  // Build invisible auto-bridge only when user has placed ZERO floor blocks so empty canvas is still testable!
  const hasAnyFloor = def.blocks.some((b) =>
    ['platform', 'concrete_floor', 'wood_floor', 'conveyor_tile', 'boost', 'bounce', 'ice', 'falling', 'trampoline', 'launcher', 'moving_platform'].includes(b.kind)
  );
  if (!hasAnyFloor && def.mode === 'race') {
    const laneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.45 }));
    for (let z = -10; z >= FINISH_DECK_Z + 14; z -= 10) {
      const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8, 0.9, 6)), laneMat);
      mesh.position.set(0, -0.45, z);
      mesh.receiveShadow = true;
      group.add(mesh);
      platforms.push({ x: 0, y: 0, z, w: 8, h: 0.9, d: 6 });
    }
  }

  for (const b of def.blocks) {
    const x = b.gx * CELL_SIZE;
    const z = -b.gz * CELL_SIZE;
    const y = b.levelY * 2.0;
    const rotRad = ((b.rotY || 0) * Math.PI) / 180;
    if (y < minY) minY = y;

    const obj = createWorkshopObjectGroup(b.kind, trackGeo, trackMat, trackTex);
    obj.position.set(x, y, z);
    obj.rotation.y = rotRad;
    group.add(obj);

    const spinChild = obj.getObjectByName('spinner_part');
    if (spinChild) animatedSpinners.push(spinChild);
    const fanChild = obj.getObjectByName('fan_blades');
    if (fanChild) animatedFans.push(fanChild);

    // Physics mapping per block kind
    switch (b.kind) {
      case 'spawn':
        platforms.push({ x, y: y + 0.85, z, w: 4, h: 0.85, d: 4 });
        spawnPoints.unshift(new THREE.Vector3(x, y + 1.9, z));
        break;
      case 'finish':
        platforms.push({ x, y: y + 0.85, z, w: 4, h: 0.85, d: 4 });
        finishZ = z + 0.6;
        break;
      case 'platform':
      case 'concrete_floor':
      case 'wood_floor':
      case 'pipe_a':
      case 'pipe_b':
      case 'building_frame':
        platforms.push({ x, y: y + 0.85, z, w: 4, h: 0.85, d: 4 });
        break;
      case 'conveyor_tile':
      case 'boost':
        platforms.push({ x, y: y + 0.72, z, w: 4, h: 0.72, d: 4, boostZ: -24 });
        break;
      case 'trampoline':
      case 'bounce':
        platforms.push({ x, y: y + 0.65, z, w: 3.8, h: 0.65, d: 3.8, bounceY: 24 });
        break;
      case 'launcher':
        platforms.push({ x, y: y + 0.65, z, w: 3.4, h: 0.65, d: 3.4, bounceY: 26, boostZ: -18 });
        break;
      case 'ice':
        platforms.push({ x, y: y + 0.85, z, w: 4, h: 0.85, d: 4, friction: 0.12 });
        break;
      case 'falling': {
        platforms.push({ x, y: y + 0.6, z, w: 3.85, h: 0.6, d: 3.85 });
        const plat = platforms[platforms.length - 1];
        const firstMesh = obj.children[0] as THREE.Mesh | undefined;
        if (firstMesh) {
          plat.fallingTile = {
            fake: false,
            triggered: false,
            timer: 0,
            fallen: false,
            mesh: firstMesh,
            origY: firstMesh.position.y,
            turnRedOnTrigger: true,
            origColor: 0xfbbf24,
            regenAfter: 4.0,
            regenTimer: 0,
          };
        }
        break;
      }
      case 'moving_platform': {
        const plat: StaticPlatform = { x, y: y + 0.8, z, w: 4.0, h: 0.8, d: 3.4 };
        platforms.push(plat);
        movingPlatforms.push({ plat, mesh: obj, baseX: x, phase: b.gz * 0.7 });
        break;
      }
      case 'bumper':
        obstacles.push({
          mesh: obj,
          kind: 'ball',
          x,
          y: y + 1.0,
          z,
          radius: 1.45,
          halfW: 1.45,
          halfH: 1.2,
          halfD: 1.45,
          speed: 0,
          phase: 0,
          range: 0,
          angle: 0,
          knockForce: 19,
        });
        break;
      case 'spinner':
      case 'sweeper':
        obstacles.push({
          mesh: spinChild || obj,
          kind: 'sweeper',
          x,
          y: y + 1.0,
          z,
          radius: 4.0,
          halfW: 4.0,
          halfH: 0.5,
          halfD: 0.5,
          speed: 2.1,
          phase: b.gz * 0.5,
          range: 0,
          angle: 0,
          knockForce: 15,
        });
        break;
      case 'hammer_a':
      case 'hammer_b':
        obstacles.push({
          mesh: spinChild || obj,
          kind: 'sweeper',
          x,
          y: y + 1.5,
          z,
          radius: 2.6,
          halfW: 2.6,
          halfH: 1.0,
          halfD: 1.0,
          speed: 2.4,
          phase: b.gx * 0.8,
          range: 0,
          angle: 0,
          knockForce: 16,
        });
        break;
      case 'moving_wall':
      case 'hammer': {
        const obs: MovingObstacle = {
          mesh: obj,
          kind: 'slider',
          x,
          y: y + 1.5,
          z,
          radius: 1.6,
          halfW: 1.75,
          halfH: 1.5,
          halfD: 0.65,
          speed: 2.2,
          phase: b.gz * 0.6,
          range: 4.2,
          angle: 0,
          knockForce: 14,
        };
        obstacles.push(obs);
        sliderBases.set(obs, x);
        break;
      }
      case 'laser':
        obstacles.push({
          mesh: obj,
          kind: 'laser',
          x,
          y: y + 1.0,
          z,
          radius: 7.0,
          halfW: 7.0,
          halfH: 0.35,
          halfD: 0.35,
          speed: 1.6,
          phase: b.gz * 0.4,
          range: 0,
          angle: 0,
          knockForce: 17,
          active: true,
        });
        break;
      case 'building_wall':
      case 'building_corner':
      case 'interior_wall':
      case 'iron_block':
      case 'dumpster':
      case 'wall':
      case 'explosive_crate':
      case 'barrel':
      case 'cannon':
        obstacles.push({
          mesh: obj,
          kind: 'wall',
          x,
          y: y + 1.4,
          z,
          radius: 1.2,
          halfW: b.kind === 'barrel' ? 0.9 : 1.7,
          halfH: 1.4,
          halfD: b.kind === 'building_wall' || b.kind === 'interior_wall' ? 0.6 : 1.2,
          speed: 0,
          phase: 0,
          range: 0,
          angle: 0,
          knockForce: b.kind === 'explosive_crate' ? 18 : b.kind === 'cannon' ? 16 : 6,
        });
        break;
      case 'bonus_disc':
        platforms.push({ x, y: y + 0.45, z, w: 2.8, h: 0.45, d: 2.8, boostZ: -16 });
        break;
      case 'spray_nozzle':
        platforms.push({ x, y: y + 0.4, z, w: 2.4, h: 0.4, d: 2.4, bounceY: 16 });
        break;
      default:
        break;
    }
  }

  // Iconic orange FINISH arch at the far end for Race mode
  if (def.mode === 'race') {
    const finishArch = buildFinishArchGroup(geos, mats, texs, textures.checker);
    finishArch.position.set(0, 0, FINISH_DECK_Z);
    group.add(finishArch);
    platforms.push({ x: 0, y: 0, z: FINISH_DECK_Z, w: 16, h: 1.6, d: 18 });
  }

  let lavaMesh: THREE.Mesh | null = null;
  const lavaBaseY = minY - 7.5;
  if (theme.hasLava) {
    const lMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xdc2626, emissiveIntensity: 0.72, roughness: 0.25 }));
    lavaMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(240, 280)), lMat);
    lavaMesh.rotation.x = -Math.PI / 2;
    lavaMesh.position.set(0, lavaBaseY, -44);
    group.add(lavaMesh);
  }

  const update = (time: number, dt: number) => {
    for (const f of animatedFans) f.rotation.z += dt * 7.5;
    for (const s of animatedSpinners) s.rotation.y += dt * 2.1;

    for (const mp of movingPlatforms) {
      const nx = mp.baseX + Math.sin(time * 1.8 + mp.phase) * 5.0;
      mp.plat.x = nx;
      mp.mesh.position.x = nx;
    }

    for (const o of obstacles) {
      if (o.kind === 'sweeper' || o.kind === 'laser') {
        o.angle += o.speed * dt;
        o.mesh.rotation.y = o.angle;
      } else if (o.kind === 'slider') {
        const bx = sliderBases.get(o) ?? o.x;
        const nx = bx + Math.sin(time * o.speed + o.phase) * o.range;
        o.x = nx;
        o.mesh.position.x = nx;
      }
    }

    for (const p of platforms) {
      const ft = p.fallingTile;
      if (!ft) continue;
      if (ft.fallen) {
        if (ft.regenAfter !== undefined) {
          ft.regenTimer = (ft.regenTimer ?? 0) + dt;
          if (ft.regenTimer >= ft.regenAfter) {
            ft.triggered = false;
            ft.fallen = false;
            ft.timer = 0;
            ft.regenTimer = 0;
            ft.mesh.visible = true;
            ft.mesh.position.y = ft.origY;
            ft.mesh.rotation.set(0, 0, 0);
          }
        }
        continue;
      }
      if (!ft.triggered) continue;
      ft.timer += dt;
      if (ft.timer >= 0.55) {
        ft.mesh.position.y -= dt * 14;
        if (ft.mesh.position.y < ft.origY - 12) {
          ft.fallen = true;
          ft.regenTimer = 0;
          ft.mesh.visible = false;
        }
      }
    }
  };

  return {
    group,
    platforms,
    obstacles,
    spawnPoints,
    finishZ,
    killY: minY - 12,
    lavaMesh,
    lavaBaseY,
    skyTop: theme.skyTop,
    skyBottom: theme.skyBottom,
    fogColor: theme.fogColor,
    fogNear: theme.fogNear,
    fogFar: theme.fogFar,
    ambientSky: theme.ambientSky,
    ambientGround: theme.ambientGround,
    keyColor: theme.keyColor,
    arenaRadius: def.mode === 'race' ? null : 28,
    snowParticles: null,
    isRace: def.mode === 'race',
    update,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}
