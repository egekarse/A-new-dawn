import { expect, it } from 'vitest';
import { fit, isNext, place, snip, STONE } from '../engine/game';
import { debutOf, knows, lessonFor, SCENES, sceneGame } from './lessons';
import { LEVELS } from './levels';

it('every lesson plays by the rules and ends with a pair, or with two where one sheet lies on another', () => {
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
    expect(pairs, name).toBe(name === 'layers' ? 2 : 1);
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
it('meets every rule before the first level that uses it, also after skipping', () => {
  const met: string[] = [];
  LEVELS.forEach((_, i) => {
    for (let id = lessonFor(i, { seen: met, solved: [] }); id; id = lessonFor(i, { seen: met, solved: [] })) {
      expect(debutOf(i)).toBe(id);
      met.push(`${i + 1} ${id}`, id);
    }
  });
  expect(met.filter((m) => m.includes(' '))).toEqual(['3 turn', '6 mirror', '8 once', '10 cut', '11 bridge', '16 lives', '77 stone', '106 both', '121 order', '151 layers']);
  // Levels 1 and 2 solved, 3 to 5 skipped: turning still comes first, then the mirror.
  expect(lessonFor(6, { seen: [], solved: [0, 1] })).toBe('turn');
  expect(lessonFor(5, { seen: [], solved: [0, 1] })).toBe('mirror');
});
