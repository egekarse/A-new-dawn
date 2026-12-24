import { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, useWindowDimensions } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import type { Format } from '../engine/format';
import { makeFormat } from '../engine/format';
import { strings, type Lang, type Strings } from '../i18n';
import { getState } from '../store';

export type Env = { t: Strings; f: Format; lang: Lang; calm: boolean };
export const EnvContext = createContext<Env>({ t: strings('en'), f: makeFormat('cm', false), lang: 'en', calm: false });
export const useEnv = () => useContext(EnvContext);

/** True when the phone asks for less motion. */
export function useCalm(): boolean {
  const [calm, set] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(set, () => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    return () => sub.remove();
  }, []);
  return calm;
}

/** From this width on, screens sit side by side: an unfolded phone, a tablet, a phone on its side. */
export const WIDE = 640;
export function useLayout() {
  const { width, height } = useWindowDimensions();
  return { width, height, wide: width >= WIDE, short: height < 640 };
}

export function buzz(kind: 'tap' | 'done' = 'tap') {
  if (Platform.OS === 'web' || !getState().settings.haptics) return;
  void (kind === 'tap' ? Haptics.selectionAsync() : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)).catch(() => {});
}

/** Where the last touch began, so panels can grow from it. */
export const lastTouch = { x: 0, y: 0 };
