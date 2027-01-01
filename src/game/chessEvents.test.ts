import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterEventsByCategory,
  generateChessSafePath,
  getChessAttackSquares,
  getChessClockState,
  getChessPieceGlyph,
  getEventTags,
  getKnightIslandStepOffset,
  isChessBridgeTileSafe,
  isChessEvent,
  isChessMapId,
} from './chessEvents';
import { EVENTS } from './catalog';

test('EVENTS includes multiple playable chess events with valid maps and rewards', () => {
  const chessEvents = filterEventsByCategory(EVENTS, 'chess');
  assert.equal(chessEvents.length >= 4, true);
  for (const ev of chessEvents) {
    assert.equal(isChessEvent(ev), true);
    assert.equal(ev.themeOverride, 'chess');
    assert.equal(ev.rewardGems > 0, true);
    assert.equal(ev.rewardCrowns > 0, true);
    assert.equal(getChessPieceGlyph(ev).length > 0, true);
    assert.equal(getEventTags(ev)[0].label, 'Ajedrez');
  }
});

test('filterEventsByCategory separates chess and newyear events cleanly', () => {
  const all = filterEventsByCategory(EVENTS, 'all');
  const chess = filterEventsByCategory(EVENTS, 'chess');
  const newyear = filterEventsByCategory(EVENTS, 'newyear');
  assert.equal(all.length, EVENTS.length);
  assert.equal(chess.length + newyear.length, all.length);
  assert.equal(chess.every((e) => e.themeOverride === 'chess'), true);
  assert.equal(newyear.every((e) => e.themeOverride !== 'chess'), true);
});

test('isChessMapId identifies all 3 dedicated chess maps', () => {
  assert.equal(isChessMapId('chess_arena'), true);
  assert.equal(isChessMapId('chess_gambit_tiles'), true);
  assert.equal(isChessMapId('chess_rook_dash'), true);
  assert.equal(isChessMapId('humble'), false);
});

test('generateChessSafePath returns a connected navigable path across all rows', () => {
  const rows = 14;
  const cols = 5;
  const path = generateChessSafePath(rows, cols);
  assert.equal(path.length, rows);
  for (let r = 0; r < rows; r++) {
    assert.equal(path[r] >= 0 && path[r] < cols, true);
    assert.equal(isChessBridgeTileSafe(r, path[r], path), true);
    if (r > 0) {
      assert.equal(Math.abs(path[r] - path[r - 1]) <= 1, true);
      // Either the current col or previous col is safe on the bridge
      assert.equal(isChessBridgeTileSafe(r, path[r - 1], path), true);
    }
  }
});

test('getChessAttackSquares produces authentic rook, bishop, queen, and knight patterns', () => {
  const rook = getChessAttackSquares('rook', 3, 4, 8);
  assert.equal(rook.length, 15); // 8 rank + 7 other file
  assert.equal(rook.every((q) => q.row === 3 || q.col === 4), true);

  const bishop = getChessAttackSquares('bishop', 3, 3, 8);
  assert.equal(bishop.every((q) => Math.abs(q.row - 3) === Math.abs(q.col - 3)), true);
  assert.equal(bishop.some((q) => q.row === 0 && q.col === 0), true);
  assert.equal(bishop.some((q) => q.row === 7 && q.col === 7), true);

  const knight = getChessAttackSquares('knight', 4, 4, 8);
  assert.equal(knight.length, 9); // origin + 8 L-jumps
  for (const q of knight) {
    const dr = Math.abs(q.row - 4);
    const dc = Math.abs(q.col - 4);
    const ok = (dr === 0 && dc === 0) || (dr === 1 && dc === 2) || (dr === 2 && dc === 1);
    assert.equal(ok, true);
  }

  const queen = getChessAttackSquares('queen', 3, 4, 8);
  assert.equal(queen.length > rook.length && queen.length > bishop.length, true);
});

test('getChessClockState alternates white and black turns with warning phase', () => {
  const t0 = getChessClockState(0, 4);
  assert.equal(t0.turn, 'white');
  assert.equal(t0.nextTurn, 'black');
  assert.equal(t0.warning, false);

  const tWarn = getChessClockState(3.2, 4);
  assert.equal(tWarn.turn, 'white');
  assert.equal(tWarn.warning, true);

  const tBlack = getChessClockState(4.1, 4);
  assert.equal(tBlack.turn, 'black');
  assert.equal(tBlack.nextTurn, 'white');
  assert.equal(tBlack.warning, false);
});

test('getKnightIslandStepOffset always returns true L-shaped chess steps', () => {
  for (let i = 0; i < 8; i++) {
    const s = getKnightIslandStepOffset(i);
    const a = Math.abs(s.dx);
    const b = Math.abs(s.dz);
    assert.equal((a === 1 && b === 2) || (a === 2 && b === 1), true);
  }
});
