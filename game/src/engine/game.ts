/**
 * The rules of Tıpatıp, with no UI in sight.
 *
 * 1. A placed piece fuses with every blob it touches.
 * 2. If the new blob has a twin (same shape, any turn or mirror), both leave the board.
 * 3. Each shape does this only once per game. After that it is "used".
 * 4. A pair of SNIP_SIZE cells or more earns a snip, which cuts one cell out of a blob.
 * 5. In endless and daily games every STONE_EVERY-th pair leaves a stone behind. A stone never goes away,
 *    so a game always ends, and few large pairs are worth more than many small ones (see tools/bots.cpp).
 * 6. In the levels of "Layers" some squares hold two sheets. A pair or a cut takes the upper one; the lower one stays,
 *    and what is left may find a twin at once, so one piece can set off several pairs.
 */
import { nextRandom } from './rng';
import { allShapes, normalize, shapeKey, turnPoint, type Pt, type Turn, turnBetween } from './shape';

export type PieceKind = '1' | '2' | 'I' | 'L';
export type Piece = { id: number; kind: PieceKind; rot: number };
export type Mode = 'endless' | 'daily' | 'level';

export const PIECES: Record<PieceKind, readonly Pt[]> = {
  '1': [[0, 0]],
  '2': [[0, 0], [1, 0]],
  I: [[0, 0], [1, 0], [2, 0]],
  L: [[0, 0], [1, 0], [0, 1]],
};
const DEAL: readonly [PieceKind, number][] = [['1', 2], ['2', 2], ['I', 1], ['L', 1.5]];
const DEAL_TOTAL = DEAL.reduce((n, d) => n + d[1], 0);

export const BOARD = 7;
export const TRAY = 3;
export const SNIP_SIZE = 4;
export const MAX_SNIPS = 5;
export const START_SNIPS = 2;
export const DAILY_PIECES = 40;
export const STONE_EVERY = 5;
/** Families shown in the album and paid with a bonus when completed. */
export const FAMILIES: readonly (readonly string[])[] = [1, 2, 3, 4, 5, 6].map(allShapes);
export const ALBUM_TOTAL = FAMILIES.reduce((n, f) => n + f.length, 0);

export const EMPTY = 0;
export const STONE = -1;
/** A square the board does not have. Some levels have a board with a shape of its own. */
export const VOID = -2;

export type Game = {
  mode: Mode;
  w: number;
  h: number;
  /** Blob id per cell, EMPTY, STONE or VOID. */
  cells: number[];
  /** Cells that have a second sheet of paper below the one that shows. */
  under?: number[];
  nextId: number;
  tray: (Piece | null)[];
  /** The pieces have to be placed from left to right. */
  inOrder?: boolean;
  /** Pieces still to be dealt after the tray. null means without end. */
  deck: number | null;
  rng: number;
  used: string[];
  score: number;
  snips: number;
  placed: number;
  /** Shape sizes in the order they were paired, for the share text. */
  log: number[];
};

export type Pair = {
  key: string;
  size: number;
  /** a flies onto b. */
  a: number[];
  b: number[];
  turn: Turn;
  points: number;
  /** Size of the family this pair completed, or 0. */
  family: number;
  bonus: number;
  snip: boolean;
  /** Cell where this pair leaves a stone. */
  stone: number | null;
  /** Cells where a lower sheet stays behind. */
  stay?: number[];
  /** Made by what an earlier pair of the same move left behind. */
  chained?: boolean;
};

export type Outcome = {
  game: Game;
  /** The blob that holds the placed piece, just before any pair leaves. */
  blob: number[];
  /** How many blobs the piece joined. */
  joined: number;
  pairs: Pair[];
};

export const pieceCells = (p: Piece): Pt[] =>
  normalize(PIECES[p.kind].map((c) => turnPoint(c, { rot: (p.rot & 3) as Turn['rot'], flip: false })));

export const points = (g: Game, cells: readonly number[]): Pt[] => cells.map((c): Pt => [c % g.w, Math.floor(c / g.w)]);

export function neighbours(g: Pick<Game, 'w' | 'h'>, c: number): number[] {
  const x = c % g.w;
  const out: number[] = [];
  if (x > 0) out.push(c - 1);
  if (x < g.w - 1) out.push(c + 1);
  if (c >= g.w) out.push(c - g.w);
  if (c < g.w * (g.h - 1)) out.push(c + g.w);
  return out;
}

export function blobsOf(g: Game): Map<number, number[]> {
  const m = new Map<number, number[]>();
  g.cells.forEach((id, i) => {
    if (id <= 0) return;
    const list = m.get(id);
    if (list) list.push(i);
    else m.set(id, [i]);
  });
  return m;
}

/** Board cells a piece would cover with its top-left corner at x, y. null when it does not fit. */
export function fit(g: Game, p: Piece, x: number, y: number): number[] | null {
  const out: number[] = [];
  for (const [dx, dy] of pieceCells(p)) {
    const cx = x + dx;
    const cy = y + dy;
    if (cx < 0 || cy < 0 || cx >= g.w || cy >= g.h) return null;
    const i = cy * g.w + cx;
    if (g.cells[i] !== EMPTY) return null;
    out.push(i);
  }
  return out;
}

/** Whether it is this piece's turn. Only levels in order make a piece wait, and never one that is just like the piece whose turn it is. */
export const isNext = (g: Pick<Game, 'inOrder' | 'tray'>, slot: number) => !g.inOrder || (!!g.tray[slot] && g.tray[slot].kind === g.tray.find(Boolean)?.kind);

export function fitsAnywhere(g: Game, p: Piece): boolean {
  for (let rot = 0; rot < 4; rot++)
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (fit(g, { ...p, rot }, x, y)) return true;
  return false;
}

function flood(g: Game, start: number): number[] {
  const seen = new Set([start]);
  const queue = [start];
  for (let q = queue.pop(); q !== undefined; q = queue.pop())
    for (const n of neighbours(g, q))
      if (g.cells[n]! > 0 && !seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
  return [...seen].sort((a, b) => a - b);
}

/** Pairs still to make until the next stone falls. */
export const untilStone = (g: Pick<Game, 'log'>) => STONE_EVERY - (g.log.length % STONE_EVERY);

/** Where the pair a, b would leave its stone: the tightest cell of b, so that it is in the way as little as possible. */
function stoneSpot(g: Game, a: readonly number[], b: readonly number[]): number | null {
  if (g.mode === 'level' || untilStone(g) > 1) return null;
  const free = (c: number) => neighbours(g, c).filter((n) => g.cells[n] === EMPTY || a.includes(n) || b.includes(n)).length;
  return b.reduce((best, c) => (free(c) < free(best) ? c : best));
}

/** Takes the upper sheet off these cells and gives back the shapes that were below. Changes g. */
function lift(g: Game, cells: readonly number[]): number[][] {
  const stay = new Set(cells.filter((c) => g.under?.includes(c)));
  for (const c of cells) g.cells[c] = EMPTY;
  if (!stay.size) return [];
  g.under = g.under!.filter((c) => !stay.has(c));
  const parts: number[][] = [];
  for (const c of [...stay].sort((a, b) => a - b)) {
    if (g.cells[c]! > 0) continue;
    const id = g.nextId++;
    const part = [c];
    g.cells[c] = id;
    for (let i = 0; i < part.length; i++)
      for (const n of neighbours(g, part[i]!))
        if (stay.has(n) && g.cells[n] === EMPTY) {
          g.cells[n] = id;
          part.push(n);
        }
    parts.push(part.sort((a, b) => a - b));
  }
  return parts;
}

/** Pairs these shapes, and then whatever each pair leaves behind. Changes g. */
function settle(g: Game, parts: number[][]): Pair[] {
  const pairs: Pair[] = [];
  const queue = parts.map((part) => ({ part, chained: false }));
  for (const { part, chained } of queue) {
    if (g.cells[part[0]!]! <= 0) continue; // already left with an earlier pair
    const made = pairUp(g, part);
    if (!made) continue;
    pairs.push(chained ? { ...made.pair, chained } : made.pair);
    for (const p of made.below) queue.push({ part: p, chained: true });
  }
  return pairs;
}

/** Pairs the blob with its twin, if it has one and the shape is unused. Changes g. */
function pairUp(g: Game, blob: number[]): { pair: Pair; below: number[][] } | null {
  const key = shapeKey(points(g, blob));
  if (g.used.includes(key)) return null;
  const own = g.cells[blob[0]!]!;
  for (const [id, other] of blobsOf(g)) {
    if (id === own || other.length !== blob.length) continue;
    const turn = turnBetween(points(g, blob), points(g, other));
    if (!turn) continue;
    const stone = stoneSpot(g, blob, other);
    const below = lift(g, [...blob, ...other]);
    if (stone !== null) g.cells[stone] = STONE;
    g.used.push(key);
    const size = blob.length;
    g.log.push(size);
    const fam = FAMILIES[size - 1];
    const done = g.mode !== 'level' && !!fam && fam.every((k) => g.used.includes(k));
    const snip = g.mode !== 'level' && size >= SNIP_SIZE && g.snips < MAX_SNIPS;
    const bonus = done ? size * size * fam!.length : 0;
    if (snip) g.snips++;
    g.score += size * size + bonus;
    return { pair: { key, size, a: blob, b: other, turn, points: size * size, family: done ? size : 0, bonus, snip, stone, ...(below.length && { stay: below.flat() }) }, below };
  }
  return null;
}

const copy = (g: Game): Game => ({ ...g, cells: g.cells.slice(), tray: g.tray.slice(), used: g.used.slice(), log: g.log.slice(), ...(g.under && { under: g.under.slice() }) });

function deal(g: Game): Piece | null {
  if (g.deck !== null) {
    if (g.deck <= 0) return null;
    g.deck--;
  }
  let [r, s] = nextRandom(g.rng);
  r *= DEAL_TOTAL;
  let kind: PieceKind = '1';
  for (const [k, w] of DEAL) {
    kind = k;
    r -= w;
    if (r < 0) break;
  }
  const [turn, s2] = nextRandom(s);
  g.rng = s2;
  return { id: g.nextId++, kind, rot: Math.floor(turn * 4) };
}

export function place(before: Game, slot: number, cells: readonly number[]): Outcome {
  const g = copy(before);
  const id = g.nextId++;
  const touched = new Set<number>();
  for (const c of cells) for (const n of neighbours(g, c)) if (g.cells[n]! > 0) touched.add(g.cells[n]!);
  for (let i = 0; i < g.cells.length; i++) if (touched.has(g.cells[i]!)) g.cells[i] = id;
  for (const c of cells) g.cells[c] = id;
  g.tray[slot] = g.mode === 'level' ? null : deal(g);
  g.placed++;
  const blob = flood(g, cells[0]!);
  return { game: g, blob, joined: touched.size, pairs: settle(g, [blob]) };
}

export function snip(before: Game, cell: number): Outcome {
  const g = copy(before);
  g.snips--;
  // A second sheet keeps the square as it was, one sheet lower.
  if (g.under?.includes(cell)) {
    g.under = g.under.filter((c) => c !== cell);
    return { game: g, blob: [cell], joined: 0, pairs: [] };
  }
  g.cells[cell] = EMPTY;
  const parts: number[][] = [];
  for (const n of neighbours(g, cell)) {
    if (g.cells[n]! <= 0 || parts.some((p) => p.includes(n))) continue;
    const part = flood(g, n);
    const id = g.nextId++;
    for (const c of part) g.cells[c] = id;
    parts.push(part);
  }
  return { game: g, blob: [cell], joined: 0, pairs: settle(g, parts) };
}

export type Status = 'playing' | 'stuck' | 'over' | 'won';

/** stuck: nothing fits, but a snip can still make room. */
export function status(g: Game): Status {
  const empty = !g.cells.some((c) => c > 0);
  const left = g.tray.filter((p): p is Piece => p !== null);
  if (g.mode === 'level') {
    if (empty && left.length === 0) return 'won';
    if ((g.inOrder ? left.slice(0, 1) : left).some((p) => fitsAnywhere(g, p))) return 'playing';
    return g.snips > 0 && !empty ? 'stuck' : 'over';
  }
  if (left.length === 0) return 'over';
  if (left.some((p) => fitsAnywhere(g, p))) return 'playing';
  // Without paper there is nothing to cut either.
  return g.snips > 0 && !empty ? 'stuck' : 'over';
}

export function newGame(mode: 'endless' | 'daily', seed: number): Game {
  const g: Game = {
    mode,
    w: BOARD,
    h: BOARD,
    cells: Array(BOARD * BOARD).fill(EMPTY),
    nextId: 1,
    tray: [],
    deck: mode === 'daily' ? DAILY_PIECES : null,
    rng: seed | 0,
    used: [],
    score: 0,
    snips: START_SNIPS,
    placed: 0,
    log: [],
  };
  for (let i = 0; i < TRAY; i++) g.tray.push(deal(g));
  return g;
}

/** Endless goes in stages. Each stone ends one, and a lost game can go on from the start of the last one. */
export const stageOf = (g: Pick<Game, 'log'>) => Math.floor(g.log.length / STONE_EVERY) + 1;

/** The game as a stage began, with new pieces and enough cuts to try it another way. */
export function fromStage(g: Game, seed: number): Game {
  const n: Game = { ...copy(g), rng: seed | 0, snips: Math.max(START_SNIPS, g.snips) };
  // Pieces that do not fit would end it right there.
  for (let i = 0; i < 30; i++) {
    n.tray = Array.from({ length: TRAY }, () => deal(n));
    if (status(n) === 'playing') break;
  }
  return n;
}

export type LevelData = {
  /** Rows split by '/': '.' empty, 'o' paper, 'O' two sheets of paper, '#' stone, '_' no square at all. */
  b: string;
  /** Pieces, one letter each. */
  p: string;
  /** 1: the pieces have to be placed in the order they are written. */
  o?: number;
  /** Snips. */
  s?: number;
  /** Shapes that are already used. */
  u?: string[];
  /** One proven solution: piece kind (or 'x' for a snip), then the cells. */
  a: (string | number)[][];
};

export function levelGame(l: LevelData): Game {
  const rows = l.b.split('/');
  const w = rows[0]!.length;
  const g: Game = {
    mode: 'level',
    w,
    h: rows.length,
    cells: [...rows.join('')].map((c) => (c === '#' ? STONE : c === '_' ? VOID : EMPTY)),
    nextId: 1,
    tray: [],
    ...(l.o && { inOrder: true }),
    deck: 0,
    rng: 0,
    used: [...(l.u ?? [])],
    score: 0,
    snips: l.s ?? 0,
    placed: 0,
    log: [],
  };
  const paper = [...rows.join('')].map((c) => c === 'o' || c === 'O');
  const under = [...rows.join('')].flatMap((c, i) => (c === 'O' ? [i] : []));
  if (under.length) g.under = under;
  // Mark all paper first, so flood can see it, then give each blob its own id.
  paper.forEach((o, i) => o && (g.cells[i] = 1));
  const done = new Set<number>();
  paper.forEach((o, i) => {
    if (!o || done.has(i)) return;
    const part = flood(g, i);
    part.forEach((c) => done.add(c));
    const id = ++g.nextId;
    part.forEach((c) => (g.cells[c] = id));
  });
  g.nextId++;
  g.tray = [...l.p].map((k) => ({ id: g.nextId++, kind: k as PieceKind, rot: 0 }));
  return g;
}

/**
 * What a drop would do, shown while the finger is still down.
 * tooLate: the same shape is on the board, but it was used before, so nothing will happen.
 */
export type Preview = { cells: number[]; blob: number[]; twin: number[] | null; key: string; used: boolean; tooLate: boolean; stone: number | null };

export function preview(g: Game, cells: readonly number[]): Preview {
  const g2 = copy(g);
  for (const c of cells) g2.cells[c] = 1 << 20;
  const blob = flood(g2, cells[0]!);
  const key = shapeKey(points(g, blob));
  const used = g.used.includes(key);
  const mine = new Set(blob);
  const same = [...blobsOf(g).values()].find((o) => o.length === blob.length && !mine.has(o[0]!) && shapeKey(points(g, o)) === key) ?? null;
  const twin = used ? null : same;
  return { cells: [...cells], blob, twin, key, used, tooLate: used && same !== null, stone: twin && stoneSpot(g2, blob, twin) };
}
