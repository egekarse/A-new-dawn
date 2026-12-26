import { expect, it } from 'vitest';
import { goalOf, monthGrid, shift, streakOf } from './days';

const r = (day: string, late = false) => ({ day, score: 1, log: [1], late });

it('counts days in a row, over the end of a month and only those played on time', () => {
  const list = [r('2026-12-30'), r('2026-12-31'), r('2027-01-01')];
  expect(streakOf(list, '2027-01-01')).toBe(3);
  expect(streakOf(list, '2027-01-02')).toBe(3);
  expect(streakOf(list, '2027-01-03')).toBe(0);
  expect(streakOf([...list, r('2026-12-29', true)], '2027-01-01')).toBe(3);
});
it('has a goal for every day of the first years and none before or after', () => {
  expect(goalOf('2026-11-30')).toBeNull();
  for (let d = '2026-12-01'; d < '2031-11-01'; d = shift(d, 1)) expect(goalOf(d), d).toBeGreaterThanOrEqual(140);
  expect(goalOf('2040-01-01')).toBeNull();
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
