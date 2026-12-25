import { describe, expect, it } from 'vitest';
import { checkStep } from '../src/engine/check';
import { listed, tape } from '../src/engine/hand';
import { makeFormat, parseLength } from '../src/engine/format';
import { COMFORT, enterFit, extents, flightFit, insideFit, rot, type V3 } from '../src/engine/solve';
import { typicalItem } from '../src/store/model';
import type { Item, Place } from '../src/engine/types';

const lift = (h: number): Place => ({ id: 'l', name: '', kind: 'lift', createdAt: 0, m: { dw: tape(1000), dh: tape(2100), w: tape(1100), d: tape(1400), h: tape(h) } });
const thing = (w: number, d: number, h: number): Item => ({ ...typicalItem('sofa'), w: listed(w), d: listed(d), h: listed(h) });

describe('standing something up inside a lift', () => {
  it('needs the diagonal, not just the length', () => {
    const low = checkStep(thing(2200, 950, 850), lift(2300));
    expect(low.status).toBe('no');
    expect(low.parts[1]!.stand).toBeCloseTo(Math.hypot(2200, 850), 0);
    expect(checkStep(thing(2200, 950, 850), lift(2400)).status).toBe('fits');
  });
  it('says nothing about standing up when it can go in as it is', () => {
    const p: Place = { id: 'l', name: '', kind: 'lift', createdAt: 0, m: { dw: tape(900), dh: tape(2000), w: tape(1100), d: tape(1100), h: tape(2300) } };
    expect(checkStep(thing(1060, 600, 1950), p).parts[1]!.stand).toBeUndefined();
  });
  it('is no issue for something that goes in the way it stays', () => {
    const r = checkStep({ ...thing(600, 650, 2050), turn: 'any' }, lift(2070));
    expect(r.parts[1]!.stand).toBeUndefined();
    expect(r.margin).toBeCloseTo(20, 0);
  });
  it('agrees with swinging a box over in small steps', () => {
    // The highest point while a box turns from lying to standing, found the slow way.
    let seed = 11;
    const u = (a: number, b: number) => a + (b - a) * ((seed = (seed * 48271) % 2147483647) / 2147483647);
    for (let i = 0; i < 400; i++) {
      const L = u(1500, 2400), t = u(300, 900);
      let top = 0;
      for (let a = 0; a <= 90; a += 0.25) top = Math.max(top, extents(rot(2, a), [L, t, 700])[1]);
      const H = u(1800, 2600);
      const { inside } = enterFit([L, t, 700], 950, 1450, [1000, H, 1000], 'any');
      if (L > 1450 && inside.pose.ext[1] === L) expect(inside.margin).toBeLessThanOrEqual(H - Math.min(top, Math.hypot(L, 700)) + 0.5);
    }
  });
  it('never finds more room than the space itself has', () => {
    let seed = 5;
    const u = (a: number, b: number) => a + (b - a) * ((seed = (seed * 48271) % 2147483647) / 2147483647);
    for (let i = 0; i < 400; i++) {
      const d: V3 = [u(200, 2400), u(200, 2200), u(200, 1200)], c: V3 = [u(800, 1600), u(2000, 2600), u(900, 2200)];
      for (const turn of ['any', 'tilt', 'upright'] as const)
        expect(Math.min(COMFORT, enterFit(d, u(700, 1200), u(1900, 2200), c, turn).inside.margin)).toBeLessThanOrEqual(insideFit(d, c, turn).margin + 15.01); // insideFit ignores a lean that gains less than 15
    }
  });
});

it('carries a sofa up the stairs long side first', () => {
  const f = flightFit([2200, 850, 950], 900, 2000, 'any');
  expect(f.margin).toBeGreaterThan(0);
  expect(f.pose.ext[2]).toBeGreaterThan(f.pose.ext[1]);
});

describe('writing lengths', () => {
  it('gives a fraction back the way it was typed', () => {
    const f = makeFormat('in', true);
    for (const s of ['32 1/4', '80 3/8', '1/16', '32,5', '7']) expect(f.num(f.parse(s)!)).toBe(s);
    expect(f.num(860)).toBe('33,9');
  });
  it.each([['32 inç', true, 812.8], ['32 İNÇ', true, 812.8], ['2,5 fit', true, 762], ['1,200', false, 30480]] as const)('reads %s', (s, comma, mm) => expect(parseLength(s, 'in', comma)).toBeCloseTo(mm, 3));
  it.each([['32 inches', 'in', 812.8], ['5 feet', 'in', 1524], ['3’ 2”', 'in', 965.2], ["3'2 1/2\"", 'in', 977.9], ["5'11", 'cm', 1803.4]] as const)('reads %s', (s, u, mm) => expect(parseLength(s, u)).toBeCloseTo(mm, 3));
  it('uses the big unit for long ones', () => {
    expect(makeFormat('cm', true).len(144520, 0)).toBe('144,5 m');
    expect(makeFormat('cm', false).len(9990, 0)).toBe('999 cm');
    expect(makeFormat('in', false).len(7112)).toBe('23 ft 4 in');
    expect(makeFormat('in', false).len(7315.2)).toBe('24 ft');
  });
});
