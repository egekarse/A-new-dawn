/**
 * Reads a save that may be old, damaged, or from before the levels changed. Whatever cannot be used is left out. The menu draws
 * the level in progress, so one bad game in here would otherwise stop the app at every start, with no way out for the player.
 */
import { LEVELS } from './data/levels';
import { levelGame, PIECES, type Game } from './engine/game';
import type { Attempt, Data } from './store';

const number = (n: unknown): n is number => Number.isFinite(n);

const playable = (g: Game | null | undefined): g is Game =>
  !!g &&
  [g.w, g.h, g.nextId, g.rng, g.score, g.snips, g.placed].every(number) &&
  [g.cells, g.tray, g.used, g.log].every(Array.isArray) &&
  g.cells.length === g.w * g.h &&
  g.cells.every(number) &&
  (g.under === undefined || (Array.isArray(g.under) && g.under.every((c) => g.cells[c]! > 0))) &&
  g.tray.every((p) => p === null || (!!p && p.kind in PIECES && number(p.rot) && number(p.id)));

/** What a level looks like before the first move, however its pieces are turned. */
const beginning = (g: Game) => JSON.stringify([g.w, g.h, g.cells.map((c) => Math.min(c, 1)), g.under ?? [], g.tray.map((p) => p?.kind), g.snips, g.used, !!g.inOrder]);

/** An attempt at a level that is another one by now would show the old board under the new number, and no hint would fit. */
const current = (a: Attempt | undefined, index: string): boolean => {
  const level = LEVELS[Number(index)];
  return !!level && !!a && playable(a.game) && Array.isArray(a.past) && a.past.every(playable) && beginning(a.past[0] ?? a.game) === beginning(levelGame(level));
};

const like = (a: unknown, b: unknown) => a !== null && typeof a === typeof b && Array.isArray(a) === Array.isArray(b) && (typeof a !== 'number' || number(a));
/** Every part of `old` that is of the kind it should be. The rest is as in `fresh`. */
const keep = <T extends object>(old: Partial<T> | undefined, fresh: T): T =>
  ({ ...old, ...Object.fromEntries(Object.entries(fresh).map(([k, v]) => [k, like(old?.[k as keyof T], v) ? old![k as keyof T] : v])) }) as T;

export function repair(old: Partial<Data>, fresh: Data): Data {
  const d = keep(old, fresh);
  const long = (x: Data['daily']) => (x && typeof x.day === 'string' && playable(x.game) ? x : null);
  return {
    ...d,
    settings: keep(old.settings, fresh.settings),
    wallet: keep(old.wallet, fresh.wallet),
    solved: d.solved.filter((i) => Number.isInteger(i) && i >= 0),
    results: d.results.filter((r) => !!r && typeof r.day === 'string' && number(r.score) && Array.isArray(r.log)),
    endless: playable(d.endless) ? d.endless : null,
    stage: playable(d.stage) ? d.stage : null,
    daily: long(d.daily),
    past: long(d.past),
    open: Object.fromEntries(Object.entries(d.open).filter(([i, a]) => current(a, i))),
    link: d.link && typeof d.link.dev === 'string' && number(d.link.epoch) && !!d.link.parts ? d.link : null,
  };
}
