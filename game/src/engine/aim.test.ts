import { describe, expect, it } from 'vitest';
import { aimFor, STICK_DROP } from './aim';
import { newGame, STONE, type Game } from './game';

const game = (): Game => {
  const g = newGame('endless', 1);
  return { ...g, cells: g.cells.map(() => 0), tray: [{ id: 1, kind: '1', rot: 0 }] };
};

describe('aimFor', () => {
  it('takes the nearest spot, and none that is too far', () => {
    expect(aimFor(game(), 0, 1.4, 2.1)?.at).toEqual({ x: 1, y: 2 });
    expect(aimFor(game(), 0, -0.9, 2)).toBeNull();
  });

  it('takes the next free spot when the nearest is taken', () => {
    const g = game();
    g.cells[2 * g.w + 1] = STONE;
    expect(aimFor(g, 0, 1.4, 2)?.at).toEqual({ x: 2, y: 2 });
  });

  it('does not flicker on the border between two spots', () => {
    const g = game();
    let last = aimFor(g, 0, 1.4, 2);
    const seen = [1.52, 1.48, 1.54, 1.47].map((x) => (last = aimFor(g, 0, x, 2, last))?.at.x);
    expect(seen).toEqual([1, 1, 1, 1]);
    expect(aimFor(g, 0, 1.6, 2, last)?.at.x).toBe(2);
  });

  it('lands where the preview was when the finger rolls as it leaves', () => {
    const g = game();
    const last = aimFor(g, 0, 1.3, 2);
    expect(aimFor(g, 0, 1.65, 2, last, STICK_DROP)?.at.x).toBe(1);
    expect(aimFor(g, 0, 1.8, 2, last, STICK_DROP)?.at.x).toBe(2);
  });
});
