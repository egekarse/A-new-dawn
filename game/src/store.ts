/** Everything that must survive a restart, in one JSON document on the device. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import type { Link } from './cloud/merge';
import type { Game } from './engine/game';
import { repair } from './repair';
import { NEW_WALLET, type Wallet } from './shop/rules';
import type { ThemeName } from './ui/theme';

export type Settings = {
  theme: ThemeName | 'system';
  lang: 'system' | 'en' | 'tr';
  sound: boolean;
  music: boolean;
  haptics: boolean;
  numbers: boolean;
  calm: boolean;
  /** Place pieces with taps instead of dragging. */
  taps: boolean;
  /** Reminders to play, and word of an offer that ends. Both off until the player agrees. */
  remind: boolean;
  offers: boolean;
  /** Keep a copy in the player's own iCloud or Google Play Games account. */
  cloud: boolean;
  /** See demo.ts. Means nothing in a store build. */
  demo: boolean;
};

export type DailyResult = {
  day: string;
  score: number;
  /** Sizes of the pairs. */
  log: number[];
  /** The shapes that were paired. Missing in results from before 25 December 2026. */
  used?: string[];
  /** Played on a later day. */
  late?: boolean;
};

/** A level in progress. It waits, so that leaving costs nothing and does not start it over for free. `lost`: this failure has taken its life.
    `helped`: solved in one go is no longer possible, after an undo, a hint, a failure or a fresh start.
    `paid`: the position the last hint was paid for. Asking again there is free. */
export type Attempt = { game: Game; past: Game[]; undos: number; lost?: boolean; helped?: boolean; paid?: string };

export type Data = {
  v: 1;
  settings: Settings;
  /** Solved levels, by index from 0. */
  solved: number[];
  /** Those of them that were solved in one go, at least once. */
  stars: number[];
  /** How often each shape was paired, by key. */
  album: Record<string, number>;
  best: number;
  endless: Game | null;
  /** Endless as the stage began that was reached last. It outlives a lost game, so that the player can go on from there. */
  stage: Game | null;
  /** Today's game, and the game of an earlier day that is being caught up on. */
  daily: { day: string; game: Game } | null;
  past: { day: string; game: Game } | null;
  results: DailyResult[];
  /** Levels that were left half done, by index: the way so far and the undos left. */
  open: Record<string, Attempt>;
  wallet: Wallet;
  /** The books for saving to the cloud. null until that happened for the first time. */
  link: Link | null;
  /** How often and when we asked whether to send reminders. */
  asks: number;
  askedAt: number;
  /** Tips the player has already seen. */
  seen: string[];
};

const FRESH: Data = {
  v: 1,
  settings: { theme: 'system', lang: 'system', sound: true, music: true, haptics: true, numbers: false, calm: false, taps: false, remind: false, offers: false, cloud: true, demo: false },
  solved: [],
  stars: [],
  album: {},
  best: 0,
  endless: null,
  stage: null,
  daily: null,
  past: null,
  results: [],
  open: {},
  wallet: NEW_WALLET,
  link: null,
  asks: 0,
  askedAt: 0,
  seen: [],
};

const KEY = 'tipatip/1';
let data: Data = FRESH;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

function write() {
  timer = null;
  return AsyncStorage.setItem(KEY, JSON.stringify(data));
}
const save = () => write().catch(() => {});

/** Saves without the usual short wait. Rejects when the device could not save, for example because it is full. */
export function saveNow() {
  if (timer) clearTimeout(timer);
  return write();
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
      if (old.v === 1) data = repair(old, FRESH);
      // There was a theme between light and dark until 25 December 2026.
      if (!['system', 'light', 'dark'].includes(data.settings.theme)) data = { ...data, settings: { ...data.settings, theme: 'dark' } };
      // Music came on 27 December 2026. Whoever had the sound off does not want it either.
      if (old.settings?.sound === false && old.settings.music === undefined) data = { ...data, settings: { ...data.settings, music: false } };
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

/** The higher epoch tells the cloud and other devices that the older progress is meant to be gone. */
export const resetProgress = () => update({ ...FRESH, link: data.link && { ...data.link, epoch: data.link.epoch + 1 }, settings: data.settings, wallet: data.wallet, asks: data.asks, askedAt: data.askedAt });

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
