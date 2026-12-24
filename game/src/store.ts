/** Everything that must survive a restart, in one JSON document on the device. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import type { Game } from './engine/game';
import type { ThemeName } from './ui/theme';

export type Settings = {
  theme: ThemeName | 'system';
  lang: 'system' | 'en' | 'tr';
  sound: boolean;
  haptics: boolean;
  numbers: boolean;
  calm: boolean;
  /** Place pieces with taps instead of dragging. */
  taps: boolean;
};

export type DailyResult = { day: string; score: number; log: number[] };

export type Data = {
  v: 1;
  settings: Settings;
  /** Solved levels, by index from 0. */
  solved: number[];
  /** How often each shape was paired, by key. */
  album: Record<string, number>;
  best: number;
  games: number;
  endless: Game | null;
  daily: { day: string; game: Game } | null;
  results: DailyResult[];
  /** Tips the player has already seen. */
  seen: string[];
};

const FRESH: Data = {
  v: 1,
  settings: { theme: 'system', lang: 'system', sound: true, haptics: true, numbers: false, calm: false, taps: false },
  solved: [],
  album: {},
  best: 0,
  games: 0,
  endless: null,
  daily: null,
  results: [],
  seen: [],
};

const KEY = 'tipatip/1';
let data: Data = FRESH;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

function save() {
  timer = null;
  AsyncStorage.setItem(KEY, JSON.stringify(data)).catch(() => {});
}

export function flush() {
  if (timer) {
    clearTimeout(timer);
    save();
  }
}

let ready = false;
/** Reads the save once. A rebuilt window finds it in memory, which may be newer than the file. */
export async function load() {
  if (ready) return;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const old = JSON.parse(raw) as Partial<Data>;
      if (old.v === 1) data = { ...FRESH, ...old, settings: { ...FRESH.settings, ...old.settings } };
    }
  } catch {
    // Unreadable save: start fresh rather than not start at all.
  }
  ready = true;
  listeners.forEach((l) => l());
}

export const getData = () => data;

export function update(change: Partial<Data> | ((d: Data) => Partial<Data>)) {
  data = { ...data, ...(typeof change === 'function' ? change(data) : change) };
  listeners.forEach((l) => l());
  timer ??= setTimeout(save, 250);
}

export const setSetting = <K extends keyof Settings>(k: K, v: Settings[K]) => update((d) => ({ settings: { ...d.settings, [k]: v } }));

export const resetProgress = () => update({ ...FRESH, settings: data.settings });

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Reads one stable part of the store. Do not build new objects inside pick. */
export function useStore<T>(pick: (d: Data) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => pick(data),
    () => pick(data),
  );
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Days in a row up to today, or up to yesterday when today is still open. */
export function streakOf(results: readonly DailyResult[], today = new Date()): number {
  const days = new Set(results.map((r) => r.day));
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
