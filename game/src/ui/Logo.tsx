import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Blob, PAD } from './Blob';
import { useLanding } from './intro';
import { edgeOf, useTheme } from './theme';

type Cell = readonly [number, number];
// The letters are pieces of the game and fit into each other: the ı stands under the arm of the T.
const T: Cell[] = [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]];
const I: Cell[] = [[0, 0], [0, 1]];
/** P and A are as wide as each other and have a window, because squares alone do not make a clear A. Paths in squares, 2 by 3. */
const P = 'M.31 .045H1.69Q1.955 .045 1.955 .31V1.69Q1.955 1.955 1.69 1.955H1.085Q.955 1.955 .955 2.085V2.69Q.955 2.955 .69 2.955H.31Q.045 2.955 .045 2.69V.31Q.045 .045 .31 .045ZM.89 .72Q.71 .72 .71 .9V1.1Q.71 1.28 .89 1.28H1.11Q1.29 1.28 1.29 1.1V.9Q1.29 .72 1.11 .72Z';
const A = 'M.8 .045H1.2Q1.955 .045 1.955 .8V2.73Q1.955 2.955 1.73 2.955H1.5Q1.28 2.955 1.28 2.73V2.09Q1.28 1.95 1.14 1.95H.86Q.72 1.95 .72 2.09V2.73Q.72 2.955 .5 2.955H.27Q.045 2.955 .045 2.73V.8Q.045 .045 .8 .045ZM1 .72Q.72 .72 .72 1V1.14Q.72 1.26 .84 1.26H1.16Q1.28 1.26 1.28 1.14V1Q1.28 .72 1 .72Z';
/** TIPA TIP: Turkish for "exactly alike", and a twin itself, so both TIPs look exactly alike. */
const PARTS: { at: Cell; look: Cell[] | string; paper: number }[] = [
  { at: [0, 0], look: T, paper: 1 },
  { at: [2, 1], look: I, paper: 0 },
  { at: [3, 0], look: P, paper: 4 },
  { at: [5, 0], look: A, paper: 3 },
  { at: [8, 0], look: T, paper: 1 },
  { at: [10, 1], look: I, paper: 0 },
  { at: [11, 0], look: P, paper: 4 },
];
export const LOGO_W = 13;
export const LOGO_H = 3;

function Cut({ d, u, color }: { d: string; u: number; color: string }) {
  const w = 2 + 2 * PAD;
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
  const color = t.paper[p.paper]!;
  // Twin letters come from opposite sides at the same moment. The A has no twin and lands last.
  const second = i > 3;
  const style = useLanding(intro, i === 3 ? 660 : 330 + (i % 4) * 90, { y: (second ? 3 : -3) * u, turn: second ? 70 : -70 });
  return (
    <Animated.View style={[{ position: 'absolute', left: (p.at[0] - PAD) * u, top: (p.at[1] - PAD) * u }, style]}>
      {typeof p.look === 'string' ? <Cut d={p.look} u={u} color={color} /> : <Blob cells={p.look} u={u} color={color} />}
    </Animated.View>
  );
}

export function Logo({ u, intro = false }: { u: number; intro?: boolean }) {
  return (
    <View style={{ width: LOGO_W * u, height: LOGO_H * u }} accessible accessibilityRole="header" accessibilityLabel="Tıpatıp">
      {PARTS.map((p, i) => (
        <Letter key={i} p={p} i={i} u={u} intro={intro} />
      ))}
    </View>
  );
}
