/** What a player is shown once, the first time it matters. Each lesson plays a tiny game of its own with the real rules. */
import { levelGame, type Game, type LevelData, type PieceKind } from '../engine/game';
import { FREE_LEVELS } from '../shop/rules';
import { LEVELS } from './levels';

export type LessonId = 'match' | 'turn' | 'mirror' | 'once' | 'cut' | 'bridge' | 'lives' | 'stone' | 'both' | 'order' | 'layers' | 'fifth';
export type Move = { turn: true } | { put: PieceKind; at: number[] } | { cut: number };
export type Scene = Omit<LevelData, 'a'> & { moves: Move[]; /** This pair is the fifth one of a long game. */ fifth?: boolean };

/**
 * Which levels need a rule. It is asked of the level itself, not kept as a list of level numbers: up to three levels can
 * be skipped, and whoever skips the one that brings a rule still has to meet it before the next that uses it.
 * `match` is what the guided first level shows; its card and `fifth` belong to the long games.
 */
const NEEDS: Partial<Record<LessonId, (l: LevelData, i: number) => boolean>> = {
  match: () => true,
  turn: (l) => /[2IL]/.test(l.p),
  mirror: (_, i) => i >= 5,
  once: (l, i) => !!l.u || i >= 14,
  cut: (l) => !!l.s,
  bridge: (_, i) => i >= 10,
  lives: (_, i) => i >= FREE_LEVELS,
  stone: (l) => l.b.includes('#'),
  both: (l) => !!l.s && !!l.p,
  order: (l) => !!l.o,
  layers: (l) => l.b.includes('O'),
};

export const SCENES: Record<Exclude<LessonId, 'lives'>, Scene> = {
  match: { b: 'oo../..../...o', p: '1', moves: [{ put: '1', at: [10] }] },
  turn: { b: 'o..../o..../o...o', p: '2', moves: [{ turn: true }, { put: '2', at: [4, 9] }] },
  mirror: { b: 'o.ooo/o..../oo...', p: '1', moves: [{ put: '1', at: [9] }] },
  once: { b: 'o...o/.....', p: '11', u: ['1'], moves: [{ put: '1', at: [1] }, { put: '1', at: [3] }] },
  cut: { b: 'ooooo', p: '', s: 1, moves: [{ cut: 2 }] },
  bridge: { b: 'o.o.o/....o/....o', p: '1', moves: [{ put: '1', at: [1] }] },
  stone: { b: 'oo#o./.....', p: '1', moves: [{ put: '1', at: [4] }] },
  both: { b: 'oooo/....', p: '1', s: 1, moves: [{ cut: 1 }, { put: '1', at: [4] }] },
  order: { b: 'oo.../...../....o', p: '12', o: 1, moves: [{ put: '1', at: [2] }, { put: '2', at: [12, 13] }] },
  layers: { b: 'Oo..O/.....', p: '1', moves: [{ put: '1', at: [3] }] },
  fifth: { b: 'oo..o/.....', p: '1', fifth: true, moves: [{ put: '1', at: [3] }] },
};

export function sceneGame(s: Scene): Game {
  const g = levelGame({ ...s, a: [] });
  return s.fifth ? { ...g, mode: 'endless', log: [1, 2, 3, 4] } : g;
}

type Known = { seen: readonly string[]; solved: readonly number[] };

/** Someone who solved a level with a rule in it has understood that rule, even if they never saw the card. */
export const knows = (id: LessonId, d: Known) => d.seen.includes(id) || d.solved.some((i) => LEVELS[i] && !!NEEDS[id]?.(LEVELS[i], i));

/** The rule that this level is the first to use. */
export const debutOf = (i: number): LessonId | null => (Object.keys(NEEDS) as LessonId[]).find((id) => id !== 'match' && LEVELS.findIndex(NEEDS[id]!) === i) ?? null;

/** The first rule of this level that the player has not met yet. */
export const lessonFor = (i: number, d: Known): LessonId | null =>
  (Object.keys(NEEDS) as LessonId[]).find((id) => id !== 'match' && NEEDS[id]!(LEVELS[i]!, i) && !knows(id, d)) ?? null;

/** Rules the player's own hand learns in the level that brings them. Lives and the stone of the long games are only told. */
export const coached = (id: LessonId | null): id is LessonId => !!id && id !== 'lives' && id !== 'match' && id !== 'fifth';

const ORDER: readonly LessonId[] = ['match', 'turn', 'mirror', 'once', 'cut', 'bridge', 'lives', 'stone', 'both', 'order', 'layers', 'fifth'];
/** The cards to look at again: all rules the player has met, or those of one level. */
export const metRules = (d: Known, level?: number): LessonId[] => ORDER.filter((id) => (level === undefined ? knows(id, d) : id !== 'fifth' && (NEEDS[id]!(LEVELS[level]!, level))));
