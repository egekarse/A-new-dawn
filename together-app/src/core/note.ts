import { Rect, overlap, toPath } from './weave';
import type { Lang } from './i18n';

/**
 * Two short messages in one picture: one to read from the bottom edge, one from
 * the right edge. Whoever gets the picture tips their own phone to read it.
 */
export const NOTE_MAX = 28;
/** Pictures are read by tipping a phone in the hand, so a middling stretch suits most people. */
export const NOTE_STRETCH = 3.6;

const RAW: Record<string, string> = {
  A: '.###. #...# #...# ##### #...# #...# #...#', B: '####. #...# #...# ####. #...# #...# ####.',
  C: '.#### #.... #.... #.... #.... #.... .####', D: '####. #...# #...# #...# #...# #...# ####.',
  E: '##### #.... #.... ####. #.... #.... #####', F: '##### #.... #.... ####. #.... #.... #....',
  G: '.#### #.... #.... #.### #...# #...# .####', H: '#...# #...# #...# ##### #...# #...# #...#',
  I: '# # # # # # #', J: '..### ....# ....# ....# #...# #...# .###.',
  K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#', L: '#.... #.... #.... #.... #.... #.... #####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#', N: '#...# ##..# ##..# #.#.# #..## #..## #...#',
  O: '.###. #...# #...# #...# #...# #...# .###.', P: '####. #...# #...# ####. #.... #.... #....',
  Q: '.###. #...# #...# #...# #.#.# #..#. .##.#', R: '####. #...# #...# ####. #.#.. #..#. #...#',
  S: '.#### #.... #.... .###. ....# ....# ####.', T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#...# #...# #...# #...# #...# #...# .###.', V: '#...# #...# #...# #...# #...# .#.#. ..#..',
  W: '#...# #...# #...# #.#.# #.#.# ##.## #...#', X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..', Z: '##### ....# ...#. ..#.. .#... #.... #####',
  0: '.###. #...# #..## #.#.# ##..# #...# .###.', 1: '.#. ##. .#. .#. .#. .#. ###',
  2: '.###. #...# ....# ...#. ..#.. .#... #####', 3: '####. ....# ....# .###. ....# ....# ####.',
  4: '#..#. #..#. #..#. ##### ...#. ...#. ...#.', 5: '##### #.... ####. ....# ....# #...# .###.',
  6: '.###. #.... #.... ####. #...# #...# .###.', 7: '##### ....# ...#. ..#.. ..#.. ..#.. ..#..',
  8: '.###. #...# #...# .###. #...# #...# .###.', 9: '.###. #...# #...# .#### ....# ....# .###.',
  '.': '. . . . . . #', ',': '.. .. .. .. .. .# #.', '!': '# # # # # . #', '?': '.###. #...# ....# ..##. ..#.. ..... ..#..',
  "'": '# # . . . . .', '-': '... ... ... ### ... ... ...', '+': '..... ..#.. ..#.. ##### ..#.. ..#.. .....',
  '&': '.##.. #..#. #.#.. .#... #.#.# #..#. .##.#', ':': '. . # . . # .', '/': '....# ....# ...#. ..#.. .#... #.... #....',
  '(': '.# #. #. #. #. #. .#', ')': '#. .# .# .# .# .# #.', '♥': '..... ##.## ##### ##### .###. .###. ..#..',
  ' ': '... ... ... ... ... ... ...',
};
/** Marks sit in two rows above the letter or two below it. */
const ABOVE: Record<string, [string, string]> = { İ: ['I', '#'], Ö: ['O', '.#.#.'], Ü: ['U', '.#.#.'], Ğ: ['G', '.###.'] };
const BELOW: Record<string, [string, string]> = { Ç: ['C', '..##.'], Ş: ['S', '..##.'] };

type Glyph = { rows: string[]; above?: string; below?: string };
function glyph(ch: string): Glyph {
  const up = ABOVE[ch];
  const down = BELOW[ch];
  return { rows: RAW[up?.[0] ?? down?.[0] ?? ch].split(' '), above: up?.[1], below: down?.[1] };
}

/** What will be woven: capitals, with anything the letters cannot show left out. */
export function noteText(raw: string, lang: Lang): string {
  const tidy = raw.replace(/[❤♡💕💖💗❣]\uFE0F?/gu, '♥').replace(/[’‘`´]/g, "'").replace(/[–—]/g, '-');
  const up = (lang === 'tr' ? tidy.replace(/i/g, 'İ') : tidy).replace(/ı/g, 'I').toUpperCase();
  let out = '';
  for (const c of up.normalize('NFC')) {
    if (lang !== 'tr' && c === 'İ') { out += 'I'; continue; }
    if (RAW[c] || ABOVE[c] || BELOW[c]) { out += c; continue; }
    if (/\s/.test(c)) { out += ' '; continue; }
    const bare = c.normalize('NFD')[0];
    if (RAW[bare]) out += bare;
  }
  return out.replace(/ +/g, ' ').trim();
}

type Line = { cells: [number, number][]; cols: number; rows: number };
function setLine(text: string): Line {
  const glyphs = [...text].map(glyph);
  const top = glyphs.some((g) => g.above) ? 2 : 0;
  const bottom = glyphs.some((g) => g.below) ? 1 : 0;
  const cells: [number, number][] = [];
  let x = 0;
  const put = (row: string, y: number) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') cells.push([x + i, y]); };
  for (const g of glyphs) {
    if (g.above) put(g.above, 0);
    g.rows.forEach((r, i) => put(r, top + i));
    if (g.below) put(g.below, top + 7);
    x += g.rows[0].length + 1;
  }
  return { cells, cols: Math.max(1, x - 1), rows: top + 7 + bottom };
}

/** Every way to break the words into at most `max` lines. */
function breaks(words: string[], max: number): string[][] {
  if (max === 1 || words.length === 1) return [[words.join(' ')]];
  const out: string[][] = [[words.join(' ')]];
  for (let i = 1; i < words.length; i++) for (const rest of breaks(words.slice(i), max - 1)) out.push([words.slice(0, i).join(' '), ...rest]);
  return out;
}

const LINE_GAP = 2;
/** Rects for text in a box, `squash` being how much shorter it will look than it is. */
function setText(text: string, across: number, away: number, squash: number, maxLines: number, widest = 1.5): Rect[] {
  if (!text) return [];
  let best: { lines: Line[]; cw: number; ch: number; score: number } | null = null;
  for (const way of breaks(text.split(' '), maxLines)) {
    const lines = way.map(setLine);
    const rows = lines.reduce((n, l) => n + l.rows, 0) + LINE_GAP * (lines.length - 1);
    const cols = Math.max(...lines.map((l) => l.cols));
    const seen = away / squash / rows;
    const cw = Math.min(across / cols, seen * widest);
    const ch = Math.min(seen, cw * 1.9) * squash;
    // Both the width and the seen height of a cell matter; the smaller one limits reading.
    const score = Math.min(cw, ch / squash);
    if (!best || score > best.score + 1e-9) best = { lines, cw, ch, score };
  }
  const { lines, cw, ch } = best!;
  const tall = (lines.reduce((n, l) => n + l.rows, 0) + LINE_GAP * (lines.length - 1)) * ch;
  let y = (away - tall) / 2;
  const out: Rect[] = [];
  for (const l of lines) {
    const x0 = (across - l.cols * cw) / 2;
    // Join cells down each column, since those runs are the long ones.
    const has = new Set(l.cells.map(([c, r]) => c * 100 + r));
    for (const [c, r] of l.cells) {
      if (has.has(c * 100 + r - 1)) continue;
      let n = 1;
      while (has.has(c * 100 + r + n)) n++;
      out.push({ x: x0 + c * cw, y: y + r * ch, w: cw, h: n * ch });
    }
    y += (l.rows + LINE_GAP) * ch;
  }
  return out;
}

export type NoteArt = { red: string; blue: string; both: string };
export function noteArt(red: string, blue: string, size: number, pad: number, dx = 0, dy = 0): NoteArt {
  const inner = size - pad * 2;
  const a = setText(red, inner, inner, NOTE_STRETCH, 3);
  // Blue reads from the right: their "far" is the left edge and their left is the bottom.
  const b = setText(blue, inner, inner, NOTE_STRETCH, 3).map((r) => ({ x: r.y, y: inner - r.x - r.w, w: r.h, h: r.w }));
  return { red: toPath(a, dx + pad, dy + pad), blue: toPath(b, dx + pad, dy + pad), both: toPath(overlap(a, b), dx + pad, dy + pad) };
}

export const CARD = { w: 1080, h: 1350 };
/** The finished picture, as coloured paths. The how-to is woven in too, so no font is needed. */
export function noteCard(red: string, blue: string, how: [string, string], lang: Lang): { d: string; fill: string }[] {
  const art = noteArt(red, blue, CARD.w - 80, 44, 40, 40);
  const line = (t: string, y: number) => toPath(setText(t, 1000, 44, 1, 1, 1.15), 40, y);
  return [
    { d: `M0 0h${CARD.w}v${CARD.h}h${-CARD.w}z`, fill: '#14100C' },
    { d: 'M40 40h1000v1000h-1000z', fill: '#1C1712' },
    { d: art.red, fill: '#E8492F' }, { d: art.blue, fill: '#4583E0' }, { d: art.both, fill: '#FCF3E0' },
    { d: line(noteText(how[0], lang), 1082), fill: '#E8492F' },
    { d: line(noteText(how[1], lang), 1156), fill: '#4583E0' },
    { d: line('İKİLİM', 1254), fill: '#FCF3E0' },
  ].filter((p) => p.d);
}
export const cardSvg = (paths: { d: string; fill: string }[]) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD.w}" height="${CARD.h}" viewBox="0 0 ${CARD.w} ${CARD.h}">${paths.map((p) => `<path d="${p.d}" fill="${p.fill}"/>`).join('')}</svg>`;
