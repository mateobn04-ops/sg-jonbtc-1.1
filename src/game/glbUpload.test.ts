import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanGlbDisplayName,
  formatGlbBatchToast,
  formatGlbProgressLabel,
  isQuotaLimitMessage,
  isSupportedGlbFileName,
  partitionGlbFiles,
  runBoundedQueue,
} from './glbUpload';

test('isSupportedGlbFileName accepts .glb and .3d case-insensitively', () => {
  assert.equal(isSupportedGlbFileName('hero.glb'), true);
  assert.equal(isSupportedGlbFileName('HERO.GLB'), true);
  assert.equal(isSupportedGlbFileName('robot.3d'), true);
  assert.equal(isSupportedGlbFileName('robot.3D '), true);
  assert.equal(isSupportedGlbFileName('model.obj'), false);
  assert.equal(isSupportedGlbFileName('image.png'), false);
  assert.equal(isSupportedGlbFileName(''), false);
});

test('cleanGlbDisplayName normalizes separators and falls back safely', () => {
  assert.equal(cleanGlbDisplayName('my_cool-skin_01.glb'), 'my cool skin 01');
  assert.equal(cleanGlbDisplayName('TestSkin.3D'), 'TestSkin');
  assert.equal(cleanGlbDisplayName('.glb'), 'Skin 3D');
  assert.equal(cleanGlbDisplayName('a'.repeat(80) + '.glb', 40).length, 40);
});

test('partitionGlbFiles imposes no quantity limit on large batches', () => {
  const total = 10_000;
  const files = Array.from({ length: total }, (_, i) => ({
    name: i % 10 === 0 ? `ignored_${i}.txt` : `skin_${i}.glb`,
  }));
  const { valid, invalid } = partitionGlbFiles(files);
  assert.equal(invalid.length, 1_000);
  assert.equal(valid.length, 9_000);
  assert.equal(valid[0].name, 'skin_1.glb');
  assert.equal(valid[valid.length - 1].name, 'skin_9999.glb');
});

test('formatGlbProgressLabel adapts to single vs batch uploads', () => {
  assert.equal(
    formatGlbProgressLabel({
      phase: 'saving',
      total: 1,
      completed: 0,
      currentName: 'hero.glb',
      succeeded: 0,
      failed: 0,
      shared: 0,
      localOnly: 0,
    }),
    'Cargando .GLB...'
  );
  assert.equal(
    formatGlbProgressLabel({
      phase: 'saving',
      total: 25,
      completed: 7,
      currentName: 'skin_7.glb',
      succeeded: 7,
      failed: 0,
      shared: 0,
      localOnly: 0,
    }),
    'Cargando 7/25...'
  );
  assert.equal(
    formatGlbProgressLabel({
      phase: 'syncing',
      total: 25,
      completed: 12,
      currentName: 'skin_12.glb',
      succeeded: 25,
      failed: 0,
      shared: 12,
      localOnly: 0,
    }),
    'Compartiendo 12/25...'
  );
});

test('formatGlbBatchToast reports single, multi, invalid, and quota outcomes', () => {
  assert.equal(
    formatGlbBatchToast({
      total: 1,
      succeeded: 1,
      shared: 1,
      localOnly: 0,
      failed: 0,
      invalidCount: 0,
      lastName: 'JonBTC',
    }),
    'Skin guardada y compartida: JonBTC'
  );
  assert.equal(
    formatGlbBatchToast({
      total: 12,
      succeeded: 10,
      shared: 6,
      localOnly: 4,
      failed: 2,
      invalidCount: 1,
      quotaHit: true,
    }),
    '10 skins guardadas (6 compartidas, 4 locales, 2 con error, 1 omitido) — límite diario de nube alcanzado'
  );
  assert.equal(
    formatGlbBatchToast({
      total: 0,
      succeeded: 0,
      shared: 0,
      localOnly: 0,
      failed: 0,
      invalidCount: 3,
    }),
    'Selecciona uno o más archivos con extensión .glb o .3d'
  );
  assert.equal(isQuotaLimitMessage('Límite diario de base de datos alcanzado.'), true);
  assert.equal(isQuotaLimitMessage('Error de red'), false);
});

test('runBoundedQueue processes all items without exceeding concurrency', async () => {
  const items = Array.from({ length: 15 }, (_, i) => i);
  const visited: number[] = [];
  let active = 0;
  let maxActive = 0;

  await runBoundedQueue(items, 3, async (item) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, 2));
    visited.push(item);
    active -= 1;
  });

  assert.equal(maxActive <= 3, true);
  assert.equal(visited.length, 15);
  assert.deepEqual([...visited].sort((a, b) => a - b), items);
});
