import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Blob, PAD } from './Blob';
import { useLanding } from './intro';
import { useTheme } from './theme';

type Cell = readonly [number, number];
const T: Cell[] = [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]];
const I: Cell[] = [[0, 0], [0, 1], [0, 2]];
const P: Cell[] = [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]];
const A: Cell[] = [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]];
/** TIP A TIP: Turkish for "exactly alike", and a twin itself. The letters are pieces of the game. */
const PARTS: { at: Cell; cells: Cell[]; paper: number }[] = [
  { at: [0, 0], cells: T, paper: 1 },
  { at: [4, 0], cells: I, paper: 2 },
  { at: [6, 0], cells: P, paper: 4 },
  { at: [9, 0], cells: A, paper: 3 },
  { at: [0, 4], cells: T, paper: 1 },
  { at: [4, 4], cells: I, paper: 2 },
  { at: [6, 4], cells: P, paper: 4 },
];
export const LOGO_W = 12;
export const LOGO_H = 7;

function Letter({ p, i, u, intro }: { p: (typeof PARTS)[number]; i: number; u: number; intro: boolean }) {
  const t = useTheme();
  // Twin letters come from opposite sides at the same moment. The A has no twin and lands last.
  const low = p.at[1] > 0;
  const style = useLanding(intro, i === 3 ? 660 : 330 + (i % 4) * 90, { y: (low ? 3 : -3) * u, turn: low ? 70 : -70 });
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
