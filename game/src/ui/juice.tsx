/** Small answers to what the player does: things give, count up, pop in and ask to be noticed. All of them rest when less motion is asked for. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { num, useLang } from '../i18n';
import { Icon, type IconName } from './Icon';
import { useCalm } from './motion';
import { Txt } from './text';
import { THEMES, useTheme } from './theme';

/** A number on its way to `to`: it waits `delay` ms and then climbs. It never climbs down, that is simply the new number. */
export function useClimb(to: number, { from = to, delay = 0, ms = 420 }: { from?: number; delay?: number; ms?: number }) {
  const calm = useCalm();
  const [n, setN] = useState(calm ? to : from);
  const at = useRef(n);
  useEffect(() => {
    const a = at.current;
    const put = (v: number) => {
      at.current = v;
      setN(v);
    };
    if (a === to) return;
    if (calm || to < a) return put(to);
    let frame = 0;
    const id = setTimeout(() => {
      const start = Date.now();
      const step = () => {
        const k = Math.min(1, (Date.now() - start) / ms);
        put(Math.round(a + (to - a) * (1 - (1 - k) ** 3)));
        if (k < 1) frame = requestAnimationFrame(step);
      };
      step();
    }, delay);
    return () => {
      clearTimeout(id);
      cancelAnimationFrame(frame);
    };
  }, [to, delay, ms, calm]);
  return n;
}

/** Points that climb and give a small jump when they have grown. `label` is the true number, read aloud at once. */
export function Climb({ to, from, delay = 0, ms, label, center, style }: { to: number; from?: number; delay?: number; ms?: number; label?: string; center?: boolean; style?: StyleProp<TextStyle> }) {
  const lang = useLang();
  const calm = useCalm();
  const n = useClimb(to, { from, delay, ms });
  const v = useSharedValue(1);
  const was = useRef(from ?? to);
  useEffect(() => {
    // A long climb jumps at its end, a short one at its start.
    if (to > was.current && !calm) v.value = withDelay(delay + (ms && ms > 600 ? ms * 0.75 : 0), withSequence(withTiming(1.13, { duration: 90 }), withSpring(1, { duration: 380, dampingRatio: 0.5 })));
    was.current = to;
  }, [to, delay, ms, calm, v]);
  const jump = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  return (
    <Animated.View style={[{ transformOrigin: center ? 'center' : 'left' }, jump]}>
      <Txt kind="number" center={center} style={style} accessibilityLabel={label ?? num(to, lang)}>
        {num(n, lang)}
      </Txt>
    </Animated.View>
  );
}

/** The gold label of everything that was won: a trophy, a best score, a goal. */
export function Gold({ icon, label }: { icon: IconName; label: string }) {
  const t = useTheme();
  const ink = THEMES.light.ink;
  return (
    <View style={{ backgroundColor: t.paper[0], borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <Icon name={icon} size={17} color={ink} solid={icon === 'star'} />
      <Txt kind="button" color={ink} numberOfLines={1} style={{ flexShrink: 1 }}>
        {label}
      </Txt>
    </View>
  );
}

/** Pops in `at` ms after it is first shown. */
export function Pop({ at, children, style }: { at: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const calm = useCalm();
  const v = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    if (!calm) v.value = withDelay(at, withSpring(1, { duration: 360, dampingRatio: 0.6 }));
    // It pops in once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const show = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 2), transform: [{ scale: v.value }] }));
  return <Animated.View style={[style, show]}>{children}</Animated.View>;
}

/** Rocks what is inside now and then while `on`, to say: this could help. */
export function Nudge({ on, children }: { on: boolean; children: ReactNode }) {
  const calm = useCalm();
  const v = useSharedValue(0);
  const go = on && !calm;
  useEffect(() => {
    const swing = (to: number, duration = 110) => withTiming(to, { duration, easing: Easing.inOut(Easing.quad) });
    v.value = go ? withRepeat(withSequence(swing(1), swing(-1, 170), swing(0.7, 150), swing(-0.4, 130), swing(0), withDelay(2600, swing(0, 1))), -1) : withTiming(0, { duration: 100 });
  }, [go, v]);
  const rock = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.value * 13}deg` }, { scale: 1 + Math.abs(v.value) * 0.1 }] }));
  return <Animated.View style={rock}>{children}</Animated.View>;
}
