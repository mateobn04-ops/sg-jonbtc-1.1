import type { EventDef, MapId } from './types';

export type EventCategoryFilter = 'all' | 'chess' | 'newyear';

export type ChessPieceKind = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn';

export const CHESS_MAP_IDS: readonly MapId[] = [
  'chess_arena',
  'chess_gambit_tiles',
  'chess_rook_dash',
];

export const CHESS_PIECE_GLYPH: Record<ChessPieceKind, string> = {
  king: '♔',
  queen: '♕',
  rook: '♖',
  bishop: '♗',
  knight: '♘',
  pawn: '♙',
};

export function isChessMapId(mapId: MapId): boolean {
  return CHESS_MAP_IDS.includes(mapId);
}

export function isChessEvent(ev: Pick<EventDef, 'badgeType' | 'themeOverride' | 'category' | 'mapId'>): boolean {
  return (
    ev.category === 'chess' ||
    ev.badgeType === 'chess' ||
    ev.themeOverride === 'chess' ||
    isChessMapId(ev.mapId)
  );
}

export function filterEventsByCategory(
  events: readonly EventDef[],
  category: EventCategoryFilter
): EventDef[] {
  if (category === 'chess') {
    return events.filter((ev) => isChessEvent(ev));
  }
  if (category === 'newyear') {
    return events.filter((ev) => !isChessEvent(ev));
  }
  return [...events];
}

export function getChessPieceGlyph(ev: Pick<EventDef, 'chessPiece' | 'badgeType'>): string {
  if (ev.chessPiece && CHESS_PIECE_GLYPH[ev.chessPiece]) {
    return CHESS_PIECE_GLYPH[ev.chessPiece];
  }
  if (ev.badgeType === 'chess') return CHESS_PIECE_GLYPH.king;
  if (ev.badgeType === 'newyear') return '🎆';
  if (ev.badgeType === 'sushi') return '🍣';
  return '⚡';
}

export function getEventTags(ev: EventDef): { label: string; color: string }[] {
  if (isChessEvent(ev)) {
    const modeTag =
      ev.mapId === 'chess_gambit_tiles' || ev.mapId === 'chess_rook_dash' || ev.mapId === 'superslide'
        ? { label: 'Carrera', color: 'linear-gradient(90deg,#059669,#10b981)' }
        : { label: 'Supervivencia', color: 'linear-gradient(90deg,#b45309,#f59e0b)' };
    return [
      { label: 'Ajedrez', color: 'linear-gradient(90deg,#111827,#374151)' },
      modeTag,
      { label: 'Especial', color: 'linear-gradient(90deg,#d97706,#eab308)' },
    ];
  }
  return [
    { label: 'Año Nuevo', color: 'linear-gradient(90deg,#7e22ce,#ec4899)' },
    { label: 'Especial', color: 'linear-gradient(90deg,#38bdf8,#2563eb)' },
  ];
}

/**
 * Generates a deterministic connected safe column path for the falling chessboard
 * bridge (`chess_gambit_tiles`). Every adjacent row differs by at most 1 column so
 * players can always reach the finish gate cleanly.
 */
export function generateChessSafePath(rows: number, cols: number): number[] {
  const safeRows = Math.max(1, Math.floor(rows));
  const safeCols = Math.max(1, Math.floor(cols));
  const basePattern = [2, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 2, 1, 2];
  const path: number[] = [];
  let prev = Math.min(safeCols - 1, Math.floor(safeCols / 2));

  for (let r = 0; r < safeRows; r++) {
    const desired = Math.max(0, Math.min(safeCols - 1, basePattern[r % basePattern.length]));
    const step = desired > prev ? 1 : desired < prev ? -1 : 0;
    const next = r === 0 ? desired : Math.max(0, Math.min(safeCols - 1, prev + step));
    path.push(next);
    prev = next;
  }
  return path;
}

export function isChessBridgeTileSafe(row: number, col: number, safePath: readonly number[]): boolean {
  if (row < 0 || row >= safePath.length) return false;
  if (col === safePath[row]) return true;
  if (row > 0 && col === safePath[row - 1]) return true;
  if ((col + row) % 4 === 0) return true;
  return false;
}

export interface GridCoord {
  row: number;
  col: number;
}

/**
 * Computes exact chess attack squares for a piece at (row, col) on a boardSize x boardSize board.
 * Used by `chess_arena` ("Jaque Mate Arena") so living 3D chess pieces telegraph & capture
 * genuine ranks, files, diagonals, and L-jumps.
 */
export function getChessAttackSquares(
  piece: ChessPieceKind,
  row: number,
  col: number,
  boardSize = 8
): GridCoord[] {
  const out: GridCoord[] = [];
  const seen = new Set<string>();
  const push = (r: number, c: number) => {
    if (r < 0 || r >= boardSize || c < 0 || c >= boardSize) return;
    const key = `${r},${c}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ row: r, col: c });
  };

  push(row, col);

  if (piece === 'rook' || piece === 'queen') {
    for (let i = 0; i < boardSize; i++) {
      push(row, i);
      push(i, col);
    }
  }
  if (piece === 'bishop' || piece === 'queen') {
    for (let d = -boardSize; d <= boardSize; d++) {
      push(row + d, col + d);
      push(row + d, col - d);
    }
  }
  if (piece === 'knight') {
    const jumps = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of jumps) {
      push(row + dr, col + dc);
    }
  }
  if (piece === 'king') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        push(row + dr, col + dc);
      }
    }
  }
  if (piece === 'pawn') {
    push(row - 1, col - 1);
    push(row - 1, col + 1);
    push(row + 1, col - 1);
    push(row + 1, col + 1);
  }
  return out;
}

export interface ChessClockState {
  turn: 'white' | 'black';
  nextTurn: 'white' | 'black';
  phase: number; // 0..1 inside the current turn
  warning: boolean; // true right before the clock flips
}

/**
 * Deterministic chess-clock state machine driving `chess_rook_dash` ("Reloj de Ajedrez").
 * White squares are solid on 'white' turns, black squares are solid on 'black' turns.
 */
export function getChessClockState(elapsedSec: number, turnDurationSec = 4.2): ChessClockState {
  const safeDur = Math.max(1.2, turnDurationSec);
  const t = Math.max(0, elapsedSec);
  const idx = Math.floor(t / safeDur);
  const phase = (t % safeDur) / safeDur;
  const turn: 'white' | 'black' = idx % 2 === 0 ? 'white' : 'black';
  const nextTurn: 'white' | 'black' = turn === 'white' ? 'black' : 'white';
  return {
    turn,
    nextTurn,
    phase,
    warning: phase >= 0.72,
  };
}

/**
 * True alternating chess knight lateral offsets for the jumping L-islands in `chess_gambit_tiles`.
 */
export function getKnightIslandStepOffset(index: number): { dx: number; dz: number } {
  const pattern = [
    { dx: 1, dz: -2 },
    { dx: -2, dz: -1 },
    { dx: 2, dz: -1 },
    { dx: -1, dz: -2 },
  ];
  return pattern[Math.abs(Math.floor(index)) % pattern.length];
}

