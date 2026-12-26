import { expect, it, vi } from 'vitest';
import { fitsAnywhere, levelGame, neighbours, place, snip, VOID, type LevelData } from '../engine/game';
import { STRINGS } from '../i18n';
import { CHAPTER_PAPER } from '../ui/theme';
import { CHAPTERS, LEVELS, PER_CHAPTER } from './levels';

vi.mock('expo-localization', () => ({ getLocales: () => [], getCalendars: () => [] }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));

const chapter = (name: string) => {
  const at = STRINGS.en.chapters.indexOf(name) * PER_CHAPTER;
  expect(at, name).toBeGreaterThanOrEqual(0);
  const all = LEVELS.slice(at, at + PER_CHAPTER);
  expect(all, name).toHaveLength(PER_CHAPTER);
  return all;
};
/** The pairs of every step of the stored solution. */
function played(l: LevelData) {
  let g = levelGame(l);
  return l.a.map(([kind, ...cells]) => {
    const o = kind === 'x' ? snip(g, cells[0] as number) : place(g, g.tray.findIndex((p) => p?.kind === kind), cells as number[]);
    g = o.game;
    return o.pairs;
  });
}

it('has whole chapters, each with a name, a note and a colour', () => {
  expect(LEVELS).toHaveLength(CHAPTERS * PER_CHAPTER);
  for (const s of [STRINGS.en, STRINGS.tr]) {
    expect(s.chapters).toHaveLength(CHAPTERS);
    expect(s.chapterNotes).toHaveLength(CHAPTERS);
  }
  expect(CHAPTER_PAPER).toHaveLength(CHAPTERS);
});
it('never asks the same thing twice after the first tour', () => {
  const all = LEVELS.map((l) => `${l.b} ${l.p} ${l.u?.join() ?? ''}`);
  expect(all.flatMap((l, i) => (i >= 150 && all.indexOf(l) !== i ? [i + 1] : []))).toEqual([]);
});
it('keeps what the notes of the later chapters promise', () => {
  for (const l of chapter('Mirrors')) expect(played(l).flat().every((p) => p.turn.flip), l.b).toBe(true);
  for (const l of chapter('Two at once')) expect(played(l).some((p) => p.length > 1), l.b).toBe(true);
  for (const l of chapter('Letters')) expect(l.b).not.toMatch(/[o#]/);
  for (const l of chapter('Second look')) expect(l.u?.length, l.b).toBeGreaterThan(0);
  for (const l of chapter('Right moment')) expect([l.o, l.s], l.b).toEqual([1, 1]);
  for (const l of chapter('Islands')) {
    const g = levelGame(l);
    // Water splits the board: from the first square, some others cannot be reached.
    const land = g.cells.flatMap((c, i) => (c === VOID ? [] : [i]));
    const reached = new Set([land[0]!]);
    for (const c of reached) for (const n of neighbours(g, c)) if (g.cells[n] !== VOID) reached.add(n);
    expect(reached.size, l.b).toBeLessThan(land.length);
  }
  for (const l of chapter('Tight squeeze')) {
    const g = levelGame(l);
    const fits = g.tray.map((p) => fitsAnywhere(g, p!));
    expect([fits.includes(true), fits.includes(false)], l.b).toEqual([true, true]);
  }
  for (const l of chapter('Giants')) {
    const pairs = played(l).flat();
    expect(pairs, l.b).toHaveLength(1);
    expect(pairs[0]!.size, l.b).toBeGreaterThanOrEqual(8);
  }
});
