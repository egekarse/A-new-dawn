import { describe, expect, it } from 'vitest';
import { countText, makeFormat, parseLength } from '../src/engine/format';
import { handFromHeight, learn } from '../src/engine/hand';
import { exampleHome, EXAMPLE_WAY, initialState, readState } from '../src/store/model';
import { en } from '../src/i18n/en';
import { tr } from '../src/i18n/tr';

describe('saved data', () => {
  it('survives a round trip', () => {
    const s = initialState();
    s.hand = handFromHeight(1750);
    s.hand.span = learn('span', s.hand.span, { count: 5, mm: 1010, at: 5 });
    s.places = exampleHome({ door: 'Ğ', lift: 'l', corner: 'c', niche: 'n', boot: 'b' });
    s.way = [...EXAMPLE_WAY];
    s.items = [{ ...s.draft, id: 'a', strip: { w: 0, d: 0, h: 70 } }];
    s.screens = { '390x844': 6.2 };
    expect(readState(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('refuses other files and drops broken entries', () => {
    expect(readState(null)).toBeNull();
    expect(readState([])).toBeNull();
    expect(readState({ hello: 1 })).toBeNull();
    const s = readState({ ...initialState(), places: [{ id: 'x', kind: '__proto__' }, { id: 'y', kind: 'opening', m: { w: { mm: 'NaN' } } }], way: ['gone', 'y', 'y'], items: [1, null] })!;
    expect(s.places.map((p) => p.id)).toEqual(['y']);
    expect(s.places[0]!.m).toEqual({});
    expect(s.way).toEqual(['y']);
    expect(s.items).toEqual([]);
  });
});

describe('numbers', () => {
  it('reads what people type', () => {
    expect(parseLength('92', 'cm')).toBe(920);
    expect(parseLength('92,5', 'cm')).toBe(925);
    expect(parseLength('1.2 m', 'cm')).toBe(1200);
    expect(parseLength('0.925 m', 'cm')).toBe(925);
    expect(parseLength('1.250', 'cm', true)).toBe(12500);
    expect(parseLength('36', 'in')).toBeCloseTo(914.4);
    expect(parseLength(`5'10"`, 'in')).toBeCloseTo(1778);
    for (const bad of ['', 'abc', '-3', '0', '1e9', '9'.repeat(20)]) expect(parseLength(bad, 'cm')).toBeNull();
  });
  it('writes only the digits a range supports', () => {
    const f = makeFormat('cm', true);
    expect(f.measure({ mm: 923, err: 35, how: 'span' })).toBe('92 cm');
    expect(f.measure({ mm: 923, err: 3, how: 'tape' })).toBe('92,3 cm');
    expect(f.fine(4)).toBe('4 mm');
    expect(countText(4.75, false)).toBe('4¾');
    expect(countText(0.5, false)).toBe('½');
    expect(countText(4.33, true)).toBe('4,3');
  });
});

describe('languages', () => {
  const shape = (o: unknown): unknown =>
    typeof o === 'function' ? 'f' : Array.isArray(o) ? o.length : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : typeof o;
  it('have the same shape and no empty text', () => {
    expect(shape(tr)).toEqual(shape(en));
    const walk = (o: unknown): void => {
      if (typeof o === 'string') expect(o.trim()).not.toBe('');
      else if (o && typeof o === 'object') Object.values(o).forEach(walk);
    };
    walk(en);
    walk(tr);
  });
});
