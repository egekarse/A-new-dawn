import type { Band } from './kilim';
import type { RunMode, Tightness } from './levels';
import type { Lang } from './i18n';

export type ThemeChoice = 'system' | 'light' | 'dim' | 'dark';
export type BoardChoice = 'auto' | 'light' | 'dark';
export type Settings = {
  lang: Lang | null;
  theme: ThemeChoice;
  lean: 0 | 1 | 2;
  together: boolean;
  sound: boolean;
  haptics: boolean;
  /** Hold an edge to tilt the picture instead of leaning. */
  tilt: boolean;
  /** Light against reflections, dark for the evening. Auto follows the look of the app. */
  board: BoardChoice;
  tight: Tightness;
};
export type SaveData = {
  v: 1;
  learned: boolean;
  settings: Settings;
  bands: Band[];
  words: Record<string, string>;
  met: string[];
  best: Record<string, number>;
  daily: Record<string, { ms: number; snags: number }>;
};

export const STRETCH = [2.6, 3.6, 4.8] as const;

export const EMPTY: SaveData = {
  v: 1,
  learned: false,
  settings: { lang: null, theme: 'system', lean: 1, together: true, sound: true, haptics: true, tilt: false, board: 'auto', tight: 0 },
  bands: [], words: {}, met: [], best: {}, daily: {},
};

const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const MODES: RunMode[] = ['match', 'trail', 'thread', 'race', 'daily'];
const goodBand = (b: unknown): b is Band =>
  obj(b) && typeof b.id === 'string' && MODES.includes(b.mode as RunMode) && typeof b.seed === 'number' &&
  typeof b.ms === 'number' && typeof b.snags === 'number' && typeof b.day === 'string' && Array.isArray(b.motifs);

/** Something is stored, but it cannot be read as a save. */
export function damaged(text: string | null): boolean {
  if (!text) return false;
  try { return !obj(JSON.parse(text)); } catch { return true; }
}

/** Read a save without ever throwing. Anything damaged falls back, and good parts are kept. */
export function readSave(text: string | null): SaveData {
  if (!text) return EMPTY;
  try {
    const x: unknown = JSON.parse(text);
    if (!obj(x)) return EMPTY;
    const s = obj(x.settings) ? x.settings : {};
    const oneOf = <T,>(v: unknown, list: readonly T[], or: T): T => (list.includes(v as T) ? (v as T) : or);
    const d = EMPTY.settings;
    return {
      v: 1,
      learned: x.learned === true,
      settings: {
        lang: oneOf(s.lang, ['en', 'tr', null] as const, null),
        theme: oneOf(s.theme, ['system', 'light', 'dim', 'dark'] as const, 'system'),
        lean: oneOf(s.lean, [0, 1, 2] as const, d.lean),
        tight: oneOf(s.tight, [0, 1, 2] as const, d.tight),
        together: s.together !== false,
        sound: s.sound !== false,
        haptics: s.haptics !== false,
        tilt: s.tilt === true,
        board: oneOf(s.board, ['auto', 'light', 'dark'] as const, 'auto'),
      },
      bands: Array.isArray(x.bands) ? x.bands.filter(goodBand) : [],
      words: obj(x.words) ? Object.fromEntries(Object.entries(x.words).filter((e): e is [string, string] => typeof e[1] === 'string')) : {},
      met: Array.isArray(x.met) ? x.met.filter((m): m is string => typeof m === 'string') : [],
      best: obj(x.best) ? Object.fromEntries(Object.entries(x.best).filter((e): e is [string, number] => typeof e[1] === 'number')) : {},
      daily: obj(x.daily) ? (Object.fromEntries(Object.entries(x.daily).filter(([, v]) => obj(v) && typeof v.ms === 'number' && typeof v.snags === 'number')) as SaveData['daily']) : {},
    };
  } catch {
    return EMPTY;
  }
}

export const bestKey = (mode: RunMode, tight: Tightness) => `${mode}-${tight}`;

export type Finished = { band: Band; isBest: boolean; before: number | null };

/** Add a finished game. Returns the new save and whether it beat the old time. */
export function finish(s: SaveData, band: Band): { save: SaveData; result: Finished } {
  const key = bestKey(band.mode, band.tight);
  const timed = band.mode !== 'race' && band.mode !== 'daily';
  const before = timed ? s.best[key] ?? null : null;
  const isBest = timed && before !== null && band.ms < before;
  const daily = band.mode === 'daily' && !s.daily[band.day] ? { ...s.daily, [band.day]: { ms: band.ms, snags: band.snags } } : s.daily;
  return {
    result: { band, isBest, before },
    save: {
      ...s,
      bands: [band, ...s.bands],
      met: [...new Set([...s.met, ...band.motifs])],
      best: timed && (before === null || band.ms < before) ? { ...s.best, [key]: band.ms } : s.best,
      daily,
    },
  };
}

const shift = (day: string, by: number) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + by)).toISOString().slice(0, 10);
};
/** Days in a row up to today. A day that is not over yet does not break it. */
export function streak(daily: SaveData['daily'], today: string): number {
  let day = daily[today] ? today : shift(today, -1);
  let n = 0;
  while (daily[day]) { n++; day = shift(day, -1); }
  return n;
}
