import { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { useStore } from '../store';

/** True when the phone or the player asked for less motion. */
export const CalmContext = createContext(false);
export const useCalm = () => useContext(CalmContext);

/** True when pieces are placed with taps: by choice, or because a screen reader is running. */
export function useTaps() {
  const chosen = useStore((d) => d.settings.taps);
  const [reader, setReader] = useState(false);
  useEffect(() => {
    // On the web this always answers true, so only phones are asked.
    if (Platform.OS === 'web') return;
    AccessibilityInfo.isScreenReaderEnabled().then(setReader, () => {});
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => sub.remove();
  }, []);
  return chosen || reader;
}
