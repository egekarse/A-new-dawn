/**
 * The pictures of the packs, in a box of 100, as plain paths. They are made the way the mark of the game is: a thing cut from
 * paper in two equal halves, one red and one blue. Also drawn by tools/pack-icons.mjs, for the stores.
 */
import type { ProductId } from '../shop/rules';
import { outline } from './outline';
import { edgeOf, type Theme } from './theme';

export type Stroke = { d: string; fill: string; transform?: string; stroke?: string; strokeWidth?: number; strokeDasharray?: string };
type Cell = readonly [number, number];

// Left halves. The right one is the same in a mirror.
const HALF_HEART = 'M48.9 24.6Q48.9 17 42.8 11.9A23.2 23.2 0 0 0 13.8 47.8L42.9 76.9Q48.9 82.9 48.9 74.4Z';
const HALF_BULB = 'M48.9 10Q48.9 5 43.9 5.6A31.5 31.5 0 0 0 27.8 58.9Q34.8 66.2 34.8 69Q34.8 73.4 39.2 73.4H46.5Q48.9 73.4 48.9 71Z';
const HALF_CAP = 'M48.9 78A1.6 1.6 0 0 0 47.3 76.4H38.7A4.2 4.2 0 0 0 38.7 84.8H47.3A1.6 1.6 0 0 0 48.9 83.2ZM48.9 89A1.6 1.6 0 0 0 47.3 87.4H43.6A3.5 3.5 0 0 0 43.6 94.4H47.3A1.6 1.6 0 0 0 48.9 92.8Z';
const HALF_POCKET = 'M48.9 86.2A4.5 4.5 0 0 1 42.7 90.4L18.5 80.3A9 9 0 0 1 13 72V49A5 5 0 0 1 18 44H46.7A2.2 2.2 0 0 1 48.9 46.2Z';
const HALF_SEAM = 'M44.5 58H19.5M19.5 64.5V73.3L43.5 83.4';
// Whole ones, for things too small to show a cut.
const HEART = 'M50 19.2A23.2 23.2 0 0 0 13.8 47.8L44 78Q50 83.8 56 78L86.2 47.8A23.2 23.2 0 0 0 50 19.2Z';
const BULB = 'M50 5A31.5 31.5 0 0 0 27.8 58.9Q34.8 66.2 34.8 69Q34.8 73.4 39.2 73.4H60.8Q65.2 73.4 65.2 69Q65.2 66.2 72.2 58.9A31.5 31.5 0 0 0 50 5ZM39 76.4A4.2 4.2 0 0 0 39 84.8H61A4.2 4.2 0 0 0 61 76.4ZM43.9 87.4A3.5 3.5 0 0 0 43.9 94.4H56.1A3.5 3.5 0 0 0 56.1 87.4Z';
const SCREEN = 'M7 29A10 10 0 0 1 17 19H83A10 10 0 0 1 93 29V67A10 10 0 0 1 83 77H17A10 10 0 0 1 7 67Z';
const PLAY = 'M29 32.4A5 5 0 0 1 36.4 28L68.8 43.6A5 5 0 0 1 68.8 52.6L36.4 68.2A5 5 0 0 1 29 63.7Z';
const LOOP = 'M50 48C43 38.7 36 34 29 34A14 14 0 0 0 29 62C36 62 43 57.3 50 48C57 38.7 64 34 71 34A14 14 0 0 1 71 62C64 62 57 57.3 50 48Z';
const STAR = 'M50 38L53.6 46.4L62 50L53.6 53.6L50 62L46.4 53.6L38 50L46.4 46.4Z';

const MIRROR = 'translate(100 0) scale(-1 1)';
/** How thick the paper is, the same for every size. */
const DEEP = 3.4;

const paper = (d: string, color: string, at = ''): Stroke[] => [
  { d, fill: edgeOf(color), transform: `translate(0 ${DEEP}) ${at}` },
  { d, fill: color, transform: at },
];
const halves = (d: string, left: string, right: string) => [...paper(d, left), ...paper(d, right, MIRROR)];
const piece = (cells: readonly Cell[], u: number, x: number, y: number, color: string) => paper(outline(cells, u, u * 0.045, u * 0.27, u * 0.13), color, `translate(${x} ${y})`);
const star = (color: string, x = 50, y = 50, k = 1): Stroke => ({ d: STAR, fill: color, stroke: color, strokeWidth: 4.5, transform: `translate(${x} ${y}) scale(${k}) translate(-50 -50)` });
/** Puts the middle of a drawing at a place, smaller and turned. */
const at = (x: number, y: number, k: number, turn = 0) => `translate(${x} ${y}) rotate(${turn}) scale(${k}) translate(-50 -50)`;

export function packArt(id: ProductId, t: Theme): Stroke[] {
  const [yellow, red, , blue, green, purple] = t.paper as readonly [string, string, string, string, string, string, ...string[]];
  const cream = t.onPaper;
  /** A heart or a bulb among others, with a little air around it. */
  const token = (d: string, color: string, x: number, y: number, k: number, turn: number): Stroke[] => [
    { d, fill: t.bg, stroke: t.bg, strokeWidth: 7 / k, transform: `translate(0 ${DEEP / 2}) ${at(x, y, k, turn)}` },
    ...paper(d, color, at(x, y, k, turn)),
  ];
  const slash = (d: string, color: string, w: number): Stroke => ({ d, fill: 'none', stroke: color, strokeWidth: w });
  switch (id) {
    // Two pieces, exactly alike, and the spark between them.
    case 'starter':
      return [...piece([[0, 0], [1, 0], [0, 1]], 27, 9.5, 7.8, red), ...piece([[2, 2], [1, 2], [2, 1]], 27, 9.5, 7.8, blue), star(yellow, 50, 49.6, 0.86)];
    case 'small_pack':
      return [
        ...token(BULB, yellow, 31.5, 31, 0.56, -12),
        ...token(HEART, red, 69, 29, 0.52, 12),
        ...halves(HALF_POCKET, red, blue),
        ...[undefined, MIRROR].map((side) => ({ ...slash(HALF_SEAM, cream, 2.8), strokeDasharray: '5 5.4', transform: side })),
      ];
    // The two pieces of the first match, now with their arms full.
    case 'big_pack':
      return [
        ...token(BULB, yellow, 24, 32, 0.46, -18),
        ...token(BULB, yellow, 76, 32, 0.46, 18),
        ...token(HEART, red, 50, 20.5, 0.45, 0),
        ...token(HEART, red, 37.5, 53, 0.45, -8),
        ...token(BULB, yellow, 63, 55, 0.5, 8),
        ...piece([[0, 0], [0, 1], [1, 1]], 23, 4, 47, blue),
        ...piece([[3, 0], [3, 1], [2, 1]], 23, 4, 47, red),
      ];
    // Four equal pieces close to a full square: lives, hints, hours without losing lives, no ads.
    case 'ultimate':
      return [
        ...piece([[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], 17.8, 5.5, 3.8, red),
        ...piece([[3, 0], [4, 0], [3, 1], [4, 1], [3, 2], [4, 2]], 17.8, 5.5, 3.8, blue),
        ...piece([[2, 3], [3, 3], [4, 3], [2, 4], [3, 4], [4, 4]], 17.8, 5.5, 3.8, purple),
        ...piece([[0, 2], [1, 2], [0, 3], [1, 3], [0, 4], [1, 4]], 17.8, 5.5, 3.8, green),
        { d: HEART, fill: cream, transform: at(32.2, 21.6, 0.33) },
        { d: BULB, fill: cream, transform: at(76.7, 30.2, 0.34) },
        { ...slash(LOOP, cream, 9.5), transform: at(67.8, 74.6, 0.42) },
        { d: PLAY, fill: cream, transform: at(23.3, 65.8, 0.52) },
        slash('M33 52L13.6 79.6', green, 9.5),
        slash('M33 52L13.6 79.6', cream, 4),
        star(yellow, 50, 48.3, 0.62),
      ];
    case 'lives_5':
      return halves(HALF_HEART, red, blue);
    case 'hints_5':
      return [...halves(HALF_CAP, red, blue), ...halves(HALF_BULB, red, blue)];
    // The strip cuts the screen into two halves that are equal too.
    case 'no_ads':
      return [
        ...paper(SCREEN, blue),
        { d: PLAY, fill: cream },
        slash('M78 11.5L22 84.5', t.bg, 16.5),
        slash(`M78 ${11.5 + DEEP}L22 ${84.5 + DEEP}`, edgeOf(red), 10.5),
        slash('M78 11.5L22 84.5', red, 10.5),
      ];
  }
}
