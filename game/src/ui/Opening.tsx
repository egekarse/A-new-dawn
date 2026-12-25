import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Blob, PAD } from './Blob';
import { HOLD_MS, PART_MS } from './intro';
import { COME, useCalm } from './motion';
import { useTheme } from './theme';

/** As large as on the start picture: tools/icons.mjs draws it 160 wide, with 0.8 of that for four squares. */
const U = 32;
const A = [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [0, 2], [1, 2], [2, 2]] as const;
const B = A.map(([x, y]) => [3 - x, 3 - y] as const);

/** Lies over the first screen exactly where the start picture was, and lets its two hooks part. */
export function Opening({ onDone }: { onDone: () => void }) {
  const t = useTheme();
  const calm = useCalm();
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(HOLD_MS, withTiming(1, calm ? COME : { duration: PART_MS, easing: Easing.inOut(Easing.cubic) }));
    const id = setTimeout(onDone, HOLD_MS + PART_MS + 60);
    return () => clearTimeout(id);
  }, [v, calm, onDone]);
  const paper = useAnimatedStyle(() => ({ opacity: interpolate(v.value, [0, 0.35], [1, 0], 'clamp') }));
  const part = (way: 1 | -1) => () => {
    'worklet';
    const k = calm ? 0 : v.value;
    return {
      opacity: interpolate(v.value, [0.55, 1], [1, 0], 'clamp'),
      transform: [{ translateX: way * U * 2.6 * k }, { translateY: way * U * 0.9 * k }, { rotate: `${way * 38 * k}deg` }, { scale: 1 - 0.3 * k }],
    };
  };
  const left = useAnimatedStyle(part(-1));
  const right = useAnimatedStyle(part(1));
  const spot = { position: 'absolute' as const, left: -PAD * U, top: -PAD * U };
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 90, alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }, paper]} />
      <View style={{ width: 4 * U, height: 4 * U, marginTop: -U * 0.08 }}>
        <Animated.View style={[spot, left]}>
          <Blob cells={A} u={U} color={t.paper[1]!} />
        </Animated.View>
        <Animated.View style={[spot, { top: (1 - PAD) * U }, right]}>
          <Blob cells={B} u={U} color={t.paper[0]!} />
        </Animated.View>
      </View>
    </View>
  );
}
