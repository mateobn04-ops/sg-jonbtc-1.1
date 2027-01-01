import { cleanGlbDisplayName } from './glbUpload';

export interface GlbRotationDeg {
  rotX: number;
  rotY: number;
  rotZ: number;
}

export interface StoredCustomGlbSkin {
  id: string;
  name: string;
  fileName: string;
  blob: Blob;
  sizeBytes: number;
  createdAt: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  syncedToCloud?: boolean;
  uploaderUid?: string;
  uploaderName?: string;
}

export interface CustomGlbSkinSummary {
  id: string;
  name: string;
  fileName: string;
  sizeBytes: number;
  createdAt: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  syncedToCloud?: boolean;
  uploaderUid?: string;
  uploaderName?: string;
  chunkCount?: number;
  isRemoteOnly?: boolean;
}

const DB_NAME = 'stumble_jonbtc_custom_skins_v1';
const DB_VERSION = 1;
const STORE_SKINS = 'skins';
const STORE_META = 'meta';
const META_ACTIVE_KEY = 'activeSkinId';

export function normalizeDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let n = Math.round(deg) % 360;
  if (n > 180) n -= 360;
  if (n <= -180) n += 360;
  return n;
}

export function defaultRotationForSkin(name: string, fileName?: string): GlbRotationDeg {
  const combined = `${name} ${fileName || ''}`;
  // 1nflu3nz0r .glb was exported pitched forward / Z-up; -90 deg on X stands it upright facing forward.
  if (/1nflu3nz0r|influenzor|influencer/i.test(combined)) {
    return { rotX: -90, rotY: 0, rotZ: 0 };
  }
  return { rotX: 0, rotY: 0, rotZ: 0 };
}

function hydrateSkinRecord(raw: StoredCustomGlbSkin): StoredCustomGlbSkin {
  const fallback = defaultRotationForSkin(raw.name, raw.fileName);
  return {
    ...raw,
    rotX: typeof raw.rotX === 'number' && Number.isFinite(raw.rotX) ? raw.rotX : fallback.rotX,
    rotY: typeof raw.rotY === 'number' && Number.isFinite(raw.rotY) ? raw.rotY : fallback.rotY,
    rotZ: typeof raw.rotZ === 'number' && Number.isFinite(raw.rotZ) ? raw.rotZ : fallback.rotZ,
    syncedToCloud: raw.syncedToCloud === true,
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB no disponible en este navegador.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SKINS)) {
        db.createObjectStore(STORE_SKINS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('No se pudo abrir IndexedDB.'));
  });
}

function cleanSkinDisplayName(fileName: string): string {
  return cleanGlbDisplayName(fileName, 40);
}

export async function saveCustomGlbSkin(
  file: File,
  options?: {
    id?: string;
    rotation?: GlbRotationDeg;
    uploaderUid?: string;
    uploaderName?: string;
    setActive?: boolean;
  }
): Promise<StoredCustomGlbSkin> {
  const db = await openDb();
  const id = options?.id || `glb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const name = cleanSkinDisplayName(file.name);
  const rot = options?.rotation || defaultRotationForSkin(name, file.name);
  const record: StoredCustomGlbSkin = {
    id,
    name,
    fileName: file.name,
    blob: new Blob([await file.arrayBuffer()], { type: 'model/gltf-binary' }),
    sizeBytes: file.size,
    createdAt: Date.now(),
    rotX: normalizeDeg(rot.rotX),
    rotY: normalizeDeg(rot.rotY),
    rotZ: normalizeDeg(rot.rotZ),
    syncedToCloud: false,
    uploaderUid: options?.uploaderUid,
    uploaderName: options?.uploaderName,
  };

  const setActive = options?.setActive !== false;
  await new Promise<void>((resolve, reject) => {
    const stores = setActive ? [STORE_SKINS, STORE_META] : [STORE_SKINS];
    const tx = db.transaction(stores, 'readwrite');
    tx.objectStore(STORE_SKINS).put(record);
    if (setActive) {
      tx.objectStore(STORE_META).put({ key: META_ACTIVE_KEY, value: record.id });
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Error guardando la skin en IndexedDB.'));
    tx.onabort = () => reject(tx.error || new Error('Se canceló el guardado en IndexedDB.'));
  });
  db.close();
  return record;
}

export async function saveDownloadedCustomGlbSkin(
  meta: Omit<CustomGlbSkinSummary, 'isRemoteOnly'>,
  blob: Blob,
  options?: { setActive?: boolean }
): Promise<StoredCustomGlbSkin> {
  const db = await openDb();
  const record: StoredCustomGlbSkin = {
    id: meta.id,
    name: meta.name,
    fileName: meta.fileName,
    blob: new Blob([await blob.arrayBuffer()], { type: 'model/gltf-binary' }),
    sizeBytes: meta.sizeBytes || blob.size,
    createdAt: meta.createdAt || Date.now(),
    rotX: normalizeDeg(meta.rotX),
    rotY: normalizeDeg(meta.rotY),
    rotZ: normalizeDeg(meta.rotZ),
    syncedToCloud: true,
    uploaderUid: meta.uploaderUid,
    uploaderName: meta.uploaderName,
  };

  const setActive = options?.setActive !== false;
  await new Promise<void>((resolve, reject) => {
    const stores = setActive ? [STORE_SKINS, STORE_META] : [STORE_SKINS];
    const tx = db.transaction(stores, 'readwrite');
    tx.objectStore(STORE_SKINS).put(record);
    if (setActive) {
      tx.objectStore(STORE_META).put({ key: META_ACTIVE_KEY, value: record.id });
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Error guardando la skin descargada.'));
  });
  db.close();
  return record;
}

export async function updateCustomGlbSkinRotation(
  id: string,
  rot: GlbRotationDeg
): Promise<StoredCustomGlbSkin | null> {
  const db = await openDb();
  const existing = await new Promise<StoredCustomGlbSkin | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_SKINS, 'readonly');
    const req = tx.objectStore(STORE_SKINS).get(id);
    req.onsuccess = () => resolve(req.result as StoredCustomGlbSkin | undefined);
    req.onerror = () => reject(req.error || new Error('Error leyendo skin para rotar.'));
  });
  if (!existing) {
    db.close();
    return null;
  }
  const updated: StoredCustomGlbSkin = {
    ...existing,
    rotX: normalizeDeg(rot.rotX),
    rotY: normalizeDeg(rot.rotY),
    rotZ: normalizeDeg(rot.rotZ),
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_SKINS, 'readwrite');
    tx.objectStore(STORE_SKINS).put(updated);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Error actualizando rotación.'));
  });
  db.close();
  return hydrateSkinRecord(updated);
}

export async function markCustomGlbSkinSynced(
  id: string,
  uploaderUid: string,
  uploaderName: string
): Promise<void> {
  try {
    const db = await openDb();
    const existing = await new Promise<StoredCustomGlbSkin | undefined>((resolve) => {
      const tx = db.transaction(STORE_SKINS, 'readonly');
      const req = tx.objectStore(STORE_SKINS).get(id);
      req.onsuccess = () => resolve(req.result as StoredCustomGlbSkin | undefined);
      req.onerror = () => resolve(undefined);
    });
    if (!existing) {
      db.close();
      return;
    }
    const updated: StoredCustomGlbSkin = {
      ...hydrateSkinRecord(existing),
      syncedToCloud: true,
      uploaderUid,
      uploaderName,
    };
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_SKINS, 'readwrite');
      tx.objectStore(STORE_SKINS).put(updated);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore local mark failure
  }
}

export async function getAllLocalCustomGlbSkins(): Promise<StoredCustomGlbSkin[]> {
  try {
    const db = await openDb();
    const all = await new Promise<StoredCustomGlbSkin[]>((resolve, reject) => {
      const tx = db.transaction(STORE_SKINS, 'readonly');
      const req = tx.objectStore(STORE_SKINS).getAll();
      req.onsuccess = () => resolve((req.result as StoredCustomGlbSkin[]) || []);
      req.onerror = () => reject(req.error || new Error('Error leyendo skins locales.'));
    });
    db.close();
    return all.map(hydrateSkinRecord).sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function listCustomGlbSkins(): Promise<CustomGlbSkinSummary[]> {
  const all = await getAllLocalCustomGlbSkins();
  return all.map(
    ({ id, name, fileName, sizeBytes, createdAt, rotX, rotY, rotZ, syncedToCloud, uploaderUid, uploaderName }) => ({
      id,
      name,
      fileName,
      sizeBytes,
      createdAt,
      rotX,
      rotY,
      rotZ,
      syncedToCloud,
      uploaderUid,
      uploaderName,
    })
  );
}

export async function getCustomGlbSkinById(id: string): Promise<StoredCustomGlbSkin | null> {
  if (!id) return null;
  try {
    const db = await openDb();
    const item = await new Promise<StoredCustomGlbSkin | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_SKINS, 'readonly');
      const req = tx.objectStore(STORE_SKINS).get(id);
      req.onsuccess = () => resolve(req.result as StoredCustomGlbSkin | undefined);
      req.onerror = () => reject(req.error || new Error('Error obteniendo skin por ID.'));
    });
    db.close();
    return item ? hydrateSkinRecord(item) : null;
  } catch {
    return null;
  }
}

export async function getActiveCustomGlbSkin(): Promise<StoredCustomGlbSkin | null> {
  try {
    const db = await openDb();
    const activeId = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(META_ACTIVE_KEY);
      req.onsuccess = () => {
        const res = req.result as { key: string; value?: string } | undefined;
        resolve(typeof res?.value === 'string' ? res.value : null);
      };
      req.onerror = () => resolve(null);
    });

    if (activeId === '__none__') {
      db.close();
      return null;
    }

    if (activeId) {
      const byId = await new Promise<StoredCustomGlbSkin | undefined>((resolve) => {
        const tx = db.transaction(STORE_SKINS, 'readonly');
        const req = tx.objectStore(STORE_SKINS).get(activeId);
        req.onsuccess = () => resolve(req.result as StoredCustomGlbSkin | undefined);
        req.onerror = () => resolve(undefined);
      });
      if (byId) {
        db.close();
        return hydrateSkinRecord(byId);
      }
    }

    const all = await new Promise<StoredCustomGlbSkin[]>((resolve) => {
      const tx = db.transaction(STORE_SKINS, 'readonly');
      const req = tx.objectStore(STORE_SKINS).getAll();
      req.onsuccess = () => resolve((req.result as StoredCustomGlbSkin[]) || []);
      req.onerror = () => resolve([]);
    });
    db.close();
    if (all.length === 0) return null;
    all.sort((a, b) => b.createdAt - a.createdAt);
    return hydrateSkinRecord(all[0]);
  } catch {
    return null;
  }
}

export async function setActiveCustomGlbSkin(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({ key: META_ACTIVE_KEY, value: id });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('No se pudo actualizar la skin activa.'));
  });
  db.close();
}
