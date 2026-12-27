/** The hourglass beside a gift life, and the note that opens when it is touched. Two equal halves, like everything here. */
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentRef } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { pressed as answer } from '../feel';
import { fill, useStrings } from '../i18n';
import { grown } from '../shop/rules';
import { useWallet } from '../shop/wallet';
import { COME, GO, Presence, useCalm, useLeaving } from './motion';
import { clock } from './clock';
import { Txt } from './text';
import { mix, useTheme } from './theme';

/**
 * The sand runs (0 to 1), rests, the glass tips over (1 to 2) and rests again. The rests are real ones: a picture that never stands
 * still floods screen readers on Android with news of it.
 */
const RUN_MS = 2400;
const TIP_MS = 850;
const REST_MS = 2600;

/** One half of the glass in a box of 24 by 12, its tip at the bottom. The other half is the same piece, turned. */
const HALF = 'M7 4.6 H17 A1.3 1.3 0 0 1 18 6.7 L13 12 H11 L6 6.7 A1.3 1.3 0 0 1 7 4.6 Z';

export function Hourglass({ size = 22 }: { size?: number }) {
  const t = useTheme();
  const calm = useCalm();
  const u = size / 24;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = calm ? 0.4 : 0;
    if (!calm) p.value = withRepeat(withSequence(withTiming(1, { duration: RUN_MS, easing: Easing.linear }), withDelay(700, withTiming(2, { duration: TIP_MS, easing: Easing.inOut(Easing.cubic) })), withDelay(REST_MS, withTiming(0, { duration: 0 }))), -1);
    return () => cancelAnimation(p);
  }, [calm, p]);
  const deep = 7.4 * u;
  const tip = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.max(0, p.value - 1) * 180}deg` }] }));
  // Sand is a whole half that is uncovered from above. The cover moves down and the half in it moves back up by the same way.
  const cover = useAnimatedStyle(() => ({ transform: [{ translateY: Math.min(1, p.value) * deep }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.min(1, p.value) * deep }] }));
  const cover2 = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - Math.min(1, p.value)) * deep }] }));
  const back2 = useAnimatedStyle(() => ({ transform: [{ translateY: -(1 - Math.min(1, p.value)) * deep }] }));
  const glass = mix(t.surface, t.ink, 0.2);
  const half = (color: string, turned: boolean) => (
    <Svg width={size} height={size / 2} viewBox={turned ? '0 12 24 12' : '0 0 24 12'}>
      <Path d={HALF} fill={color} transform={turned ? 'rotate(180 12 12)' : undefined} />
    </Svg>
  );
  const clip = { position: 'absolute' as const, left: 0, width: size, height: size / 2, overflow: 'hidden' as const };
  return (
    <Animated.View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[{ width: size, height: size }, tip]}>
      <View style={[clip, { top: 0 }]}>
        <View style={StyleSheet.absoluteFill}>{half(glass, false)}</View>
        <View style={[clip, { top: 4.6 * u }]}>
          <Animated.View style={[clip, { top: 0 }, cover]}>
            <Animated.View style={[{ marginTop: -4.6 * u }, back]}>{half(t.paper[0]!, false)}</Animated.View>
          </Animated.View>
        </View>
      </View>
      <View style={[clip, { top: size / 2 }]}>
        <View style={StyleSheet.absoluteFill}>{half(glass, true)}</View>
        <Animated.View style={[clip, { top: 0 }, cover2]}>
          <Animated.View style={back2}>{half(t.paper[0]!, true)}</Animated.View>
        </Animated.View>
      </View>
      <Svg width={size} height={size} viewBox="0 0 24 24" style={StyleSheet.absoluteFill}>
        <Path d="M6 3.2 H18 M6 20.8 H18" stroke={t.ink} strokeWidth={2.6} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

type Spot = { x: number; top: number; bottom: number };
let open: Spot | null = null;
const listeners = new Set<() => void>();
const show = (s: Spot | null) => {
  open = s;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const nowOpen = () => open;

/** The hourglass as a button. Shows nothing when no gift life is running out. */
export function GiftTime({ size = 22 }: { size?: number }) {
  const s = useStrings();
  const { w, now } = useWallet();
  const { extra } = grown(w, now);
  const ref = useRef<ComponentRef<typeof View>>(null);
  if (!extra) return null;
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={s.giftStays}
      hitSlop={{ top: 12, bottom: 12, left: 6, right: 14 }}
      onPress={() => {
        answer();
        ref.current?.measureInWindow((x, y, width, height) => show({ x: x + width / 2, top: y, bottom: y + height }));
      }}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Hourglass size={size} />
    </Pressable>
  );
}

/** Draws the note over the whole game. Any touch closes it. */
export function GiftNote() {
  const spot = useSyncExternalStore(subscribe, nowOpen, nowOpen);
  return <Presence>{spot && <Note spot={spot} />}</Presence>;
}

function Note({ spot }: { spot: Spot }) {
  const s = useStrings();
  const t = useTheme();
  const calm = useCalm();
  const leaving = useLeaving();
  const { w, now } = useWallet();
  const { extra, extraUntil } = grown(w, now);
  const { width, height } = useWindowDimensions();
  /** The layer itself may begin below the status bar, so the place on the screen is counted from its own corner. */
  const layer = useRef<ComponentRef<typeof View>>(null);
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = leaving ? withTiming(0, GO) : from ? withTiming(1, COME) : 0;
  }, [v, leaving, from]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => (show(null), true));
    return () => sub.remove();
  }, []);
  // Unfolding the phone moves everything, and a gift that has gone needs no note.
  const size = useRef(`${width} ${height}`);
  useEffect(() => {
    if (!extra || size.current !== `${width} ${height}`) show(null);
  }, [extra, width, height]);
  const wide = Math.min(272, width - 32);
  const x = spot.x - (from?.x ?? 0);
  const left = Math.max(16, Math.min(width - wide - 16, x - wide / 2));
  const above = spot.bottom > height * 0.6;
  const move = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: calm ? 0 : (1 - v.value) * (above ? 8 : -8) }, { scale: calm ? 1 : 0.94 + 0.06 * v.value }] }));
  return (
    <View ref={layer} style={[StyleSheet.absoluteFill, { zIndex: 60 }]} pointerEvents={leaving ? 'none' : 'auto'} onLayout={() => layer.current?.measureInWindow((lx, ly) => setFrom({ x: lx, y: ly }))}>
      <Pressable accessibilityRole="button" accessibilityLabel={s.close} style={[StyleSheet.absoluteFill, Platform.OS === 'web' && { cursor: 'auto' }]} onPress={() => show(null)} />
      <Animated.View
        pointerEvents="none"
        accessibilityLiveRegion="polite"
        style={[{ position: 'absolute', left, width: wide, transformOrigin: [x - left, above ? '100%' : 0, 0] }, above ? { bottom: height - (spot.top - (from?.y ?? 0)) + 12 } : { top: spot.bottom - (from?.y ?? 0) + 14 }, move]}
      >
        <View style={{ position: 'absolute', left: x - left - 8, [above ? 'bottom' : 'top']: -6, width: 16, height: 16, borderRadius: 4, backgroundColor: t.ink, transform: [{ rotate: '45deg' }] }} />
        <View style={{ backgroundColor: t.ink, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 14, gap: 4 }}>
          <Txt kind="button" color={t.onPaper}>
            {s.giftStays}
          </Txt>
          <Txt kind="small" color={t.onPaper} style={{ fontVariant: ['tabular-nums'] }}>
            {fill(s.giftLeft, { t: clock(Math.max(0, extraUntil - now)) })}
          </Txt>
          <Txt kind="small" color={t.onPaper}>
            {s.giftFirst}
          </Txt>
        </View>
      </Animated.View>
    </View>
  );
}
