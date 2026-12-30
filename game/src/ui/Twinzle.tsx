import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { feel } from '../feel';
import { PAD } from './Blob';
import { clock, glide, stage, TW } from './intro';
import { Closing, Joining, spot, useRide, type Cut, type Goal, type Join } from './Joining';
import { WORD, type Part } from './Logo';
import { edgeOf, mix, useTheme } from './theme';

const { wide: WIDE, parts: PARTS } = WORD;
const [T, W, I, N, Z, L, E] = PARTS as [Part, Part, Part, Part, Part, Part, Part];
const HALF_TURN = 'matrix(-1 0 0 -1 3 3)';
const MIRROR = 'matrix(1 0 0 -1 0 3)';
const CUTS: Record<'i' | 'n' | 'l' | 'e', Cut> = {
  i: { d: 'M.045 .315A.27 .27 0 0 1 .315 .045H.685A.27 .27 0 0 1 .955 .315V1.235A.22 .22 0 0 1 .735 1.455H.265A.22 .22 0 0 1 .045 1.235Z', turn: MIRROR },
  n: { d: 'M.72 .045L.83 .045Q1.03 .045 1.142 .211L2.025 1.514Q2.07 1.58 2.07 1.5L2.07 .265Q2.07 .045 2.29 .045L2.715 .045Q2.955 .045 2.955 .285L2.955 2.715Q2.955 2.955 2.715 2.955L2.7 2.955Q2.54 2.955 2.45 2.823L.66 .181Q.568 .045 .72 .045Z', turn: HALF_TURN },
  l: { d: 'M.045 .315A.27 .27 0 0 1 .315 .045H.685A.27 .27 0 0 1 .955 .315V1.685A.27 .27 0 0 1 .685 1.955H.315A.27 .27 0 0 1 .045 1.685Z', turn: 'matrix(0 1 1 0 0 2)' },
  e: { d: 'M.045 .305Q.045 .045 .305 .045L1.715 .045Q1.955 .045 1.955 .285L1.955 .545Q1.955 .785 1.715 .785L1.055 .785Q.955 .785 .955 .885L.955 1.03Q.955 1.13 1.055 1.13L1.557 1.13Q1.72 1.13 1.72 1.293Q1.72 1.455 1.557 1.455L.265 1.455Q.045 1.455 .045 1.235Z', turn: MIRROR },
};
const JOIN: Join = {
  wide: WIDE,
  first: T,
  time: TW,
  row: (now) => {
    'worklet';
    return 3 + (Z.x - 3) * glide(stage(now, TW.open, TW.n - TW.open)) + (WIDE - Z.x) * glide(stage(now, TW.tip, TW.e - TW.tip));
  },
  // The floor shakes when the Z lands.
  off: (now, i) => {
    'worklet';
    return { x: 0, y: i < 4 ? -0.16 * Math.sin(Math.PI * stage(now, TW.z + (3 - i) * 22, 150)) : 0 };
  },
};
const BEATS = [...[TW.w, TW.i, TW.n, TW.l, TW.e].map((at) => [at, feel.tick] as const), [TW.z, feel.drop] as const];

/** The twin of the N. It tips over its corner, like any block of three by three, and lands next to it as the Z. */
function Tipping({ i, b, goal }: { i: number; b: number; goal: Goal | null }) {
  const t = useTheme();
  const color = t.paper[Z.paper as number]!;
  const ride = useRide(JOIN, i, Z.x, 3, b, goal);
  const tip = (now: number, deep: number) => {
    'worklet';
    const k = stage(now, TW.tip, TW.z - TW.tip);
    // It bounces a little on its new side.
    const deg = 90 * Math.pow(k, 2.2) - 4 * Math.sin(Math.PI * stage(now, TW.z, 120));
    const a = (deg * Math.PI) / 180;
    // Seen from the corner it turns on, its middle is 1.5 up and goes from 1.5 left to 1.5 right.
    return {
      opacity: now >= TW.tip ? 1 : 0,
      transform: [{ translateX: 1.5 * b * (Math.sin(a) - Math.cos(a) - 1) }, { translateY: 1.5 * b * (1 - Math.sin(a) - Math.cos(a)) + deep * b }, { rotate: `${deg - 90}deg` }],
    };
  };
  const face = useAnimatedStyle(() => tip(clock.value + TW.lead, 0));
  // Its cut edge stays below while it turns.
  const edge = useAnimatedStyle(() => tip(clock.value + TW.lead, 0.075));
  // As in the game, the twin that moves is a little lighter.
  const light = useAnimatedStyle(() => ({ opacity: Math.min(stage(clock.value + TW.lead, TW.tip, 70), 1 - stage(clock.value + TW.lead, TW.z, 140)) }));
  const box = { position: 'absolute' as const, left: -PAD * b, top: -PAD * b, width: (3 + 2 * PAD) * b, height: (3 + 2 * PAD) * b };
  const sheet = (fill: string) => (
    <Svg width={box.width} height={box.height} viewBox={`${-PAD} ${-PAD} ${3 + 2 * PAD} ${3 + 2 * PAD}`}>
      <Path d={Z.look as string} fill={fill} />
    </Svg>
  );
  return (
    <Animated.View style={[spot(Z.x, b), { width: 3 * b, height: 3 * b }, ride]}>
      <Animated.View style={[box, edge]}>{sheet(edgeOf(color))}</Animated.View>
      <Animated.View style={[box, face]}>
        {sheet(color)}
        <Animated.View style={[StyleSheet.absoluteFill, light]}>{sheet(mix(color, '#FFFFFF', 0.18))}</Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * The opening of TWINZLE. Each letter of this name can be cut into two pieces that are exactly alike when one of them is
 * turned or mirrored, which is the rule of the game. The mark of the start picture is the first: its halves close up and are
 * the T. The halves of W, I and N meet next to it, and it says TWIN. Then the N gets a twin of its own, which tips over its
 * corner and is the Z. L and E close, and the name goes up to its place while the menu comes.
 */
export function Twinzle({ go, onDrawn, onDone }: { go: boolean; onDrawn: () => void; onDone: () => void }) {
  return (
    <Joining join={JOIN} beats={BEATS} go={go} onDrawn={onDrawn} onDone={onDone}>
      {(b, goal) => (
        <>
          <Closing join={JOIN} i={3} p={N} cut={CUTS.n} at={TW.n} b={b} goal={goal} />
          <Closing join={JOIN} i={2} p={I} cut={CUTS.i} at={TW.i} b={b} goal={goal} />
          <Closing join={JOIN} i={1} p={W} at={TW.w} b={b} goal={goal} />
          <Closing join={JOIN} i={5} p={L} cut={CUTS.l} at={TW.l} b={b} goal={goal} />
          <Closing join={JOIN} i={6} p={E} cut={CUTS.e} at={TW.e} b={b} goal={goal} />
          <Tipping i={4} b={b} goal={goal} />
        </>
      )}
    </Joining>
  );
}
