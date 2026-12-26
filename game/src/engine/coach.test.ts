import { expect, it } from 'vitest';
import { coached, debutOf } from '../data/lessons';
import { LEVELS } from '../data/levels';
import { coachFor } from './coach';
import { fit, levelGame, place, snip, status, type Game } from './game';

it('leads through every level that brings a rule, one touch at a time', () => {
  const led: number[] = [];
  LEVELS.forEach((l, i) => {
    if (!coached(debutOf(i))) return;
    led.push(i + 1);
    let g = levelGame(l);
    let cutting = !g.tray.some(Boolean);
    for (let n = 0; n < 40 && status(g) !== 'won'; n++) {
      const c = coachFor(l, g, [], cutting)!;
      expect(c, `level ${i + 1}`).toBeTruthy();
      if (c.do === 'scissors') cutting = true;
      else if (c.do === 'cut') {
        g = snip(g, c.step.cells[0]!).game;
        cutting = false;
      } else if (c.do === 'turn') g = { ...g, tray: g.tray.map((p, k) => (p && k === c.slot ? { ...p, rot: (p.rot + 1) % 4 } : p)) };
      else if (c.do === 'put') g = place(g, c.slot, c.step.cells).game;
    }
    expect(status(g), `level ${i + 1}`).toBe('won');
  });
  expect(led).toEqual([3, 6, 8, 10, 11, 77, 106, 121, 151]);
});
it('asks for the step back after a move that leads nowhere', () => {
  const l = LEVELS[2]!;
  const g = levelGame(l);
  const after = Array.from({ length: 25 }, (_, c) => fit(g, g.tray[0]!, c % g.w, Math.floor(c / g.w))).flatMap((cells): Game[] => (cells ? [place(g, 0, cells).game] : [])).find((x) => status(x) !== 'won')!;
  expect(coachFor(l, after, [g], false)).toEqual({ do: 'undo' });
});
