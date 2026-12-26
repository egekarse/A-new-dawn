import type { LevelData } from '../engine/game';
import raw from './levels.json';

/** Chapters of fifteen. Nearly all levels come from tools/levelgen.cpp. Saved games know a level by its place in this list, so new ones only go to the end. */
export const LEVELS = raw as LevelData[];
export const PER_CHAPTER = 15;
export const CHAPTERS = Math.ceil(LEVELS.length / PER_CHAPTER);
export const chapterOf = (i: number) => Math.floor(i / PER_CHAPTER);

/** Up to three levels can be skipped at any time. */
const SKIPS = 3;
export function isOpen(i: number, solved: ReadonlySet<number>): boolean {
  let open = 0;
  for (let k = 0; k < i; k++) if (!solved.has(k) && ++open > SKIPS) return false;
  return true;
}
export function nextLevel(solved: ReadonlySet<number>): number {
  for (let i = 0; i < LEVELS.length; i++) if (!solved.has(i)) return i;
  return 0;
}
