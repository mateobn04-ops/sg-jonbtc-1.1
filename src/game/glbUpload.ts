export interface GlbUploadProgress {
  phase: 'saving' | 'syncing';
  total: number;
  completed: number;
  currentName: string;
  succeeded: number;
  failed: number;
  shared: number;
  localOnly: number;
}

export interface GlbBatchSummary {
  total: number;
  succeeded: number;
  shared: number;
  localOnly: number;
  failed: number;
  invalidCount: number;
  lastName?: string;
  quotaHit?: boolean;
}

export const SUPPORTED_GLB_EXT_RE = /\.(glb|3d)$/i;

export function isSupportedGlbFileName(fileName: string): boolean {
  return SUPPORTED_GLB_EXT_RE.test(fileName.trim());
}

export function cleanGlbDisplayName(fileName: string, maxLength = 40): string {
  const base = fileName
    .replace(SUPPORTED_GLB_EXT_RE, '')
    .replace(/[_\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const safeMax = Math.max(1, maxLength);
  return base.slice(0, safeMax) || 'Skin 3D';
}

/**
 * Splits any number of selected files into supported (.glb / .3d) and unsupported
 * entries with no artificial quantity cap.
 */
export function partitionGlbFiles<T extends { name: string }>(
  files: Iterable<T>
): { valid: T[]; invalid: T[] } {
  const valid: T[] = [];
  const invalid: T[] = [];
  for (const file of files) {
    if (file && typeof file.name === 'string' && isSupportedGlbFileName(file.name)) {
      valid.push(file);
    } else if (file) {
      invalid.push(file);
    }
  }
  return { valid, invalid };
}

export function isQuotaLimitMessage(error?: string): boolean {
  if (!error) return false;
  return /límite diario|quota/i.test(error);
}

export function formatGlbProgressLabel(progress: GlbUploadProgress): string {
  if (progress.total <= 1) {
    return progress.phase === 'syncing' ? 'Compartiendo .GLB...' : 'Cargando .GLB...';
  }
  const verb = progress.phase === 'syncing' ? 'Compartiendo' : 'Cargando';
  return `${verb} ${progress.completed}/${progress.total}...`;
}

export function formatGlbBatchToast(summary: GlbBatchSummary): string {
  if (summary.succeeded === 0) {
    if (summary.invalidCount > 0 && summary.failed === 0) {
      return 'Selecciona uno o más archivos con extensión .glb o .3d';
    }
    return summary.total <= 1
      ? 'No se pudo cargar el archivo .glb/.3d'
      : `No se pudo cargar ninguno de los ${summary.total} archivos .glb/.3d`;
  }

  if (summary.total === 1 && summary.invalidCount === 0 && summary.failed === 0) {
    const label = summary.lastName || 'Skin 3D';
    if (summary.shared === 1) {
      return `Skin guardada y compartida: ${label}`;
    }
    if (summary.quotaHit) {
      return `Skin guardada localmente (límite diario de nube): ${label}`;
    }
    return `Skin guardada localmente: ${label}`;
  }

  const parts: string[] = [];
  if (summary.shared > 0) {
    parts.push(`${summary.shared} ${summary.shared === 1 ? 'compartida' : 'compartidas'}`);
  }
  if (summary.localOnly > 0) {
    parts.push(`${summary.localOnly} ${summary.localOnly === 1 ? 'local' : 'locales'}`);
  }
  if (summary.failed > 0) {
    parts.push(`${summary.failed} con error`);
  }
  if (summary.invalidCount > 0) {
    parts.push(`${summary.invalidCount} ${summary.invalidCount === 1 ? 'omitido' : 'omitidos'}`);
  }

  const countWord = summary.succeeded === 1 ? 'skin guardada' : 'skins guardadas';
  const detail = parts.length > 0 ? ` (${parts.join(', ')})` : '';
  const quotaNote = summary.quotaHit ? ' — límite diario de nube alcanzado' : '';
  return `${summary.succeeded} ${countWord}${detail}${quotaNote}`;
}

/**
 * Processes an arbitrarily large list of items with bounded concurrency so bulk
 * uploads never overwhelm browser memory or network limits.
 */
export async function runBoundedQueue<T>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  if (items.length === 0) return;
  const workerCount = Math.max(1, Math.min(Math.floor(concurrency) || 1, items.length));
  let nextIndex = 0;

  const runWorker = async () => {
    while (true) {
      const idx = nextIndex++;
      if (idx >= items.length) return;
      await worker(items[idx], idx);
    }
  };

  const workers: Promise<void>[] = [];
  for (let i = 0; i < workerCount; i++) {
    workers.push(runWorker());
  }
  await Promise.all(workers);
}
