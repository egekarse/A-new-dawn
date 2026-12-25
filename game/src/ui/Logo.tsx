import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Blob, PAD } from './Blob';
import { useLanding } from './intro';
import { useTheme } from './theme';

type Cell = readonly [number, number];
// The letters are pieces of the game and fit into each other: the ı stands under the arm of the T.
const T: Cell[] = [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]];
const I: Cell[] = [[0, 0], [0, 1]];
const P: Cell[] = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]];
const A: Cell[] = [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]];
/** TIPA TIP: Turkish for "exactly alike", and a twin itself, so both TIPs look exactly alike. */
const PARTS: { at: Cell; cells: Cell[]; paper: number }[] = [
  { at: [0, 0], cells: T, paper: 1 },
  { at: [2, 1], cells: I, paper: 0 },
  { at: [3, 0], cells: P, paper: 4 },
  { at: [5, 0], cells: A, paper: 3 },
  { at: [9, 0], cells: T, paper: 1 },
  { at: [11, 1], cells: I, paper: 0 },
  { at: [12, 0], cells: P, paper: 4 },
];
export const LOGO_W = 14;
export const LOGO_H = 3;

function Letter({ p, i, u, intro }: { p: (typeof PARTS)[number]; i: number; u: number; intro: boolean }) {
  const t = useTheme();
  // Twin letters come from opposite sides at the same moment. The A has no twin and lands last.
  const second = i > 3;
  const style = useLanding(intro, i === 3 ? 660 : 330 + (i % 4) * 90, { y: (second ? 3 : -3) * u, turn: second ? 70 : -70 });
  return (
    <Animated.View style={[{ position: 'absolute', left: (p.at[0] - PAD) * u, top: (p.at[1] - PAD) * u }, style]}>
      <Blob cells={p.cells} u={u} color={t.paper[p.paper]!} />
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
