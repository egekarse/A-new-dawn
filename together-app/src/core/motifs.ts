import { makeRng } from './rng';

/** A motif is a 9 × 9 stepped drawing, the way a kilim is counted. */
export type Bitmap = readonly string[];
export const N = 9;

/** Full drawing from its top half and middle row, mirrored downwards. */
const m = (top: string[]): Bitmap => [...top, ...top.slice(0, 4).reverse()];
/** Full drawing from its top half and middle row, turned half a circle. */
const t = (top: string[]): Bitmap => [
  ...top,
  ...top.slice(0, 4).reverse().map((row) => [...row].reverse().join('')),
];

export type MotifId = string;

/** Motifs after traditional Anatolian ones. Names and meanings are in i18n. */
export const TRADITIONAL: Record<MotifId, Bitmap> = {
  yildiz: m(['....#....', '.#.###.#.', '..#####..', '.###.###.', '###...###']),
  goz: m(['....#....', '...###...', '..##.##..', '.##...##.', '##..#..##']),
  kocboynuzu: m(['###...###', '#.#...#.#', '#..#.#..#', '...###...', '....#....']),
  elibelinde: ['....#....', '...###...', '....#....', '#########', '#..###..#', '###.#.###', '...###...', '..#####..', '.#######.'],
  hayatagaci: ['....#....', '..#.#.#..', '...###...', '#...#...#', '.#..#..#.', '..#####..', '....#....', '....#....', '.#######.'],
  pitrak: m(['#...#...#', '.#.###.#.', '..#...#..', '.#.....#.', '##..#..##']),
  muska: ['....#....', '...###...', '...#.#...', '..##.##..', '..#...#..', '.##.#.##.', '.#.###.#.', '##.....##', '#########'],
  bukagi: m(['###...###', '#.#...#.#', '#.#...#.#', '#.#####.#', '#.......#']),
  akrep: m(['#.#...#.#', '#.#...#.#', '###...###', '..#####..', '...###...']),
  suyolu: t(['#######..', '#........', '#.#####..', '#.#...#..', '#.#.#.#.#']),
  tarak: m(['#.#.#.#.#', '#.#.#.#.#', '#########', '....#....', '....#....']),
  sandikli: m(['#########', '#.......#', '#.##.##.#', '#.#...#.#', '#...#...#']),
  kupe: ['...###...', '...#.#...', '....#....', '.#######.', '.#.....#.', '.#.###.#.', '.#######.', '.#..#..#.', '.#..#..#.'],
  kurtizi: m(['##.....##', '##.#.#.##', '...#.#...', '.#######.', '....#....']),
  bereket: m(['..#...#..', '.###.###.', '##.###.##', '#...#...#', '#.#.#.#.#']),
  kus: ['##.....##', '###...###', '.###.###.', '..#####..', '...###...', '...###...', '..#.#.#..', '.#..#..#.', '....#....'],
};

/** Motifs with no name yet. The players give them one. */
export const NAMELESS: Record<MotifId, Bitmap> = {
  n1: m(['#########', '.#.....#.', '..#...#..', '...#.#...', '....#....']),
  n2: m(['....#....', '....#....', '..#####..', '..#...#..', '###...###']),
  n3: m(['###...###', '###...###', '##.....##', '....#....', '...###...']),
  n4: t(['####.....', '#..#.....', '#..####..', '#.....#..', '###.#.###']),
  n5: m(['.#######.', '#.......#', '#..###..#', '#..#.#..#', '#..#.#..#']),
  n6: m(['#..###..#', '#...#...#', '##.....##', '.##...##.', '..#####..']),
  n7: ['#########', '#########', '...###...', '..#...#..', '.#.....#.', '#...#...#', '#..###..#', '#...#...#', '#.......#'],
  n8: ['....#....', '...#.#...', '..#...#..', '.#.....#.', '#########', '..#...#..', '..#.#.#..', '..#.#.#..', '..#####..'],
  n9: m(['##..#..##', '##..#..##', '....#....', '....#....', '#########']),
  n10: ['.##...##.', '####.####', '#.#####.#', '#..###..#', '#...#...#', '.#.....#.', '..#...#..', '...#.#...', '....#....'],
  n11: t(['##.......', '###......', '.###.....', '..###..##', '...###.##'].map((r, i) => (i === 4 ? '...###...' : r))),
  n12: m(['...###...', '..#...#..', '..#...#..', '####.####', '#..#.#..#']),
  n13: ['#.......#', '##.....##', '#.#...#.#', '#..###..#', '#.......#', '#.#...#.#', '#...#...#', '.#.###.#.', '..#####..'],
  n14: m(['#.#####.#', '#...#...#', '###.#.###', '....#....', '.#######.']),
  n15: ['....#....', '....#....', '...###...', '...###...', '..##.##..', '..##.##..', '.###.###.', '###...###', '##.....##'],
  n16: m(['.##...##.', '#..#.#..#', '#..#.#..#', '.##...##.', '....#....']),
};

export const MOTIFS: Record<MotifId, Bitmap> = { ...TRADITIONAL, ...NAMELESS };
export const TRADITIONAL_IDS = Object.keys(TRADITIONAL);
export const NAMELESS_IDS = Object.keys(NAMELESS);
export const MOTIF_IDS = Object.keys(MOTIFS);

export const DIGITS: Record<number, Bitmap> = {
  1: ['...##....', '..###....', '.####....', '...##....', '...##....', '...##....', '...##....', '...##....', '.######..'],
  2: ['.######..', '########.', '##....##.', '......##.', '....###..', '..###....', '.##......', '########.', '########.'],
  3: ['#######..', '########.', '......##.', '..#####..', '..#####..', '......##.', '......##.', '########.', '#######..'],
  4: ['##...##..', '##...##..', '##...##..', '##...##..', '########.', '########.', '.....##..', '.....##..', '.....##..'],
  5: ['########.', '########.', '##.......', '#######..', '########.', '......##.', '......##.', '########.', '#######..'],
  6: ['..#####..', '.######..', '##.......', '#######..', '########.', '##....##.', '##....##.', '########.', '.######..'],
  7: ['########.', '########.', '......##.', '.....##..', '....##...', '...##....', '..##.....', '..##.....', '..##.....'],
  8: ['.######..', '########.', '##....##.', '.######..', '.######..', '##....##.', '##....##.', '########.', '.######..'],
  9: ['.######..', '########.', '##....##.', '##....##.', '########.', '.#######.', '......##.', '.######..', '.#####...'],
};

/** Slim figures, so that two fit side by side in one picture. */
const SLIM = [
  '.##.#..##..##..##..##..##..##..#.##.', '..#..##...#...#...#...#...#...#..###', '.##.#..#...#...#..#..#..#...#...####',
  '###....#...#...#.##....#...#...####.', '#..##..##..##..#####...#...#...#...#', '#####...#...#...###....#...#...####.',
  '.##.#...#...#...###.#..##..##..#.##.', '####...#...#..#...#..#...#...#...#..', '.##.#..##..##..#.##.#..##..##..#.##.',
  '.##.#..##..##..#.###...#...#...#.##.',
].map((d) => Array.from({ length: N }, (_, r) => d.slice(r * 4, r * 4 + 4)));
const pair = (n: number): Bitmap => SLIM[Math.floor(n / 10)].map((row, r) => `${row}.${SLIM[n % 10][r]}`);

/** The knot to avoid in Thread, and the ring used to check how low to lean. */
export const KNOT: Bitmap = m(['##.....##', '###...###', '.###.###.', '..#####..', '...###...']);
export const OPEN: Bitmap = m(['..#####..', '.#.....#.', '#.......#', '#.......#', '#.......#']);

const rot = (b: Bitmap): Bitmap =>
  b.map((_, r) => b.map((__, c) => b[N - 1 - c][r]).join(''));

/** Every bitmap by key: a motif id, "id~" for a quarter turn, "d5" or "d47" for a number, "x<seed>" for a made-up one. */
const cache = new Map<string, Bitmap>();
export function bitmap(key: string): Bitmap {
  const hit = cache.get(key);
  if (hit) return hit;
  let b: Bitmap;
  if (key === 'knot') b = KNOT;
  else if (key === 'open') b = OPEN;
  else if (/^d\d$/.test(key)) b = DIGITS[Number(key[1])];
  else if (/^d\d\d$/.test(key)) b = pair(Number(key.slice(1)));
  else if (key.endsWith('~')) b = rot(bitmap(key.slice(0, -1)));
  else if (key.startsWith('x')) b = invent(Number(key.slice(1)));
  else b = MOTIFS[key];
  if (!b) throw new Error(`Unknown motif ${key}`);
  cache.set(key, b);
  return b;
}

export const difference = (a: Bitmap, b: Bitmap) => {
  let n = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (a[r][c] !== b[r][c]) n++;
  return n;
};
export const fill = (b: Bitmap) => b.join('').split('#').length - 1;
/** A quarter turn is only useful as a different motif when it looks different. */
export const turnable = (id: string) => difference(bitmap(id), rot(bitmap(id))) >= 24;

/** Invent a four-way mirrored motif from a seed, joined up and neither too empty nor too full. */
export function invent(seed: number): Bitmap {
  for (let tryNo = 0; ; tryNo++) {
    const r = makeRng(seed * 7919 + tryNo);
    const q = Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => false));
    // Half of them grow out from the middle, half from anywhere.
    let y = seed % 2 ? 4 : Math.floor(r() * 5);
    let x = seed % 2 ? 4 : Math.floor(r() * 5);
    const steps = 9 + Math.floor(r() * 7);
    for (let i = 0; i < steps; i++) {
      q[y][x] = true;
      if (r() < 0.5) y = Math.max(0, Math.min(4, y + (r() < 0.5 ? -1 : 1)));
      else x = Math.max(0, Math.min(4, x + (r() < 0.5 ? -1 : 1)));
    }
    const at = (v: number) => (v < 5 ? v : 8 - v);
    const b = Array.from({ length: N }, (_, row) =>
      Array.from({ length: N }, (_, col) => (q[at(row)][at(col)] ? '#' : '.')).join(''));
    const f = fill(b);
    const touchesEdge = b[0].includes('#') && b.some((row) => row[0] === '#');
    if (f >= 26 && f <= 50 && touchesEdge) return b;
  }
}
