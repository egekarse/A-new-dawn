import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useCalm } from './motion';
import { outline } from './outline';
import { edgeOf, useTheme } from './theme';

export const JOIN_MS = 320;

/** One row of squares, for a chapter or a week. Finished ones are paper and fuse. The one at `joins` drops in while you watch. */
export function Strip({ done, joins, color, width, label, wait = 200 }: { done: readonly boolean[]; joins: number | null; color: string; width: number; label: string; /** When it drops in, in ms. */ wait?: number }) {
  const t = useTheme();
  const calm = useCalm();
  const u = Math.min(30, width / done.length);
  const [joined, setJoined] = useState(joins === null || calm);
  const v = useSharedValue(joined ? 1 : 0);
  useEffect(() => {
    if (joined) return;
    v.value = withDelay(wait, withTiming(1, { duration: JOIN_MS, easing: Easing.out(Easing.back(1.6)) }));
    const id = setTimeout(() => setJoined(true), wait + JOIN_MS);
    return () => clearTimeout(id);
  }, [joined, v, wait]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  const all = done.map((_, i) => i);
  const full = all.filter((i) => done[i] && (joined || i !== joins));
  const draw = (cells: number[]) => outline(cells.map((i) => [i, 0] as const), u, u * 0.05, u * 0.27, u * 0.13);
  const paper = draw(full);
  const wells = all.filter((i) => !full.includes(i)).map((i) => draw([i])).join('');
  return (
    <View style={{ width: u * done.length, height: u + 3, alignSelf: 'center' }} accessible accessibilityLabel={label}>
      <Svg width={u * done.length} height={u + 3} style={StyleSheet.absoluteFill}>
        {wells !== '' && <Path d={wells} fill={t.well} />}
        {paper !== '' && <Path d={paper} fill={edgeOf(color)} transform={`translate(0 ${u * 0.08})`} />}
        {paper !== '' && <Path d={paper} fill={color} />}
      </Svg>
      {!joined && joins !== null && (
        <Animated.View style={[{ position: 'absolute', left: joins * u + u * 0.05, top: u * 0.05, width: u * 0.9, height: u * 0.9, borderRadius: u * 0.27, backgroundColor: color }, pop]} />
      )}
    </View>
  );
}
