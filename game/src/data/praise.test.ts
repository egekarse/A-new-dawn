import { expect, test } from 'vitest';
import { lineUnder } from './praise';

const all = (star: boolean, heading: number | null) => [...new Set(Array.from({ length: 60 }, (_, i) => lineUnder({ star, heading, luck: i / 60 })))].sort();

test('every line gets its turn', () => {
  for (const star of [true, false]) expect([...new Set([null, 0, 1, 2, 3, 4].flatMap((h) => all(star, h)))].sort()).toEqual([0, 1, 2, 3, 4, 5]);
});

test('a line never repeats its heading', () => {
  // Perfect match! / Solved without hints!, Star earned!
  expect(all(true, 0)).toEqual([0, 4]);
  expect(all(true, 4)).not.toContain(2);
  expect(all(false, 0)).toEqual([0, 1, 3, 4, 5]);
  // Nicely done! / not Beautifully done!
  expect(all(false, 1)).toEqual([0, 1, 2, 3, 5]);
  expect(all(false, null)).toEqual([0, 3, 4, 5]);
});
