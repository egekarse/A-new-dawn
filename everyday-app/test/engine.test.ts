import { describe, expect, it } from 'vitest';
import { cornerPasses, cornerReach, crossFit, insideFit, squareFit, throughFit } from '../src/engine/solve';
import { bottleneck, checkStep, largest, nearestFix, stripped } from '../src/engine/check';
import { handFromHeight, learn, looksWrong, measureWith, tape, unitFromTries } from '../src/engine/hand';
import type { Item, Place } from '../src/engine/types';

const item = (w: number, d: number, h: number, o: Partial<Item> = {}): Item => ({
  id: 'i', name: 'x', kind: 'box', turn: 'any', createdAt: 0, w: tape(w), d: tape(d), h: tape(h), ...o,
});
const place = (kind: Place['kind'], m: Record<string, number>, o: Partial<Place> = {}): Place => ({
  id: kind, name: kind, kind, createdAt: 0, m: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, tape(v)])), ...o,
});

describe('openings', () => {
  it('passes a fridge upright', () => {
    const f = throughFit([600, 1850, 650], 800, 2000, 'upright');
    expect(f.margin).toBe(150);
    expect(f.pose.move).toBe('asis');
  });
  it('turns a deep wardrobe a quarter', () => {
    const f = throughFit([1200, 1900, 600], 800, 2000, 'upright');
    expect(f.pose.move).toBe('quarter');
    expect(f.margin).toBe(100);
  });
  it('stands a tall-only opening item on its end', () => {
    expect(throughFit([1900, 900, 700], 750, 2000, 'any').margin).toBe(50);
  });
  it('uses the listed diagonal depth of a sofa', () => {
    const s = [2200, 850, 950] as [number, number, number];
    expect(throughFit(s, 800, 2030, 'any').margin).toBeLessThan(0);
    const f = throughFit(s, 800, 2030, 'any', 740);
    expect(f.margin).toBe(60);
    expect(f.pose.move).toBe('hook');
  });
  it('matches the rotated rectangle rule (Carver) for a tilted pass', () => {
    // p × q in W × H tilted, p > H: passes iff W ≥ (2pqH + (p²−q²)√(p²+q²−H²)) / (p²+q²)
    const [p, q, H] = [1050, 100, 1000];
    const need = (2 * p * q * H + (p * p - q * q) * Math.sqrt(p * p + q * q - H * H)) / (p * p + q * q);
    expect(throughFit([p, q, 3000], need + 2, H, 'any').margin).toBeGreaterThan(0);
    expect(throughFit([p, q, 3000], need - 2, H, 'any').margin).toBeLessThan(0);
  });
});

describe('closed spaces', () => {
  it('leans a long sofa in a lift', () => {
    const f = insideFit([2200, 350, 850], [1100, 2100, 1400], 'any');
    expect(f.margin).toBeGreaterThan(0);
    expect(f.pose.move).toBe('lean');
  });
  it('will not lay down what must stand', () => {
    expect(insideFit([600, 2000, 650], [1100, 1900, 2100], 'upright').margin).toBe(-100);
  });
  it('puts a thin pole corner to corner, up to the space diagonal', () => {
    const c: [number, number, number] = [1000, 1000, 1000];
    expect(crossFit([1700, 10, 10], c)!.margin).toBeGreaterThan(0);
    expect(crossFit([1735, 10, 10], c)!.margin).toBeLessThan(0);
    expect(insideFit([1700, 10, 10], c, 'any').pose.move).toBe('cross');
  });
  it('reports the outer size of every pose correctly', () => {
    const f = squareFit([700, 900, 400], [450, 950, 750], 'any')!;
    expect(f.pose.ext).toEqual([400, 900, 700]);
  });
});

describe('corners', () => {
  it('matches the ladder formula for a thin item', () => {
    const [a, b] = [900, 1200];
    expect(cornerReach(a, b, 0)).toBeCloseTo((a ** (2 / 3) + b ** (2 / 3)) ** 1.5, 0);
  });
  it('matches 2√2·w − 2t for equal corridors', () => {
    expect(cornerReach(1000, 1000, 500)).toBeCloseTo(2 * Math.SQRT2 * 1000 - 1000, 0);
  });
  it('lets a wide item slide in sideways', () => {
    expect(cornerPasses(800, 1500, 1400, 700)).toEqual({ ok: true, turns: false });
  });
});

describe('verdicts', () => {
  const door = place('opening', { w: 800, h: 2000 });
  it('says fits, snug, unsure and no', () => {
    const at = (d: number) => checkStep(item(3000, d, 1900), door).status;
    expect(at(700)).toBe('fits');
    expect(at(790)).toBe('snug');
    expect(at(800)).toBe('unsure');
    expect(at(830)).toBe('no');
  });
  it('widens the answer when a place was measured by hand, and names it', () => {
    const hand = { ...door, m: { ...door.m, w: { mm: 800, err: 40, how: 'span' as const } } };
    const r = checkStep(item(3000, 780, 1950), hand);
    expect(r.status).toBe('unsure');
    expect(r.blur).toMatchObject({ on: 'place', field: 'w' });
    expect(r.blur!.share).toBeGreaterThan(0.9);
  });
  it('finds the step that stops it', () => {
    const lift = place('lift', { dw: 700, dh: 2000, w: 1000, d: 1200, h: 2100 });
    const steps = [door, lift].map((p) => checkStep(item(1800, 780, 850), p));
    expect(bottleneck(steps)!.placeId).toBe('lift');
  });
  it('leaves air round a fridge', () => {
    const niche = place('spot', { w: 620, d: 650, h: 1900 }, { air: 20 });
    expect(checkStep(item(600, 600, 1850), niche).status).toBe('no');
    expect(checkStep(item(570, 600, 1850), niche).status).toBe('fits');
  });
  it('gives the largest size that passes and the nearest fix', () => {
    const s = item(2200, 950, 850, { turn: 'upright' });
    expect(largest(s, 'd', [door])).toBe(800);
    expect(nearestFix(s, [door])).toEqual({ side: 'd', max: 800, cut: 150 });
  });
  it('takes the legs off', () => {
    expect(stripped(item(100, 100, 100, { strip: { h: 40 } }))!.h.mm).toBe(60);
    expect(stripped(item(100, 100, 100))).toBeNull();
  });
});

/** Small seeded generator so the simulations give the same answer every time. */
function rng(seed: number) {
  let s = seed;
  const u = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  return { u, n: () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()) };
}

describe('measuring by hand', () => {
  it('covers the true length about nine times in ten for simulated people', () => {
    const r = rng(7);
    let inside = 0;
    const N = 4000;
    for (let k = 0; k < N; k++) {
      const span = 200 + 14 * r.n();
      const wander = 0.02 + 0.03 * r.u();
      const place1 = () => span * (1 + wander * r.n());
      const unit = unitFromTries('span', [0, 1, 2].map(() => place1() + 2 * r.n()));
      const truth = 400 + 2000 * r.u();
      let covered = 0;
      let count = 0;
      for (;;) {
        const s = place1();
        if (covered + s > truth) {
          count += Math.round(((truth - covered) / s) * 4) / 4;
          break;
        }
        covered += s;
        count++;
      }
      const m = measureWith('span', unit, [count]);
      if (Math.abs(m.mm - truth) <= m.err) inside++;
    }
    console.log('coverage', inside / N);
    expect(inside / N).toBeGreaterThan(0.87);
    expect(inside / N).toBeLessThan(0.97);
  });

  it('gets sharper with tape checks', () => {
    let u = handFromHeight(1750).span;
    const before = measureWith('span', u, [5]);
    for (let k = 0; k < 6; k++) u = learn('span', u, { count: 5, mm: 5 * 200 + (k % 2 ? 9 : -9), at: k });
    const after = measureWith('span', u, [5]);
    expect(u.mm).toBeGreaterThan(198);
    expect(u.mm).toBeLessThan(202);
    expect(after.err).toBeLessThan(before.err / 2);
  });

  it('spots a slip', () => {
    const u = unitFromTries('span', [200, 203, 198]);
    expect(looksWrong(u, { count: 4, mm: 1000, at: 0 })).toBe(true);
    expect(looksWrong(u, { count: 5, mm: 1020, at: 0 })).toBe(false);
  });

  it('narrows when you count again', () => {
    const u = unitFromTries('span', [200, 203, 198]);
    expect(measureWith('span', u, [4.5, 4.5, 4.75]).err).toBeLessThan(measureWith('span', u, [4.5]).err);
  });
});
