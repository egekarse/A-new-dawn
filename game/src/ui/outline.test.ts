import { expect, it } from 'vitest';
import { FAMILIES } from '../engine/game';
import { keyToPoints, turned, TURNS } from '../engine/shape';
import { outline } from './outline';

it('closes every outline, holes and corner contacts included', () => {
  for (const k of FAMILIES.flat())
    for (const t of TURNS) {
      const d = outline(turned(keyToPoints(k), t), 40, 2, 10, 5, 3);
      expect(d).toMatch(/^(M[^MZ]+Z)+$/);
      expect(d).not.toContain('NaN');
    }
  // A ring has two loops; two squares that meet at a corner stay two.
  const ring = [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]] as [number, number][];
  expect(outline(ring, 40, 2, 10, 5).match(/M/g)).toHaveLength(2);
  expect(outline([[0, 0], [1, 1]], 40, 2, 10, 5).match(/M/g)).toHaveLength(2);
});
