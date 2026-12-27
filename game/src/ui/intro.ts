/**
 * The first moments of the game. The mark of the start picture is one T made of two equal halves. They close up, the other
 * letters come together from halves of their own, the name goes up to its place, and the menu closes up below. Only on a real
 * start, never when the player comes back to the home screen. Everything reads one clock, so nothing can drift apart on a slow
 * phone. What both names share is in Joining.tsx, the rest in Tipatip.tsx and Twinzle.tsx.
 */
import { Easing, makeMutable, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { music } from '../music';
import { useCalm } from './motion';

/** When the menu comes and when all is over, in ms. The music begins with the opening: tools/sounds.py reads the times here and puts the wood of the letters into its first bar, so run it after a change. */
export const AT = { menu: 1100, end: 1850 };
/** TWINZLE, counted from its own start: it needs `lead` ms more before the menu comes. The times of the letters are when their halves meet. */
export const TW = { lead: 370, lean: 160, meet: 370, open: 410, w: 640, i: 720, n: 800, tip: 860, z: 1110, l: 1180, e: 1250, lift: 1300, rise: 380, wave: 8, end: 1740 };
/** TIPATIP, the same way and to the same beat. At `part` the finished TIP parts into two, which stand still at `two`. The halves of the A meet between them. */
export const TT = { lead: 370, lean: 160, meet: 370, open: 410, i: 650, p: 730, part: 820, two: 1120, a: 1250, lift: 1300, rise: 380, wave: 8, end: 1740 };
/** Only for tools/sounds.py: when the music begins in both. Its first note comes 86 ms later, with the meeting of the first two halves, and its beat goes on in steps of 75 ms. */
export const MUSIC = { at: 268 };
/** Far below zero until an opening starts it, so that nothing has begun. */
export const clock = makeMutable(-1000);
type Run = { /** How much longer the name takes before the menu comes. The clock starts that much below zero. */ lead?: number; /** What the hand feels, and when. */ beats: readonly (readonly [number, () => void])[]; end: number; onDone: () => void };
/** Runs an opening: the music, its clock and its beats, all from the same moment on. What comes back is for whoever leaves before the end. */
export function run({ lead = 0, beats, end, onDone }: Run) {
  const ids: ReturnType<typeof setTimeout>[] = [];
  let over = false;
  const leave = music.open((from) => {
    clock.value = from - lead;
    clock.value = withTiming(AT.end, { duration: AT.end + lead - from, easing: Easing.linear });
    const last = () => {
      over = true;
      onDone();
    };
    for (const [at, f] of [...beats, [end, last] as const]) ids.push(setTimeout(f, at - from));
  });
  return () => {
    ids.forEach(clearTimeout);
    if (!over) leave();
  };
}

/** How far a move that begins at `from` and takes `ms` is, 0 to 1. */
export const stage = (now: number, from: number, ms: number) => {
  'worklet';
  return Math.max(0, Math.min(1, (now - from) / ms));
};
/** Out of its way quickly, a little too far, and back. */
export const settle = (k: number, over = 1.4) => {
  'worklet';
  const q = k - 1;
  return 1 + (over + 1) * q * q * q + over * q * q;
};
export const glide = (k: number) => {
  'worklet';
  return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
};

/** Where the name stands in the window and how large its squares are. The opening waits for it. */
export type Spot = { x: number; y: number; u: number };
let spot: Spot | null = null;
let waiting: ((s: Spot) => void) | null = null;
export const nameIsAt = (s: Spot) => {
  spot = s;
  waiting?.(s);
};
export const whenNamed = (f: (s: Spot) => void) => {
  waiting = f;
  if (spot) f(spot);
  return () => void (waiting = null);
};

/** A piece that comes into its place `at` ms after the start. on = false: it is simply there. */
export function useLanding(on: boolean, at: number, from: { x?: number; y?: number; turn?: number }) {
  const still = useCalm() || !on;
  const { x = 0, y = 0, turn = 0 } = from;
  return useAnimatedStyle(() => {
    if (still) return { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }, { scale: 1 }] };
    const v = stage(clock.value, at, 400);
    const k = 1 - settle(v);
    return {
      // iOS does not feel a touch on something fully clear, and a fast player must not have to tap twice.
      opacity: Math.max(0.011, Math.min(1, v * 3.5)),
      transform: [{ translateX: x * k }, { translateY: y * k }, { rotate: `${turn * k}deg` }, { scale: 1 - 0.12 * k }],
    };
  });
}
