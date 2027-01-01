import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { generateRandomPlayerName, MAX_PLAYER_LEVEL, normalizePlayerName, XP_PER_LEVEL } from './game/storage';
import type { CustomGlbSkinSummary, StoredCustomGlbSkin } from './game/customGlbStore';
import type {
  FriendRecord,
  GameInviteRecord,
  GroupConfig,
  GroupMode,
  InviteType,
  LocalNetState,
  MapId,
  OnlineRoomState,
  PlayerProfile,
  RoomPlayerState,
  TeamId,
} from './game/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface CloudUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  isAnonymous: boolean;
}

const GUEST_UID_STORAGE_KEY = 'stumble_jonbtc_guest_uid_v1';

function createGuestUid(): string {
  let rand = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(10);
    crypto.getRandomValues(bytes);
    rand = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 14);
  } else {
    rand = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
  const clean = rand.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || String(Date.now());
  return `guest_${clean}`;
}

export function getOrCreateGuestUid(): string {
  if (typeof window === 'undefined') return 'guest_server01';
  try {
    const existing = window.localStorage.getItem(GUEST_UID_STORAGE_KEY)?.trim() || '';
    if (/^guest_[a-zA-Z0-9_-]{4,58}$/.test(existing)) {
      return existing;
    }
    const generated = createGuestUid();
    window.localStorage.setItem(GUEST_UID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return createGuestUid();
  }
}

export function getEffectiveUser(preferredName?: string): CloudUser {
  if (auth.currentUser) {
    return auth.currentUser;
  }
  return {
    uid: getOrCreateGuestUid(),
    displayName: preferredName?.trim() || null,
    email: null,
    isAnonymous: true,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? getOrCreateGuestUid(),
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? false,
      isAnonymous: auth.currentUser ? auth.currentUser.isAnonymous : true,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export const MAX_GLOBAL_NAME_BYTES = 50000;

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashPlayerName(name: string): Promise<string> {
  return sha256Hex(normalizePlayerName(name));
}

export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export interface RemotePlayerRecord {
  ownerUid: string;
  name: string;
  nameHash: string;
  equippedSkin: string;
  crowns: number;
  rp: number;
  rankedSeason: number;
  level?: number;
  xp?: number;
}

function clampProgress(level: number | undefined, xp: number | undefined): { level: number; xp: number } {
  const safeLevel =
    typeof level === 'number' && Number.isFinite(level)
      ? Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(level)))
      : 1;
  const safeXp =
    typeof xp === 'number' && Number.isFinite(xp)
      ? Math.max(0, Math.min(XP_PER_LEVEL - 1, Math.floor(xp)))
      : 0;
  return { level: safeLevel, xp: safeXp };
}

function isQuotaError(error: unknown): boolean {
  return error instanceof Error && /quota exceeded/i.test(error.message);
}

function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code) : '';
  const msg = error instanceof Error ? error.message : String(error);
  return code === 'permission-denied' || code === 'already-exists' || /permission/i.test(msg);
}

export async function ensureRemotePlayerAccount(
  user: CloudUser,
  localProfile: PlayerProfile
): Promise<{ name: string; nameHash: string; level?: number; xp?: number }> {
  const playerPath = `players/${user.uid}`;
  let existingSnap;
  try {
    existingSnap = await getDoc(doc(db, 'players', user.uid));
  } catch (error) {
    if (isQuotaError(error)) throw error;
    handleFirestoreError(error, OperationType.GET, playerPath);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data() as RemotePlayerRecord;
    const hasLevel = typeof data.level === 'number' && Number.isFinite(data.level);
    const hasXp = typeof data.xp === 'number' && Number.isFinite(data.xp);
    const clamped = clampProgress(data.level, data.xp);
    return {
      name: data.name,
      nameHash: data.nameHash,
      ...(hasLevel ? { level: clamped.level } : {}),
      ...(hasXp ? { xp: clamped.xp } : {}),
    };
  }

  // First time this Google account connects: reserve their name atomically
  let candidate = localProfile.name.trim() || generateRandomPlayerName();
  if (candidate.length > MAX_GLOBAL_NAME_BYTES) {
    candidate = candidate.slice(0, MAX_GLOBAL_NAME_BYTES);
  }

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidateHash = await hashPlayerName(candidate);
    const claimRef = doc(db, 'usernames', candidateHash);
    let claimSnap;
    try {
      claimSnap = await getDoc(claimRef);
    } catch (error) {
      if (isQuotaError(error)) throw error;
      handleFirestoreError(error, OperationType.GET, `usernames/${candidateHash}`);
    }

    if (claimSnap.exists() && claimSnap.data().ownerUid !== user.uid) {
      candidate = generateRandomPlayerName();
      continue;
    }

    try {
      const batch = writeBatch(db);
      if (!claimSnap.exists()) {
        batch.set(claimRef, {
          ownerUid: user.uid,
          nameHash: candidateHash,
          displayName: candidate,
          createdAt: serverTimestamp(),
        });
      }
      const progress = clampProgress(localProfile.level, localProfile.xp);
      batch.set(doc(db, 'players', user.uid), {
        ownerUid: user.uid,
        name: candidate,
        nameHash: candidateHash,
        equippedSkin: sanitizeSkinId(localProfile.equippedSkin),
        crowns: Math.max(0, localProfile.crowns),
        rp: Math.max(0, localProfile.rp),
        rankedSeason: Math.max(1, localProfile.rankedSeason),
        level: progress.level,
        xp: progress.xp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { name: candidate, nameHash: candidateHash, level: progress.level, xp: progress.xp };
    } catch (error) {
      if (isQuotaError(error)) throw error;
      if (isPermissionDeniedError(error) && attempt < 7) {
        candidate = generateRandomPlayerName();
        continue;
      }
      handleFirestoreError(error, OperationType.WRITE, playerPath);
    }
  }

  throw new Error('No se pudo asignar un nombre único en este momento.');
}

export async function claimGlobalPlayerName(
  user: CloudUser,
  rawNewName: string,
  oldNameHash: string | null,
  localProfile: PlayerProfile
): Promise<{ ok: boolean; name?: string; nameHash?: string; error?: string }> {
  const trimmed = rawNewName.trim();
  if (!trimmed) {
    return { ok: false, error: 'Escribe un nombre válido.' };
  }
  if (trimmed.length > MAX_GLOBAL_NAME_BYTES) {
    return {
      ok: false,
      error: 'El nombre es demasiado largo para guardarse en la nube.',
    };
  }

  const newHash = await hashPlayerName(trimmed);
  if (oldNameHash && newHash === oldNameHash) {
    return { ok: true, name: trimmed, nameHash: newHash };
  }

  const claimRef = doc(db, 'usernames', newHash);
  let claimSnap;
  try {
    claimSnap = await getDoc(claimRef);
  } catch (error) {
    if (isQuotaError(error)) {
      return { ok: false, error: 'Límite diario de base de datos alcanzado. Intenta mañana.' };
    }
    handleFirestoreError(error, OperationType.GET, `usernames/${newHash}`);
  }

  if (claimSnap.exists() && claimSnap.data().ownerUid !== user.uid) {
    return { ok: false, error: 'Ese nombre ya lo tiene otra persona. Elige otro.' };
  }

  const playerRef = doc(db, 'players', user.uid);
  try {
    const batch = writeBatch(db);
    if (!claimSnap.exists()) {
      batch.set(claimRef, {
        ownerUid: user.uid,
        nameHash: newHash,
        displayName: trimmed,
        createdAt: serverTimestamp(),
      });
    }
    if (oldNameHash && oldNameHash !== newHash) {
      batch.delete(doc(db, 'usernames', oldNameHash));
    }

    const playerSnap = await getDoc(playerRef);
    if (playerSnap.exists()) {
      batch.update(playerRef, {
        name: trimmed,
        nameHash: newHash,
        updatedAt: serverTimestamp(),
      });
    } else {
      const progress = clampProgress(localProfile.level, localProfile.xp);
      batch.set(playerRef, {
        ownerUid: user.uid,
        name: trimmed,
        nameHash: newHash,
        equippedSkin: sanitizeSkinId(localProfile.equippedSkin),
        crowns: Math.max(0, localProfile.crowns),
        rp: Math.max(0, localProfile.rp),
        rankedSeason: Math.max(1, localProfile.rankedSeason),
        level: progress.level,
        xp: progress.xp,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { ok: true, name: trimmed, nameHash: newHash };
  } catch (error) {
    if (isQuotaError(error)) {
      return { ok: false, error: 'Límite diario de base de datos alcanzado. Intenta mañana.' };
    }
    if (isPermissionDeniedError(error)) {
      return { ok: false, error: 'Ese nombre ya lo tiene otra persona. Elige otro.' };
    }
    handleFirestoreError(error, OperationType.WRITE, `players/${user.uid}`);
  }
}

export async function syncRemotePlayerStats(
  user: CloudUser,
  nameHash: string | null,
  profile: PlayerProfile
): Promise<void> {
  if (!nameHash) {
    try {
      await ensureRemotePlayerAccount(user, profile);
    } catch {
      return;
    }
    return;
  }
  const playerRef = doc(db, 'players', user.uid);
  try {
    const progress = clampProgress(profile.level, profile.xp);
    const batch = writeBatch(db);
    batch.update(playerRef, {
      equippedSkin: sanitizeSkinId(profile.equippedSkin),
      crowns: Math.max(0, profile.crowns),
      rp: Math.max(0, profile.rp),
      rankedSeason: Math.max(1, profile.rankedSeason),
      level: progress.level,
      xp: progress.xp,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    if (isQuotaError(error)) return;
    handleFirestoreError(error, OperationType.UPDATE, `players/${user.uid}`);
  }
}

export interface LeaderboardEntry {
  uid: string;
  name: string;
  equippedSkin: string;
  crowns: number;
  rp: number;
  level: number;
  rankedSeason: number;
}

export async function fetchGlobalLeaderboard(
  sortBy: 'crowns' | 'rp',
  maxItems = 50
): Promise<{ entries: LeaderboardEntry[]; quotaExceeded?: boolean; error?: string }> {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(maxItems)));
  const path = 'players';
  try {
    const q = query(
      collection(db, path),
      where(sortBy, '>=', 0),
      orderBy(sortBy, 'desc'),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
    const entries: LeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      entries.push({
        uid: String(d.ownerUid || docSnap.id),
        name: String(d.name || 'Jugador'),
        equippedSkin: sanitizeSkinId(typeof d.equippedSkin === 'string' ? d.equippedSkin : ''),
        crowns: Math.max(0, Math.floor(Number(d.crowns) || 0)),
        rp: Math.max(0, Math.floor(Number(d.rp) || 0)),
        level: Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(d.level) || 1))),
        rankedSeason: Math.max(1, Math.floor(Number(d.rankedSeason) || 1)),
      });
    });
    entries.sort((a, b) => (sortBy === 'crowns' ? b.crowns - a.crowns || b.rp - a.rp : b.rp - a.rp || b.crowns - a.crowns));
    return { entries };
  } catch (error) {
    if (isQuotaError(error)) {
      return {
        entries: [],
        quotaExceeded: true,
        error: 'Límite diario de base de datos alcanzado. Intenta mañana.',
      };
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface RoomRecord extends GroupConfig {
  code: string;
  hostName: string;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
}

function parseOnlineRoom(code: string, d: Record<string, unknown>): OnlineRoomState | null {
  const mode = d.mode as GroupMode;
  if (mode !== 'classic' && mode !== 'grandprix' && mode !== 'teams') return null;
  const status = (d.status as OnlineRoomState['status']) || 'waiting';
  return {
    code: String(d.code || code),
    hostUid: String(d.hostUid || ''),
    hostName: String(d.hostName || 'Jugador'),
    mode,
    rounds: Math.max(1, Math.min(10, Number(d.rounds) || 3)),
    playerCount: Math.max(1, Math.min(32, Number(d.playerCount) || 32)),
    useBots: Boolean(d.useBots),
    mapId: String(d.mapId || 'random') as MapId | 'random',
    status: status === 'playing' || status === 'finished' ? status : 'waiting',
    roundMapId: String(d.roundMapId || '') as MapId | '',
    roundNumber: Math.max(0, Math.min(10, Number(d.roundNumber) || 0)),
    startedAtMs: Number(d.startedAtMs) || 0,
  };
}

function parseRoomPlayer(d: Record<string, unknown>): RoomPlayerState | null {
  const uid = String(d.uid || '');
  if (!uid) return null;
  const rawTeam = String(d.team || '');
  const team: TeamId | '' = rawTeam === 'blue' || rawTeam === 'red' ? rawTeam : '';
  const rawKind = String(d.actionKind || '');
  const actionKind: '' | 'emote' | 'ability' | 'combo' =
    rawKind === 'emote' || rawKind === 'ability' || rawKind === 'combo' ? rawKind : '';
  return {
    uid,
    name: String(d.name || 'Jugador'),
    skinId: String(d.skinId || ''),
    color: String(d.color || '#f6c39b'),
    team,
    slotIndex: Math.max(0, Math.min(31, Number(d.slotIndex) || 0)),
    x: Number(d.x) || 0,
    y: Number(d.y) || 0,
    z: Number(d.z) || 0,
    yaw: Number(d.yaw) || 0,
    grounded: Boolean(d.grounded),
    diving: Boolean(d.diving),
    eliminated: Boolean(d.eliminated),
    qualified: Boolean(d.qualified),
    invisible: Boolean(d.invisible),
    shielded: Boolean(d.shielded),
    discoBall: Boolean(d.discoBall),
    actionKind,
    actionId: String(d.actionId || '').replace(/[^a-z0-9_:]/g, '').slice(0, 64),
    actionSeq: Math.max(0, Math.min(999999, Math.round(Number(d.actionSeq) || 0))),
    hitTargetUid: String(d.hitTargetUid || '').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128),
    hitVx: Math.max(-80, Math.min(80, Number(d.hitVx) || 0)),
    hitVy: Math.max(-80, Math.min(80, Number(d.hitVy) || 0)),
    hitVz: Math.max(-80, Math.min(80, Number(d.hitVz) || 0)),
    hitStun: Math.max(0, Math.min(3, Number(d.hitStun) || 0)),
    hitSeq: Math.max(0, Math.min(999999, Math.round(Number(d.hitSeq) || 0))),
    updatedAtMs:
      typeof (d.updatedAt as { toMillis?: () => number } | undefined)?.toMillis === 'function'
        ? (d.updatedAt as { toMillis: () => number }).toMillis()
        : typeof d.updatedAtMs === 'number' && Number.isFinite(d.updatedAtMs)
          ? d.updatedAtMs
          : undefined,
  };
}

export async function createOnlineRoom(
  user: CloudUser,
  code: string,
  profile: PlayerProfile,
  config: GroupConfig
): Promise<{ ok: boolean; room?: OnlineRoomState; error?: string }> {
  const cleanCode = normalizeRoomCode(code);
  if (cleanCode.length < 4) return { ok: false, error: 'Código inválido.' };
  const hostName = (profile.name.trim() || 'Jugador').slice(0, MAX_GLOBAL_NAME_BYTES);
  const team: TeamId | '' = config.mode === 'teams' ? 'blue' : '';
  try {
    await setDoc(doc(db, 'rooms', cleanCode), {
      code: cleanCode,
      hostUid: user.uid,
      hostName,
      mode: config.mode,
      rounds: Math.max(1, Math.min(10, Math.round(config.rounds))),
      playerCount: Math.max(1, Math.min(32, Math.round(config.playerCount))),
      useBots: Boolean(config.useBots),
      mapId: config.mapId,
      status: 'waiting',
      roundMapId: '',
      roundNumber: 0,
      startedAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'rooms', cleanCode, 'players', user.uid), {
      uid: user.uid,
      name: hostName,
      skinId: sanitizeSkinId(profile.equippedSkin),
      color: profile.equippedColor || '#f6c39b',
      team,
      slotIndex: 0,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      grounded: true,
      diving: false,
      eliminated: false,
      qualified: false,
      invisible: false,
      shielded: false,
      discoBall: false,
      actionKind: '',
      actionId: '',
      actionSeq: 0,
      updatedAt: serverTimestamp(),
    });
    return {
      ok: true,
      room: {
        ...config,
        code: cleanCode,
        hostUid: user.uid,
        hostName,
        status: 'waiting',
        roundMapId: '',
        roundNumber: 0,
        startedAtMs: 0,
      },
    };
  } catch (error) {
    if (isQuotaError(error)) {
      return { ok: false, error: 'Límite diario de base de datos alcanzado.' };
    }
    return { ok: false, error: 'No se pudo crear la sala online.' };
  }
}

export async function joinOnlineRoom(
  user: CloudUser,
  rawCode: string,
  profile: PlayerProfile
): Promise<{ ok: boolean; room?: OnlineRoomState; error?: string }> {
  const cleanCode = normalizeRoomCode(rawCode);
  if (cleanCode.length < 4) return { ok: false, error: 'Introduce un código válido.' };
  try {
    const roomSnap = await getDoc(doc(db, 'rooms', cleanCode));
    if (!roomSnap.exists()) {
      return { ok: false, error: `No existe ninguna sala con el código ${cleanCode}.` };
    }
    const room = parseOnlineRoom(cleanCode, roomSnap.data() as Record<string, unknown>);
    if (!room) {
      return { ok: false, error: 'La sala tiene datos inválidos.' };
    }
    const playersSnap = await getDocs(collection(db, 'rooms', cleanCode, 'players'));
    const takenSlots = new Set<number>();
    let myExistingSlot: number | null = null;
    playersSnap.forEach((docSnap) => {
      const p = docSnap.data() as Record<string, unknown>;
      const s = Number(p.slotIndex) || 0;
      if (docSnap.id === user.uid) myExistingSlot = s;
      else takenSlots.add(s);
    });
    let slotIndex = myExistingSlot ?? 0;
    if (myExistingSlot === null) {
      for (let i = 0; i < 32; i++) {
        if (!takenSlots.has(i)) {
          slotIndex = i;
          break;
        }
      }
    }
    const team: TeamId | '' = room.mode === 'teams' ? (slotIndex % 2 === 0 ? 'blue' : 'red') : '';
    await setDoc(doc(db, 'rooms', cleanCode, 'players', user.uid), {
      uid: user.uid,
      name: (profile.name.trim() || 'Jugador').slice(0, MAX_GLOBAL_NAME_BYTES),
      skinId: sanitizeSkinId(profile.equippedSkin),
      color: profile.equippedColor || '#f6c39b',
      team,
      slotIndex,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      grounded: true,
      diving: false,
      eliminated: false,
      qualified: false,
      invisible: false,
      shielded: false,
      discoBall: false,
      actionKind: '',
      actionId: '',
      actionSeq: 0,
      updatedAt: serverTimestamp(),
    });
    return { ok: true, room };
  } catch (error) {
    if (isQuotaError(error)) {
      return { ok: false, error: 'Límite diario de base de datos alcanzado.' };
    }
    return { ok: false, error: 'Error al unirse a la sala.' };
  }
}

export function subscribeToRoom(
  code: string,
  onRoom: (room: OnlineRoomState | null) => void,
  onPlayers: (players: RoomPlayerState[]) => void
): Unsubscribe {
  const cleanCode = normalizeRoomCode(code);
  const unsubRoom = onSnapshot(
    doc(db, 'rooms', cleanCode),
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(parseOnlineRoom(cleanCode, snap.data() as Record<string, unknown>));
    },
    () => {
      // Ignore transient permission/network drops
    }
  );
  const unsubPlayers = onSnapshot(
    collection(db, 'rooms', cleanCode, 'players'),
    (snap) => {
      const now = Date.now();
      const list: RoomPlayerState[] = [];
      snap.forEach((d) => {
        const parsed = parseRoomPlayer(d.data() as Record<string, unknown>);
        if (!parsed) return;
        // Drop ghost players who stopped sending heartbeats for > 15s
        if (parsed.updatedAtMs && parsed.updatedAtMs > 0 && now - parsed.updatedAtMs > 15000) {
          return;
        }
        list.push(parsed);
      });
      list.sort((a, b) => a.slotIndex - b.slotIndex);
      onPlayers(list);
    },
    () => {
      // Ignore transient drops
    }
  );
  return () => {
    unsubRoom();
    unsubPlayers();
  };
}

export async function startOnlineRoomRound(
  _user: CloudUser,
  code: string,
  roundMapId: MapId,
  roundNumber: number
): Promise<boolean> {
  const cleanCode = normalizeRoomCode(code);
  try {
    await updateDoc(doc(db, 'rooms', cleanCode), {
      status: 'playing',
      roundMapId,
      roundNumber: Math.max(1, Math.min(10, roundNumber)),
      startedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function publishLocalPlayerNetState(
  user: CloudUser,
  code: string,
  profile: PlayerProfile,
  team: TeamId | '',
  slotIndex: number,
  state: LocalNetState
): Promise<void> {
  const cleanCode = normalizeRoomCode(code);
  try {
    await setDoc(doc(db, 'rooms', cleanCode, 'players', user.uid), {
      uid: user.uid,
      name: (profile.name.trim() || 'Jugador').slice(0, MAX_GLOBAL_NAME_BYTES),
      skinId: sanitizeSkinId(profile.equippedSkin),
      color: profile.equippedColor || '#f6c39b',
      team,
      slotIndex: Math.max(0, Math.min(31, slotIndex)),
      x: Math.round(state.x * 100) / 100,
      y: Math.round(state.y * 100) / 100,
      z: Math.round(state.z * 100) / 100,
      yaw: Math.round(state.yaw * 100) / 100,
      grounded: state.grounded,
      diving: state.diving,
      eliminated: state.eliminated,
      qualified: state.qualified,
      invisible: Boolean(state.invisible),
      shielded: Boolean(state.shielded),
      discoBall: Boolean(state.discoBall),
      actionKind:
        state.actionKind === 'emote' || state.actionKind === 'ability' || state.actionKind === 'combo'
          ? state.actionKind
          : '',
      actionId: String(state.actionId || '').replace(/[^a-z0-9_:]/g, '').slice(0, 64),
      actionSeq: Math.max(0, Math.min(999999, Math.round(Number(state.actionSeq) || 0))),
      hitTargetUid: String(state.hitTargetUid || '').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128),
      hitVx: Math.max(-80, Math.min(80, Math.round((Number(state.hitVx) || 0) * 100) / 100)),
      hitVy: Math.max(-80, Math.min(80, Math.round((Number(state.hitVy) || 0) * 100) / 100)),
      hitVz: Math.max(-80, Math.min(80, Math.round((Number(state.hitVz) || 0) * 100) / 100)),
      hitStun: Math.max(0, Math.min(3, Math.round((Number(state.hitStun) || 0) * 100) / 100)),
      hitSeq: Math.max(0, Math.min(999999, Math.round(Number(state.hitSeq) || 0))),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Drop transient sync packet cleanly
  }
}

export async function leaveOnlineRoom(user: CloudUser, code: string): Promise<void> {
  const cleanCode = normalizeRoomCode(code);
  try {
    await deleteDoc(doc(db, 'rooms', cleanCode, 'players', user.uid));
  } catch {
    // Ignore if already deleted
  }
}

export async function deleteOnlineRoom(code: string): Promise<void> {
  const cleanCode = normalizeRoomCode(code);
  try {
    await deleteDoc(doc(db, 'rooms', cleanCode));
  } catch {
    // Ignore if already deleted or not permitted
  }
}

export type PublicQueuePrefix = 'PUBQ' | 'PUBR' | 'PUBE' | 'PUBT';

export async function joinOrCreatePublicMatch(
  user: CloudUser,
  profile: PlayerProfile,
  prefix: PublicQueuePrefix,
  config: GroupConfig
): Promise<{ ok: boolean; room?: OnlineRoomState; error?: string }> {
  try {
    for (let slot = 1; slot <= 12; slot++) {
      const code = `${prefix}${String(slot).padStart(2, '0')}`;
      const roomRef = doc(db, 'rooms', code);
      const snap = await getDoc(roomRef);

      if (!snap.exists()) {
        const created = await createOnlineRoom(user, code, profile, config);
        if (created.ok && created.room) return created;
        continue;
      }

      const raw = snap.data() as Record<string, unknown> & {
        updatedAt?: { toMillis?: () => number };
      };
      const parsed = parseOnlineRoom(code, raw);
      const updatedMs = raw.updatedAt?.toMillis?.() ?? 0;
      const isStale = updatedMs > 0 && Date.now() - updatedMs > 95_000;

      if (isStale || !parsed) {
        try {
          await deleteDoc(roomRef);
          const recreated = await createOnlineRoom(user, code, profile, config);
          if (recreated.ok && recreated.room) return recreated;
        } catch {
          // Another player claimed it first; try next slot
        }
        continue;
      }

      if (parsed.status === 'waiting') {
        const playersSnap = await getDocs(collection(db, 'rooms', code, 'players'));
        if (playersSnap.size < parsed.playerCount) {
          const joined = await joinOnlineRoom(user, code, profile);
          if (joined.ok && joined.room) return joined;
        }
      }
    }

    return { ok: false, error: 'Todas las salas públicas están en curso. Intenta de nuevo en unos segundos.' };
  } catch (error) {
    if (isQuotaError(error)) {
      return { ok: false, error: 'Límite diario de base de datos alcanzado.' };
    }
    return { ok: false, error: 'No se pudo conectar al emparejamiento online.' };
  }
}

export function getCanonicalPairId(uidA: string, uidB: string): { pairId: string; uid1: string; uid2: string } {
  const [uid1, uid2] = uidA < uidB ? [uidA, uidB] : [uidB, uidA];
  return { pairId: `${uid1}_${uid2}`, uid1, uid2 };
}

function sanitizeSkinId(raw: string | undefined): string {
  return String(raw || '').replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
}

export async function findPlayerByName(
  rawName: string
): Promise<{ ok: boolean; uid?: string; name?: string; error?: string }> {
  const trimmed = rawName.trim().slice(0, MAX_GLOBAL_NAME_BYTES);
  if (!trimmed) {
    return { ok: false, error: 'Escribe el nombre exacto del jugador.' };
  }
  const nameHash = await hashPlayerName(trimmed);
  const path = `usernames/${nameHash}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', nameHash));
    if (!snap.exists()) {
      return { ok: false, error: 'No existe ningún jugador conectado con ese nombre.' };
    }
    const d = snap.data() as { ownerUid?: string; displayName?: string };
    if (!d.ownerUid) {
      return { ok: false, error: 'Jugador no disponible.' };
    }
    return {
      ok: true,
      uid: String(d.ownerUid),
      name: String(d.displayName || trimmed),
    };
  } catch (error) {
    if (isQuotaError(error)) {
      return { ok: false, error: 'Límite diario de base de datos alcanzado.' };
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function sendFriendRequest(
  user: CloudUser,
  myProfile: PlayerProfile,
  targetUid: string,
  targetName: string,
  targetSkin = ''
): Promise<{ ok: boolean; error?: string }> {
  if (!targetUid || targetUid === user.uid) {
    return { ok: false, error: 'No puedes agregarte a ti mismo como amigo.' };
  }
  const { pairId, uid1, uid2 } = getCanonicalPairId(user.uid, targetUid);
  const myName = (myProfile.name.trim() || 'Jugador').slice(0, MAX_GLOBAL_NAME_BYTES);
  const otherName = (targetName.trim() || 'Jugador').slice(0, MAX_GLOBAL_NAME_BYTES);
  const mySkin = sanitizeSkinId(myProfile.equippedSkin);
  const otherSkin = sanitizeSkinId(targetSkin);

  const iAmFirst = user.uid === uid1;
  const path = `friendships/${pairId}`;
  try {
    await setDoc(doc(db, 'friendships', pairId), {
      pairId,
      participants: [uid1, uid2],
      requesterUid: user.uid,
      uid1,
      name1: iAmFirst ? myName : otherName,
      skin1: iAmFirst ? mySkin : otherSkin,
      uid2,
      name2: iAmFirst ? otherName : myName,
      skin2: iAmFirst ? otherSkin : mySkin,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    if (isQuotaError(error)) {
      return { ok: false, error: 'Límite diario de base de datos alcanzado.' };
    }
    if (isPermissionDeniedError(error)) {
      return { ok: false, error: 'Ya existe una solicitud o amistad con ese jugador.' };
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptFriendRequest(pairId: string): Promise<{ ok: boolean; error?: string }> {
  const path = `friendships/${pairId}`;
  try {
    await updateDoc(doc(db, 'friendships', pairId), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    if (isQuotaError(error)) {
      return { ok: false, error: 'Límite diario de base de datos alcanzado.' };
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeFriendship(pairId: string): Promise<void> {
  const path = `friendships/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendships', pairId));
  } catch (error) {
    if (isQuotaError(error)) return;
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToFriendships(
  uid: string,
  onUpdate: (items: FriendRecord[]) => void
): Unsubscribe {
  const path = 'friendships';
  const q = query(
    collection(db, path),
    where('participants', 'array-contains', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FriendRecord[] = [];
      snap.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        const uid1 = String(raw.uid1 || '');
        const uid2 = String(raw.uid2 || '');
        const status = raw.status === 'accepted' ? 'accepted' : 'pending';
        if (!uid1 || !uid2) return;
        const iAmFirst = uid1 === uid;
        list.push({
          pairId: String(raw.pairId || d.id),
          uid1,
          name1: String(raw.name1 || 'Jugador'),
          skin1: String(raw.skin1 || ''),
          uid2,
          name2: String(raw.name2 || 'Jugador'),
          skin2: String(raw.skin2 || ''),
          requesterUid: String(raw.requesterUid || ''),
          status,
          friendUid: iAmFirst ? uid2 : uid1,
          friendName: String(iAmFirst ? raw.name2 || 'Jugador' : raw.name1 || 'Jugador'),
          friendSkin: String(iAmFirst ? raw.skin2 || '' : raw.skin1 || ''),
        });
      });
      onUpdate(list);
    },
    (error) => {
      if (isQuotaError(error)) return;
      console.error('Friendships snapshot error:', error);
    }
  );
}

export async function sendGameInvite(
  user: CloudUser,
  myProfile: PlayerProfile,
  friendUid: string,
  friendName: string,
  inviteType: InviteType,
  roomCode: string,
  targetId: string,
  targetName: string
): Promise<{ ok: boolean; inviteId?: string; error?: string }> {
  const cleanCode = normalizeRoomCode(roomCode);
  if (cleanCode.length < 4) {
    return { ok: false, error: 'Código de sala inválido para invitar.' };
  }
  const { pairId } = getCanonicalPairId(user.uid, friendUid);
  const inviteId = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`.replace(/[^a-zA-Z0-9_\-]/g, '');
  const cleanTargetId = targetId.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
  const cleanTargetName = (targetName.trim() || 'Partida Online').slice(0, 120);
  const path = `gameInvites/${inviteId}`;
  try {
    await setDoc(doc(db, 'gameInvites', inviteId), {
      inviteId,
      pairId,
      participants: [user.uid, friendUid],
      fromUid: user.uid,
      fromName: (myProfile.name.trim() || 'Jugador').slice(0, MAX_GLOBAL_NAME_BYTES),
      fromSkin: sanitizeSkinId(myProfile.equippedSkin),
      toUid: friendUid,
      toName: (friendName.trim() || 'Amigo').slice(0, MAX_GLOBAL_NAME_BYTES),
      inviteType,
      roomCode: cleanCode,
      targetId: cleanTargetId,
      targetName: cleanTargetName,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ok: true, inviteId };
  } catch (error) {
    if (isQuotaError(error)) {
      return { ok: false, error: 'Límite diario de base de datos alcanzado.' };
    }
    if (isPermissionDeniedError(error)) {
      return { ok: false, error: 'Solo puedes invitar a amigos agregados cuando la sala está activa.' };
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function respondToGameInvite(
  inviteId: string,
  status: 'accepted' | 'declined'
): Promise<boolean> {
  const path = `gameInvites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'gameInvites', inviteId), {
      status,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    if (isQuotaError(error)) return false;
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteGameInvite(inviteId: string): Promise<void> {
  const path = `gameInvites/${inviteId}`;
  try {
    await deleteDoc(doc(db, 'gameInvites', inviteId));
  } catch (error) {
    if (isQuotaError(error)) return;
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToGameInvites(
  uid: string,
  onUpdate: (items: GameInviteRecord[]) => void
): Unsubscribe {
  const path = 'gameInvites';
  const q = query(
    collection(db, path),
    where('participants', 'array-contains', uid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: GameInviteRecord[] = [];
      snap.forEach((d) => {
        const raw = d.data() as Record<string, unknown> & {
          createdAt?: { toMillis?: () => number };
        };
        const inviteType = String(raw.inviteType || '') as InviteType;
        if (
          inviteType !== 'room' &&
          inviteType !== 'match' &&
          inviteType !== 'event' &&
          inviteType !== 'tournament'
        ) {
          return;
        }
        const status =
          raw.status === 'accepted' || raw.status === 'declined' ? raw.status : 'pending';
        list.push({
          inviteId: String(raw.inviteId || d.id),
          pairId: String(raw.pairId || ''),
          fromUid: String(raw.fromUid || ''),
          fromName: String(raw.fromName || 'Jugador'),
          fromSkin: String(raw.fromSkin || ''),
          toUid: String(raw.toUid || ''),
          toName: String(raw.toName || 'Jugador'),
          inviteType,
          roomCode: String(raw.roomCode || ''),
          targetId: String(raw.targetId || ''),
          targetName: String(raw.targetName || 'Partida'),
          status,
          createdAtMs: raw.createdAt?.toMillis?.() ?? 0,
        });
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    (error) => {
      if (isQuotaError(error)) return;
      console.error('Game invites snapshot error:', error);
    }
  );
}

export const CLOUD_GLB_CHUNK_BYTES = 450_000;
export const CLOUD_GLB_MAX_CHUNKS = 40;
export const MAX_CLOUD_GLB_BYTES = CLOUD_GLB_CHUNK_BYTES * CLOUD_GLB_MAX_CHUNKS;

function bytesToBase64(bytes: Uint8Array): string {
  const step = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += step) {
    const slice = bytes.subarray(i, i + step);
    binary += String.fromCharCode.apply(null, Array.from(slice));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function sanitizeCustomSkinId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned || `glb_${Date.now()}`;
}

export async function uploadSharedCustomSkin(
  user: CloudUser,
  uploaderName: string,
  record: StoredCustomGlbSkin
): Promise<{ ok: boolean; error?: string; alreadyExists?: boolean }> {
  const bytes = new Uint8Array(await record.blob.arrayBuffer());
  if (bytes.length === 0) {
    return { ok: false, error: 'El archivo .glb está vacío.' };
  }
  if (bytes.length > MAX_CLOUD_GLB_BYTES) {
    return {
      ok: false,
      error: 'La skin se guardó localmente, pero supera 18 MB para compartir en la nube.',
    };
  }
  const skinId = sanitizeCustomSkinId(record.id);
  const chunkCount = Math.ceil(bytes.length / CLOUD_GLB_CHUNK_BYTES);
  if (chunkCount < 1 || chunkCount > CLOUD_GLB_MAX_CHUNKS) {
    return { ok: false, error: 'Tamaño no compatible para compartir.' };
  }

  const metaRef = doc(db, 'customSkins', skinId);
  try {
    const existingSnap = await getDoc(metaRef);
    if (existingSnap.exists()) {
      const existingData = existingSnap.data() as { uploaderUid?: unknown; chunkCount?: unknown };
      const remoteChunks = typeof existingData.chunkCount === 'number' ? existingData.chunkCount : chunkCount;
      const [firstChunk, lastChunk] = await Promise.all([
        getDoc(doc(db, 'customSkins', skinId, 'chunks', '0')),
        remoteChunks > 1
          ? getDoc(doc(db, 'customSkins', skinId, 'chunks', String(remoteChunks - 1)))
          : Promise.resolve(null),
      ]);
      const allPresent = firstChunk.exists() && (remoteChunks === 1 || Boolean(lastChunk?.exists()));
      if (allPresent) {
        return { ok: true, alreadyExists: true };
      }
      if (existingData.uploaderUid === user.uid) {
        for (let i = 0; i < remoteChunks; i++) {
          const chunkRef = doc(db, 'customSkins', skinId, 'chunks', String(i));
          const cSnap = await getDoc(chunkRef);
          if (!cSnap.exists()) {
            const start = i * CLOUD_GLB_CHUNK_BYTES;
            const end = Math.min(start + CLOUD_GLB_CHUNK_BYTES, bytes.length);
            if (start >= bytes.length) break;
            const b64 = bytesToBase64(bytes.subarray(start, end));
            await setDoc(chunkRef, {
              skinId,
              index: i,
              data: b64,
              uploaderUid: user.uid,
              createdAt: serverTimestamp(),
            });
          }
        }
        return { ok: true };
      }
      return { ok: true, alreadyExists: true };
    }

    const safeName = (record.name.trim() || 'Skin GLB').slice(0, 64);
    const safeFileName = (record.fileName.trim() || `${safeName}.glb`).slice(0, 128);
    const safeUploaderName = (uploaderName.trim() || user.displayName?.trim() || 'Jugador').slice(0, 120);

    await setDoc(metaRef, {
      id: skinId,
      name: safeName,
      fileName: safeFileName,
      sizeBytes: bytes.length,
      chunkCount,
      rotX: Math.max(-360, Math.min(360, Math.round(record.rotX))),
      rotY: Math.max(-360, Math.min(360, Math.round(record.rotY))),
      rotZ: Math.max(-360, Math.min(360, Math.round(record.rotZ))),
      isPublic: true,
      uploaderUid: user.uid,
      uploaderName: safeUploaderName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (let i = 0; i < chunkCount; i++) {
      const start = i * CLOUD_GLB_CHUNK_BYTES;
      const end = Math.min(start + CLOUD_GLB_CHUNK_BYTES, bytes.length);
      const b64 = bytesToBase64(bytes.subarray(start, end));
      const chunkRef = doc(db, 'customSkins', skinId, 'chunks', String(i));
      await setDoc(chunkRef, {
        skinId,
        index: i,
        data: b64,
        uploaderUid: user.uid,
        createdAt: serverTimestamp(),
      });
    }
    return { ok: true };
  } catch (error) {
    if (isQuotaError(error)) {
      return { ok: false, error: 'Límite diario de base de datos alcanzado.' };
    }
    console.error('Failed uploading shared custom skin:', error);
    return { ok: false, error: 'No se pudo compartir la skin en la nube.' };
  }
}

export async function listSharedCustomSkins(): Promise<CustomGlbSkinSummary[]> {
  try {
    const q = query(
      collection(db, 'customSkins'),
      where('isPublic', '==', true),
      limit(30)
    );
    const snap = await getDocs(q);
    const out: CustomGlbSkinSummary[] = [];
    snap.forEach((d) => {
      const raw = d.data() as Record<string, unknown> & {
        createdAt?: { toMillis?: () => number };
      };
      const chunkCount = typeof raw.chunkCount === 'number' ? raw.chunkCount : 0;
      if (chunkCount < 1 || chunkCount > CLOUD_GLB_MAX_CHUNKS) return;
      out.push({
        id: String(raw.id || d.id),
        name: String(raw.name || 'Skin GLB'),
        fileName: String(raw.fileName || 'skin.glb'),
        sizeBytes: typeof raw.sizeBytes === 'number' ? raw.sizeBytes : 0,
        chunkCount,
        rotX: typeof raw.rotX === 'number' ? raw.rotX : 0,
        rotY: typeof raw.rotY === 'number' ? raw.rotY : 0,
        rotZ: typeof raw.rotZ === 'number' ? raw.rotZ : 0,
        uploaderUid: typeof raw.uploaderUid === 'string' ? raw.uploaderUid : undefined,
        uploaderName: typeof raw.uploaderName === 'string' ? raw.uploaderName : undefined,
        createdAt: raw.createdAt?.toMillis?.() ?? 0,
        syncedToCloud: true,
        isRemoteOnly: true,
      });
    });
    return out.sort((a, b) => a.createdAt - b.createdAt);
  } catch (error) {
    if (isQuotaError(error)) return [];
    console.error('Failed listing shared custom skins:', error);
    return [];
  }
}

export async function downloadSharedCustomSkinBlob(
  skinId: string,
  chunkCount: number
): Promise<Blob | null> {
  if (chunkCount < 1 || chunkCount > CLOUD_GLB_MAX_CHUNKS) return null;
  try {
    const snaps = await Promise.all(
      Array.from({ length: chunkCount }, (_, i) =>
        getDoc(doc(db, 'customSkins', sanitizeCustomSkinId(skinId), 'chunks', String(i)))
      )
    );
    const parts: BlobPart[] = [];
    for (const s of snaps) {
      if (!s.exists()) return null;
      const b64 = (s.data() as { data?: unknown }).data;
      if (typeof b64 !== 'string' || !b64.length) return null;
      const bytes = base64ToBytes(b64);
      parts.push(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    }
    return new Blob(parts, { type: 'model/gltf-binary' });
  } catch (error) {
    if (isQuotaError(error)) return null;
    console.error('Failed downloading shared custom skin:', error);
    return null;
  }
}

export async function updateSharedCustomSkinRotation(
  skinId: string,
  rotX: number,
  rotY: number,
  rotZ: number
): Promise<boolean> {
  try {
    await updateDoc(doc(db, 'customSkins', sanitizeCustomSkinId(skinId)), {
      rotX: Math.max(-360, Math.min(360, Math.round(rotX))),
      rotY: Math.max(-360, Math.min(360, Math.round(rotY))),
      rotZ: Math.max(-360, Math.min(360, Math.round(rotZ))),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function getSharedCustomSkinWithBlob(
  skinId: string
): Promise<{ meta: CustomGlbSkinSummary; blob: Blob } | null> {
  if (!skinId) return null;
  const cleanId = sanitizeCustomSkinId(skinId);
  try {
    const snap = await getDoc(doc(db, 'customSkins', cleanId));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown> & {
      createdAt?: { toMillis?: () => number };
    };
    const chunkCount = typeof raw.chunkCount === 'number' ? raw.chunkCount : 0;
    if (chunkCount < 1 || chunkCount > CLOUD_GLB_MAX_CHUNKS) return null;
    const blob = await downloadSharedCustomSkinBlob(cleanId, chunkCount);
    if (!blob) return null;
    const meta: CustomGlbSkinSummary = {
      id: String(raw.id || snap.id),
      name: String(raw.name || 'Skin GLB'),
      fileName: String(raw.fileName || 'skin.glb'),
      sizeBytes: typeof raw.sizeBytes === 'number' ? raw.sizeBytes : blob.size,
      chunkCount,
      rotX: typeof raw.rotX === 'number' ? raw.rotX : 0,
      rotY: typeof raw.rotY === 'number' ? raw.rotY : 0,
      rotZ: typeof raw.rotZ === 'number' ? raw.rotZ : 0,
      uploaderUid: typeof raw.uploaderUid === 'string' ? raw.uploaderUid : undefined,
      uploaderName: typeof raw.uploaderName === 'string' ? raw.uploaderName : undefined,
      createdAt: raw.createdAt?.toMillis?.() ?? Date.now(),
      syncedToCloud: true,
      isRemoteOnly: true,
    };
    return { meta, blob };
  } catch (error) {
    if (isQuotaError(error)) return null;
    console.error('Failed fetching shared custom skin by ID:', error);
    return null;
  }
}
