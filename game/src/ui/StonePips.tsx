import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { STONE_EVERY, untilStone, type Game } from '../engine/game';
import { MEET_MS } from './Board';
import { useCalm } from './motion';
import { useTheme } from './theme';

/** Fills, with a small jump, in the moment two twins meet. */
function Pip({ on }: { on: boolean }) {
  const t = useTheme();
  const calm = useCalm();
  const full = useSharedValue(on ? 1 : 0);
  const size = useSharedValue(1);
  useEffect(() => {
    if (full.value === (on ? 1 : 0)) return;
    // Emptied by an undo, and that is at once.
    full.value = withDelay(on ? MEET_MS : 0, withTiming(on ? 1 : 0, { duration: 80 }));
    if (on && !calm) size.value = withDelay(MEET_MS, withSequence(withTiming(2, { duration: 120 }), withTiming(1, { duration: 260 })));
  }, [on, calm, full, size]);
  const style = useAnimatedStyle(() => ({ opacity: full.value, transform: [{ scale: size.value }] }));
  return (
    <View style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: t.soft }}>
      <Animated.View style={[{ position: 'absolute', left: -1.5, top: -1.5, width: 8, height: 8, borderRadius: 4, backgroundColor: t.ink }, style]} />
    </View>
  );
}

export const PIPS_W = 74;

/** Counts the pairs up to the next stone: four dots and then the stone itself. */
export function StonePips({ g }: { g: Game }) {
  const t = useTheme();
  const left = untilStone(g);
  return (
    <View style={{ width: PIPS_W, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 5 }}>
      {Array.from({ length: STONE_EVERY - 1 }, (_, i) => (
        <Pip key={i} on={i < STONE_EVERY - left} />
      ))}
      <View style={{ width: 14, height: 14, borderRadius: 2, marginLeft: 1, backgroundColor: t.stone, borderBottomWidth: 2, borderColor: t.stoneEdge, ...(left === 1 && { outlineWidth: 2, outlineColor: t.ink, outlineOffset: 1 }) }} />
    </View>
  );
}
