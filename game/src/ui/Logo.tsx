import { useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Blob, PAD } from './Blob';
import { AT, clock, nameIsAt, settle, stage, useLanding } from './intro';
import { useCalm } from './motion';
import { edgeOf, useTheme } from './theme';

type Cell = readonly [number, number];
// The letters are pieces of the game and fit into each other: the ı stands under the arm of the T.
const T: Cell[] = [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]];
const I: Cell[] = [[0, 0], [0, 1]];
/** The P with its small window. A path in squares, like the A. */
const P = 'M.31 .045H1.69Q1.955 .045 1.955 .31V1.69Q1.955 1.955 1.69 1.955H1.085Q.955 1.955 .955 2.085V2.69Q.955 2.955 .69 2.955H.31Q.045 2.955 .045 2.69V.31Q.045 .045 .31 .045ZM.93 .79Q.79 .79 .79 .93V1.07Q.79 1.21 .93 1.21H1.07Q1.21 1.21 1.21 1.07V.93Q1.21 .79 1.07 .79Z';
/** The A is two halves, exactly alike in a mirror, like the T of the app icon. Slanted, because squares alone do not make an A. Paths in squares. */
const A = [
  'M.873 .293Q.95 .045 1.21 .045L1.355 .045Q1.555 .045 1.555 .245L1.555 1.86Q1.555 2 1.415 2L1.392 2Q1.292 2 1.262 2.095L1.054 2.764Q.995 2.955 .795 2.955L.305 2.955Q.045 2.955 .122 2.707Z',
  'M3.078 2.707Q3.155 2.955 2.895 2.955L2.405 2.955Q2.205 2.955 2.146 2.764L1.938 2.095Q1.908 2 1.808 2L1.785 2Q1.645 2 1.645 1.86L1.645 .245Q1.645 .045 1.845 .045L1.99 .045Q2.25 .045 2.327 .293Z',
] as const;
/** TIPA TIP: Turkish for "exactly alike", and a twin itself, so both TIPs look exactly alike. The foot of the A stands under the P. */
const PARTS: { at: Cell; look: Cell[] | typeof A | string; paper: number }[] = [
  { at: [0, 0], look: T, paper: 1 },
  { at: [2, 1], look: I, paper: 0 },
  { at: [3, 0], look: P, paper: 4 },
  { at: [4.74, 0], look: A, paper: 3 },
  { at: [8.5, 0], look: T, paper: 1 },
  { at: [10.5, 1], look: I, paper: 0 },
  { at: [11.5, 0], look: P, paper: 4 },
];
/** Where the two Ts stand. The opening brings them. */
export const TWIN_AT = [PARTS[0]!.at[0], PARTS[4]!.at[0]] as const;
export const LOGO_W = 13.5;
export const LOGO_H = 3;

const A_W = 3.2;
function Drawn({ d, wide, u, color }: { d: string; wide: number; u: number; color: string }) {
  const w = wide + 2 * PAD;
  const h = 3 + 2 * PAD;
  return (
    <Svg width={w * u} height={h * u} viewBox={`${-PAD} ${-PAD} ${w} ${h}`}>
      <Path d={d} fill={edgeOf(color)} fillRule="evenodd" transform="translate(0 0.075)" />
      <Path d={d} fill={color} fillRule="evenodd" />
    </Svg>
  );
}

/** Half of the A. The halves come from both sides and close up, the way the halves of the icon parted at the start. */
function Half({ way, u, color, still }: { way: -1 | 1; u: number; color: string; still: boolean }) {
  const d = A[way < 0 ? 0 : 1];
  const come = useAnimatedStyle(() => {
    const k = still ? 0 : 1 - settle(stage(clock.value, AT.a, 400), 1.1);
    return { transform: [{ translateX: way * u * 0.9 * k }, { rotate: `${way * 14 * k}deg` }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, come]}>
      <Drawn d={d} wide={A_W} u={u} color={color} />
    </Animated.View>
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
      <Animated.View style={[{ transformOrigin: isA ? 'top' : 'bottom' }, give]}>
        {p.look === A ? (
          <View style={{ width: (A_W + 2 * PAD) * u, height: (3 + 2 * PAD) * u }}>
            <Half way={-1} u={u} color={t.paper[1]!} still={still} />
            <Half way={1} u={u} color={color} still={still} />
          </View>
        ) : typeof p.look === 'string' ? (
          <Drawn d={p.look} wide={2} u={u} color={color} />
        ) : (
          <Blob cells={p.look as Cell[]} u={u} color={color} />
        )}
      </Animated.View>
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
