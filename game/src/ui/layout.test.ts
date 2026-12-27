import { expect, it } from 'vitest';
import { LEVELS } from '../data/levels';
import { gameLayout, type GameLayout } from './layout';

/** Every level, and the long game of Endless and Daily. */
const all = (W: number, H: number, top: number, bottom: number): GameLayout[] => {
  const at = (w: number, h: number, n: number, info: number, most: number, tool: boolean) => gameLayout(W, H, { top, bottom, left: 0, right: 0 }, w, h, n, info, most, true, tool);
  return [at(7, 7, 3, 96, 150, false), ...LEVELS.map((l) => at(l.b.split('/')[0]!.length, l.b.split('/').length, l.p.length, 84, 92, !!l.s))];
};

it.each([
  [376, 822, 2, 48],
  [360, 740, 24, 48],
  [390, 844, 47, 34],
  [412, 915, 24, 24],
])('keeps the help buttons below the tray on a phone of %i x %i, in every game', (W, H, top, bottom) => {
  for (const { help, tray, board, info, tool, rest, u } of all(W, H, top, bottom)) {
    expect(help).not.toBeNull();
    expect(help!.y + help!.h).toBeLessThanOrEqual(H - bottom);
    expect(tray.y + tray.h).toBeLessThanOrEqual(help!.y);
    expect(board.y + board.h).toBeLessThan(tray.y);
    expect(info.y + info.h).toBeLessThan((tool ?? board).y);
    // Still big enough to see and grab: two cells are about a fingertip.
    expect(rest * u).toBeGreaterThan(14.5);
    expect(u).toBeGreaterThan(32);
  }
});
it('has them in the header on a low phone, in every game', () => {
  for (const { help } of all(360, 640, 24, 0)) expect(help).toBeNull();
});
