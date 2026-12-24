// Picks the levels for the app from generator output. Usage: node tools/pick-levels.mjs /tmp/gen/*.jsonl
import { readFileSync, writeFileSync } from 'node:fs';

const PER = 15;
// The first four are made by hand. They teach by doing, one idea each.
const HAND = [
  { b: '...../.oo../...../...o./.....', p: '1', a: [['1', 19]] },
  { b: 'o..../o...o/o..../...../.....', p: '11', a: [['1', 14], ['1', 19]] },
  { b: 'o..../o..oo/oo.../...../.....', p: '2', a: [['2', 13, 18]] },
  { b: '.o.../ooo../....o/....o/....o', p: '1', a: [['1', 18]] },
];

const pool = process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)));
const out = [];
for (let c = 1; c <= 8; c++) {
  const seen = new Set();
  const list = pool
    .filter((l) => l.c === c && !seen.has(l.b + l.p) && seen.add(l.b + l.p))
    // Few solutions make a level about one idea instead of luck.
    .map((l) => ({ ...l, hard: l.d + 0.35 * Math.max(0, 1.6 - Math.log10(l.sol + 1)) + 0.15 * l.p.length }))
    .sort((a, b) => a.hard - b.hard);
  const want = PER - (c === 1 ? HAND.length : 0);
  if (list.length < want) throw new Error(`chapter ${c}: only ${list.length} levels`);
  const picked = [];
  let kinds = '';
  for (let i = 0; i < want; i++) {
    // Walk evenly up the difficulty, and prefer a different set of pieces from the level before.
    const from = Math.floor((i / want) * list.length);
    const to = Math.max(from + 1, Math.floor(((i + 1) / want) * list.length));
    const slice = list.slice(from, to).sort((a, b) => a.sol - b.sol).slice(0, Math.max(3, Math.ceil((to - from) / 6)));
    const l = slice.find((q) => q.p !== kinds) ?? slice[0];
    kinds = l.p;
    picked.push(l);
  }
  if (c === 1) out.push(...HAND);
  out.push(...picked.map(({ b, p, s, u, a }) => ({ b, p, ...(s ? { s } : {}), ...(u.length ? { u } : {}), a })));
  console.log(c, list.length, picked.map((l) => `${l.d}/${l.sol}`).join(' '));
}
writeFileSync(new URL('../src/data/levels.json', import.meta.url), `[\n${out.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`);
