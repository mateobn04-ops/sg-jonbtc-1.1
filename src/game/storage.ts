import { ABILITIES, BOT_NAMES, EMOTES, SKINS } from './catalog';
import { AbilityId, ControlBindings, EmoteId, GroupConfig, MapId, PlayerProfile } from './types';

export const DEFAULT_CONTROLS: ControlBindings = {
  up: 'KeyW',
  down: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  jump: 'Space',
  dive: 'ShiftLeft',
  combatPunch: 'KeyZ',
  combatKick: 'KeyX',
  emote1: 'KeyM',
  emote2: 'KeyG',
  emote3: 'KeyY',
  emote4: 'KeyT',
  ability1: 'KeyE',
  ability2: 'KeyF',
  ability3: 'KeyQ',
  ability4: 'KeyR',
};

export function mouseButtonToCode(button: number): string | null {
  if (button >= 0 && button <= 4) return `Mouse${button}`;
  return null;
}

export function formatKeyCode(code: string): string {
  if (!code) return '?';
  if (code === 'Mouse0') return 'M1';
  if (code === 'Mouse2') return 'M2';
  if (code === 'Mouse1') return 'M3';
  if (code === 'Mouse3') return 'M4';
  if (code === 'Mouse4') return 'M5';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'ESP';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  if (code === 'AltLeft' || code === 'AltRight') return 'ALT';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'Enter') return 'ENT';
  return code.toUpperCase().slice(0, 5);
}

const STORAGE_KEY = 'stumble_jonbtc_profile_v1';
const TAKEN_NAMES_KEY = 'stumble_jonbtc_taken_names_v1';

export const RANKED_SEASON_DAYS = 34;
export const RANKED_SEASON_MS = RANKED_SEASON_DAYS * 24 * 60 * 60 * 1000;
export const XP_PER_LEVEL = 1000;
export const MAX_PLAYER_LEVEL = 9999;

export function applyXpGain(level: number, xp: number, xpGain: number): { level: number; xp: number; levelUps: number } {
  const safeLevel = Number.isFinite(level) ? Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(level))) : 1;
  const safeXp = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  const safeGain = Number.isFinite(xpGain) ? Math.max(0, Math.floor(xpGain)) : 0;
  const totalXp = safeXp + safeGain;
  const rawUps = Math.floor(totalXp / XP_PER_LEVEL);
  const nextLevel = Math.min(MAX_PLAYER_LEVEL, safeLevel + rawUps);
  const actualUps = nextLevel - safeLevel;
  const nextXp = nextLevel >= MAX_PLAYER_LEVEL ? XP_PER_LEVEL - 1 : totalXp % XP_PER_LEVEL;
  return { level: nextLevel, xp: nextXp, levelUps: actualUps };
}

export const RESERVED_PLAYER_NAMES: readonly string[] = [
  ...BOT_NAMES,
  'JonBTC_Pro',
  'BlockDashKing',
  'BananaGold',
];

export function normalizePlayerName(name: string): string {
  return name.trim().toLowerCase();
}

export function getLocalTakenNames(): string[] {
  try {
    const raw = window.localStorage.getItem(TAKEN_NAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveLocalTakenNames(names: string[]): void {
  try {
    window.localStorage.setItem(TAKEN_NAMES_KEY, JSON.stringify(names));
  } catch {
    // Ignore storage quota issues
  }
}

export function isNameTakenLocally(name: string, currentName?: string): boolean {
  const norm = normalizePlayerName(name);
  if (!norm) return true;
  if (currentName && norm === normalizePlayerName(currentName)) return false;

  const reserved = new Set(RESERVED_PLAYER_NAMES.map(normalizePlayerName));
  if (reserved.has(norm)) return true;

  const taken = getLocalTakenNames().map(normalizePlayerName);
  return taken.includes(norm);
}

export function claimNameLocally(newName: string, oldName?: string): void {
  const trimmedNew = newName.trim();
  if (!trimmedNew) return;
  const normNew = normalizePlayerName(trimmedNew);
  const normOld = oldName ? normalizePlayerName(oldName) : null;
  const next = getLocalTakenNames().filter((n) => {
    const norm = normalizePlayerName(n);
    return norm !== normNew && norm !== normOld;
  });
  next.push(trimmedNew);
  saveLocalTakenNames(next);
}

export function generateRandomPlayerName(extraTaken: string[] = []): string {
  const takenSet = new Set([
    ...RESERVED_PLAYER_NAMES.map(normalizePlayerName),
    ...getLocalTakenNames().map(normalizePlayerName),
    ...extraTaken.map(normalizePlayerName),
  ]);

  for (let attempt = 0; attempt < 25; attempt++) {
    const digits = Math.floor(100000 + Math.random() * 900000);
    const candidate = `StumbleJonbtc${digits}`;
    if (!takenSet.has(normalizePlayerName(candidate))) {
      return candidate;
    }
  }
  return `StumbleJonbtc${Date.now()}${Math.floor(Math.random() * 1000)}`;
}

const BOT_FIRST_NAMES = [
  'Lucas', 'Mateo', 'Sofi', 'Valen', 'Nico', 'Camila', 'Diego', 'Martina',
  'Thiago', 'Lucia', 'Benja', 'Paula', 'Gael', 'Emma', 'Santi', 'Abril',
  'Leo', 'Mia', 'Hugo', 'Sara', 'Bruno', 'Clara', 'Tomi', 'Julia',
  'Alex', 'Lola', 'Ivan', 'Alma', 'Dylan', 'Elena', 'Marcos', 'Vero',
  'Javi', 'Nora', 'Rafa', 'Iris', 'Kevin', 'Aina', 'Pablo', 'Carla',
  'Dani', 'Lina', 'Saul', 'Rocio', 'Iker', 'Noa', 'Gabo', 'Vera',
  'Paco', 'Tati', 'Fede', 'Gabi', 'Maxi', 'Sami', 'Rami', 'Meli',
];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function generateRandomBotName(usedNames: Set<string>): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    const first = pickRandom(BOT_FIRST_NAMES);
    const numLen = Math.random() < 0.3 ? 2 : Math.random() < 0.75 ? 3 : 4;
    const min = Math.pow(10, numLen - 1);
    const max = Math.pow(10, numLen) - 1;
    const digits = Math.floor(min + Math.random() * (max - min + 1));
    const candidate = `${first}${digits}`;
    const key = candidate.toLowerCase();
    if (!usedNames.has(key)) {
      usedNames.add(key);
      return candidate;
    }
  }
  const fallback = `${pickRandom(BOT_FIRST_NAMES)}${Math.floor(1000 + Math.random() * 9000)}`;
  usedNames.add(fallback.toLowerCase());
  return fallback;
}

export function generateShuffledBotRoster(
  count: number,
  takenNames: string[] = [],
  skinPool: string[] = SKINS.map((s) => s.id)
): Array<{ name: string; skinId: string }> {
  const safeCount = Math.max(0, Math.floor(count));
  if (safeCount === 0) return [];
  const usedNames = new Set(takenNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
  const safePool = skinPool.length > 0 ? skinPool : ['mr_stumble', 'ms_stumble'];
  let shuffledSkins = shuffleArray(safePool);
  let skinCursor = 0;

  const roster: Array<{ name: string; skinId: string }> = [];
  for (let i = 0; i < safeCount; i++) {
    if (skinCursor >= shuffledSkins.length) {
      shuffledSkins = shuffleArray(safePool);
      skinCursor = 0;
    }
    const skinId = shuffledSkins[skinCursor++];
    const name = generateRandomBotName(usedNames);
    roster.push({ name, skinId });
  }
  return roster;
}

export function formatSeasonRemaining(endMs: number): string {
  const diff = Math.max(0, endMs - Date.now());
  const totalSec = Math.ceil(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days >= RANKED_SEASON_DAYS) return `${RANKED_SEASON_DAYS}d 00h`;
  return `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
}

function defaultAbilityLevels(): Record<AbilityId, number> {
  const map = {} as Record<AbilityId, number>;
  for (const a of ABILITIES) {
    map[a.id] =
      a.id === 'shield' || a.id === 'punch' || a.id === 'dash' || a.id === 'banana' || a.id === 'rewind'
        ? 15
        : 10;
  }
  return map;
}

const VALID_EMOTE_IDS = new Set<string>(EMOTES.map((e) => e.id));
const VALID_ABILITY_IDS = new Set<string>(ABILITIES.map((a) => a.id));
const LEGACY_ABILITY_REMAP: Record<string, AbilityId> = {
  shark: 'fish',
  lightning: 'fireclap',
  sword: 'bread',
};

export function createDefaultProfile(): PlayerProfile {
  const name = generateRandomPlayerName();
  claimNameLocally(name);
  return {
    name,
    level: 1,
    xp: 40,
    tokens: 65,
    gems: 4515,
    abilityTokens: 11440,
    crowns: 80,
    rp: 120,
    rankedSeason: 1,
    rankedSeasonEndMs: Date.now() + RANKED_SEASON_MS,
    passXp: 35,
    passTierClaimed: 0,
    ownedSkins: SKINS.map((s) => s.id),
    equippedSkin: 'mr_stumble',
    equippedColor: '#f6c39b',
    equippedEmotes: ['ghost_b', 'wave_hi', 'gg', 'crown_win'],
    ownedEmotes: EMOTES.filter((e) => !e.lockedByCode).map((e) => e.id),
    equippedAbilities: ['punch', 'rewind', 'dash', 'shield'],
    abilityLevels: defaultAbilityLevels(),
    equippedAnim: 'wave',
    equippedFootstep: 'stars',
    ownedAbilities: ABILITIES.map((a) => a.id),
    freeSpinReady: true,
    starterClaimed: false,
    claimedEvents: [],
    redeemedCodes: [],
    controlsBeta2027Migrated: true,
    missionsProgress: {
      m_play3: 1,
      m_win1: 0,
      m_ab5: 0,
      m_jmp20: 6,
      m_rnk1: 0,
    },
    missionsClaimed: [],
    totalWins: 0,
    totalMatches: 0,
    muted: false,
    highQuality: true,
    controls: { ...DEFAULT_CONTROLS },
  };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const def = createDefaultProfile();
    const now = Date.now();
    let rankedSeason = typeof parsed.rankedSeason === 'number' && parsed.rankedSeason >= 1 ? parsed.rankedSeason : 1;
    let rankedSeasonEndMs =
      typeof parsed.rankedSeasonEndMs === 'number' && parsed.rankedSeasonEndMs > 0
        ? parsed.rankedSeasonEndMs
        : now + RANKED_SEASON_MS;
    let rp = typeof parsed.rp === 'number' ? parsed.rp : def.rp;
    let gems = typeof parsed.gems === 'number' ? parsed.gems : def.gems;

    // Auto-rollover season after 34 days
    if (now >= rankedSeasonEndMs) {
      rankedSeason += 1;
      rankedSeasonEndMs = now + RANKED_SEASON_MS;
      if (rp > 0) {
        gems += Math.min(500, Math.round(rp * 0.25));
      }
      rp = 0;
    } else if (rankedSeasonEndMs - now > RANKED_SEASON_MS) {
      // Clamp legacy/modified end times to the 34-day season window
      rankedSeasonEndMs = now + RANKED_SEASON_MS;
    }

    const rawEmotes =
      Array.isArray(parsed.equippedEmotes) && parsed.equippedEmotes.length === 4
        ? parsed.equippedEmotes
        : def.equippedEmotes;
    const normalizedEmotes: EmoteId[] = rawEmotes.map((rawId, idx) => {
      const idStr = String(rawId);
      if (VALID_EMOTE_IDS.has(idStr)) return idStr as EmoteId;
      return def.equippedEmotes[idx];
    });

    const rawEquipped =
      Array.isArray(parsed.equippedAbilities) && parsed.equippedAbilities.length === 4
        ? parsed.equippedAbilities
        : def.equippedAbilities;
    const normalizedEquipped: AbilityId[] = rawEquipped.map((rawId, idx) => {
      const idStr = String(rawId);
      if (VALID_ABILITY_IDS.has(idStr)) return idStr as AbilityId;
      if (idStr in LEGACY_ABILITY_REMAP) return LEGACY_ABILITY_REMAP[idStr];
      return def.equippedAbilities[idx];
    });

    const rawName = typeof parsed.name === 'string' ? parsed.name.trim() : '';
    const resolvedName = !rawName || rawName === 'StumbleJonBTC' ? def.name : rawName;
    if (resolvedName !== def.name) {
      claimNameLocally(resolvedName, def.name);
    }

    const rawControls = (parsed.controls || {}) as Partial<ControlBindings>;
    const needsControlsMigration = !rawControls.emote1;
    const isLegacyDigits =
      !parsed.controlsBeta2027Migrated &&
      rawControls.emote1 === 'Digit1' &&
      rawControls.emote2 === 'Digit2' &&
      rawControls.emote3 === 'Digit3' &&
      rawControls.emote4 === 'Digit4';
    const mergedControls: ControlBindings = needsControlsMigration
      ? {
          ...DEFAULT_CONTROLS,
          ...rawControls,
          emote1: DEFAULT_CONTROLS.emote1,
          emote2: DEFAULT_CONTROLS.emote2,
          emote3: DEFAULT_CONTROLS.emote3,
          emote4: DEFAULT_CONTROLS.emote4,
          ability1: DEFAULT_CONTROLS.ability1,
          ability2: DEFAULT_CONTROLS.ability2,
          ability3: DEFAULT_CONTROLS.ability3,
          ability4: DEFAULT_CONTROLS.ability4,
          combatPunch:
            rawControls.combatPunch && rawControls.combatPunch !== 'KeyE'
              ? rawControls.combatPunch
              : DEFAULT_CONTROLS.combatPunch,
          combatKick:
            rawControls.combatKick && rawControls.combatKick !== 'KeyF'
              ? rawControls.combatKick
              : DEFAULT_CONTROLS.combatKick,
        }
      : isLegacyDigits
        ? {
            ...DEFAULT_CONTROLS,
            ...rawControls,
            emote1: DEFAULT_CONTROLS.emote1,
            emote2: DEFAULT_CONTROLS.emote2,
            emote3: DEFAULT_CONTROLS.emote3,
            emote4: DEFAULT_CONTROLS.emote4,
          }
        : { ...DEFAULT_CONTROLS, ...rawControls };

    const rawLevel =
      typeof parsed.level === 'number' && Number.isFinite(parsed.level) ? Math.floor(parsed.level) : def.level;
    const rawXp =
      typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.floor(parsed.xp) : def.xp;
    const normalizedProgress = applyXpGain(Math.max(1, rawLevel), 0, Math.max(0, rawXp));

    const redeemedCodes = Array.isArray(parsed.redeemedCodes)
      ? parsed.redeemedCodes.filter((c): c is string => typeof c === 'string')
      : [];
    const savedOwnedEmotes = new Set<string>(
      Array.isArray(parsed.ownedEmotes) ? parsed.ownedEmotes.map(String) : []
    );
    const ownedEmotes: EmoteId[] = EMOTES.filter(
      (e) =>
        !e.lockedByCode ||
        redeemedCodes.includes(e.lockedByCode) ||
        savedOwnedEmotes.has(e.id)
    ).map((e) => e.id);
    const ownedEmoteSet = new Set<string>(ownedEmotes);
    const safeEquippedEmotes = normalizedEmotes.map((id, idx) =>
      ownedEmoteSet.has(id) ? id : def.equippedEmotes[idx]
    );

    return {
      ...def,
      ...parsed,
      name: resolvedName,
      level: normalizedProgress.level,
      xp: normalizedProgress.xp,
      rp,
      gems,
      rankedSeason,
      rankedSeasonEndMs,
      abilityLevels: { ...def.abilityLevels, ...(parsed.abilityLevels || {}) },
      missionsProgress: { ...def.missionsProgress, ...(parsed.missionsProgress || {}) },
      // Ensure starter skins (Mr. Stumble & Ms. Stumble) are always owned and migrate legacy empty/neutro skin
      ownedSkins: SKINS.map((s) => s.id),
      equippedSkin:
        typeof parsed.equippedSkin === 'string' &&
        (parsed.equippedSkin.startsWith('glb_') || SKINS.some((s) => s.id === parsed.equippedSkin))
          ? parsed.equippedSkin
          : 'mr_stumble',
      ownedEmotes,
      ownedAbilities: ABILITIES.map((a) => a.id),
      equippedEmotes: safeEquippedEmotes,
      equippedAbilities: normalizedEquipped,
      claimedEvents: Array.isArray(parsed.claimedEvents) ? parsed.claimedEvents : [],
      redeemedCodes,
      controlsBeta2027Migrated: true,
      missionsClaimed: Array.isArray(parsed.missionsClaimed) ? parsed.missionsClaimed : [],
      controls: mergedControls,
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues
  }
}

const ROOMS_KEY = 'stumble_jonbtc_rooms_v1';

export interface SavedRoom extends GroupConfig {
  code: string;
  hostName: string;
  createdAtMs: number;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function saveLocalRoom(code: string, hostName: string, config: GroupConfig): void {
  try {
    const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) return;
    const raw = window.localStorage.getItem(ROOMS_KEY);
    const map: Record<string, SavedRoom> = raw ? (JSON.parse(raw) as Record<string, SavedRoom>) : {};
    map[clean] = {
      ...config,
      code: clean,
      hostName: hostName.trim() || 'Jugador',
      createdAtMs: Date.now(),
    };
    // Keep only the 30 most recent rooms locally
    const entries = Object.entries(map)
      .sort((a, b) => b[1].createdAtMs - a[1].createdAtMs)
      .slice(0, 30);
    window.localStorage.setItem(ROOMS_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota issues
  }
}

export function findLocalRoom(rawCode: string): SavedRoom | null {
  try {
    const clean = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) return null;
    const raw = window.localStorage.getItem(ROOMS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, SavedRoom>;
    return map[clean] || null;
  } catch {
    return null;
  }
}

const REPLAYS_KEY = 'stumble_jonbtc_replays_v1';

export interface MatchReplayRecord {
  id: string;
  mapId: MapId;
  mapName: string;
  modeLabel: string;
  qualified: boolean;
  isWinner: boolean;
  rank: number;
  totalPlayers: number;
  elapsedSec: number;
  timestampMs: number;
}

export function loadMatchReplays(): MatchReplayRecord[] {
  try {
    const raw = window.localStorage.getItem(REPLAYS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is MatchReplayRecord =>
        Boolean(r) && typeof r.id === 'string' && typeof r.mapId === 'string'
    );
  } catch {
    return [];
  }
}

export function recordMatchReplay(entry: Omit<MatchReplayRecord, 'id' | 'timestampMs'>): void {
  try {
    const prev = loadMatchReplays();
    const next: MatchReplayRecord[] = [
      {
        ...entry,
        id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestampMs: Date.now(),
      },
      ...prev,
    ].slice(0, 16);
    window.localStorage.setItem(REPLAYS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}


