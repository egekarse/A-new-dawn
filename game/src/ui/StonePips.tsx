import { View } from 'react-native';
import { STONE_EVERY, untilStone, type Game } from '../engine/game';
import { fill, useStrings } from '../i18n';
import { useTheme } from './theme';

/** Counts the pairs up to the next stone: four dots and then the stone itself. */
export function StonePips({ g }: { g: Game }) {
  const t = useTheme();
  const s = useStrings();
  const left = untilStone(g);
  return (
    <View accessible accessibilityLabel={left === 1 ? s.stoneNext : fill(s.stoneIn, { n: left })} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      {Array.from({ length: STONE_EVERY - 1 }, (_, i) => {
        const on = i < STONE_EVERY - left;
        return <View key={i} style={{ width: 8, height: 8, borderRadius: 4, borderWidth: 1.5, borderColor: on ? t.ink : t.stone, backgroundColor: on ? t.ink : 'transparent' }} />;
      })}
      <View style={{ width: 14, height: 14, borderRadius: 2, marginLeft: 1, backgroundColor: t.stone, borderBottomWidth: 2, borderColor: t.stoneEdge, ...(left === 1 && { outlineWidth: 2, outlineColor: t.ink, outlineOffset: 1 }) }} />
    </View>
  );
}
