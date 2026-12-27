import { describe, expect, it } from 'vitest';
import { blobsOf, points } from './game';
import { sceneOf } from './scene';
import { shapeKey } from './shape';

const all = Array.from({ length: 300 }, (_, i) => sceneOf(i * 7919));

describe('scenes for the home screen', () => {
  it('ends every one with a pair, and never begins with one', () => {
    for (const s of all) {
      expect(s.after.pairs).toHaveLength(1);
      expect(s.piece.every((c) => s.before.cells[c] === 0)).toBe(true);
      const keys = [...blobsOf(s.before).values()].map((c) => shapeKey(points(s.before, c)));
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it('hardly ever shows the same twice', () => {
    expect(new Set(all.map((s) => s.before.cells.map((c) => (c ? 1 : 0)).join('') + s.piece)).size).toBeGreaterThan(280);
  });
  it('is the same for the same seed', () => {
    expect(sceneOf(5)).toEqual(sceneOf(5));
  });
});
