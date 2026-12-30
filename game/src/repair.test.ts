import { expect, it, vi } from 'vitest';
import { LEVELS } from './data/levels';
import { fit, levelGame, newGame, place, type Game } from './engine/game';
import { NEW_WALLET } from './shop/rules';
import type { Attempt, Data } from './store';

const box = vi.hoisted(() => ({ text: null as string | null }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async () => box.text, setItem: async (_: string, t: string) => void (box.text = t) } }));

/** Starts the game with this save, as a phone would. */
async function start(save: unknown): Promise<Data> {
  box.text = typeof save === 'string' ? save : JSON.stringify(save);
  vi.resetModules();
  const store = await import('./store');
  await store.load();
  return store.getData();
}
function begun(i: number): Attempt {
  const g = levelGame(LEVELS[i]!);
  for (let c = 0; ; c++) {
    const cells = fit(g, g.tray[0]!, c % g.w, Math.floor(c / g.w));
    if (cells) return { game: place(g, 0, cells).game, past: [g], undos: 4, helped: true };
  }
}

it('brings back a whole save as it was', async () => {
  const day = { day: '2026-12-26', game: newGame('daily', 5) };
  const save = { v: 1, solved: [0, 1], best: 90, album: { '3': 2 }, endless: newGame('endless', 7), stage: newGame('endless', 8), daily: day, past: null, open: { '20': begun(20) }, results: [{ day: '2026-12-25', score: 80, log: [1, 2] }], wallet: { ...NEW_WALLET, lives: 3, receipts: ['a'] }, link: { dev: 'x', epoch: 1, parts: {} }, seen: ['cut'] };
  const d = await start(save);
  expect(d).toMatchObject(save);
  // What this version added since then is there as well.
  expect(d.settings.sound).toBe(true);
});
it('gives nobody music who had the sound off before there was any', async () => {
  expect((await start({ v: 1, settings: { sound: false } })).settings).toMatchObject({ sound: false, music: false });
  expect((await start({ v: 1, settings: { sound: true } })).settings.music).toBe(true);
  expect((await start({ v: 1, settings: { sound: false, music: true } })).settings.music).toBe(true);
  expect((await start({ v: 1 })).settings.music).toBe(true);
  // The bars came later. A save from before is as loud as it was.
  expect((await start({ v: 1, settings: { sound: false, music: true } })).settings).toMatchObject({ sound: false, soundLevel: 1, musicLevel: 1 });
});
it('leaves out what is broken and keeps the rest', async () => {
  const cut = (g: Game) => ({ ...g, cells: g.cells.slice(3) });
  const d = await start({
    v: 1,
    solved: [0, null, 4],
    best: null,
    album: [],
    endless: cut(newGame('endless', 7)),
    daily: { day: '2026-12-26' },
    results: [null, { day: '2026-12-25', score: 80, log: [1] }],
    open: { '20': { ...begun(20), past: [null] }, '21': begun(21), '150': begun(150), '151': { ...begun(151), game: { ...begun(151).game, under: 'x' } }, '9999': begun(3) },
    wallet: { lives: null, hints: 9, receipts: 'x', noAds: true },
    settings: null,
  });
  expect(d.solved).toEqual([0, 4]);
  expect([d.best, d.endless, d.daily, d.album]).toEqual([0, null, null, {}]);
  expect(d.results).toHaveLength(1);
  // Level 151 is the first one with a second sheet of paper on some squares.
  expect(d.open['150']!.past[0]!.under).toBeTruthy();
  expect(Object.keys(d.open)).toEqual(['21', '150']);
  expect(d.wallet).toEqual({ ...NEW_WALLET, hints: 9, noAds: true });
  expect(d.settings.lang).toBe('system');
});
it('forgets an attempt at a level that is another one by now', async () => {
  expect((await start({ v: 1, open: { '20': begun(22), '22': begun(22) } })).open).toHaveProperty('22');
  expect((await start({ v: 1, open: { '20': begun(22), '22': begun(22) } })).open).not.toHaveProperty('20');
});
it('starts fresh when nothing can be read', async () => {
  for (const s of ['', 'null', '{"v":1', '[]', '7']) expect((await start(s)).solved, s).toEqual([]);
});
