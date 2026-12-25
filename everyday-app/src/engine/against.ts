import type { Measure } from './types';

export type Gap = { way: 'shorter' | 'longer' | 'same'; /** Not certain, but at least three times in four. */ leans?: 'shorter' | 'longer'; lo: number; hi: number; err: number };

/** How a new length compares with a kept one, as a range built like every other range here. */
export function compare(now: Measure, kept: Measure): Gap {
  const diff = now.mm - kept.mm;
  const err = Math.hypot(now.err, kept.err);
  if (Math.abs(diff) <= err) {
    const leans = Math.abs(diff) > err / 2 ? { leans: diff < 0 ? ('shorter' as const) : ('longer' as const) } : {};
    return { way: 'same', ...leans, lo: err - diff, hi: err + diff, err }; // up to lo shorter, up to hi longer
  }
  return { way: diff < 0 ? 'shorter' : 'longer', lo: Math.abs(diff) - err, hi: Math.abs(diff) + err, err };
}
