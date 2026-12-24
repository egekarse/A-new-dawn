import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

/** Android's back button or swipe. The newest screen is asked first; return false to pass it on. */
export function useBack(fn: () => boolean | void) {
  const call = useRef(fn);
  call.current = fn;
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => call.current() !== false);
    return () => sub.remove();
  }, []);
}
