import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { Easing, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import { useStore } from '../store';

/** True when the phone or the player asked for less motion. */
export const CalmContext = createContext(false);
export const useCalm = () => useContext(CalmContext);

/** True when the phone asks for less motion. Unlike the hook of Reanimated it also hears when that changes while the game is open. */
export function useReduced() {
  const [less, setLess] = useState(useReducedMotion());
  useEffect(() => {
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setLess);
    return () => sub.remove();
  }, []);
  return less;
}

export function useReader() {
  const [reader, setReader] = useState(false);
  useEffect(() => {
    // On the web this always answers true, so only phones are asked.
    if (Platform.OS === 'web') return;
    AccessibilityInfo.isScreenReaderEnabled().then(setReader, () => {});
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => sub.remove();
  }, []);
  return reader;
}

/** True when pieces are placed with taps: by choice, or because a screen reader is running. */
export function useTaps() {
  const chosen = useStore((d) => d.settings.taps);
  const reader = useReader();
  return chosen || reader;
}

/** How things come and go: in a little slower than out. A fade is no movement, so it stays when less motion is asked for. */
export const COME = { duration: 280, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.Never } as const;
export const GO = { duration: 180, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never } as const;

const Leaving = createContext(false);
/** True while the thing this is in is on its way out. */
export const useLeaving = () => useContext(Leaving);

/** Keeps what was in here for a moment after it is taken away, so that it can leave instead of vanish. */
export function Presence({ children }: { children: ReactNode }) {
  const here = !!children;
  const [last, setLast] = useState<ReactNode>(children);
  if (here && last !== children) setLast(children);
  useEffect(() => {
    if (here) return;
    const id = setTimeout(() => setLast(null), GO.duration);
    return () => clearTimeout(id);
  }, [here]);
  const show = here ? children : last;
  return show ? createElement(Leaving.Provider, { value: !here }, show) : null;
}
