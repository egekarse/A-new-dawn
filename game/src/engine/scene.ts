/** Small moments of a game for the home screen: a board, a piece, and the one place where it makes a pair. */
import { allShapes, keyToPoints, shapeKey, turned, TURNS, type Pt } from './shape';
import { EMPTY, neighbours, place, points, type Game, type Outcome } from './game';
import { nextRandom } from './rng';

export type Scene = { before: Game; /** The cells where the piece comes down. */ piece: number[]; after: Outcome };

const SIDE = 5;
export const EMPTY_BOARD: Game = { mode: 'level', w: SIDE, h: SIDE, cells: Array<number>(SIDE * SIDE).fill(EMPTY), nextId: 1, tray: [], deck: 0, rng: 0, used: [], score: 0, snips: 0, placed: 0, log: [] };
/** How many squares the twins have. Every size has its own colour. */
const SIZES = [3, 4, 4, 5, 5, 6];

const isOne = (g: Game, cells: readonly number[]) => {
  const seen = [cells[0]!];
  for (let i = 0; i < seen.length; i++) for (const n of neighbours(g, seen[i]!)) if (cells.includes(n) && !seen.includes(n)) seen.push(n);
  return seen.length === cells.length;
};

/** The same seed gives the same scene. */
export function sceneOf(seed: number): Scene {
  let state = seed;
  const below = (n: number) => {
    const [r, next] = nextRandom(state);
    state = next;
    return Math.floor(r * n);
  };
  const oneOf = <T>(list: readonly T[]) => list[below(list.length)]!;
  for (;;) {
    const g: Game = { ...EMPTY_BOARD, cells: EMPTY_BOARD.cells.slice() };
    /** Lays a shape down where it touches nothing. */
    const lay = (key: string): number[] | null => {
      const shape = turned(keyToPoints(key), oneOf(TURNS));
      const spots: number[][] = [];
      for (let y = 0; y < SIDE; y++)
        for (let x = 0; x < SIDE; x++) {
          if (shape.some(([a, b]: Pt) => x + a >= SIDE || y + b >= SIDE)) continue;
          const cells = shape.map(([a, b]) => (y + b) * SIDE + x + a);
          if (cells.every((c) => g.cells[c] === EMPTY && neighbours(g, c).every((n) => g.cells[n] === EMPTY))) spots.push(cells);
        }
      if (!spots.length) return null;
      const cells = oneOf(spots);
      const id = g.nextId++;
      for (const c of cells) g.cells[c] = id;
      return cells;
    };
    const size = oneOf(SIZES);
    const twin = oneOf(allShapes(size));
    if (!lay(twin)) continue;
    const made = lay(twin);
    if (!made) continue;
    // A piece of one to three squares is still missing.
    const bits = made.flatMap((a) => [[a], ...made.filter((b) => b > a).flatMap((b) => [[a, b], ...made.filter((c) => c > b).map((c) => [a, b, c])])]);
    const fits = bits.filter((p) => p.length < size && isOne(g, p) && isOne(g, made.filter((c) => !p.includes(c))));
    if (!fits.length) continue;
    // Large pieces show better how two shapes become one.
    const most = Math.max(...fits.map((p) => p.length));
    const piece = oneOf(fits.filter((p) => p.length >= Math.min(2, most)));
    lay(oneOf(allShapes(1 + below(3))));
    for (const c of piece) g.cells[c] = EMPTY;
    // Nothing on the board may be a pair already.
    const keys = [...new Set(g.cells.filter((c) => c > 0))].map((id) => shapeKey(points(g, g.cells.flatMap((c, i) => (c === id ? [i] : [])))));
    if (new Set(keys).size < keys.length) continue;
    const after = place(g, 0, piece);
    if (after.pairs.length === 1) return { before: g, piece, after };
  }
}
