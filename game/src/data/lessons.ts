/** What a player is shown once, the first time it matters. Each lesson plays a tiny game of its own with the real rules. */
import { levelGame, type Game, type LevelData, type PieceKind } from '../engine/game';

export type LessonId = 'turn' | 'mirror' | 'once' | 'cut' | 'lives' | 'stone' | 'order' | 'fifth';
export type Move = { turn: true } | { put: PieceKind; at: number[] } | { cut: number };
export type Scene = Omit<LevelData, 'a'> & { moves: Move[]; /** This pair is the fifth one of a long game. */ fifth?: boolean };

/** Level, as numbered on screen, and the lesson that comes with it. `fifth` belongs to the long games. */
export const LESSON_AT: Record<number, LessonId> = { 3: 'turn', 6: 'mirror', 8: 'once', 10: 'cut', 16: 'lives', 91: 'stone', 121: 'order' };

export const SCENES: Record<Exclude<LessonId, 'lives'>, Scene> = {
  turn: { b: 'o..../o..../o...o', p: '2', moves: [{ turn: true }, { put: '2', at: [4, 9] }] },
  mirror: { b: 'o.ooo/o..../oo...', p: '1', moves: [{ put: '1', at: [9] }] },
  once: { b: 'o...o/.....', p: '11', u: ['1'], moves: [{ put: '1', at: [1] }, { put: '1', at: [3] }] },
  cut: { b: 'ooooo', p: '', s: 1, moves: [{ cut: 2 }] },
  stone: { b: 'oo#o./.....', p: '1', moves: [{ put: '1', at: [4] }] },
  order: { b: 'oo.../...../....o', p: '12', o: 1, moves: [{ put: '1', at: [2] }, { put: '2', at: [12, 13] }] },
  fifth: { b: 'oo..o/.....', p: '1', fifth: true, moves: [{ put: '1', at: [3] }] },
};

export function sceneGame(s: Scene): Game {
  const g = levelGame({ ...s, a: [] });
  return s.fifth ? { ...g, mode: 'endless', log: [1, 2, 3, 4] } : g;
}

/** Someone who solved the level of a lesson has understood it, even if they never saw the card. */
export const knows = (id: LessonId, d: { seen: readonly string[]; solved: readonly number[] }) =>
  d.seen.includes(id) || Object.entries(LESSON_AT).some(([level, k]) => k === id && d.solved.includes(+level - 1));
