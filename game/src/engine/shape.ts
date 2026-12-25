/** Geometry of polyominoes: symmetry, canonical keys and the turn that lays one twin onto the other. */
export type Pt = readonly [x: number, y: number];

/** One of the 8 symmetries of the square: mirror left-right first (if flip), then turn clockwise. */
export type Turn = { rot: 0 | 1 | 2 | 3; flip: boolean };

/** Ordered so that the least surprising movement is tried first. */
export const TURNS: readonly Turn[] = [
  { rot: 0, flip: false },
  { rot: 1, flip: false },
  { rot: 3, flip: false },
  { rot: 2, flip: false },
  { rot: 0, flip: true },
  { rot: 2, flip: true },
  { rot: 1, flip: true },
  { rot: 3, flip: true },
];

export function turnPoint([x, y]: Pt, t: Turn): Pt {
  if (t.flip) x = -x;
  for (let i = 0; i < t.rot; i++) [x, y] = [-y, x];
  return [x, y];
}

/** Moves the points so the bounding box starts at 0,0, and sorts them by row. */
export function normalize(pts: readonly Pt[]): Pt[] {
  let mx = Infinity;
  let my = Infinity;
  for (const [x, y] of pts) {
    if (x < mx) mx = x;
    if (y < my) my = y;
  }
  return pts.map(([x, y]): Pt => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}

export const turned = (pts: readonly Pt[], t: Turn): Pt[] => normalize(pts.map((p) => turnPoint(p, t)));

const packed = (pts: readonly Pt[]) => pts.map(([x, y]) => `${x}${y}`).join('');

/** Bits on an 8-wide grid, so a shape is one hex number. Shapes never exceed 8x8. */
function bits(pts: readonly Pt[]): bigint {
  let b = 0n;
  for (const [x, y] of pts) b |= 1n << BigInt(y * 8 + x);
  return b;
}

const keys = new Map<string, string>();

/** The same key for every turned or mirrored copy of a shape. The level generator uses the same rule. */
export function shapeKey(pts: readonly Pt[]): string {
  const n = normalize(pts);
  const id = packed(n);
  let key = keys.get(id);
  if (key === undefined) {
    let best: bigint | null = null;
    for (const t of TURNS) {
      const b = bits(turned(n, t));
      if (best === null || b < best) best = b;
    }
    key = best!.toString(16);
    keys.set(id, key);
  }
  return key;
}

export function keyToPoints(key: string): Pt[] {
  let b = BigInt(`0x${key}`);
  const out: Pt[] = [];
  for (let i = 0; b > 0n; i++, b >>= 1n) if (b & 1n) out.push([i % 8, i >> 3]);
  return out;
}

/** A shape standing upright, and its mirror image. */
export function twins(key: string): [Pt[], Pt[]] {
  const p = keyToPoints(key);
  const tall = Math.max(...p.map((q) => q[1])) >= Math.max(...p.map((q) => q[0])) ? normalize(p) : normalize(p.map(([x, y]): Pt => [y, x]));
  return [tall, normalize(tall.map(([x, y]): Pt => [-x, y]))];
}

export const keySize = (key: string) => keyToPoints(key).length;

/** The simplest movement that lays `from` exactly on `to`, or null when they are not twins. */
export function turnBetween(from: readonly Pt[], to: readonly Pt[]): Turn | null {
  const goal = packed(normalize(to));
  for (const t of TURNS) if (packed(turned(from, t)) === goal) return t;
  return null;
}

/** Every shape of n cells, mirror images counted once: 1, 1, 2, 5, 12, 35, ... */
export function allShapes(n: number): string[] {
  let level = new Set([shapeKey([[0, 0]])]);
  for (let i = 1; i < n; i++) {
    const next = new Set<string>();
    for (const k of level) {
      const pts = keyToPoints(k);
      const has = new Set(pts.map(([x, y]) => `${x},${y}`));
      for (const [x, y] of pts)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
          if (!has.has(`${x + dx},${y + dy}`)) next.add(shapeKey([...pts, [x + dx, y + dy]]));
    }
    level = next;
  }
  // Compact shapes first, long thin ones last, which reads well in the album.
  const spread = (k: string) => {
    const p = keyToPoints(k);
    const w = Math.max(...p.map((q) => q[0])) + 1;
    const h = Math.max(...p.map((q) => q[1])) + 1;
    return Math.max(w, h) * 10 + Math.min(w, h);
  };
  return [...level].sort((a, b) => spread(a) - spread(b) || a.length - b.length || (a < b ? -1 : 1));
}
