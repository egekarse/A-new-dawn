import { memo, useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { FAMILIES } from '../engine/game';
import { fill, useStrings } from '../i18n';
import { MEET_MS } from './Board';
import { Glyph } from './Glyph';
import { useCalm } from './motion';
import { Txt } from './text';

const TIERS = [FAMILIES.slice(0, 4).flat(), FAMILIES[4]!, FAMILIES[5]!];

/** Jumps once at the moment its shape is used up, so the eye learns where that is written down. */
const Item = memo(function Item({ shape, size, used }: { shape: string; size: number; used: boolean }) {
  const calm = useCalm();
  const was = useRef(used);
  const v = useSharedValue(1);
  useEffect(() => {
    if (used && !was.current && !calm) v.value = withDelay(MEET_MS, withSequence(withTiming(1.7, { duration: 140 }), withTiming(1, { duration: 260 })));
    was.current = used;
  }, [used, calm, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  return (
    <Animated.View style={[{ width: size, alignItems: 'center' }, style]}>
      <Glyph shape={shape} size={size - 4} cell={9} look={used ? 'used' : 'paper'} />
    </Animated.View>
  );
});

/** The shapes to go for now: small ones first, then all fives, then all sixes. Used ones lose their colour, as on the board. */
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
          <Item key={k} shape={k} size={size} used={used.includes(k)} />
        ))}
        <Txt kind="small" style={{ marginLeft: 'auto', fontVariant: ['tabular-nums'] }}>
          {done}/{tier.length}
        </Txt>
      </View>
    </Pressable>
  );
}
