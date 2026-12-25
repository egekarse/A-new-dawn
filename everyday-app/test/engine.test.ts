import { describe, expect, it } from 'vitest';
import { cornerPasses, flightFit, cornerReach, crossFit, insideFit, diagBelongs, squareFit, throughFit } from '../src/engine/solve';
import { bottleneck, checkStep, largest, nearestFix, stripped } from '../src/engine/check';
import { agreeing, handFromHeight, learn, looksWrong, measureWith, possible, tape, unitFromTries } from '../src/engine/hand';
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
  it('finds the same room in a corner-to-corner pose as its drawing shows', () => {
    const c: [number, number, number] = [900, 1400, 1100];
    for (const d of [[1500, 200, 90], [300, 1600, 250], [120, 700, 1650]] as [number, number, number][]) {
      const f = crossFit(d, c)!;
      expect(Math.min(...f.pose.ext.map((e, k) => c[k]! - e))).toBeCloseTo(f.margin, 3);
    }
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

describe('cases an independent check found', () => {
  const rough = (mm: number, err: number) => ({ mm, err, how: 'guess' as const });
  it('leans a fridge back to get it up the stairs', () => {
    const f = flightFit([600, 1850, 650], 900, 2000, 'tilt');
    expect(f.margin).toBeCloseTo(300, 0);
    expect(f.pose).toMatchObject({ move: 'tilt', angle: 45 });
    expect(flightFit([600, 1850, 650], 900, 2000, 'upright').margin).toBeLessThan(0);
  });
  it('tips a tall fridge forwards through a low door', () => {
    const f = throughFit([600, 2050, 650], 800, 2000, 'tilt');
    expect(f.margin).toBeGreaterThan(50); // comfortable, and leaned no further than that takes
    expect(f.pose.angle).toBeLessThan(42);
  });
  it('is not fooled when either way round is equally good', () => {
    const near = item(780, 780, 850, { turn: 'upright', w: rough(780, 156), d: rough(780, 156) });
    expect(checkStep(near, place('opening', { w: 800, h: 2000 })).status).toBe('unsure');
    const tight = item(800, 1500, 2000, { turn: 'upright' });
    const door = place('opening', { w: 795, h: 1995 });
    door.m = { w: rough(795, 40), h: rough(1995, 60) };
    expect(checkStep(tight, door).status).toBe('unsure');
  });
  it('leaves out a sofa diagonal that cannot be true', () => {
    expect(diagBelongs(740, 950, 850)).toBe(true);
    expect(diagBelongs(74, 950, 850)).toBe(false);
    expect(checkStep(item(2200, 950, 850, { diag: tape(74) }), place('opening', { w: 150, h: 2030 })).status).toBe('no');
    expect(checkStep(item(2200, 3000, 850, { diag: tape(740) }), place('opening', { w: 800, h: 2300 })).status).toBe('no');
  });
  it('gets over one miscounted tape check', () => {
    let u = learn('span', handFromHeight(1750).span, { count: 4, mm: 630, at: 0 });
    expect(u.mm).toBeLessThan(180);
    for (const mm of [840, 1050]) u = learn('span', u, { count: Math.round(mm / 210), mm, at: 0 });
    expect(Math.abs(u.mm - 210)).toBeLessThan(6);
    expect(u.checks).toHaveLength(3);
  });
  it('will not learn an impossible hand', () => {
    expect(possible('thumb', { count: 10, mm: 21, at: 0 })).toBe(false);
    expect(possible('span', { count: 5, mm: 102500, at: 0 })).toBe(false);
    expect(possible('span', { count: 5, mm: 1025, at: 0 })).toBe(true);
  });
});

/** Small seeded generator so the simulations give the same answer every time. */
function rng(seed: number) {
  let s = seed;
  const u = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  return { u, n: () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u()) };
}

describe('measuring by hand', () => {
  // Made-up people with made-up bad habits, on purpose worse than the tidy case: marks that overlap or leave gaps,
  // a hand that tires, a smaller stretch on a door frame, a bigger one on paper, a span lost or counted twice.
  it.each([
    ['tidy', 0, 0.87], ['ordinary habits', 1, 0.84], ['twice as bad', 2, 0.5],
  ] as const)('holds the true length: %s', (_, bad, atLeast) => {
    const r = rng(7);
    const between = (a: number, b: number) => a + (b - a) * r.u();
    let inside = 0;
    const N = 4000;
    for (let k = 0; k < N; k++) {
      const span = 200 + 14 * r.n();
      const wander = between(0.02, 0.05);
      const overlap = bad * between(-0.01, 0.02);
      const tires = bad * between(0, 0.004);
      const frame = bad * between(-0.01, 0.03);
      const onPaper = bad * between(-0.015, 0.025);
      const unit = unitFromTries('span', [0, 1, 2].map(() => span * (1 + onPaper) * (1 + wander * r.n()) + 2 * r.n()));
      const truth = between(600, 2400);
      let covered = 0;
      let count = 0;
      for (;;) {
        const s = span * (1 - overlap) * (1 - frame) * (1 - tires * count) * (1 + wander * r.n());
        if (covered + s > truth) {
          count += Math.round(((truth - covered) / s) * 4) / 4;
          break;
        }
        covered += s;
        count++;
      }
      if (r.u() < bad * 0.03) count += r.u() < 0.5 ? 1 : -1;
      const m = measureWith('span', unit, [count]);
      if (Math.abs(m.mm - truth) <= m.err) inside++;
    }
    console.log('coverage', _, inside / N);
    expect(inside / N).toBeGreaterThan(atLeast);
  });

  it('leaves a slip out when most counts agree, and says so when nothing settles it', () => {
    expect(agreeing([4.25, 4.5])).toEqual({ counts: [4.25, 4.5], apart: false });
    expect(agreeing([4.25, 5.25])).toEqual({ counts: [4.25, 5.25], apart: true });
    expect(agreeing([4.25, 5.25, 4.5])).toEqual({ counts: [4.25, 4.5], apart: false });
    expect(agreeing([4, 5, 6]).apart).toBe(true);
    const u = unitFromTries('span', [200, 203, 198]);
    expect(measureWith('span', u, [4.25, 5.25, 4.25]).mm).toBeCloseTo(4.25 * u.mm, 3);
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
    expect(looksWrong('span', u, { count: 4, mm: 1000, at: 0 })).toBe(true);
    expect(looksWrong('span', u, { count: 5, mm: 1020, at: 0 })).toBe(false);
  });

  it('narrows when you count again', () => {
    const u = unitFromTries('span', [200, 203, 198]);
    expect(measureWith('span', u, [6, 6, 6]).err).toBeLessThan(measureWith('span', u, [6]).err);
  });
});
