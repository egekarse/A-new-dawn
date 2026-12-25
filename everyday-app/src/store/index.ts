import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { useSyncExternalStore } from 'react';
import { initialState, readState, type State } from './model';

const KEY = 'karis.v1';
const ASIDE = 'karis.unreadable';

function firstState(): State {
  const l = getLocales()[0];
  const us = l?.measurementSystem ? l.measurementSystem === 'us' : l?.regionCode === 'US'; // browsers do not say
  return initialState(us ? 'in' : 'cm', us ? 'letter' : 'a4');
}

let state: State = firstState();
const listeners = new Set<() => void>();
let onSaveError: (() => void) | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

const emit = () => listeners.forEach((l) => l());

async function write() {
  timer = null;
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    onSaveError?.();
  }
}

/** Read what was saved. Says whether there was something it could not read. */
export async function load(): Promise<{ unreadable: boolean }> {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const s = readState(JSON.parse(raw));
      if (s) {
        state = s;
        emit();
        return { unreadable: false };
      }
    }
  } catch {
    // Falls through: put it aside below.
  }
  if (raw) {
    await AsyncStorage.setItem(ASIDE, raw).catch(() => {});
    return { unreadable: true };
  }
  return { unreadable: false };
}

export function setSaveErrorHandler(f: (() => void) | null) {
  onSaveError = f;
}

export function getState(): State {
  return state;
}

/** Change the state. Writes are grouped so that fast tapping does not hammer the disk. */
export function update(f: (s: State) => Partial<State>) {
  state = { ...state, ...f(state) };
  emit();
  timer ??= setTimeout(write, 250);
}

/** Save now, for when the app is leaving the screen. */
export function flush() {
  if (timer) {
    clearTimeout(timer);
    void write();
  }
}

export function replaceAll(s: State) {
  state = s;
  emit();
  void write();
}

export async function wipe() {
  const { lang, theme } = state.settings;
  const s = firstState();
  await AsyncStorage.removeItem(ASIDE).catch(() => {});
  replaceAll({ ...s, settings: { ...s.settings, lang, theme } });
}

export function useStore<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pick(state),
    () => pick(state),
  );
}
