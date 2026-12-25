import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { chapterOf, PER_CHAPTER } from '../data/levels';
import { fill, useStrings } from '../i18n';
import { useCalm } from './motion';
import { outline } from './outline';
import { edgeOf, useTheme } from './theme';

/** Which paper colour each chapter has. */
export const CHAPTER_PAPER = [3, 1, 5, 4, 2, 6, 0, 3] as const;

const JOIN_MS = 320;

/** The chapter as one row of squares. The level just solved drops in and fuses with its neighbours. */
export function ChapterStrip({ index, solved, width, isNew }: { index: number; solved: readonly number[]; width: number; isNew: boolean }) {
  const t = useTheme();
  const s = useStrings();
  const calm = useCalm();
  const ch = chapterOf(index);
  const color = t.paper[CHAPTER_PAPER[ch]!]!;
  const u = Math.min(30, width / PER_CHAPTER);
  const [joined, setJoined] = useState(!isNew || calm);
  const v = useSharedValue(joined ? 1 : 0);
  useEffect(() => {
    if (joined) return;
    v.value = withDelay(200, withTiming(1, { duration: JOIN_MS, easing: Easing.out(Easing.back(1.6)) }));
    const id = setTimeout(() => setJoined(true), 200 + JOIN_MS);
    return () => clearTimeout(id);
  }, [joined, v]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  const here = index % PER_CHAPTER;
  const all = Array.from({ length: PER_CHAPTER }, (_, i) => i);
  const done = all.filter((i) => solved.includes(ch * PER_CHAPTER + i) && (joined || i !== here));
  const draw = (cells: number[]) => outline(cells.map((i) => [i, 0] as const), u, u * 0.05, u * 0.27, u * 0.13);
  const paper = draw(done);
  const wells = all.filter((i) => !done.includes(i)).map((i) => draw([i])).join('');
  return (
    <View
      style={{ width: u * PER_CHAPTER, height: u + 3, alignSelf: 'center' }}
      accessible
      accessibilityLabel={`${s.chapters[ch]}, ${fill(s.solvedOf, { n: done.length, total: PER_CHAPTER })}`}
    >
      <Svg width={u * PER_CHAPTER} height={u + 3} style={StyleSheet.absoluteFill}>
        {wells !== '' && <Path d={wells} fill={t.well} />}
        {paper !== '' && <Path d={paper} fill={edgeOf(color)} transform={`translate(0 ${u * 0.08})`} />}
        {paper !== '' && <Path d={paper} fill={color} />}
      </Svg>
      {!joined && <Animated.View style={[{ position: 'absolute', left: here * u + u * 0.05, top: u * 0.05, width: u * 0.9, height: u * 0.9, borderRadius: u * 0.27, backgroundColor: color }, pop]} />}
    </View>
  );
}
