import { expect, it } from 'vitest';
import { shapeKey } from './engine/shape';
import { pairPicture } from './share';

it('draws the largest pair upright, side by side and mirrored', () => {
  const l = shapeKey([[0, 0], [1, 0], [2, 0], [0, 1]]);
  expect(pairPicture(['1', l, '3'])).toBe('🟦🟦⬜🟦🟦\n🟦⬜⬜⬜🟦\n🟦⬜⬜⬜🟦');
});
it('draws nothing for a game without pairs', () => expect(pairPicture([])).toBe(''));
