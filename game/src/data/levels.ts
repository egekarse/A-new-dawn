import type { LevelData } from '../engine/game';
import layers from './layers.json';
import raw from './levels.json';

const FIRST = 150;
/**
 * Chapters of fifteen. Nearly all come from tools/levelgen.cpp, "Layers" from tools/layers.cpp. Layers comes as soon as the first
 * tour through all rules is over, so that its new rule is not hidden behind hundreds of levels.
 * Solved levels are saved by number, so once a version is out, new levels may only go to the very end.
 */
export const LEVELS = [...raw.slice(0, FIRST), ...layers, ...raw.slice(FIRST)] as LevelData[];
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
