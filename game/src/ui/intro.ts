/**
 * The first second of the game. The two twin hooks of the start picture part, the letters land in pairs, because TIP and TIP are
 * twins too, and the menu closes up below. Only on a real start, never when the player comes back to the home screen.
 */
import { useEffect } from 'react';
import { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useCalm } from './motion';

/** The hooks stand still for a moment and then part. */
export const HOLD_MS = 160;
export const PART_MS = 360;

/** A piece that drops into its place `delay` ms after the start. on = false: it is simply there. */
export function useLanding(on: boolean, delay: number, from: { x?: number; y?: number; turn?: number }) {
  const calm = useCalm();
  const still = !on || calm;
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) v.value = withDelay(delay, withTiming(1, { duration: 420, easing: Easing.out(Easing.back(1.25)) }));
  }, [still, delay, v]);
  const { x = 0, y = 0, turn = 0 } = from;
  return useAnimatedStyle(() => {
    const k = 1 - v.value;
    return {
      // iOS does not feel a touch on something fully clear, and a fast player must not have to tap twice.
      opacity: Math.min(1, 0.02 + v.value * 2.2),
      transform: [{ translateX: x * k }, { translateY: y * k }, { rotate: `${turn * k}deg` }, { scale: 1 - 0.25 * k }],
    };
  });
}
