/**
 * The first moments of the game, told with its own rule. The mark of the start picture is one T made of two equal halves. They
 * part, each grows the arm it lacks, and there are two Ts, exactly alike. They fly to their places in the name, their letters
 * come at the same moment, the A is wedged in between, and the menu closes up below. Only on a real start, never when the
 * player comes back to the home screen. Everything reads one clock, so nothing can drift apart on a slow phone.
 * This is the opening of TIPA TIP. TWINZLE has its own, see Twinzle.tsx.
 */
import { Easing, makeMutable, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { together } from '../sound';
import type { SoundName } from '../soundFiles';
import { useCalm } from './motion';

/** When things begin, in ms. tools/sounds.py reads these times and writes the sounds of both openings to them, so run it after a change. */
export const AT = { part: 200, fly: 620, land: 1040, letters: 960, a: 1130, menu: 1100, end: 1850 };
/** The same for TWINZLE, but counted from its own start: it needs `lead` ms more before the menu comes. The times of the letters are when their halves meet. */
export const TW = { lead: 370, lean: 160, meet: 370, open: 410, w: 640, i: 720, n: 800, tip: 860, z: 1110, l: 1180, e: 1250, lift: 1300, rise: 380, wave: 8, end: 1740 };
/** Far below zero until an opening starts it, so that nothing has begun. */
export const clock = makeMutable(-1000);
type Run = { sound: SoundName; /** How much longer the name takes before the menu comes. The clock starts that much below zero. */ lead?: number; /** What the hand feels, and when. */ beats: readonly (readonly [number, () => void])[]; end: number; onDone: () => void };
/** Runs an opening: its sound, its clock and its beats, all from the same moment on. What comes back is for whoever leaves before the end. */
export function run({ sound, lead = 0, beats, end, onDone }: Run) {
  const ids: ReturnType<typeof setTimeout>[] = [];
  let over = false;
  const hush = together(sound, (from) => {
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
    // The last notes may die away over the menu, but not over another screen.
    if (!over) hush();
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
