import { expect, it } from 'vitest';
import { checkStep } from '../src/engine/check';
import { handFromHeight, learn, listed, measureWith, tape, unitFromTries, type Unit } from '../src/engine/hand';
import type { Item, Measure, Place } from '../src/engine/types';

/**
 * Is a hand good enough to be useful? Simulated people measure a doorway by hand, then check a
 * thing 30 to 110 cm wide against it. How often is the answer clear, and how often is a clear answer right?
 */
function rng(seed: number) {
  let s = seed;
  const u = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  return { u, n: () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()) };
}

function run(level: 'height' | 'paper' | 'learned' | 'twice') {
  const r = rng(11);
  let clear = 0;
  let right = 0;
  let err = 0;
  const N = 1500;
  for (let k = 0; k < N; k++) {
    const height = 1700 + 90 * r.n();
    const span = height * 0.12 * (1 + 0.06 * r.n());
    const wander = 0.02 + 0.03 * r.u();
    const one = () => span * (1 + wander * r.n());
    const count = (len: number) => {
      let c = 0;
      let at = 0;
      for (;;) {
        const s = one();
        if (at + s > len) return c + Math.round(((len - at) / s) * 4) / 4;
        at += s;
        c++;
      }
    };
    let u: Unit = level === 'height' ? handFromHeight(height).span : unitFromTries('span', [one(), one(), one()].map((x) => x + 2 * r.n()));
    if (level === 'learned' || level === 'twice')
      for (let j = 0; j < 5; j++) {
        const t = 600 + 1200 * r.u();
        u = learn('span', u, { count: count(t), mm: t, at: j });
      }
    const door = 700 + 250 * r.u();
    const thing = 300 + 800 * r.u();
    const w: Measure = measureWith('span', u, level === 'twice' ? [count(door), count(door), count(door)] : [count(door)]);
    err += w.err / N;
    const place: Place = { id: 'p', name: '', kind: 'opening', createdAt: 0, m: { w, h: tape(2000) } };
    const item: Item = { id: 'i', name: '', kind: 'box', turn: 'upright', createdAt: 0, w: listed(thing), d: listed(1500), h: listed(1000) };
    const s = checkStep(item, place).status;
    if (s === 'unsure') continue;
    clear++;
    if ((s === 'no') === thing > door) right++;
  }
  return { level, clear: clear / N, right: right / clear, err };
}

it('gives a clear answer most of the time, and clear answers are right', () => {
  const rows = (['height', 'paper', 'learned', 'twice'] as const).map(run);
  console.table(rows);
  for (const x of rows) expect(x.right).toBeGreaterThan(0.97);
  expect(rows[1]!.clear).toBeGreaterThan(0.75);
  expect(rows[3]!.clear).toBeGreaterThan(rows[1]!.clear);
});
