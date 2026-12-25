import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLocales } from 'expo-localization';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';
import { Lang, STRINGS, Strings } from '../core/i18n';
import type { Band } from '../core/kilim';
import { EMPTY, Finished, SaveData, Settings, damaged, finish, readSave } from '../core/save';
import { setFeel } from './feel';
import { BOARD, BoardContext, LIGHT_BOARD, THEMES, ThemeContext } from './theme';

const KEY = 'ikilim.save';

type Store = {
  save: SaveData;
  s: Strings;
  lang: Lang;
  reduced: boolean;
  set: (patch: Partial<Settings>) => void;
  learned: () => void;
  addBand: (b: Band) => Finished;
  setWord: (id: string, word: string) => void;
  clear: () => void;
};

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [save, setSave] = useState<SaveData | null>(null);
  const [reduced, setReduced] = useState(false);
  const latest = useRef<SaveData>(EMPTY);
  const canWrite = useRef(false);
  const scheme = useColorScheme();
  const locale = useLocales()[0]?.languageCode;

  useEffect(() => {
    // A read that fails is tried again. If it never works, play on, but leave the stored save alone.
    const load = async () => {
      for (const wait of [0, 150, 500]) {
        if (wait) await new Promise((r) => setTimeout(r, wait));
        try {
          const text = await AsyncStorage.getItem(KEY);
          if (damaged(text)) await AsyncStorage.setItem(`${KEY}.bad`, text!).catch(() => {});
          return { text, ok: true };
        } catch { /* try again */ }
      }
      return { text: null, ok: false };
    };
    load().then(({ text, ok }) => {
      canWrite.current = ok;
      latest.current = readSave(text);
      setSave(latest.current);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub?.remove();
  }, []);

  const put = useCallback((next: SaveData) => {
    latest.current = next;
    setSave(next);
    if (canWrite.current) AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const lang: Lang = save?.settings.lang ?? (locale === 'tr' ? 'tr' : 'en');
  const choice = save?.settings.theme ?? 'system';
  const theme = THEMES[choice === 'system' ? (scheme === 'dark' ? 'dark' : 'light') : choice];
  // Phones turn light by day, which is when windows shine on the glass.
  const board = save?.settings.board ?? 'auto';
  const light = board === 'auto' ? theme.name === 'light' : board === 'light';

  useEffect(() => {
    if (save) setFeel(save.settings.sound, save.settings.haptics);
  }, [save]);

  const store = useMemo<Store | null>(() => save && {
    save, lang, reduced, s: STRINGS[lang],
    set: (patch) => put({ ...latest.current, settings: { ...latest.current.settings, ...patch } }),
    learned: () => put({ ...latest.current, learned: true }),
    addBand: (b) => {
      const { save: next, result } = finish(latest.current, b);
      put(next);
      return result;
    },
    setWord: (id, word) => {
      const words = { ...latest.current.words };
      const clean = word.trim().slice(0, 40);
      if (clean) words[id] = clean;
      else delete words[id];
      put({ ...latest.current, words });
    },
    clear: () => {
      // Asked for, so it also replaces a save that could not be read.
      canWrite.current = true;
      AsyncStorage.removeItem(`${KEY}.bad`).catch(() => {});
      put({ ...EMPTY, learned: true, settings: latest.current.settings });
    },
  }, [save, lang, reduced, put]);

  if (!store) return null;
  return (
    <ThemeContext.Provider value={theme}>
      <BoardContext.Provider value={light ? LIGHT_BOARD : BOARD}>
        <Ctx.Provider value={store}>{children}</Ctx.Provider>
      </BoardContext.Provider>
    </ThemeContext.Provider>
  );
}
