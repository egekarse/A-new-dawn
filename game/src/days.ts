/** Days as text like 2026-12-25, and what follows from the list of daily results. */
import goals from './data/goals.json';
import type { DailyResult } from './store';

/** The first day that can be played. */
export const FIRST_DAY = '2026-12-01';

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Noon, so that a change to summer time never moves a day. */
export function dateOf(day: string): Date {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d, 12);
}

export const shift = (day: string, by: number) => {
  const d = dateOf(day);
  d.setDate(d.getDate() + by);
  return dayKey(d);
};

/** The score to beat that day, or null after the last day in goals.json. `python3 tools/bots.py goals` writes more. */
export function goalOf(day: string): number | null {
  const tens = goals.tens[Math.round((dateOf(day).getTime() - dateOf(goals.first).getTime()) / 86_400_000)];
  return tens ? tens * 10 : null;
}

const locale = (lang: string) => (lang === 'tr' ? 'tr-TR' : 'en-GB');
export const longDate = (day: string, lang: string) => dateOf(day).toLocaleDateString(locale(lang), { day: 'numeric', month: 'long' });
export const monthName = (day: string, lang: string) => dateOf(day).toLocaleDateString(locale(lang), { month: 'long', year: 'numeric' });
/** 2026-12-21 was a Monday. */
export const weekday = (i: number, lang: string) => dateOf(shift('2026-12-21', i)).toLocaleDateString(locale(lang), { weekday: 'short' });

/** Days that were played on the day itself. Only these fuse in the calendar and count as days in a row. */
export const onTime = (results: readonly DailyResult[]) => new Set(results.filter((r) => !r.late).map((r) => r.day));

/** Days in a row up to today, or up to yesterday when today is still open. */
export function streakOf(results: readonly DailyResult[], today = dayKey()): number {
  const days = onTime(results);
  let day = days.has(today) ? today : shift(today, -1);
  let n = 0;
  for (; days.has(day); day = shift(day, -1)) n++;
  return n;
}

/** The days of a month in rows of seven, starting on Monday. null fills the gaps. */
export function monthGrid(day: string): (string | null)[] {
  const first = `${day.slice(0, 7)}-01`;
  const lead = (dateOf(first).getDay() + 6) % 7;
  const out: (string | null)[] = Array(lead).fill(null);
  for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = shift(d, 1)) out.push(d);
  return out;
}
