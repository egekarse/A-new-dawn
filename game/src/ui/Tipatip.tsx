import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { feel } from '../feel';
import { Blob, PAD } from './Blob';
import { clock, glide, settle, stage, TT } from './intro';
import { Closing, Joining, spot, useRide, type Cut, type Goal, type Join } from './Joining';
import { Drawn, WORDS, type Part } from './Logo';
import { useTheme } from './theme';

const { wide: WIDE, parts: PARTS } = WORDS.tr;
const [T, I, P, A, T2, I2, P2] = PARTS as [Part, Part, Part, Part, Part, Part, Part];
/** From one TIP to the other. */
const APART = T2.x;
const TIP = WIDE - APART;

const CUTS: Record<'i' | 'p', Cut> = {
  i: { d: 'M.045 .315A.27 .27 0 0 1 .315 .045H.685A.27 .27 0 0 1 .955 .315V.735A.22 .22 0 0 1 .735 .955H.265A.22 .22 0 0 1 .045 .735Z', turn: 'matrix(1 0 0 -1 0 2)' },
  // The P is the only letter without two equal halves. It is cut through its window.
  p: {
    d: 'M.045 .31Q.045 .045 .31 .045H1.69Q1.955 .045 1.955 .31V.88Q1.955 .98 1.855 .98H1.31Q1.21 .98 1.21 .93Q1.21 .79 1.07 .79H.93Q.79 .79 .79 .93Q.79 .98 .69 .98H.145Q.045 .98 .045 .88Z',
    other: 'M.045 1.12Q.045 1.02 .145 1.02H.69Q.79 1.02 .79 1.07Q.79 1.21 .93 1.21H1.07Q1.21 1.21 1.21 1.07Q1.21 1.02 1.31 1.02H1.855Q1.955 1.02 1.955 1.12V1.69Q1.955 1.955 1.69 1.955H1.085Q.955 1.955 .955 2.085V2.69Q.955 2.955 .69 2.955H.31Q.045 2.955 .045 2.69Z',
  },
};

/** How far the two TIPs are apart, 0 to 1. They go a little too far. */
const parted = (now: number) => {
  'worklet';
  return settle(stage(now, TT.part, TT.two - TT.part), 0.8);
};
const JOIN: Join = {
  wide: WIDE,
  first: T,
  time: TT,
  row: (now) => {
    'worklet';
    return 3 + (TIP - 3) * glide(stage(now, TT.open, TT.p - TT.open)) + APART * parted(now);
  },
  off: (now, i) => {
    'worklet';
    // The second TIP comes out from behind the first. Both give way when the A closes between them.
    const room = 0.2 * Math.sin(Math.PI * stage(now, TT.a - 20, 240));
    return { x: i === 3 ? 0 : i < 3 ? -room : room - APART * (1 - parted(now)), y: 0 };
  },
};
const BEATS = [[TT.i, feel.tick], [TT.p, feel.tick], [TT.two - 90, feel.tick], [TT.a, feel.drop]] as const;

/** A letter of the second TIP. */
function Twin({ i, p, b, goal }: { i: number; p: Part; b: number; goal: Goal | null }) {
  const t = useTheme();
  const { x, y = 0, wide = 1, look } = p;
  const color = t.paper[p.paper as number]!;
  const ride = useRide(JOIN, i, x, wide, b, goal);
  const out = useAnimatedStyle(() => ({ opacity: clock.value + TT.lead >= TT.part ? 1 : 0 }));
  return (
    <Animated.View style={[spot(x, b), { width: wide * b, height: 3 * b }, ride]}>
      <Animated.View style={[{ position: 'absolute', left: -PAD * b, top: (y - PAD) * b }, out]}>
        {typeof look === 'string' ? <Drawn d={look} wide={wide} u={b} color={color} /> : <Blob cells={look as (readonly [number, number])[]} u={b} color={color} />}
      </Animated.View>
    </Animated.View>
  );
}

/**
 * The opening of TIPATIP, Turkish for "exactly alike". The halves of the icon close up and are the T, the I and the P close
 * next to it, and it says TIP. Then it turns out that there are two of them, exactly alike: they part, the two halves of the A
 * meet between them, and the name goes up to its place while the menu comes.
 */
export function Tipatip({ onDone }: { onDone: () => void }) {
  return (
    <Joining join={JOIN} sound="tipatip" beats={BEATS} onDone={onDone}>
      {(b, goal) => (
        <>
          <Twin i={6} p={P2} b={b} goal={goal} />
          <Twin i={5} p={I2} b={b} goal={goal} />
          <Twin i={4} p={T2} b={b} goal={goal} />
          <Closing join={JOIN} i={2} p={P} cut={CUTS.p} at={TT.p} b={b} goal={goal} />
          <Closing join={JOIN} i={1} p={I} cut={CUTS.i} at={TT.i} b={b} goal={goal} />
          <Closing join={JOIN} i={3} p={A} at={TT.a} b={b} goal={goal} />
        </>
      )}
    </Joining>
  );
}
