import { expect, it } from 'vitest';
import { monthGrid, shift, streakOf } from './days';

const r = (day: string, late = false) => ({ day, score: 1, log: [1], late });

it('counts days in a row, over the end of a month and only those played on time', () => {
  const list = [r('2026-12-30'), r('2026-12-31'), r('2027-01-01')];
  expect(streakOf(list, '2027-01-01')).toBe(3);
  expect(streakOf(list, '2027-01-02')).toBe(3);
  expect(streakOf(list, '2027-01-03')).toBe(0);
  expect(streakOf([...list, r('2026-12-29', true)], '2027-01-01')).toBe(3);
});
it('moves days across months and leap years', () => {
  expect(shift('2028-02-28', 1)).toBe('2028-02-29');
  expect(shift('2027-01-01', -1)).toBe('2026-12-31');
});
it('lays a month out from Monday', () => {
  const g = monthGrid('2026-12-25');
  expect(g.indexOf('2026-12-01')).toBe(1);
  expect(g.filter(Boolean)).toHaveLength(31);
  expect(g.at(-1)).toBe('2026-12-31');
});
