/** The chest of the daily reward and of the daily puzzle. It stands shut in a window, opens in a show before everything, and is back in its window, open. */
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { fill, useStrings } from '../i18n';
import type { ChestSize, Gift } from '../shop/rules';
import { play, ready } from '../sound';
import type { ArtName } from './art';
import { Chest, inChest, type ChestKind, type Joy } from './Chest';
import { cheer } from './Goods';
import { Art } from './Icon';
import { useCalm } from './motion';
import { placeOf, Show, SOAR, timesOf, type Box, type Gem } from './Show';
import { useTheme } from './theme';

/** The small chest is another one than the big one, inside and out. */
export const KIND = { small: 'small', big: 'full' } as const satisfies Record<ChestSize, ChestKind>;
// The big chest is the week's greatest moment: it gets the show of the shop's fullest pack.
const JOY = { small: 1, big: 3 } as const satisfies Record<ChestSize, Joy>;
const SMALL = timesOf(JOY.small);
const BIG = timesOf(JOY.big, 3);
/** All that is in the small one leaps out, hangs in the air for a moment, and sinks to where it is named. */
const LEAP_MS = 520;
const SINK_AT = SMALL.light + 1080;
const SINK_MS = 460;
const NEXT_MS = 85;
/** Then what it held may be named. */
export const SMALL_MS = SINK_AT + SINK_MS - 60;
/** When it is back in its window. The big one has shown three things by then. */
const endOf = (chest: ChestSize) => (chest === 'big' ? BIG.leave : SINK_AT + SINK_MS + 2 * NEXT_MS) + 340;
/** When the last heart and the last bulb leave the chest. In the big one they are the very things that are shown large. */
const GONE = { small: { heart: SMALL.open + 580, hint: SMALL.open + 760 }, big: { heart: BIG.gem[0]!, hint: BIG.gem[1]! } };
const lookUp = (v: ComponentRef<typeof View> | null) => new Promise<{ x: number; y: number; w: number } | null>((done) => (v ? v.measureInWindow((x, y, w) => done({ x, y, w })) : done(null)));

/** One thing out of the small chest. `own`: the very one that lies in it, so it starts as large as it is there. */
function Leap({ art, i, n, at, box, own }: { art: ArtName; i: number; n: number; at: number; box: Box; own: boolean }) {
  const up = useSharedValue(0);
  const down = useSharedValue(0);
  useEffect(() => {
    up.value = withDelay(at, withTiming(1, { duration: LEAP_MS, easing: Easing.out(Easing.back(1.5)) }));
    down.value = withDelay(SINK_AT + i * NEXT_MS, withTiming(1, { duration: SINK_MS, easing: Easing.in(Easing.quad) }));
    // It leaps once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const size = box.size * 0.34;
  const chest = placeOf(JOY.small, box, 0, 0);
  const lie = art === 'time' ? [64, 64] : inChest(KIND.small)[art as 'heart' | 'hint'];
  const from = { x: chest.x + (lie[0]! / 128 - 0.5) * chest.size, y: chest.y + (lie[1]! / 128 - 0.5) * chest.size };
  const side = i - (n - 1) / 2;
  const top = { x: chest.x + side * size * 1.25, y: box.y - box.size * 0.3 + Math.abs(side) * size * 0.2 };
  const end = { x: chest.x + side * size * 0.7, y: box.y + box.size + 20 };
  const move = useAnimatedStyle(() => {
    const u = up.value;
    const d = down.value;
    const x = from.x + (top.x - from.x) * u;
    const y = from.y + (top.y - from.y) * u;
    return {
      opacity: u <= 0 || d >= 1 ? 0 : d > 0.7 ? (1 - d) / 0.3 : 1,
      transform: [{ translateX: x + (end.x - x) * d - size / 2 }, { translateY: y + (end.y - y) * d - size / 2 }, { scale: (own ? 1 : Math.min(1.1, 0.3 + 0.7 * u)) * (1 - 0.5 * d) }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, move]}>
      <Art name={art} size={size} />
    </Animated.View>
  );
}

/**
 * `art` belongs into the window, `layer` after it, so that it covers the screen. `hidden`: the big one covers everything right now.
 * `stop` ends the show at once.
 */
export function useGiftChest(what: ChestSize | undefined, gift: Gift | null, size: number): { art: ReactNode; layer: ReactNode; opened: boolean; hidden: boolean; start: () => void; stop: () => void } {
  const s = useStrings();
  const t = useTheme();
  const calm = useCalm();
  const [opened, setOpened] = useState(false);
  /** wait: its place in the window is being looked up. */
  const [show, setShow] = useState<'wait' | Box | null>(null);
  const layer = useRef<ComponentRef<typeof View>>(null);
  const stage = useRef<ComponentRef<typeof View>>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      timers.current.forEach(clearTimeout);
    };
  }, []);
  /** What the big chest shows one by one. */
  const gems = useMemo<Gem[]>(
    () =>
      what === 'big' && gift
        ? [
            { art: 'heart', text: fill(s.plusLives, { n: gift.lives }), color: t.card[1]! },
            { art: 'hint', text: fill(s.plusHints, { n: gift.hints }), color: t.card[5]! },
            { art: 'time', text: fill(s.minShort, { n: gift.minutes ?? 0 }), color: t.card[4]! },
          ]
        : [],
    [what, gift, s, t],
  );
  if (!what) return { art: null, layer: null, opened, hidden: false, start: () => {}, stop: () => {} };
  const stop = () => {
    timers.current.forEach(clearTimeout);
    setShow(null);
  };
  const begin = async () => {
    const [o, c] = await Promise.all([lookUp(layer.current), lookUp(stage.current)]);
    if (!here.current) return;
    if (!o || !c?.w) return stop();
    setShow((q) => q && { x: c.x - o.x, y: c.y - o.y, size: c.w });
    timers.current.push(setTimeout(stop, endOf(what) + 20));
    // The big one ends on this note by itself, with the last thing it shows.
    if (what === 'small') timers.current.push(setTimeout(() => play(SOAR[JOY.small]), SINK_AT));
  };
  const start = () => {
    setOpened(true);
    if (calm) return void cheer(SOAR[JOY[what]]);
    setShow('wait');
    ready(SOAR[JOY[what]]);
    // The window has its new height by then, and the layer in front of it is there.
    timers.current.push(setTimeout(() => void begin(), 40));
  };
  /** What comes out of the small one: as many as it brings, the time once. */
  const things = what === 'small' && gift ? [...Array<ArtName>(gift.lives).fill('heart'), ...Array<ArtName>(gift.hints).fill('hint'), ...(gift.minutes ? ['time' as const] : [])] : [];
  const open = opened && !show;
  return {
    opened,
    hidden: !!show && what === 'big',
    start,
    stop,
    art: (
      <View ref={stage} collapsable={false} style={{ width: size, height: size, alignSelf: 'center', opacity: show && show !== 'wait' ? 0 : 1 }}>
        <Chest kind={KIND[what]} size={size} at={0} open={open} now={open} sound={null} empty={opened} />
      </View>
    ),
    layer: show && (
      <View ref={layer} collapsable={false} pointerEvents={what === 'big' ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { zIndex: 55 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {show !== 'wait' && <Show kind={KIND[what]} joy={JOY[what]} box={show} gems={gems} ms={endOf(what)} gone={GONE[what]} />}
        {show !== 'wait' && things.map((art, i) => <Leap key={i} art={art} i={i} n={things.length} box={show} own={art !== 'time' && things[i + 1] !== art} at={art !== 'time' && things[i + 1] !== art ? GONE.small[art as 'heart' | 'hint'] : SMALL.light + 320 + i * 45} />)}
        {what === 'big' && <Pressable style={StyleSheet.absoluteFill} onPress={stop} accessible={false} />}
      </View>
    ),
  };
}
