import { useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Blob, PAD } from './Blob';
import { AT, clock, nameIsAt, stage, useLanding } from './intro';
import { useCalm } from './motion';
import { edgeOf, useTheme } from './theme';

type Cell = readonly [number, number];
// The letters are pieces of the game and fit into each other: the ı stands under the arm of the T.
const T: Cell[] = [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]];
const I: Cell[] = [[0, 0], [0, 1]];
/** P has a window, and the A is a real A with slanted sides: squares alone do not make one. Paths in squares. */
const P = 'M.31 .045H1.69Q1.955 .045 1.955 .31V1.69Q1.955 1.955 1.69 1.955H1.085Q.955 1.955 .955 2.085V2.69Q.955 2.955 .69 2.955H.31Q.045 2.955 .045 2.69V.31Q.045 .045 .31 .045ZM.89 .72Q.71 .72 .71 .9V1.1Q.71 1.28 .89 1.28H1.11Q1.29 1.28 1.29 1.1V.9Q1.29 .72 1.11 .72Z';
const A = 'M.975 .328Q1.075 .045 1.375 .045L1.725 .045Q2.025 .045 2.125 .328L2.965 2.7Q3.055 2.955 2.785 2.955L2.455 2.955Q2.255 2.955 2.188 2.766L2.084 2.473Q2.044 2.36 1.924 2.36L1.176 2.36Q1.056 2.36 1.016 2.473L.912 2.766Q.845 2.955 .645 2.955L.315 2.955Q.045 2.955 .135 2.7ZM1.49 1.133Q1.55 .963 1.61 1.133L1.813 1.707Q1.857 1.83 1.727 1.83L1.373 1.83Q1.243 1.83 1.287 1.707Z';
/** TIPA TIP: Turkish for "exactly alike", and a twin itself, so both TIPs look exactly alike. The foot of the A stands under the P. */
const PARTS: { at: Cell; look: Cell[] | string; w?: number; paper: number }[] = [
  { at: [0, 0], look: T, paper: 1 },
  { at: [2, 1], look: I, paper: 0 },
  { at: [3, 0], look: P, paper: 4 },
  { at: [4.7, 0], look: A, w: 3.1, paper: 3 },
  { at: [8.4, 0], look: T, paper: 1 },
  { at: [10.4, 1], look: I, paper: 0 },
  { at: [11.4, 0], look: P, paper: 4 },
];
/** Where the two Ts stand. The opening brings them. */
export const TWIN_AT = [PARTS[0]!.at[0], PARTS[4]!.at[0]] as const;
export const LOGO_W = 13.4;
export const LOGO_H = 3;

function Cut({ d, wide = 2, u, color }: { d: string; wide?: number; u: number; color: string }) {
  const w = wide + 2 * PAD;
  const h = 3 + 2 * PAD;
  return (
    <Svg width={w * u} height={h * u} viewBox={`${-PAD} ${-PAD} ${w} ${h}`}>
      <Path d={d} fill={edgeOf(color)} fillRule="evenodd" transform="translate(0 0.075)" />
      <Path d={d} fill={color} fillRule="evenodd" />
    </Svg>
  );
}

function Letter({ p, i, u, intro }: { p: (typeof PARTS)[number]; i: number; u: number; intro: boolean }) {
  const t = useTheme();
  const still = useCalm() || !intro;
  const color = t.paper[p.paper]!;
  const kind = i % 4;
  const isA = i === 3;
  // Twin letters come at the same moment: the ı from below under the arm of its T, then the P from the right. The A comes last.
  const land = useLanding(intro && kind > 0, isA ? AT.a : AT.letters + kind * 60, isA ? { y: 3.4 * u } : kind === 1 ? { y: 2.2 * u } : { x: 2.4 * u });
  // The opening carries the Ts here. They give a little when they land, and all make room for the A.
  const give = useAnimatedStyle(() => {
    if (still) return { opacity: 1, transform: [{ translateX: 0 }, { scaleX: 1 }, { scaleY: 1 }] };
    const now = clock.value;
    const hit = kind === 0 ? Math.sin(Math.PI * stage(now, AT.land, 200)) : isA ? Math.sin(Math.PI * stage(now, AT.a + 170, 200)) : 0;
    const room = isA ? 0 : Math.sin(Math.PI * stage(now, AT.a + 90, 260)) * (i < 3 ? -0.16 : 0.16) * u;
    return { opacity: kind === 0 && now < AT.land ? 0 : 1, transform: [{ translateX: room }, { scaleX: 1 + 0.05 * hit }, { scaleY: 1 - 0.09 * hit }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: (p.at[0] - PAD) * u, top: (p.at[1] - PAD) * u }, land]}>
      <Animated.View style={[{ transformOrigin: isA ? 'top' : 'bottom' }, give]}>{typeof p.look === 'string' ? <Cut d={p.look} wide={p.w} u={u} color={color} /> : <Blob cells={p.look} u={u} color={color} />}</Animated.View>
    </Animated.View>
  );
}

export function Logo({ u, intro = false }: { u: number; intro?: boolean }) {
  const box = useRef<ComponentRef<typeof View>>(null);
  return (
    <View
      ref={box}
      collapsable={false}
      onLayout={intro ? () => box.current?.measureInWindow((x, y, w) => w > 0 && nameIsAt({ x, y, u })) : undefined}
      style={{ width: LOGO_W * u, height: LOGO_H * u }}
      accessible
      accessibilityRole="header"
      accessibilityLabel="Tıpatıp"
    >
      {PARTS.map((p, i) => (
        <Letter key={i} p={p} i={i} u={u} intro={intro} />
      ))}
    </View>
  );
}
