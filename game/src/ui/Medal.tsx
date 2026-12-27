/** What a win looks like: a paper seal that is stamped on, and the offcuts that fly when it lands. */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { feel } from '../feel';
import { play, ready } from '../sound';
import { useCalm } from './motion';
import { edgeOf, useTheme } from './theme';

const BURST_MS = 1500;
/** From the first sight of the seal to the moment it hits the paper. */
const STAMP_MS = 240;

/** A round seal with a wavy rim, drawn in a box of 100. */
const RIM = (() => {
  let d = '';
  for (let i = 0; i <= 144; i++) {
    const a = (i / 144) * Math.PI * 2;
    const r = 45 + 3.2 * Math.cos(a * 14);
    d += `${i ? 'L' : 'M'}${(50 + r * Math.sin(a)).toFixed(2)} ${(50 - r * Math.cos(a)).toFixed(2)}`;
  }
  return `${d}Z`;
})();
const CHECK = 'M33 51L45 63L68 39';
const STAR = (() => {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = i % 2 ? 11 : 23;
    d += `${i ? 'L' : 'M'}${(50 + r * Math.sin(a)).toFixed(2)} ${(51 - r * Math.cos(a)).toFixed(2)}`;
  }
  return `${d}Z`;
})();

/** Always the same throw, so it needs no luck to look good. Speeds are in seal sizes. */
const BITS = Array.from({ length: 34 }, (_, i) => {
  const a = -Math.PI / 2 + ((i * 0.618) % 1 - 0.5) * Math.PI * 1.5;
  const fast = 0.7 + ((i * 0.7549) % 1) * 2.9;
  return { x: Math.cos(a) * fast, y: Math.sin(a) * fast, spin: (i % 2 ? 1 : -1) * (200 + ((i * 67) % 260)), long: i % 3 === 0, size: 0.1 + ((i * 0.27) % 1) * 0.07, color: i % 7 };
});

function Bit({ k, b, size }: { k: SharedValue<number>; b: (typeof BITS)[number]; size: number }) {
  const t = useTheme();
  const w = b.size * size;
  const style = useAnimatedStyle(() => {
    const q = k.value;
    if (q <= 0 || q >= 1) return { opacity: 0 };
    // Thrown hard, slowed by the air, then falling.
    const out = 1 - Math.pow(1 - q, 3);
    return {
      opacity: interpolate(q, [0.6, 1], [1, 0], 'clamp'),
      transform: [{ translateX: b.x * size * out }, { translateY: (b.y * out + 2.6 * q * q) * size }, { rotate: `${b.spin * q}deg` }, { scaleY: Math.cos(q * 9 + b.color) * 0.35 + 0.65 }],
    };
  });
  return <Animated.View style={[{ position: 'absolute', left: -w / 2, top: -w / 2, width: b.long ? w * 2 : w, height: w, borderRadius: w * 0.28, backgroundColor: t.paper[b.color] }, style]} />;
}

/** Offcuts thrown from the middle of this box, once. Nothing at all when less motion is asked for. */
export function Burst({ size, delay, n = BITS.length }: { size: number; delay: number; /** So many offcuts. */ n?: number }) {
  const calm = useCalm();
  const k = useSharedValue(0);
  useEffect(() => {
    if (!calm) k.value = withDelay(delay, withTiming(1, { duration: BURST_MS, easing: Easing.linear }));
  }, [calm, delay, k]);
  if (calm) return null;
  return (
    <View style={{ position: 'absolute', left: '50%', top: '50%' }} pointerEvents="none">
      {BITS.slice(0, n).map((b, i) => (
        <Bit key={i} k={k} b={b} size={size} />
      ))}
    </View>
  );
}

/** The seal. A star when the level was solved in one go, else a check. delay null: it is simply there. */
export function Medal({ size, color, star, delay }: { size: number; color: string; star: boolean; delay: number | null }) {
  const t = useTheme();
  const [wait] = useState(delay);
  const v = useSharedValue(wait === null ? 1 : 0);
  useEffect(() => {
    if (wait === null) return;
    ready(star ? 'star' : 'stamp');
    v.value = withDelay(wait, withTiming(1, { duration: STAMP_MS + 200, easing: Easing.linear }));
    const id = setTimeout(() => {
      play(star ? 'star' : 'stamp');
      feel.meet(star ? 4 : 3);
    }, wait + STAMP_MS);
    return () => clearTimeout(id);
  }, [v, wait, star]);
  const hit = STAMP_MS / (STAMP_MS + 200);
  const seal = useAnimatedStyle(() => ({
    opacity: interpolate(v.value, [0, hit * 0.5], [0, 1], 'clamp'),
    transform: [
      // Comes down fast, gives a little and settles.
      { scale: v.value < hit ? 2.1 - 1.18 * Math.pow(v.value / hit, 2) : interpolate(v.value, [hit, (1 + hit) / 2, 1], [0.92, 1.05, 1], 'clamp') },
      { rotate: `${interpolate(v.value, [0, hit], [-30, -8], 'clamp')}deg` },
    ],
  }));
  return (
    <View style={{ width: size, height: size }}>
      {wait !== null && <Burst size={size} delay={wait + STAMP_MS} />}
      <Animated.View style={[StyleSheet.absoluteFill, seal]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path d={RIM} fill={edgeOf(color)} transform="translate(0 3)" />
          <Path d={RIM} fill={color} />
          <Path d="M50 14A36 36 0 1 1 49.99 14Z" fill="none" stroke={t.onPaper} strokeOpacity={0.55} strokeWidth={2} />
          {star ? (
            <Path d={STAR} fill={t.onPaper} stroke={t.onPaper} strokeWidth={5} strokeLinejoin="round" />
          ) : (
            <Path d={CHECK} fill="none" stroke={t.onPaper} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
          )}
        </Svg>
      </Animated.View>
    </View>
  );
}
