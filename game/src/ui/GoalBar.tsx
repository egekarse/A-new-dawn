import { useEffect, useRef } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { feel } from '../feel';
import { play } from '../sound';
import { MEET_MS } from './Board';
import { useCalm } from './motion';
import { useTheme } from './theme';

export const BAR_H = 5;

/** How close the score is to the goal of the day or to the best score. Reaching it while playing chimes and beats once. */
export function GoalBar({ score, goal, color, width }: { score: number; goal: number; color: string; width: number }) {
  const t = useTheme();
  const calm = useCalm();
  const share = Math.min(1, score / goal);
  const fill = useSharedValue(share);
  const beat = useSharedValue(1);
  const before = useRef(score);
  useEffect(() => {
    // The bar moves when the twins meet, together with their points.
    fill.value = calm ? share : withDelay(score > before.current ? MEET_MS : 0, withTiming(share, { duration: 320 }));
    const reached = before.current < goal && score >= goal;
    before.current = score;
    if (!reached) return;
    const id = setTimeout(() => {
      play('family');
      feel.pair();
      if (!calm) beat.value = withSequence(withTiming(2, { duration: 160 }), withTiming(1, { duration: 320 }));
    }, MEET_MS + 320);
    return () => clearTimeout(id);
  }, [share, score, goal, calm, fill, beat]);
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: (fill.value - 1) * width }] }));
  const all = useAnimatedStyle(() => ({ transform: [{ scaleY: beat.value }] }));
  return (
    <Animated.View style={[{ width, height: BAR_H, borderRadius: BAR_H / 2, overflow: 'hidden', backgroundColor: t.well }, all]}>
      <Animated.View style={[{ width, height: BAR_H, borderRadius: BAR_H / 2, backgroundColor: color }, bar]} />
    </Animated.View>
  );
}
