/** The chest of the seventh day, which opens by itself. What it holds is in the wallet long before: this only shows it. */
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { feel } from '../feel';
import { play, ready } from '../sound';
import type { ArtName } from './art';
import { Art } from './Icon';
import { useCalm } from './motion';

/** The designer's timing, in ms. */
export const CHEST_MS = 1020;
/** The chest comes down from its hop. */
const LAND_MS = 440;
/** Back to front. The pictures share one square of 128. */
const LAYERS = ['chest1', 'chest2', 'chest3', 'chest4', 'chest5', 'chest6', 'chest7', 'chest8'] as const satisfies readonly ArtName[];

/** How far a layer is moved, stretched and turned, around which point. */
type Pose = { x: number; y: number; sx: number; sy: number; cx: number; cy: number; alpha: number; turn: number };

const clamp = (x: number) => {
  'worklet';
  return Math.max(0, Math.min(1, x));
};
const part = (t: number, a: number, b: number) => {
  'worklet';
  const q = clamp((t - a) / (b - a));
  return q * q * (3 - 2 * q);
};
const wave = (t: number, a: number, b: number, c: number) => {
  'worklet';
  return part(t, a, b) - part(t, b, c);
};

/** The whole chest: it ducks, hops and lands. */
export function hop(t: number): Pose {
  'worklet';
  const load = wave(t, 0, 115, 205);
  const up = wave(t, 115, 258, 440);
  const land = wave(t, 350, 441, 560);
  return { x: 0, y: -5.2 * up, sx: 1 + 0.032 * load - 0.014 * up + 0.016 * land, sy: 1 - 0.059 * load + 0.029 * up - 0.022 * land, cx: 64, cy: 120, alpha: 1, turn: 0 };
}

/** One layer, `t` ms after the start. */
export function pose(layer: number, t: number): Pose {
  'worklet';
  const p: Pose = { x: 0, y: 0, sx: 1, sy: 1, cx: 64, cy: 64, alpha: 1, turn: 0 };
  if (layer === 0 || layer === 2) {
    // The lid turns around its hinge at the back; seen from the front its edge goes up and over.
    const angle = ((part(t, 142, 468) + 0.048 * wave(t, 378, 468, 608)) * Math.PI) / 2;
    const rim = 57 + 17 * Math.cos(angle) - 32 * Math.sin(angle);
    if (layer === 0) return { ...p, sy: Math.max(0.0001, (57 - rim) / 32), cy: 57, alpha: clamp((57 - rim) / 1.4) };
    const back = clamp((74 - rim) / 49);
    return { ...p, y: rim - 74, sx: 1 - 0.032 * back, sy: (42.5 - 28 * back) / 42.5, cy: 74, alpha: 1 - part(t, 393, 479) };
  }
  if (layer >= 3 && layer <= 5) {
    // Two hearts and the bulb come up from behind the front.
    const from = layer === 3 ? 337 : layer === 4 ? 410 : 492;
    const side = layer === 3 ? -1 : 1;
    const b = part(t, from, from + 184);
    const pop = wave(t, from + 54, from + 192, from + 368);
    const l = wave(t, from + 240, from + 363, from + 492);
    const size = 0.84 + 0.16 * b + 0.056 * pop - 0.018 * l;
    return { x: 1.8 * side * pop, y: (1 - b) * 41 - 12 * pop + 1.7 * l, sx: size, sy: size, cx: layer === 3 ? 33 : layer === 4 ? 95 : 64, cy: layer === 5 ? 55.4 : 60.4, alpha: part(t, from, from + 58), turn: side * (9 * pop - 2 * l) };
  }
  if (layer === 7) return { ...p, y: -6 * wave(t, 27, 111, 175) + 3.3 * wave(t, 124, 201, 305), sy: 1 - 0.084 * wave(t, 127, 195, 274), cy: 83 };
  return p;
}

const styled = (p: Pose, size: number) => {
  'worklet';
  const u = size / 128;
  return {
    opacity: p.alpha,
    transform: [{ translateX: (p.x + p.cx - 64) * u }, { translateY: (p.y + p.cy - 64) * u }, { rotate: `${p.turn}deg` }, { scaleX: p.sx }, { scaleY: p.sy }, { translateX: (64 - p.cx) * u }, { translateY: (64 - p.cy) * u }],
  };
};

function Layer({ i, t, size }: { i: number; t: SharedValue<number>; size: number }) {
  const move = useAnimatedStyle(() => styled(pose(i, t.value), size));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, move]}>
      <Art name={LAYERS[i]!} size={size} />
    </Animated.View>
  );
}

/** Opens `at` ms after it is first shown. With less motion it is open from the start. */
export function Chest({ size, at }: { size: number; at: number }) {
  const calm = useCalm();
  const t = useSharedValue(calm ? CHEST_MS : 0);
  useEffect(() => {
    if (!calm) t.value = withDelay(at, withTiming(CHEST_MS, { duration: CHEST_MS, easing: Easing.linear }));
    ready('chest');
    const ids = [setTimeout(() => play('chest'), at), setTimeout(feel.pair, at + LAND_MS)];
    return () => ids.forEach(clearTimeout);
    // It opens once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const move = useAnimatedStyle(() => styled(hop(t.value), size));
  return (
    <View style={{ width: size, height: size, alignSelf: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, move]}>
        {LAYERS.map((name, i) => (
          <Layer key={name} i={i} t={t} size={size} />
        ))}
      </Animated.View>
    </View>
  );
}
