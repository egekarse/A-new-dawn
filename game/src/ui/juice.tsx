/** Small answers to what the player does: things give, count up, pop in and ask to be noticed. All of them rest when less motion is asked for. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { num, useLang } from '../i18n';
import { Blade, Icon, type IconName } from './Icon';
import { useCalm } from './motion';
import { Txt } from './text';
import { THEME, useTheme } from './theme';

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
  const ink = THEME.ink;
  return (
    <View style={{ backgroundColor: t.paper[0], borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
      <Icon name={icon} size={17} color={ink} />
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

/** The helps move in turns: the bulb on the beat, the scissors half way to the next. The rests are long enough for Android to read the screen. */
const BEAT = 3900;
let moving = 0;
let began = 0;

function useBeat(on: boolean, phase: number, play: () => void) {
  useEffect(() => {
    if (!on) return;
    // Whoever moves first sets the beat.
    if (!moving++) began = Date.now();
    let id: ReturnType<typeof setTimeout>;
    const next = () => {
      const since = Date.now() - began - phase;
      id = setTimeout(go, since < 0 ? -since : BEAT - (since % BEAT));
    };
    const go = () => {
      play();
      next();
    };
    if (phase === 0 && Date.now() - began < 50) go();
    else next();
    return () => {
      moving--;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, phase]);
}

const swing = (to: number, duration = 110) => withTiming(to, { duration, easing: Easing.inOut(Easing.quad) });

/** Rocks what is inside now and then while `on`, to say: this could help. */
export function Nudge({ on, children }: { on: boolean; children: ReactNode }) {
  const go = on && !useCalm();
  const v = useSharedValue(0);
  useBeat(go, 0, () => {
    v.value = withSequence(swing(1), swing(-1, 170), swing(0.7, 150), swing(-0.4, 130), swing(0));
  });
  useEffect(() => {
    if (!go) v.value = withTiming(0, { duration: 100 });
  }, [go, v]);
  const rock = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.value * 13}deg` }, { scale: 1 + Math.abs(v.value) * 0.1 }] }));
  return <Animated.View style={rock}>{children}</Animated.View>;
}

/** The scissors, which snip twice now and then while `on`: open wide, shut, and back. */
export function Snipping({ on, size }: { on: boolean; size: number }) {
  const go = on && !useCalm();
  const v = useSharedValue(0);
  useBeat(go, BEAT / 2, () => {
    v.value = withSequence(swing(1, 170), swing(-0.4, 90), swing(0.8, 150), swing(-0.4, 90), swing(0, 140));
  });
  useEffect(() => {
    if (!go) v.value = withTiming(0, { duration: 100 });
  }, [go, v]);
  const left = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.value * -SNIP}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.value * SNIP}deg` }] }));
  const all = useAnimatedStyle(() => ({ width: size, height: size, transform: [{ scale: 1 + Math.max(0, v.value) * 0.08 }] }));
  // The blades turn around their pin.
  const blade = { position: 'absolute', width: size, height: size, transformOrigin: '50% 43.75%' } as const;
  return (
    <Animated.View style={all}>
      <Animated.View style={[blade, right]}>
        <Blade part={0} size={size} />
      </Animated.View>
      <Animated.View style={[blade, left]}>
        <Blade part={1} size={size} />
      </Animated.View>
      <View style={{ position: 'absolute' }}>
        <Blade part={2} size={size} />
      </View>
    </Animated.View>
  );
}
/** How far a blade opens, in degrees. */
const SNIP = 17;
