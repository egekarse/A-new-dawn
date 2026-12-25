import { describe, expect, it } from 'vitest';
import { compare } from '../src/engine/against';
import { parseLength } from '../src/engine/format';
import { tape } from '../src/engine/hand';
import { exampleHome, initialState, keptSizes, readState } from '../src/store/model';

const m = (mm: number, err: number) => ({ mm, err, how: 'span' as const });

describe('comparing with a kept size', () => {
  it('only calls it shorter or longer when the ranges say so', () => {
    expect(compare(m(640, 30), m(720, 0))).toMatchObject({ way: 'shorter', lo: 50, hi: 110 });
    expect(compare(m(800, 30), m(720, 40))).toMatchObject({ way: 'longer', lo: 30, hi: 130 });
    expect(compare(m(700, 30), m(720, 0))).toMatchObject({ way: 'same', leans: 'shorter', lo: 50, hi: 10 });
    expect(compare(m(730, 30), m(720, 0)).leans).toBeUndefined();
  });
  it('is right about nine times in ten, like every range here', () => {
    let seed = 7;
    const u = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    const z = () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u());
    let held = 0, leaned = 0, right = 0;
    for (let i = 0; i < 20000; i++) {
      const a = 500 + 500 * u(), b = 500 + 500 * u(), ea = 5 + 40 * u(), eb = 5 + 40 * u();
      const g = compare(m(a + (z() * ea) / 1.645, ea), m(b + (z() * eb) / 1.645, eb));
      const d = a - b;
      if (g.way === 'same' && g.leans) { leaned++; right += Number((d < 0) === (g.leans === 'shorter')); }
      held += Number(g.way === 'same' ? d >= -g.lo && d <= g.hi : g.way === 'longer' ? d >= g.lo && d <= g.hi : -d >= g.lo && -d <= g.hi);
    }
    expect(held / 20000).toBeGreaterThan(0.89);
    expect(held / 20000).toBeLessThan(0.91);
    expect(right / leaned).toBeGreaterThan(0.75);
  });
  it('offers every kept size once, and remembers the choice', () => {
    const s = { ...initialState(), places: exampleHome({ door: 'a', lift: 'b', corner: 'c', niche: 'd', boot: 'e' }), notes: [{ id: 'q', name: 'Rug', m: tape(1400), createdAt: 1 }] };
    const all = keptSizes(s);
    expect(all).toHaveLength(1 + 5 + 2 + 3 + 3 + 5);
    expect(new Set(all.map((k) => k.key)).size).toBe(all.length);
    expect(readState(JSON.parse(JSON.stringify({ ...s, against: 'n:q' })))!.against).toBe('n:q');
    const long = readState(JSON.parse(JSON.stringify({ ...s, notes: [{ id: 'q', name: 'Garden', m: tape(144500), createdAt: 1 }] })))!;
    expect(long.notes[0]!.m.mm).toBe(144500);
    expect(readState(JSON.parse(JSON.stringify({ ...s, against: undefined })))!.against).toBe('');
  });
});

describe('fractions of an inch', () => {
  it.each([['32 1/2', 32.5], ['32½', 32.5], ['32-1/2"', 32.5], ['1/2', 0.5], ["5' 3 1/4\"", 63.25], ["6' 2", 74], ['3/8 in', 0.375]])('%s', (text, inches) => {
    expect(parseLength(text, 'in')).toBeCloseTo(inches * 25.4, 6);
  });
  it.each(['3/2', '1/0', '1/', '/2', '1/2/3', 'a 1/2'])('%s is not a length', (text) => expect(parseLength(text, 'in')).toBeNull());
});
