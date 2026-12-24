import { Pressable, View } from 'react-native';
import { FAMILIES } from '../engine/game';
import { fill, useStrings } from '../i18n';
import { Glyph } from './Glyph';
import { Txt } from './text';

const TIERS = [FAMILIES.slice(0, 4).flat(), FAMILIES[4]!, FAMILIES[5]!];

/** The shapes to go for now: small ones first, then all fives, then all sixes. Filled when used. */
export function ShapeStrip({ used, width, onPress }: { used: readonly string[]; width: number; onPress: () => void }) {
  const s = useStrings();
  const tier = TIERS.find((f) => f.some((k) => !used.includes(k))) ?? TIERS[2]!;
  const done = tier.filter((k) => used.includes(k)).length;
  // Sixes do not fit at a readable size, so show the ones still open.
  const max = Math.floor((width - 56) / 24);
  const list = tier.length > max ? tier.filter((k) => !used.includes(k)).slice(0, max) : tier;
  const size = Math.min(34, Math.floor((width - 56) / list.length));
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${s.used}, ${fill(s.found, { n: done, total: tier.length })}`} hitSlop={6}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 36 }}>
        {list.map((k) => (
          <View key={k} style={{ width: size, alignItems: 'center' }}>
            <Glyph shape={k} size={size - 5} cell={8} on={used.includes(k)} />
          </View>
        ))}
        <Txt kind="small" style={{ marginLeft: 'auto', fontVariant: ['tabular-nums'] }}>
          {done}/{tier.length}
        </Txt>
      </View>
    </Pressable>
  );
}
