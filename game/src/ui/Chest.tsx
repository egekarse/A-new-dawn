/** The chests: the one of the seventh day and those of the shop. What they hold is in the wallet long before one opens: this only shows it. */
import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { feel } from '../feel';
import { play, ready } from '../sound';
import type { SoundName } from '../soundFiles';
import type { ArtName } from './art';
import { Art } from './Icon';
import { useCalm } from './motion';

/** The designer's timing, in ms. */
export const CHEST_MS = 1020;
/** The chest comes down from its hop. */
const LAND_MS = 440;
/** The daily one is `full` as well. */
export type ChestKind = 'starter' | 'small' | 'big' | 'full';
/** Back to front: inner lid, inside, outer lid, heart, second heart, bulb, front, lock. The pictures share one square of 128. Only the full chest has a second heart. */
const LAYERS: Record<ChestKind, readonly (ArtName | null)[]> = {
  starter: ['starter1', 'starter2', 'starter3', 'starter4', null, 'starter6', 'starter7', 'starter8'],
  small: ['small1', 'small2', 'small3', 'starter4', null, 'starter6', 'small7', 'starter8'],
  big: ['big1', 'big2', 'big3', 'starter4', null, 'starter6', 'big7', 'big8'],
  full: ['chest1', 'chest2', 'chest3', 'chest4', 'chest5', 'chest6', 'chest7', 'chest8'],
};
/** How much ado there is about a chest, from 0 to 3. The fuller the pack, the more. Without one it opens as the designer drew it. */
export type Joy = 0 | 1 | 2 | 3;
/** How high it hops when it opens. */
const LEAP = [1.1, 1.6, 2.2, 2.8] as const;
/** How high it hops on its card in the shop. */
const BOUNCE = [0.9, 1.4, 2, 2.8] as const;
/** They shake before they open, the bigger the more often, each time harder. */
const SHAKES = [1, 1, 2, 3] as const;
const SHAKE_MS = 330;
/** So long after its start the lid begins to move. */
export const leadOf = (joy?: Joy) => (joy === undefined ? 0 : SHAKES[joy] * SHAKE_MS);
/** Where the heart and the bulb lie in an open chest, in the square of 128. */
export const inChest = (kind: ChestKind) => (kind === 'full' ? { heart: [33, 60.4], hint: [64, 55.4] } : { heart: [44, 59.3], hint: [83, 56.6] }) as Record<'heart' | 'hint', [number, number]>;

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

/** The whole chest: it ducks, hops and lands. `leap` is how high. */
export function hop(t: number, leap = 1): Pose {
  'worklet';
  const load = wave(t, 0, 115, 205);
  const up = wave(t, 115, 258, 440);
  const land = wave(t, 350, 441, 560);
  return { x: 0, y: -5.2 * leap * up, sx: 1 + 0.032 * leap * load - 0.014 * up + 0.016 * leap * land, sy: 1 - 0.059 * leap * load + 0.029 * up - 0.022 * leap * land, cx: 64, cy: 120, alpha: 1, turn: 0 };
}

/** One layer, `t` ms after the start. */
export function pose(layer: number, t: number, full = true): Pose {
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
    return { x: 1.8 * side * pop, y: (1 - b) * 41 - 12 * pop + 1.7 * l, sx: size, sy: size, cx: layer === 3 ? (full ? 33 : 44) : layer === 4 ? 95 : full ? 64 : 83, cy: layer === 5 ? (full ? 55.4 : 56.6) : full ? 60.4 : 59.3, alpha: part(t, from, from + 58), turn: side * (9 * pop - 2 * l) };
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

/** How long an open chest in the shop hops, and a shut one rattles. */
const HOP_MS = 900;
const RATTLE_MS = 760;

/** A shut chest that would like to open: it rocks on its base. */
function rattle(t: number): Pose {
  'worklet';
  const k = clamp(t / RATTLE_MS);
  return { x: 0, y: 0, sx: 1, sy: 1, cx: 64, cy: 116, alpha: 1, turn: Math.sin(k * Math.PI * 6) * 2.4 * (1 - k) * part(t, 0, 90) };
}

/** The shaking before a big chest opens. */
function shaking(t: number): Pose {
  'worklet';
  const n = Math.floor(t / SHAKE_MS);
  const k = t / SHAKE_MS - n;
  return { x: 0, y: -1.5 * Math.sin(k * Math.PI), sx: 1, sy: 1, cx: 64, cy: 116, alpha: 1, turn: t <= 0 ? 0 : Math.sin(k * Math.PI * 4) * (1 - k) * (3.4 + 2.2 * n) };
}

/** An open chest in the shop: a small hop, and what is in it is thrown up a little. 0 is the chest, 1 the heart, 2 the bulb, 3 the second heart. */
function little(what: number, t: number, full: boolean, leap: number): Pose {
  'worklet';
  if (what === 0) {
    const load = wave(t, 0, 100, 200);
    const up = wave(t, 100, 240, 420);
    const land = wave(t, 340, 430, 580);
    // The fullest one cannot stop at once.
    const again = leap > 2 ? wave(t, 470, 580, 720) : 0;
    return { x: 0, y: -4 * leap * up - 3 * again, sx: 1 + 0.025 * leap * load - 0.01 * up + 0.014 * leap * land, sy: 1 - 0.045 * leap * load + 0.02 * up - 0.02 * leap * land, cx: 64, cy: 120, alpha: 1, turn: 0 };
  }
  const from = 170 + 70 * (what - 1);
  const up = wave(t, from, from + 180, from + 400);
  const side = what === 1 ? -1 : 1;
  const far = 0.55 + 0.45 * leap;
  return { x: side * up, y: -8 * far * up, sx: 1 + 0.04 * up, sy: 1 + 0.04 * up, cx: what === 1 ? (full ? 33 : 44) : what === 3 ? 95 : full ? 64 : 83, cy: 58, alpha: 1, turn: side * 8 * far * up };
}

/** A clock that runs from 0 to `ms` again and again. Between two rounds it really rests, for the screen readers and the battery. */
function useRounds(on: boolean, ms: number, first: number, rest: number) {
  const calm = useCalm();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!on || calm) return;
    t.value = withDelay(first, withRepeat(withSequence(withTiming(0, { duration: 0 }), withTiming(ms, { duration: ms, easing: Easing.linear }), withDelay(rest, withTiming(ms, { duration: 0 }))), -1));
    return () => {
      cancelAnimation(t);
      t.value = 0;
    };
  }, [on, calm, ms, first, rest, t]);
  return t;
}

/** What lies in the chest is gone from it at these moments of `clock`, because then it flies away itself. */
export type Gone = { clock: SharedValue<number>; heart: number; hint: number };

function Layer({ name, i, t, size, full, gone }: { name: ArtName; i: number; t: SharedValue<number>; size: number; full: boolean; gone?: Gone }) {
  const clock = gone?.clock;
  const until = !gone || i < 3 || i > 5 ? Infinity : i === 5 ? gone.hint : gone.heart;
  const move = useAnimatedStyle(() => {
    const p = pose(i, t.value, full);
    return styled(clock && clock.value >= until ? { ...p, alpha: 0 } : p, size);
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, move]}>
      <Art name={name} size={size} />
    </Animated.View>
  );
}

/**
 * Opens `at` ms after it is first shown, or after `open` turns true. Until then it is shut and rattles now and then.
 * With a `joy` it shakes first, so it opens `leadOf(joy)` ms later. What else happens around it is in Show.tsx.
 * With less motion it neither rattles nor moves: it is shut, and then it is open. `now` skips what is left of the way.
 */
export function Chest({ size, at, kind = 'full', open = true, now = false, joy, sound = 'chest', gone, empty = false }: { gone?: Gone; /** All that was in it has flown away. */ empty?: boolean; size: number; at: number; joy?: Joy; kind?: ChestKind; open?: boolean; now?: boolean; /** null: whoever shows it makes the sound. */ sound?: SoundName | null }) {
  const calm = useCalm();
  const t = useSharedValue(calm && open ? CHEST_MS : 0);
  const shake = useRounds(!open, RATTLE_MS, 900, 2400);
  const lead = useSharedValue(0);
  const wait = calm ? 0 : leadOf(joy);
  const leap = joy === undefined ? 1 : LEAP[joy];
  const begun = useRef(false);
  useEffect(() => {
    if (sound) ready(sound);
  }, [sound]);
  useEffect(() => {
    // It opens once.
    if (!open || begun.current) return;
    begun.current = true;
    // It was opened somewhere else.
    if (now) return void (t.value = CHEST_MS);
    if (calm) t.value = CHEST_MS;
    else {
      if (wait) lead.value = withDelay(at, withTiming(wait, { duration: wait, easing: Easing.linear }));
      t.value = withDelay(at + wait, withTiming(CHEST_MS, { duration: CHEST_MS, easing: Easing.linear }));
    }
    const ids = [setTimeout(() => sound && play(sound), at + wait), setTimeout(joy && joy > 1 ? () => feel.meet(4) : feel.pair, at + wait + LAND_MS)];
    for (let i = 0; i < (calm || joy === undefined ? 0 : SHAKES[joy]); i++)
      ids.push(
        setTimeout(() => {
          if (sound) play('drop');
          feel.drop();
        }, at + i * SHAKE_MS),
      );
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (now) t.value = CHEST_MS;
  }, [now, t]);
  const move = useAnimatedStyle(() => styled(hop(t.value, leap), size));
  const rock = useAnimatedStyle(() => styled(lead.value > 0 ? shaking(lead.value) : rattle(shake.value), size));
  return (
    <View style={{ width: size, height: size, alignSelf: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, rock]}>
        <Animated.View style={[StyleSheet.absoluteFill, move]}>
          {LAYERS[kind].map((name, i) => name && !(empty && i > 2 && i < 6) && <Layer key={name} name={name} i={i} t={t} size={size} full={kind === 'full'} gone={gone} />)}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

function Bobbing({ name, what, t, size, full, leap }: { leap: number; name: ArtName; what: number; t: SharedValue<number>; size: number; full: boolean }) {
  const move = useAnimatedStyle(() => styled(little(what, t.value, full, leap), size));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, move]}>
      <Art name={name} size={size} />
    </Animated.View>
  );
}

/** The chests that stand in the shop together. */
export type Troupe = Set<() => void>;
/** Lets one of them hop now and then, always another one, and nobody knows which. All of them rest in between. */
export function useTroupe(on: boolean): Troupe {
  const calm = useCalm();
  const [all] = useState<Troupe>(() => new Set());
  useEffect(() => {
    if (!on || calm) return;
    let last: (() => void) | undefined;
    let turns: (() => void)[] = [];
    let id: ReturnType<typeof setTimeout>;
    const next = (ms: number) => {
      id = setTimeout(() => {
        // Each has its turn once before any has a second one, in a new order every time.
        turns = turns.filter((f) => all.has(f));
        if (!turns.length) turns = [...all];
        const free = turns.filter((f) => f !== last || turns.length === 1);
        last = free[Math.floor(Math.random() * free.length)];
        turns = turns.filter((f) => f !== last);
        last?.();
        next(HOP_MS + 1100 + Math.random() * 1300);
      }, ms);
    };
    next(900);
    return () => clearTimeout(id);
  }, [on, calm, all]);
  return all;
}

/** The open chest on a card of the shop. It hops when the troupe calls it. */
export const OpenChest = memo(function OpenChest({ kind, size, joy = 1, troupe }: { kind: ChestKind; size: number; joy?: Joy; troupe?: Troupe }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (!troupe) return;
    const hop = () => (t.value = withSequence(withTiming(0, { duration: 0 }), withTiming(HOP_MS, { duration: HOP_MS, easing: Easing.linear })));
    troupe.add(hop);
    return () => void troupe.delete(hop);
  }, [troupe, t]);
  const full = kind === 'full';
  const leap = BOUNCE[joy];
  const hopping = useAnimatedStyle(() => styled(little(0, t.value, full, leap), size));
  const [, , , heart, second, bulb] = LAYERS[kind];
  return (
    <Animated.View style={[{ width: size, height: size }, hopping]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={StyleSheet.absoluteFill}>
        <Art name={`${kind}Back`} size={size} />
      </View>
      <Bobbing name={heart!} what={1} t={t} size={size} full={full} leap={leap} />
      {second && <Bobbing name={second} what={3} t={t} size={size} full={full} leap={leap} />}
      <Bobbing name={bulb!} what={2} t={t} size={size} full={full} leap={leap} />
      <View style={StyleSheet.absoluteFill}>
        <Art name={`${kind}Front`} size={size} />
      </View>
    </Animated.View>
  );
});

/** A shut chest that stands still, for small places. */
export const ShutChest = memo(function ShutChest({ kind, size }: { kind: ChestKind; size: number }) {
  return (
    <View style={{ width: size, height: size }}>
      {[LAYERS[kind][2]!, `${kind}Front` as const].map((name) => (
        <View key={name} style={StyleSheet.absoluteFill}>
          <Art name={name} size={size} />
        </View>
      ))}
    </View>
  );
});
