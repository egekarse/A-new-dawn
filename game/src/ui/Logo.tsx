import { View } from 'react-native';
import { Blob, PAD } from './Blob';
import { useTheme } from './theme';

type Cell = readonly [number, number];
/** The word ikiz in cut paper. Both letters i are the same shape, so they share a colour. */
const PARTS: { at: Cell; cells: Cell[]; paper: number }[] = [
  { at: [0, 0], cells: [[0, 0]], paper: 0 },
  { at: [0, 2], cells: [[0, 0], [0, 1], [0, 2]], paper: 1 },
  { at: [2, 0], cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 3]], paper: 3 },
  { at: [4, 2], cells: [[0, 0]], paper: 2 },
  { at: [4, 4], cells: [[0, 0]], paper: 2 },
  { at: [6, 0], cells: [[0, 0]], paper: 0 },
  { at: [6, 2], cells: [[0, 0], [0, 1], [0, 2]], paper: 1 },
  { at: [8, 2], cells: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]], paper: 4 },
];
export const LOGO_W = 11;
export const LOGO_H = 5;

export function Logo({ u }: { u: number }) {
  const t = useTheme();
  return (
    <View style={{ width: LOGO_W * u, height: LOGO_H * u }} accessible accessibilityRole="header" accessibilityLabel="ikiz">
      {PARTS.map((p, i) => (
        <View key={i} style={{ position: 'absolute', left: (p.at[0] - PAD) * u, top: (p.at[1] - PAD) * u }}>
          <Blob cells={p.cells} u={u} color={t.paper[p.paper]!} />
        </View>
      ))}
    </View>
  );
}
