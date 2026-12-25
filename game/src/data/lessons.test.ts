import { expect, it } from 'vitest';
import { fit, isNext, place, snip, STONE } from '../engine/game';
import { knows, SCENES, sceneGame } from './lessons';

it('every lesson plays by the rules and ends with a pair', () => {
  for (const [name, s] of Object.entries(SCENES)) {
    let g = sceneGame(s);
    let pairs = 0;
    for (const m of s.moves) {
      if ('turn' in m) g = { ...g, tray: g.tray.map((p, i) => (p && !i ? { ...p, rot: (p.rot + 1) % 4 } : p)) };
      else if ('cut' in m) {
        const o = snip(g, m.cut);
        pairs += o.pairs.length;
        g = o.game;
      } else {
        const slot = g.tray.findIndex((p) => p?.kind === m.put);
        expect(isNext(g, slot), name).toBe(true);
        const x = Math.min(...m.at.map((c) => c % g.w));
        const y = Math.min(...m.at.map((c) => Math.floor(c / g.w)));
        expect(fit(g, g.tray[slot]!, x, y)?.sort((a, b) => a - b), name).toEqual(m.at);
        const o = place(g, slot, m.at);
        pairs += o.pairs.length;
        g = o.game;
      }
    }
    expect(pairs, name).toBe(1);
    expect(g.cells.some((c) => c > 0), name).toBe(false);
    expect(g.tray.some(Boolean), name).toBe(false);
    if (name === 'fifth') expect(g.cells).toContain(STONE);
  }
});
it('comes only once', () => {
  expect(knows('cut', { seen: [], solved: [0] })).toBe(false);
  expect(knows('cut', { seen: ['cut'], solved: [] })).toBe(true);
  expect(knows('cut', { seen: [], solved: [9] })).toBe(true);
  expect(knows('fifth', { seen: [], solved: [9] })).toBe(false);
});
