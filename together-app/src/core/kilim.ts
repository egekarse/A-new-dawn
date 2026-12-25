import { MOTIF_IDS, N, bitmap } from './motifs';
import { int, makeRng, pick } from './rng';
import type { RunMode, Tightness } from './levels';

export type Band = {
  id: string;
  mode: RunMode;
  tight: Tightness;
  /** Local calendar day. */
  day: string;
  ms: number;
  snags: number;
  seed: number;
  motifs: string[];
  /** Race only. */
  score?: [number, number];
};

export const YARN = { m: '#B8321F', i: '#24508F', s: '#E0A12B', w: '#F1E6D0', k: '#2A1D15', g: '#5C6B3C' } as const;
export type Yarn = keyof typeof YARN;

/** ground, motif, second motif, edge */
const SCHEMES: Record<RunMode, [Yarn, Yarn, Yarn, Yarn][]> = {
  match: [['m', 'w', 's', 'k'], ['m', 's', 'w', 'i'], ['m', 'w', 'k', 's']],
  trail: [['i', 'w', 's', 'k'], ['i', 's', 'w', 'm']],
  thread: [['w', 'm', 'i', 'k'], ['w', 'i', 'm', 's']],
  race: [['k', 'm', 'w', 's'], ['i', 'm', 'w', 'k'], ['k', 's', 'w', 'm']],
  daily: [['s', 'm', 'k', 'i'], ['s', 'k', 'm', 'w'], ['g', 'w', 's', 'k']],
};

export const COLS = 47;
export const BAND_ROWS = 15;

/** One woven band, as rows of yarn letters. The same game always weaves the same band. */
export function bandGrid(b: Band): string[] {
  const r = makeRng(b.seed ^ 0x51ed27);
  const [ground, one, two, edge] = pick(r, SCHEMES[b.mode]);
  const g: Yarn[][] = Array.from({ length: BAND_ROWS }, () => Array.from({ length: COLS }, () => ground));
  const own = b.motifs.length ? b.motifs : [pick(r, MOTIF_IDS), pick(r, MOTIF_IDS)];
  const border = int(r, 3);
  for (let c = 0; c < COLS; c++) {
    const e = [c % 2 === 0, Math.floor(c / 2) % 2 === 0, c % 4 !== 0][border];
    for (const row of [0, BAND_ROWS - 1]) g[row][c] = edge;
    for (const row of [1, BAND_ROWS - 2]) g[row][c] = e ? one : edge;
  }
  const cells: [number, number][] = [];
  const count = 5;
  const step = N;
  const left = Math.floor((COLS - (count * step - 0)) / 2);
  for (let i = 0; i < count; i++) {
    // Mirror about the middle, as a weaver would.
    const k = Math.min(i, count - 1 - i);
    const bmp = bitmap(own[k % own.length]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (bmp[y][x] !== '#') continue;
      const row = 3 + y;
      const col = left + i * step + x;
      g[row][col] = k % 2 ? two : one;
      cells.push([row, col]);
    }
  }
  // Every snag slips one stitch.
  for (let s = 0; s < Math.min(b.snags, 14); s++) {
    const [row, col] = pick(r, cells);
    g[row][col] = ground;
    const to = Math.min(COLS - 1, col + 1);
    g[row][to] = g[row][to] === ground ? edge : ground;
  }
  return g.map((row) => row.join(''));
}

/** One path per yarn, with runs joined up so there are no seams along a row. */
export function gridPaths(grid: string[], cell: number, dy = 0): { yarn: Yarn; d: string }[] {
  const by = new Map<Yarn, string>();
  const f = (n: number) => String(Math.round(n * 100) / 100);
  grid.forEach((row, y) => {
    for (let c = 0; c < row.length; c++) {
      const start = c;
      const yarn = row[c] as Yarn;
      while (row[c + 1] === yarn) c++;
      by.set(yarn, `${by.get(yarn) ?? ''}M${f(start * cell)} ${f(dy + y * cell)}h${f((c - start + 1) * cell)}v${f(cell)}h${f(-(c - start + 1) * cell)}z`);
    }
  });
  return [...by].map(([yarn, d]) => ({ yarn, d }));
}

/** The whole kilim as a standalone picture, newest band at the top. */
export function kilimSvg(bands: Band[], cell = 16): { svg: string; width: number; height: number } {
  const margin = cell * 6;
  const fringe = cell * 3;
  const w = COLS * cell + margin * 2;
  const h = bands.length * BAND_ROWS * cell + (margin + fringe) * 2;
  let body = `<rect width="${w}" height="${h}" fill="#EDE3D1"/>`;
  const top = margin + fringe;
  for (let c = 0; c < COLS; c += 1) {
    const x = margin + c * cell + cell * 0.35;
    body += `<rect x="${x}" y="${margin}" width="${cell * 0.3}" height="${fringe}" fill="#C9B995"/><rect x="${x}" y="${h - top}" width="${cell * 0.3}" height="${fringe}" fill="#C9B995"/>`;
  }
  bands.forEach((b, i) => {
    body += `<g transform="translate(${margin} ${top + i * BAND_ROWS * cell})">` +
      gridPaths(bandGrid(b), cell).map((p) => `<path d="${p.d}" fill="${YARN[p.yarn]}" shape-rendering="crispEdges"/>`).join('') + '</g>';
  });
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`, width: w, height: h };
}
