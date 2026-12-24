import { Bitmap, N } from './motifs';

/**
 * The one idea the app rests on.
 *
 * A picture stretched away from you looks right only when you lean down low.
 * Red sits at the bottom edge, so red's pictures are stretched up the screen.
 * Blue sits at the right edge, so blue's pictures are stretched across it.
 * Both lie on the same tile. From above they are a kilim.
 */
export type Rect = { x: number; y: number; w: number; h: number };
export type TileArt = { red: string; blue: string; both: string };

export type WeaveOptions = {
  /** How many times longer a picture is than it looks from its own seat. */
  stretch: number;
  /** 0 to 1: how much of the tile each side's repeats may cover. */
  cover: number;
};

/** Seen width divided by seen height that we aim for. */
const LOOK = 1.2;

function runs(b: Bitmap): Rect[] {
  const out: Rect[] = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (b[r][c] !== '#') continue;
      const start = c;
      while (c + 1 < N && b[r][c + 1] === '#') c++;
      out.push({ x: start / N, y: r / N, w: (c - start + 1) / N, h: 1 / N });
    }
  }
  return out;
}

/** Repeats of one side's picture. `across` is the tile's size along that person's shoulders, `away` its depth. */
export function layoutSide(across: number, away: number, o: WeaveOptions) {
  const natural = (across * o.stretch) / (away * LOOK);
  const copies = Math.max(1, Math.floor(natural * o.cover + 0.25));
  const each = Math.min(across / copies, (away / o.stretch) * LOOK * 1.12);
  const gap = copies > 1 ? each * 0.09 : 0;
  return { copies, each, gap, start: (across - each * copies) / 2 };
}

export function sideRects(b: Bitmap | null, side: 'red' | 'blue', w: number, h: number, o: WeaveOptions): Rect[] {
  if (!b) return [];
  const across = side === 'red' ? w : h;
  const away = side === 'red' ? h : w;
  const { copies, each, gap, start } = layoutSide(across, away, o);
  const out: Rect[] = [];
  const cells = runs(b);
  for (let i = 0; i < copies; i++) {
    const s = start + i * each + gap / 2;
    const size = each - gap;
    for (const u of cells) {
      if (side === 'red') out.push({ x: s + u.x * size, y: u.y * h, w: u.w * size, h: u.h * h });
      // Blue looks from the right: their left is the bottom of the screen, and "far" is its left edge.
      else out.push({ x: u.y * w, y: h - (s + (u.x + u.w) * size), w: u.h * w, h: u.w * size });
    }
  }
  return out;
}

const f = (n: number) => String(Math.round(n * 100) / 100);
export const toPath = (rects: Rect[], dx = 0, dy = 0) =>
  rects.map((r) => `M${f(r.x + dx)} ${f(r.y + dy)}h${f(r.w)}v${f(r.h)}h${f(-r.w)}z`).join('');

export function overlap(a: Rect[], b: Rect[]): Rect[] {
  const out: Rect[] = [];
  for (const p of a) {
    for (const q of b) {
      const x = Math.max(p.x, q.x);
      const y = Math.max(p.y, q.y);
      const w = Math.min(p.x + p.w, q.x + q.w) - x;
      const h = Math.min(p.y + p.h, q.y + q.h) - y;
      if (w > 0.01 && h > 0.01) out.push({ x, y, w, h });
    }
  }
  return out;
}

export function weaveTile(red: Bitmap | null, blue: Bitmap | null, w: number, h: number, o: WeaveOptions, pad = 0): TileArt {
  const iw = w - pad * 2;
  const ih = h - pad * 2;
  const a = sideRects(red, 'red', iw, ih, o);
  const b = sideRects(blue, 'blue', iw, ih, o);
  return { red: toPath(a, pad, pad), blue: toPath(b, pad, pad), both: toPath(overlap(a, b), pad, pad) };
}

/** The same drawing with no stretch, for showing to everyone from above. */
export const plainPath = (b: Bitmap, size: number) =>
  toPath(runs(b).map((r) => ({ x: r.x * size, y: r.y * size, w: r.w * size, h: r.h * size })));

/** Columns and rows for n tiles that keep each tile close to a comfortable shape. */
export function gridFor(n: number, w: number, h: number): { cols: number; rows: number } {
  let best = { cols: 1, rows: n };
  let score = Infinity;
  for (let cols = 1; cols <= n; cols++) {
    if (n % cols) continue;
    const rows = n / cols;
    const ratio = w / cols / (h / rows);
    const s = Math.abs(Math.log(ratio / 0.8));
    if (s < score - 1e-9) {
      score = s;
      best = { cols, rows };
    }
  }
  return best;
}
