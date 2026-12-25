import { expect, it } from 'vitest';
import { checkStep, leansOn, straightRun } from '../src/engine/check';
import { handFromHeight, learn, listed, measureWith, unitFromTries } from '../src/engine/hand';
import type { Item, Measure, Place, PlaceKind } from '../src/engine/types';

/**
 * The costly mistake is "it fits" when it does not. Made-up homes, measured by hands with ordinary bad habits
 * (see engine.test.ts), against made-up furniture. Truth is the same geometry with the exact sizes.
 */
function rng(seed: number) {
  let s = seed;
  const u = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  return { between: (a: number, b: number) => a + (b - a) * u(), u, n: () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()) };
}
const SIZES: Partial<Record<PlaceKind, Record<string, [number, number]>>> = {
  opening: { w: [650, 1000], h: [1950, 2150] },
  lift: { dw: [700, 1000], dh: [1950, 2100], w: [900, 1600], d: [1000, 2100], h: [2100, 2400] },
  corner: { a: [800, 1400], b: [800, 1400], h: [2300, 2700] },
  stairs: { w: [750, 1200], l: [800, 1400], h: [1950, 2600] },
  spot: { w: [500, 2500], d: [500, 1200], h: [800, 2500] },
};
const THINGS = [[1400, 2600, 750, 1100, 700, 950], [800, 1800, 350, 650, 1900, 2300], [1000, 1900, 600, 1100, 650, 800], [550, 920, 550, 750, 1400, 2050]] as const;
const exact = (mm: number): Measure => ({ mm, err: 0, how: 'tape' });

it.each(['height', 'paper'] as const)('almost never says yes to a thing that does not fit: %s', (how) => {
  const r = rng(5);
  let yes = 0;
  let wrong = 0;
  let unsure = 0;
  let warned = 0;
  let caught = 0;
  const N = 1500;
  for (let k = 0; k < N; k++) {
    const tall = 1690 + 95 * r.n();
    const span = tall * 0.12 * (1 + 0.08 * r.n());
    const wander = r.between(0.02, 0.05);
    const short = (1 - r.between(-0.01, 0.02)) * (1 - r.between(-0.01, 0.03));
    const tires = r.between(0, 0.004);
    const onPaper = r.between(-0.015, 0.025);
    const count = (len: number) => {
      let c = 0;
      let at = 0;
      for (;;) {
        const s = span * short * (1 - tires * c) * (1 + wander * r.n());
        if (at + s > len) return Math.max(0.25, c + Math.round(((len - at) / s) * 4) / 4 + (c > 2 && r.u() < 0.03 ? (r.u() < 0.5 ? 1 : -1) : 0));
        at += s;
        c++;
      }
    };
    const unit = how === 'height' ? handFromHeight(tall).span : unitFromTries('span', [0, 1, 2].map(() => span * (1 + onPaper) * (1 + wander * r.n())));
    const kind = Object.keys(SIZES)[k % 5] as PlaceKind;
    const m = Object.entries(SIZES[kind]!).map(([f, [a, b]]) => [f, r.between(a, b)] as const);
    const t = THINGS[Math.floor(r.u() * THINGS.length)]!;
    const size = [r.between(t[0], t[1]), r.between(t[2], t[3]), r.between(t[4], t[5])] as const;
    const thing = (f: (mm: number) => Measure): Item => ({ id: 'i', name: '', kind: 'box', turn: 'any', createdAt: 0, w: f(size[0]), d: f(size[1]), h: f(size[2]) });
    const place = (f: (mm: number) => Measure): Place => ({ id: 'p', name: '', kind, createdAt: 0, m: Object.fromEntries(m.map(([a, v]) => [a, f(v)])) });
    const [it, at] = [thing(listed), place((mm) => measureWith('span', unit, [count(mm)]))];
    const step = checkStep(it, at);
    const said = step.status;
    if (said === 'unsure') unsure++;
    if (said !== 'fits' && said !== 'snug') continue;
    yes++;
    const warn = leansOn(it, at, step);
    if (warn) warned++;
    if (checkStep(thing(exact), place(exact)).margin >= 0) continue;
    wrong++;
    if (warn) caught++;
  }
  console.log(how, { yes: yes / N, wrong: wrong / yes, unsure: unsure / N, warned: warned / yes, caught: caught / wrong });
  expect(wrong / yes).toBeLessThan(0.015);
  expect(unsure / N).toBeLessThan(0.4);
});

it('says how much straight room a door needs when a long thing goes through lengthways', () => {
  const door: Place = { id: 'p', name: '', kind: 'opening', createdAt: 0, m: { w: exact(900), h: exact(2030) } };
  const thing = (w: number, d: number, h: number): Item => ({ id: 'i', name: '', kind: 'box', turn: 'any', createdAt: 0, w: exact(w), d: exact(d), h: exact(h) });
  const run = (i: Item) => straightRun(door, checkStep(i, door));
  expect(run(thing(2200, 950, 850))).toBe(2200);
  expect(run(thing(600, 600, 850))).toBeNull();
  expect(run(thing(2200, 1500, 1200))).toBeNull();
});

it('never gives a worse answer when the place gets bigger', () => {
  const r = rng(11);
  const rank = { no: 0, unsure: 1, snug: 2, fits: 3 };
  for (let k = 0; k < 400; k++) {
    const kind = Object.keys(SIZES)[k % 5] as PlaceKind;
    const m = Object.entries(SIZES[kind]!).map(([f, [a, b]]) => [f, r.between(a, b)] as const);
    const t = THINGS[k % THINGS.length]!;
    const i: Item = { id: 'i', name: '', kind: 'box', turn: 'any', createdAt: 0, w: listed(r.between(t[0], t[1])), d: listed(r.between(t[2], t[3])), h: listed(r.between(t[4], t[5])) };
    const at = (by: number) => checkStep(i, { id: 'p', name: '', kind, createdAt: 0, m: Object.fromEntries(m.map(([f, v]) => [f, exact(v + by)])) });
    for (const [a, b] of [[0, 15], [15, 40], [40, 100]] as const) expect(rank[at(b).status], `${kind} ${m} ${i.w.mm} ${i.d.mm} ${i.h.mm} ${a} ${b}`).toBeGreaterThanOrEqual(rank[at(a).status]);
  }
});

it('says when a yes leans on a single count, and is quiet once there are two', () => {
  const i: Item = { id: 'i', name: '', kind: 'box', turn: 'any', createdAt: 0, w: exact(1800), d: exact(700), h: exact(800) };
  const hand = unitFromTries('span', [200, 200, 200]);
  const door = (counts: number[]): Place => ({ id: 'p', name: '', kind: 'opening', createdAt: 0, m: { w: measureWith('span', hand, counts), h: exact(2000) } });
  const lean = (p: Place) => leansOn(i, p, checkStep(i, p));
  expect(lean(door([4.25]))).toEqual({ why: 'once', on: 'place', field: 'w' });
  expect(lean(door([4.25, 4.25]))).toBeNull();
  expect(lean(door([7]))).toBeNull();
});

it('keeps its promise after learning from tapes', () => {
  const r = rng(21);
  let inside = 0;
  const N = 3000;
  for (let k = 0; k < N; k++) {
    const real = 205 * (1 + 0.07 * r.n());
    const wander = r.between(0.025, 0.045);
    // One count: this job's own stretch, then every placement a little different.
    const measure = (n: number) => n * real * (1 + 0.025 * r.n()) + Math.sqrt(n) * real * wander * r.n();
    let unit = handFromHeight(205 / 0.12).span;
    for (let i = 0; i < 5; i++) unit = learn('span', unit, { count: 4 + (i % 4), mm: measure(4 + (i % 4)), at: i });
    const m = measureWith('span', unit, [6]);
    if (Math.abs(m.mm - measure(6)) <= m.err) inside++;
  }
  console.log('after five tape checks, inside the range:', inside / N);
  expect(inside / N).toBeGreaterThan(0.88);
  expect(inside / N).toBeLessThan(0.985);
});
