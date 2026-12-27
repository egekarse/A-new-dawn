import { expect, test } from 'vitest';
import { praise } from './praise';

const all = (star: boolean, chapter = false) => {
  const found = new Set<string>();
  for (let a = 0; a < 60; a++) for (let b = 0; b < 60; b++) {
    const { heading, line } = praise({ star, chapter, headings: 6, lines: star ? 6 : 5, luck: [a / 60, b / 60] });
    found.add(`${heading} ${line}`);
  }
  return found;
};

test('every heading and every line come up', () => {
  expect(all(true).size).toBe(35);
  expect(all(false).size).toBe(30);
});

test('a line never repeats its heading', () => {
  // Muhteşem! / Mükemmel çözüm!
  expect(all(true).has('1 2')).toBe(false);
  // Matched shapes: Complete! / Level complete!, All matched!
  expect(new Set([...all(false, true)].map((k) => k.split(' ')[1]))).toEqual(new Set(['0', '3', '4']));
});
