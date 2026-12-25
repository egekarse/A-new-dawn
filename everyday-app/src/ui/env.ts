import { createContext, useContext, useEffect, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, useWindowDimensions, type View } from 'react-native';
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
  const { width, height, fontScale } = useWindowDimensions();
  // `large`: with the phone's text turned up on a narrow screen, two things side by side are too tight.
  return { width, height, wide: width >= WIDE, short: height < 640, large: fontScale >= 1.3 && width < 480 };
}

export function buzz(kind: 'tap' | 'done' = 'tap') {
  if (Platform.OS === 'web' || !getState().settings.haptics) return;
  void (kind === 'tap' ? Haptics.selectionAsync() : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)).catch(() => {});
}

/**
 * Said aloud by a screen reader. A browser has live regions for this, so only the phone needs it. Things said at the
 * same moment are said together, because a second message would cut the first one off.
 */
let words: string[] = [];
let speak: ReturnType<typeof setTimeout> | undefined;
export function say(text: string, wait = 60) {
  if (Platform.OS === 'web') return;
  words.push(text);
  clearTimeout(speak);
  speak = setTimeout(() => {
    AccessibilityInfo.announceForAccessibilityWithOptions(words.join('. '), { queue: false });
    words = [];
  }, wait);
}

type Node = ComponentRef<typeof View>;
/** Moves a phone's screen reader to something. */
export function readFrom(node: Node | null) {
  if (Platform.OS === 'web' || !node) return;
  void AccessibilityInfo.isScreenReaderEnabled().then((on) => on && AccessibilityInfo.sendAccessibilityEvent(node, 'focus'), () => {});
}

/** The button pressed last: where a screen reader returns to when the panel it opened closes. */
export const lastPressed: { node: Node | null } = { node: null };
/** A panel's own title, which is where a screen reader starts. */
export const TitleContext = createContext<{ node: Node | null } | null>(null);

/** Where the last touch began, so panels can grow from it. */
export const lastTouch = { x: 0, y: 0 };
