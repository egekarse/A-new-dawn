/**
 * What happens when a chest is opened, in four steps. Each has something that the one before does not have:
 * 0 it jumps out of its window and throws offcuts; 1 light shoots out of it and what is in it leaps up like a fountain;
 * 2 it grows, a ring of light runs over the screen and offcuts fly everywhere; 3 the screen goes dark, the chest comes to the middle and
 * trembles with light in its gap, bursts in rays of all colours, it rains, and all that is in it is shown one by one.
 *
 * The offcuts, the rays and the rain are a few large pictures (tools/effects.mjs) moved as a whole, so a slow phone has little to do.
 * Each has a clock of its own that only runs while there is something to see: what stands still or is hidden costs nothing.
 */
import { memo, useEffect } from 'react';
import { Image, StyleSheet, useWindowDimensions, View, type ImageStyle, type StyleProp } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { feel } from '../feel';
import { play, ready } from '../sound';
import type { SoundName } from '../soundFiles';
import type { ArtName } from './art';
import { Chest, leadOf, type ChestKind, type Joy } from './Chest';
import { Slab } from './controls';
import { Art } from './Icon';
import { Txt } from './text';

const FX = {
  glow: require('../../assets/show/glow.png'),
  ring: require('../../assets/show/ring.png'),
  rays: require('../../assets/show/rays.png'),
  wheel: require('../../assets/show/wheel.png'),
  beams: require('../../assets/show/beams.png'),
  bits1: require('../../assets/show/bits1.png'),
  bits2: require('../../assets/show/bits2.png'),
  bits3: require('../../assets/show/bits3.png'),
  rain1: require('../../assets/show/rain1.png'),
  rain2: require('../../assets/show/rain2.png'),
} as const;

/** Where the shut chest stands, in the layer that covers the screen. */
export type Box = { x: number; y: number; size: number };
/** Shown large by the fullest chest, one after the other. */
export type Gem = { art: ArtName; text: string; color: string };

/** The payment sheet is still leaving. */
const START_MS = 200;
/** The chest of the last step first comes to the middle. */
const MOVE_MS = [0, 0, 0, 460] as const;
/** From the first movement of an opening chest to the light. */
const LIGHT_MS = 250;
export const GEM_MS = 900;
/** From one gem to the next. */
const NEXT_MS = 820;
const BACK_MS = 420;
/** How much larger the chest gets. The last one is measured by the screen instead. */
const GROW = [1.12, 1.24, 1.6, 0] as const;

/** From the first shake to the light, all in one sound, and what is heard while things fly to the counters. Every one climbs (tools/sounds.py). */
const BURST = ['pack1', 'pack2', 'pack3', 'pack4'] as const satisfies readonly SoundName[];
export const SOAR = ['soar1', 'soar2', 'soar3', 'soar4'] as const satisfies readonly SoundName[];
const REVEAL = ['reveal1', 'reveal2', 'reveal3'] as const satisfies readonly SoundName[];

/** All the times of a show, in ms from its start: the light, when what is in the chest takes off for the counters, and each gem. */
export function timesOf(joy: Joy, gems = 0) {
  const open = START_MS + MOVE_MS[joy] + leadOf(joy);
  const light = open + LIGHT_MS;
  const gem = Array.from({ length: joy === 3 ? gems : 0 }, (_, i) => light + 620 + i * NEXT_MS);
  return { open, light, gem, leave: gem.length ? gem[gem.length - 1]! + GEM_MS : light + 480 };
}

/** Where the chest is while it is open, and how large. One that grows keeps its foot nearly where it is. */
export const placeOf = (joy: Joy, box: Box, w: number, h: number) => {
  if (joy === 3) return middleOf(w, h);
  const size = box.size * GROW[joy];
  return { x: box.x + box.size / 2, y: box.y + box.size / 2 - (size - box.size) * 0.3, size };
};

/** Where the big chest stands, and where the gems appear. */
export const middleOf = (w: number, h: number) => {
  const size = Math.min(w * 0.68, h * 0.34, 340);
  return { size, x: w / 2, y: h * 0.62, gem: { x: w / 2, y: h * 0.62 - size * 0.5 - Math.min(110, h * 0.13), size: Math.min(150, h * 0.17) } };
};

const clamp = (x: number) => {
  'worklet';
  return Math.max(0, Math.min(1, x));
};
/** 0 before `from`, 1 after `ms` more, slow at both ends. */
const ease = (t: number, from: number, ms: number) => {
  'worklet';
  const q = clamp((t - from) / ms);
  return q * q * (3 - 2 * q);
};
/** Fast at first, like something thrown into the air. */
const thrown = (t: number, from: number, ms: number) => {
  'worklet';
  return 1 - Math.pow(1 - clamp((t - from) / ms), 3);
};

type Spans = readonly (readonly [from: number, to: number])[];
/** The time of the show, but only within these spans. Between two of them it stands still at the beginning of the next. */
function useClock(spans: Spans) {
  const n = useSharedValue(0);
  useEffect(() => {
    if (!spans.length) return;
    let was = 0;
    const steps = spans.flatMap(([from, to]) => {
      const wait = from - was;
      was = to;
      return [withDelay(wait, withTiming(from, { duration: 0 })), withTiming(to, { duration: to - from, easing: Easing.linear })];
    });
    n.value = withSequence(...steps);
    // It runs once, as it began.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return n;
}

type Move = { o: number; x?: number; y?: number; s?: number; sy?: number; r?: number };
/** A picture that is moved as a whole. `at` says how, for each moment. While it cannot be seen it does not move, so it costs nothing. */
function Sheet({ src, w, h = w, left, top, tint, at, on }: { /** When it moves. */ on: Spans; src: number; w: number; h?: number; left: number; top: number; tint?: string; at: (t: number) => Move }) {
  const t = useClock(on);
  const style = useAnimatedStyle(() => {
    const m = at(t.value);
    if (m.o <= 0.003) return { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }, { scaleX: 0.01 }, { scaleY: 0.01 }] };
    const s = m.s ?? 1;
    return { opacity: m.o, transform: [{ translateX: m.x ?? 0 }, { translateY: m.y ?? 0 }, { rotate: `${m.r ?? 0}deg` }, { scaleX: s }, { scaleY: m.sy ?? s }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left, top, width: w, height: h }, style]}>
      <Image source={src} resizeMode="stretch" fadeDuration={0} style={[{ width: w, height: h }, tint ? { tintColor: tint } : null] as StyleProp<ImageStyle>} />
    </Animated.View>
  );
}

/** One thing out of the chest: up to the middle, large, with its name below. */
function Shown({ gem, from, at, box }: { gem: Gem; from: number; at: { x: number; y: number; size: number }; box: Box }) {
  const t = useClock([[from, from + GEM_MS]]);
  const rise = box.y - at.y;
  const move = useAnimatedStyle(() => {
    const q = t.value - from;
    if (q <= 0 || q >= GEM_MS) return { opacity: 0, transform: [{ translateY: 0 }, { scale: 0.01 }, { rotate: '0deg' }] };
    const up = thrown(q, 0, 340);
    const swell = Math.sin(clamp(q / 420) * Math.PI) * 0.16;
    const go = ease(q, GEM_MS - 150, 150);
    return { opacity: Math.min(1, q / 80) * (1 - go), transform: [{ translateY: rise * (1 - up) }, { scale: (0.2 + 0.8 * up + swell) * (1 + 0.25 * go) }, { rotate: `${(1 - up) * -24}deg` }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: at.x - 170, width: 340, top: at.y - at.size / 2, alignItems: 'center' }, move]}>
      <Art name={gem.art} size={at.size} />
      <View style={{ marginTop: -at.size * 0.08 }}>
        <Slab face={gem.color} r={17} deep={4} style={{ paddingHorizontal: 20, paddingVertical: 6 }}>
          <Txt kind="title" color="#FFFFFF" center numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ fontSize: 25, lineHeight: 32 }}>
            {gem.text}
          </Txt>
        </Slab>
      </View>
    </Animated.View>
  );
}

/** Draws over everything in the layer it is in. It ends after `ms`. */
export const Show = memo(function Show({ kind, joy, box, gems = [], ms, gone }: { kind: ChestKind; joy: Joy; box: Box; gems?: Gem[]; ms: number; /** When the last heart and the last bulb leave the chest. */ gone?: { heart: number; hint: number } }) {
  const { width: w, height: h } = useWindowDimensions();
  const { open, light, gem } = timesOf(joy, gems.length);
  const mid = middleOf(w, h);
  const last = joy === 3;
  const home = { x: box.x + box.size / 2, y: box.y + box.size / 2 };
  const to = placeOf(joy, box, w, h);
  const size = to.size;
  const small = box.size / size;
  /** The mouth of the chest. */
  const mouth = to.y - size * 0.06;
  const far = Math.hypot(w, h);
  const back = ms - BACK_MS;
  const came = useClock([[START_MS - 100, START_MS + 400], [back, ms]]);
  const stood = useClock([[START_MS, light + 460], [back, ms]]);
  const lit = useClock([[light, light + 480]]);
  const heart = useSharedValue(0);
  const hint = useSharedValue(0);

  useEffect(() => {
    if (gone && gone.heart < ms) heart.value = withDelay(gone.heart, withTiming(1, { duration: 10 }));
    if (gone && gone.hint < ms) hint.value = withDelay(gone.hint, withTiming(1, { duration: 10 }));
    ready(BURST[joy]);
    ready(SOAR[joy]);
    const ids: ReturnType<typeof setTimeout>[] = [];
    const later = (f: () => void, at: number) => void ids.push(setTimeout(f, at));
    later(() => play(BURST[joy]), START_MS);
    if (last) {
      // Quicker and quicker, until it bursts.
      for (let at = START_MS + MOVE_MS[3], gap = 190; at < light - 60; at += gap, gap = Math.max(55, gap * 0.86)) later(feel.tick, at);
    }
    // One knock, then more of them, the fuller it was.
    for (let i = 1; i <= joy; i++) later(() => feel.meet(joy > 1 ? 4 : 2), light + 190 + i * 150);
    // Always higher than the one before, and the last one ends the show.
    gem.forEach((at, i) =>
      later(() => {
        play(i === gem.length - 1 ? 'soar4' : REVEAL[Math.max(0, i + 4 - gem.length)]!);
        feel.meet(2);
      }, at),
    );
    return () => ids.forEach(clearTimeout);
    // It runs once, as it began.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const night = useAnimatedStyle(() => ({ opacity: (last ? 0.93 : 0.5) * ease(came.value, START_MS - 100, last ? 420 : 300) * (1 - ease(came.value, back, BACK_MS)) }));
  const chest = useAnimatedStyle(() => {
    const n = stood.value;
    const grown = last ? ease(n, START_MS, MOVE_MS[3]) : 0.45 * ease(n, START_MS, Math.max(200, open - START_MS)) + 0.55 * thrown(n, open + 80, 300);
    const on = grown * (1 - ease(n, back, BACK_MS));
    // The nearer the moment, the more it trembles.
    const fear = last ? ease(n, START_MS + MOVE_MS[3], open - START_MS - MOVE_MS[3]) * (n < light ? 1 : 0) : 0;
    const kick = joy > 1 ? Math.sin(clamp((n - light) / 420) * Math.PI) * 0.12 : 0;
    return {
      transform: [
        { translateX: (to.x - home.x) * on + fear * 3.4 * Math.sin(n * 0.11) },
        { translateY: (to.y - home.y) * on + fear * 1.8 * Math.sin(n * 0.17) },
        { scale: (small + (1 - small) * on) * (1 + kick + 0.05 * fear) },
      ],
    };
  });
  const flash = useAnimatedStyle(() => {
    const q = lit.value - light;
    return { opacity: q <= 0 ? 0 : (last ? 0.92 : 0.4) * Math.min(1, q / 50) * (1 - ease(q, 50, last ? 420 : 300)) };
  });

  const sheet = (src: number, wide: number, high: number, x: number, y: number) => ({ src, w: wide, h: high, left: x - wide / 2, top: y - high / 2 });
  /** Bits that are thrown out of the chest and sink. `reach` is how far they get. */
  const throwing = (src: number, reach: number, from: number, spin: number, ms: number, sink: number) => (
    <Sheet
      {...sheet(src, reach * 2, reach * 2, to.x, mouth)}
      on={[[from, from + ms]]}
      at={(n) => {
        'worklet';
        const q = n - from;
        if (q <= 0 || q >= ms) return { o: 0 };
        const k = q / ms;
        return { o: Math.min(1, q / 60) * (1 - ease(k, 0.6, 0.4)), s: 0.06 + 0.94 * (1 - Math.pow(1 - k, 4)), y: sink * k * k, r: spin * (1 - Math.pow(1 - k, 2)) };
      }}
    />
  );
  const ring = (from: number, reach: number, ms: number, tint?: string) => (
    <Sheet
      {...sheet(FX.ring, reach * 2, reach * 2, to.x, mouth)}
      on={[[from, from + ms]]}
      tint={tint}
      at={(n) => {
        'worklet';
        const k = (n - from) / ms;
        return k <= 0 || k >= 1 ? { o: 0 } : { o: 0.95 * (1 - k * k), s: 0.05 + 0.95 * (1 - Math.pow(1 - k, 2.4)) };
      }}
    />
  );
  const falling = (src: number, from: number, ms: number, wide: number) => {
    const high = wide * 2;
    return (
      <Sheet
        src={src}
        w={wide}
        h={high}
        left={(w - wide) / 2}
        top={0}
        on={[[from, Math.min(from + ms, back + 240)]]}
        at={(n) => {
          'worklet';
          const k = (n - from) / ms;
          return k <= 0 || k >= 1 ? { o: 0 } : { o: 1 - ease(n, back - 200, BACK_MS), y: -high + (h + high) * k, x: Math.sin(k * 7) * 9, r: Math.sin(k * 5) * 1.6 };
        }}
      />
    );
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {joy > 1 && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#150F38' }, night]} />}
      {joy > 1 && (
        <Sheet
          {...sheet(last ? FX.wheel : FX.rays, last ? far * 1.25 : Math.max(w, h * 0.62) * 1.15, last ? far * 1.25 : Math.max(w, h * 0.62) * 1.15, to.x, mouth)}
          on={[[light - 30, back + BACK_MS]]}
          at={(n) => {
            'worklet';
            const on = thrown(n, light - 30, 420);
            return { o: on * (last ? 0.95 : 0.75) * (1 - ease(n, back, BACK_MS * 0.8)), s: 0.15 + 0.85 * on, r: (n - light) * (last ? 0.017 : 0.022) };
          }}
        />
      )}
      {joy > 0 && (
        <Sheet
          {...sheet(FX.glow, size * 2.5, size * 2.5, to.x, mouth)}
          tint="#FFE27A"
          on={[[last ? START_MS + MOVE_MS[3] : light - 40, light + 240], [back, back + BACK_MS]]}
          at={(n) => {
            'worklet';
            // It leaks out of the gap first.
            const leak = last ? ease(n, START_MS + MOVE_MS[3], open - START_MS - MOVE_MS[3]) * (0.55 + 0.2 * Math.sin(n * 0.03)) : 0;
            const on = thrown(n, light - 40, 260);
            return { o: Math.max(leak, on * 0.9) * (1 - ease(n, back, BACK_MS * 0.8)), s: on > 0 ? 0.75 + 0.3 * on : 0.35 + 0.4 * leak };
          }}
        />
      )}
      {joy > 0 && (
        <Sheet
          src={FX.beams}
          w={size * (last ? 3.3 : 2.9)}
          h={size * (last ? 2.35 : 2.06)}
          left={to.x - size * (last ? 1.65 : 1.45)}
          top={mouth - size * (last ? 2.35 : 2.06)}
          on={[[light - 30, light + 320], [back - 100, back + BACK_MS - 100]]}
          at={(n) => {
            'worklet';
            const on = thrown(n, light - 30, 340);
            const high = size * (last ? 2.35 : 2.06);
            const sy = 0.1 + 0.9 * on;
            // It grows from its foot.
            return { o: on * 0.92 * (1 - ease(n, back - 100, BACK_MS)), s: 0.5 + 0.5 * on, sy, y: (high * (1 - sy)) / 2 };
          }}
        />
      )}
      {joy > 1 && ring(light - 20, far * (last ? 0.75 : 0.6), last ? 900 : 760)}
      {last && ring(light + 190, far * 0.7, 1000, '#FFE27A')}
      {last && falling(FX.rain1, light + 260, 4300, w * 1.08)}
      <Animated.View style={[{ position: 'absolute', left: home.x - size / 2, top: home.y - size / 2, width: size, height: size }, chest]}>
        <Chest kind={kind} size={size} at={START_MS + MOVE_MS[joy]} joy={joy} sound={null} gone={{ heart, hint }} />
      </Animated.View>
      {throwing(FX.bits1, joy === 0 ? box.size * 1.7 : joy === 1 ? box.size * 2.1 : far * (last ? 0.62 : 0.52), light, 26, joy > 1 ? 2100 : 1500, joy > 1 ? h * 0.32 : box.size * 0.75)}
      {joy > 0 && throwing(FX.bits2, joy === 1 ? box.size * 2.5 : far * (last ? 0.7 : 0.6), light + 50, -34, joy > 1 ? 2400 : 1700, joy > 1 ? h * 0.36 : box.size * 0.9)}
      {joy > 1 && throwing(FX.bits3, far * (last ? 0.66 : 0.55), light + 20, 48, 2300, h * 0.42)}
      {last && falling(FX.rain2, light + 520, 3300, w * 1.12)}
      {last && gems.map((g, i) => <Shown key={i} gem={g} from={gem[i]!} at={mid.gem} box={{ x: to.x, y: mouth, size }} />)}
      {joy > 0 && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }, flash]} />}
    </View>
  );
});

const NEEDED: Record<Joy, readonly (keyof typeof FX)[]> = {
  0: ['bits1'],
  1: ['bits1', 'bits2', 'glow', 'beams'],
  2: ['bits1', 'bits2', 'bits3', 'glow', 'beams', 'rays', 'ring'],
  3: ['bits1', 'bits2', 'bits3', 'glow', 'beams', 'wheel', 'ring', 'rain1', 'rain2'],
};
/** Loads the pictures of a show while there is still time, so that it does not begin with that. */
export const Warm = memo(function Warm({ joy }: { joy: Joy }) {
  return (
    <View style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {NEEDED[joy].map((n) => (
        <Image key={n} source={FX[n]} style={{ width: 1, height: 1 }} fadeDuration={0} />
      ))}
    </View>
  );
});
