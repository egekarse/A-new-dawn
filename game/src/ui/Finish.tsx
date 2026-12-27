import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { EMPTY, type Game } from '../engine/game';
import { twins } from '../engine/shape';
import { Blob, bounds, PAD } from './Blob';
import { Medal } from './Medal';
import { useCalm } from './motion';
import { paperFor, useTheme } from './theme';

const WAVE_MS = 620;
const PART_MS = 420;
const STEP_MS = 90;

/** One square of a wave that runs over the empty board. It lights up `at` ms on the clock v. */
export function Drop({ v, g, u, cell, at, color, bright = 0.85 }: { v: SharedValue<number>; g: Pick<Game, 'w'>; u: number; cell: number; at: number; color: string; bright?: number }) {
  const style = useAnimatedStyle(() => {
    const k = interpolate(v.value, [at, at + 300], [0, 1], 'clamp');
    // What is not seen stays as it is, so that a cheap phone has nothing to do for it.
    if (k <= 0 || k >= 1) return { opacity: 0 };
    return { opacity: bright * (1 - k), transform: [{ scale: 0.5 + 0.5 * Math.min(1, k * 2.4) }] };
  });
  return (
    <Animated.View
      style={[{ position: 'absolute', left: (cell % g.w) * u + u * 0.045, top: Math.floor(cell / g.w) * u + u * 0.045, width: u * 0.91, height: u * 0.91, borderRadius: u * 0.24, backgroundColor: color }, style]}
    />
  );
}

/** Two twins that part from one another: the way they met, played backwards. */
function Twins({ v, at, shape, u, x, y, color }: { v: SharedValue<number>; at: number; shape: string; u: number; x: number; y: number; color: string }) {
  const [a, b] = twins(shape);
  const { w } = bounds(a);
  const near = ((w + GAP) / 2) * u;
  const k = (ms: number) => {
    'worklet';
    const q = interpolate(ms, [at, at + PART_MS], [0, 1], 'clamp');
    return 1 - Math.pow(1 - q, 3);
  };
  const left = useAnimatedStyle(() => ({ opacity: Math.min(1, k(v.value) * 4), transform: [{ translateX: near * (1 - k(v.value)) }] }));
  const right = useAnimatedStyle(() => ({ opacity: Math.min(1, k(v.value) * 4), transform: [{ translateX: -near * (1 - k(v.value)) }] }));
  const spot = { position: 'absolute' as const, top: y - PAD * u };
  return (
    <>
      <Animated.View style={[spot, { left: x - PAD * u }, left]}>
        <Blob cells={a} u={u} color={color} />
      </Animated.View>
      <Animated.View style={[spot, { left: x + (w + GAP - PAD) * u }, right]}>
        <Blob cells={b} u={u} color={color} />
      </Animated.View>
    </>
  );
}

/** Space between twins, and between rows of twins, in cells. */
const GAP = 0.6;

/**
 * The end of a level: a wave runs out from where the last twins met, every pair of this level comes back for a last look, and
 * a seal is stamped above them.
 * delay is null when there was no last move to follow, and then, as with less motion, the picture simply stands there.
 */
export function Finish({ g, u, shapes, star, from, delay }: { g: Game; u: number; shapes: readonly string[]; star: boolean; from: number; delay: number | null }) {
  const t = useTheme();
  // The move that led here is forgotten once its animation is through, so keep what was true at the start.
  const [start] = useState({ from, delay });
  const still = useCalm() || start.delay === null;
  const end = WAVE_MS + shapes.length * STEP_MS + PART_MS;
  const v = useSharedValue(still ? end : 0);
  useEffect(() => {
    if (!still) v.value = withDelay(start.delay ?? 0, withTiming(end, { duration: end, easing: Easing.linear }));
  }, [still, start, end, v]);
  const boxes = shapes.map((k) => bounds(twins(k)[0]));
  // One column, or two when there are many pairs.
  const cols = shapes.length > 3 ? 2 : 1;
  const rows = Math.ceil(shapes.length / cols);
  const wide = Math.max(...boxes.map((b) => b.w * 2 + GAP));
  const high = Array.from({ length: rows }, (_, r) => Math.max(...boxes.slice(r * cols, r * cols + cols).map((b) => b.h)));
  const tall = high.reduce((n, h) => n + h, 0) + (rows - 1) * GAP;
  const seal = Math.min(116, g.h * u * 0.27);
  const air = seal * 0.24;
  const z = Math.min(u * 0.92, (g.w * u * 0.9) / (wide * cols + (cols - 1) * 1.2), (g.h * u * 0.97 - seal - air) / tall);
  const head = (g.h * u - seal - air - tall * z) / 2;
  const top = head + seal + air;
  const [fx, fy] = [start.from % g.w, Math.floor(start.from / g.w)];
  const wave = paperFor(t, boxes.length ? twins(shapes.at(-1)!)[0].length : 1);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {!still &&
        g.cells.map((c, i) => c === EMPTY && <Drop key={i} v={v} g={g} u={u} cell={i} at={Math.hypot((i % g.w) - fx, Math.floor(i / g.w) - fy) * 48} color={wave} />)}
      {shapes.map((k, i) => {
        const r = Math.floor(i / cols);
        const inRow = Math.min(cols, shapes.length - r * cols);
        const cx = (g.w * u) / 2 + ((i % cols) - (inRow - 1) / 2) * (wide + 1.2) * z;
        const y = top + (high.slice(0, r).reduce((n, h) => n + h + GAP, 0) + (high[r]! - boxes[i]!.h) / 2) * z;
        return <Twins key={k} v={v} at={330 + i * STEP_MS} shape={k} u={z} x={cx - (boxes[i]!.w + GAP / 2) * z} y={y} color={paperFor(t, twins(k)[0].length)} />;
      })}
      <View style={{ position: 'absolute', left: (g.w * u - seal) / 2, top: head }}>
        <Medal size={seal} color={t.paper[star ? 0 : 1]!} star={star} delay={still ? null : (start.delay ?? 0) + 330 + shapes.length * STEP_MS + PART_MS * 0.6} />
      </View>
    </View>
  );
}
