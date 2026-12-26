// Picks the levels for the app from generator output. Usage: node tools/pick-levels.mjs /tmp/gen/*.jsonl
// ONLY=10,11 prints the levels of those chapters and leaves the file alone.
import { readFileSync, writeFileSync } from 'node:fs';

const PER = 15;
// Made by hand, by level number. They teach by doing, one idea each.
const HAND = {
  1: { b: '...../.oo../...../...o./.....', p: '1', a: [['1', 19]] },
  2: { b: 'o..../o...o/o..../...../.....', p: '11', a: [['1', 14], ['1', 19]] },
  3: { b: 'o..../o..oo/oo.../...../.....', p: '2', a: [['2', 13, 18]] },
  4: { b: '.o.../ooo../....o/....o/....o', p: '1', a: [['1', 18]] },
  // The twin is mirrored.
  6: { b: '.oo../oo.../...../.oo../..o..', p: '1', a: [['1', 23]] },
  // Both single squares are used up, so they have to grow before they match.
  8: { b: '...../.o.../...../...o./.....', p: '11', u: ['1'], a: [['1', 7], ['1', 13]] },
  // A first taste of the scissors, long before their chapter.
  10: { b: '...../...../ooooo/...../.....', p: '', s: 1, a: [['x', 12]] },
  // Two single squares set apart pair at once, and then the last two have no twin. Building pairs of two works.
  15: { b: '.../.../...', p: '1111', a: [['1', 0], ['1', 1], ['1', 6], ['1', 7]] },
  // The first empty board.
  61: { b: '.../.../...', p: '211', a: [['2', 0, 1], ['1', 6], ['1', 7]] },
};

/** Levels of chapter 1 with more than one pair, so that something happens on the board more often. */
const DOUBLES = { 7: 2, 9: 2, 13: 2, 14: 3 };

/**
 * What makes a good level differs by chapter.
 * keep: which candidates count at all. ugly: lower looks and plays better among equally hard ones.
 */
const paper = (l) => (l.b.match(/o/g) ?? []).length;
const RULES = {
  1: { keep: (l) => l.blobs <= 3 },
  2: { keep: (l) => l.blobs <= 5, ugly: (l) => l.blobs },
  // One shape that falls into twins, then two and three cuts where every cut frees a pair.
  3: {
    keep: (l) => (l.s === 1 ? l.blobs === 1 && l.sol === 1 && paper(l) >= 7 : l.blobs <= 2 && l.pairs === 2 && l.sol <= 12),
    hard: (l) => l.s * 10 + l.d + paper(l) * 0.15,
    ugly: (l) => l.blobs * 3,
  },
  // Tight boards, where the order and the place of every piece matter.
  4: { keep: (l) => l.d > 0.6, hard: (l) => l.d + l.pairs * 0.8 + l.p.length * 0.2, ugly: (l) => (l.b.includes('#') ? 0 : 1) },
  5: { ugly: (l) => l.blobs },
  6: { ugly: (l) => l.blobs },
  7: { ugly: (l) => l.blobs },
  8: { keep: (l) => l.blobs <= 6 && l.pairs >= 3, hard: (l) => l.p.length * 0.5 + l.pairs * 4 + paper(l) * 0.35, ugly: (l) => l.blobs + (new Set(l.p).size < 3 ? 3 : 0) },
  // Every level has a board of its own.
  10: { keep: (l) => l.d > 2.3 && l.sol <= 60, hard: (l) => l.d + l.p.length * 0.3 + l.pairs * 0.4, ugly: (l) => l.blobs * 0.7 + (l.pairs < 2 ? 1 : 0) },
  11: { keep: (l) => l.pairs >= 2 && l.p.length >= 4 && l.sol <= 400, hard: (l) => l.d + l.p.length * 0.4 + l.pairs * 0.5, ugly: (l) => l.blobs + (new Set(l.p).size < 3 ? 1 : 0) },
};

const outlineOf = (l) => l.b.replaceAll('o', '.');
const pool = process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)));
const doubles = pool.filter((l) => l.c === 9 && l.sol <= (l.pairs === 3 ? 40 : 8)).sort((a, b) => a.d - b.d);
for (const [n, pairs] of Object.entries(DOUBLES)) {
  // Later ones come from further along the list, so they are harder.
  const list = doubles.filter((l) => l.pairs === pairs && l.blobs <= (pairs === 3 ? 4 : 3));
  HAND[n] = pairs === 3 ? list[0] : list[Math.floor(list.length * { 7: 0.02, 9: 0.2, 13: 0.55 }[n])];
}
const only = process.env.ONLY?.split(',').map(Number);
const out = [];
// The numbers are the generator's; the order is the one in the game.
for (const [at, c] of [1, 2, 3, 5, 4, 6, 7, 10, 11, 8].entries()) {
  if (only && !only.includes(c)) continue;
  const { keep = () => true, ugly = () => 0, hard = (l) => l.d + 0.35 * Math.max(0, 1.6 - Math.log10(l.sol + 1)) + 0.15 * l.p.length } = RULES[c];
  const seen = new Set();
  const list = pool
    .filter((l) => l.c === c && keep(l) && !seen.has(l.b + l.p) && seen.add(l.b + l.p))
    .map((l) => ({ ...l, hard: hard(l) }))
    .sort((a, b) => a.hard - b.hard);
  const first = at * PER + 1;
  const open = Array.from({ length: PER }, (_, i) => first + i).filter((n) => !HAND[n]);
  if (list.length < open.length) throw new Error(`chapter ${c}: only ${list.length} levels`);
  // Chapter 3 goes from one cut to three in equal parts, however many of each there are.
  const parts = c === 3 ? [1, 2, 3].map((s) => list.filter((l) => l.s === s)) : [list];
  const per = open.length / parts.length;
  let before = '';
  let board = '';
  const outlines = new Set();
  const chosen = open.map((n, i) => {
    const part = parts[Math.floor(i / per)];
    const k = i % per;
    const from = Math.floor((k / per) * part.length);
    const to = Math.max(from + 1, Math.floor(((k + 1) / per) * part.length));
    // Few solutions make a level about one idea instead of luck.
    // Every other level should have two pairs to win.
    const cost = (l) => ugly(l) + Math.log10(l.sol + 1) + ([2, 5, 6, 7].includes(c) && n % 2 && l.pairs < 2 ? 4 : 0);
    const slice = part.slice(from, to).sort((a, b) => cost(a) - cost(b)).slice(0, c === 10 ? undefined : Math.max(4, Math.ceil((to - from) / 8)));
    const l = slice.find((q) => q.p !== before && (c !== 4 || q.b !== board) && (c !== 10 || !outlines.has(outlineOf(q)))) ?? slice[0];
    outlines.add(outlineOf(l));
    before = l.p;
    board = l.b;
    return [n, l];
  });
  const byNumber = Object.fromEntries(chosen);
  for (let n = first; n < first + PER; n++) {
    const { b, p, o, s, u, a } = HAND[n] ?? byNumber[n];
    out.push({ b, p, ...(o ? { o } : {}), ...(s ? { s } : {}), ...(u?.length ? { u } : {}), a });
  }
  console.error(c, list.length, chosen.map(([, l]) => `${l.d}/${l.sol}/${l.pairs}`).join(' '));
}
const text = `[\n${out.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`;
if (only) process.stdout.write(text);
else writeFileSync(new URL('../src/data/levels.json', import.meta.url), text);
