import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { feel } from '../feel';
import { Blob, PAD } from './Blob';
import { clock, glide, stage, startClock, TW, whenNamed } from './intro';
import { Drawn, WORDS, type Part } from './Logo';
import { MARK_H, MARK_L, MARK_R } from './mark';
import { edgeOf, mix, THEMES, useTheme } from './theme';

/** As large as on the start picture, see Opening.tsx. */
const U = 32;
const { wide: WIDE, parts: PARTS } = WORDS.en;
const [T, W, I, N, Z, L, E] = PARTS as [Part, Part, Part, Part, Part, Part, Part];
const ARM = [[0, 0], [1, 0]] as const;

/** One half of a letter, and how to turn it into the other one. In the squares of the letter. */
type Cut = { d: string; turn: string };
const HALF_TURN = 'matrix(-1 0 0 -1 3 3)';
const MIRROR = 'matrix(1 0 0 -1 0 3)';
const CUTS: Record<'i' | 'n' | 'l' | 'e', Cut> = {
  i: { d: 'M.045 .315A.27 .27 0 0 1 .315 .045H.685A.27 .27 0 0 1 .955 .315V1.235A.22 .22 0 0 1 .735 1.455H.265A.22 .22 0 0 1 .045 1.235Z', turn: MIRROR },
  n: { d: 'M.72 .045L.83 .045Q1.03 .045 1.142 .211L2.025 1.514Q2.07 1.58 2.07 1.5L2.07 .265Q2.07 .045 2.29 .045L2.715 .045Q2.955 .045 2.955 .285L2.955 2.715Q2.955 2.955 2.715 2.955L2.7 2.955Q2.54 2.955 2.45 2.823L.66 .181Q.568 .045 .72 .045Z', turn: HALF_TURN },
  l: { d: 'M.045 .315A.27 .27 0 0 1 .315 .045H.685A.27 .27 0 0 1 .955 .315V1.685A.27 .27 0 0 1 .685 1.955H.315A.27 .27 0 0 1 .045 1.685Z', turn: 'matrix(0 1 1 0 0 2)' },
  e: { d: 'M.045 .305Q.045 .045 .305 .045L1.715 .045Q1.955 .045 1.955 .285L1.955 .545Q1.955 .785 1.715 .785L1.055 .785Q.955 .785 .955 .885L.955 1.03Q.955 1.13 1.055 1.13L1.557 1.13Q1.72 1.13 1.72 1.293Q1.72 1.455 1.557 1.455L.265 1.455Q.045 1.455 .045 1.235Z', turn: MIRROR },
};
/** How far away the halves start, in squares, and how long they need. */
const FAR = 2.3;
const CLOSE = 230;

/** A push that dies away: once in, a little out, and still. */
const shake = (k: number) => {
  'worklet';
  return Math.sin(Math.PI * 2.5 * k) * (1 - k) * (1 - k);
};

/** Where the name of the home screen is, seen from the middle of this layer, and its squares. */
type Goal = { x: number; y: number; u: number };

/** Moves a letter with the row: apart from the middle while the row grows, then up to its place in the name. */
function useRide(i: number, x: number, wide: number, b: number, goal: Goal | null, /** The size it is drawn in, if not that of the row. */ own = b) {
  const from = x + wide / 2 - WIDE / 2;
  return useAnimatedStyle(() => {
    const now = clock.value + TW.lead;
    // The row is as wide as what is in it, and always in the middle.
    const row = 3 + (Z.x - 3) * glide(stage(now, TW.open, TW.n - TW.open)) + (WIDE - Z.x) * glide(stage(now, TW.tip, TW.e - TW.tip));
    const k = glide(stage(now, TW.lift + i * TW.wave, TW.rise));
    const size = 1 + (b / own - 1) * (1 - Math.pow(1 - stage(now, TW.meet + 20, 190), 3));
    // The floor shakes when the Z lands.
    const hop = i < 4 ? Math.sin(Math.PI * stage(now, TW.z + (3 - i) * 22, 150)) * 0.16 * b : 0;
    const g = goal ?? { x: -(WIDE / 2) * b, y: 0, u: b };
    return {
      // The name of the home screen comes up under this one, and only then this one goes, so not even an edge jumps.
      opacity: goal ? 1 - stage(now, TW.end + 90, 110) : 1 - k,
      transform: [
        { translateX: ((WIDE - row) / 2) * b * (1 - k) + (g.x + (x + wide / 2) * g.u - from * b) * k },
        { translateY: (g.y + 1.5 * g.u) * k - hop },
        { scale: size * (1 + (g.u / b - 1) * k) },
      ],
    };
  });
}

/** Offcuts that fly off where the first two meet, as they do on the board. They stay below the letters. */
const SCRAPS = Array.from({ length: 9 }, (_, i) => {
  const a = ((i + 0.5) / 9) * Math.PI * 2 + (i % 2) * 0.25;
  return { x: Math.cos(a), y: Math.sin(a), far: 2.6 + (i % 3) * 0.5, spin: i % 2 ? 210 : -170 };
});
const BIT = U * 0.28;

function Scrap({ s, b, color }: { s: (typeof SCRAPS)[number]; b: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const k = stage(clock.value + TW.lead, TW.meet, 420);
    const out = 0.3 + 0.7 * (1 - (1 - k) * (1 - k));
    return {
      opacity: k <= 0 ? 0 : 1 - k * k,
      transform: [{ translateX: s.x * s.far * U * out }, { translateY: s.y * s.far * U * out + k * k * U * 0.6 }, { rotate: `${s.spin * k}deg` }, { scale: 1 - k * 0.5 }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: (WIDE / 2) * b - BIT / 2, top: 1.5 * b - BIT / 2 }, style]}>
      <Svg width={BIT} height={BIT}>
        <Path d={`M0 ${BIT}L${BIT} ${BIT * 0.7}L${BIT * 0.4} 0Z`} fill={color} />
      </Svg>
    </Animated.View>
  );
}

const spot = (x: number, b: number) => ({ position: 'absolute' as const, left: x * b, top: 0 });

/** The start picture always has the light colours. */
const coral = THEMES.light.paper[1]!;
const blue = THEMES.light.paper[3]!;

/** The mark. Its halves close up, the second hides behind the first, and there is one T. */
function First({ b, goal }: { b: number; goal: Goal | null }) {
  const t = useTheme();
  const ride = useRide(0, 0, 3, b, goal, U);
  const apart = (now: number) => {
    'worklet';
    const back = Math.sin((Math.PI / 2) * stage(now, TW.lean, 130)) * 0.16;
    const k = stage(now, TW.lean + 110, TW.meet - TW.lean - 110);
    return (0.5 + back) * (1 - k * k);
  };
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: -apart(clock.value + TW.lead) * U }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: apart(clock.value + TW.lead) * U }] }));
  const arm = useAnimatedStyle(() => ({ transform: [{ translateX: U * stage(clock.value + TW.lead, TW.meet - 10, 80) }] }));
  const halves = useAnimatedStyle(() => ({ opacity: clock.value + TW.lead < TW.meet + 70 ? 1 : 0 }));
  const whole = useAnimatedStyle(() => ({ opacity: clock.value + TW.lead < TW.meet + 70 ? 0 : 1 }));
  const soft = useAnimatedStyle(() => {
    const hit = shake(stage(clock.value + TW.lead, TW.meet, 380));
    return { transform: [{ scaleX: 1 - 0.16 * hit }, { scaleY: 1 + 0.12 * hit }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 1.5 * b - 1.5 * U, top: 1.5 * b - 1.5 * U, width: 3 * U, height: MARK_H * U }, ride]}>
      <Animated.View style={[{ flex: 1 }, soft]}>
        <Animated.View style={[StyleSheet.absoluteFill, halves]}>
          <Animated.View style={[{ position: 'absolute', left: (1 - PAD) * U, top: -PAD * U }, right]}>
            <Blob cells={MARK_R} u={U} color={blue} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, left]}>
            <Animated.View style={[{ position: 'absolute', left: -PAD * U, top: -PAD * U }, arm]}>
              <Blob cells={ARM} u={U} color={coral} />
            </Animated.View>
            <View style={{ position: 'absolute', left: -PAD * U, top: -PAD * U }}>
              <Blob cells={MARK_L} u={U} color={coral} />
            </View>
          </Animated.View>
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', left: -PAD * U, top: -PAD * U }, whole]}>
          <Blob cells={T.look as (readonly [number, number])[]} u={U} color={t.paper[1]!} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** A letter whose halves come from above and below. Where they meet they are one. */
function Closing({ i, p, cut, at, b, goal }: { i: number; p: Part; cut?: Cut; at: number; b: number; goal: Goal | null }) {
  const t = useTheme();
  const { x, wide = 2, look, paper } = p;
  const ride = useRide(i, x, wide, b, goal);
  const [c1, c2] = typeof paper === 'number' ? [paper, paper] : paper;
  const come = (now: number, way: -1 | 1) => {
    'worklet';
    const k = stage(now, at - CLOSE, CLOSE);
    return { opacity: cut && now >= at ? 0 : Math.min(1, k * 3), transform: [{ translateY: way * FAR * b * (1 - k * k) }] };
  };
  const above = useAnimatedStyle(() => come(clock.value + TW.lead, -1));
  const below = useAnimatedStyle(() => come(clock.value + TW.lead, 1));
  const whole = useAnimatedStyle(() => ({ opacity: clock.value + TW.lead >= at ? 1 : 0 }));
  const soft = useAnimatedStyle(() => {
    const hit = shake(stage(clock.value + TW.lead, at, 360));
    return { transform: [{ scaleX: 1 + 0.1 * hit }, { scaleY: 1 - 0.15 * hit }] };
  });
  const box = { position: 'absolute' as const, left: -PAD * b, top: -PAD * b };
  return (
    <Animated.View style={[spot(x, b), { width: wide * b, height: 3 * b }, ride]}>
      <Animated.View style={[{ flex: 1 }, soft]}>
        <Animated.View style={[box, below]}>
          <Drawn d={cut ? cut.d : (look[1] as string)} turn={cut?.turn} wide={wide} u={b} color={t.paper[c2]!} />
        </Animated.View>
        <Animated.View style={[box, above]}>
          <Drawn d={cut ? cut.d : (look[0] as string)} wide={wide} u={b} color={t.paper[c1]!} />
        </Animated.View>
        {cut && (
          <Animated.View style={[box, whole]}>
            {typeof look === 'string' ? <Drawn d={look} wide={wide} u={b} color={t.paper[c1]!} /> : <Blob cells={look as (readonly [number, number])[]} u={b} color={t.paper[c1]!} />}
          </Animated.View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

/** The twin of the N. It tips over its corner, like any block of three by three, and lands next to it as the Z. */
function Tipping({ i, b, goal }: { i: number; b: number; goal: Goal | null }) {
  const t = useTheme();
  const color = t.paper[Z.paper as number]!;
  const ride = useRide(i, Z.x, 3, b, goal);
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
export function Twinzle({ onDone }: { onDone: () => void }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const box = useRef<ComponentRef<typeof View>>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [on, setOn] = useState(false);
  // On phones the row is as large as the name, so it only has to go up. On anything larger it is as large as the mark.
  const b = Math.max(goal?.u ?? 0, Math.min(U, (width - 40) / WIDE));
  useEffect(() => {
    const ids: ReturnType<typeof setTimeout>[] = [];
    let begun = false;
    const begin = () => {
      if (begun) return;
      begun = true;
      setOn(true);
      startClock(TW.lead);
      ids.push(setTimeout(feel.drop, TW.meet), ...[TW.w, TW.i, TW.n, TW.l, TW.e].map((at) => setTimeout(feel.tick, at)), setTimeout(feel.drop, TW.z), setTimeout(onDone, TW.end + 400));
    };
    const stop = whenNamed((name) =>
      box.current?.measureInWindow((x, y, w, h) => {
        if (!w) return;
        setGoal({ x: name.x - x - w / 2, y: name.y - y - h / 2, u: name.u });
        begin();
      }),
    );
    // Whatever happens, the game opens.
    ids.push(setTimeout(begin, 700));
    return () => {
      stop();
      ids.forEach(clearTimeout);
    };
  }, [onDone]);
  const paper = useAnimatedStyle(() => ({ opacity: 1 - stage(clock.value + TW.lead, TW.lift + 100, 300) }));
  return (
    <View ref={box} collapsable={false} style={[StyleSheet.absoluteFill, { zIndex: 90, alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }, paper]} />
      <View style={{ width: WIDE * b, height: 3 * b }}>
        {on && (
          <>
            {SCRAPS.map((s, i) => (
              <Scrap key={i} s={s} b={b} color={i % 2 ? coral : blue} />
            ))}
            <Closing i={3} p={N} cut={CUTS.n} at={TW.n} b={b} goal={goal} />
            <Closing i={2} p={I} cut={CUTS.i} at={TW.i} b={b} goal={goal} />
            <Closing i={1} p={W} at={TW.w} b={b} goal={goal} />
            <Closing i={5} p={L} cut={CUTS.l} at={TW.l} b={b} goal={goal} />
            <Closing i={6} p={E} cut={CUTS.e} at={TW.e} b={b} goal={goal} />
            <Tipping i={4} b={b} goal={goal} />
          </>
        )}
        <First b={b} goal={goal} />
      </View>
    </View>
  );
}
