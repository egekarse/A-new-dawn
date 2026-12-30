import { memo, useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { FAMILIES, untilStone, type Game } from '../engine/game';
import { pressed as answer } from '../feel';
import { fill, useStrings } from '../i18n';
import { MEET_MS } from './Board';
import { Glyph } from './Glyph';
import { useCalm } from './motion';
import { PIPS_W, StonePips } from './StonePips';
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
      <Glyph shape={shape} size={size - 4} cell={15} look={used ? 'used' : 'paper'} />
    </Animated.View>
  );
});

/**
 * The shapes to go for now: small ones first, then all fives, then all sixes. Used ones lose their colour, as on the board.
 * On the right: how many are done, and how close the next stone is.
 */
export function ShapeStrip({ g, width, height, onPress }: { g: Game; width: number; height: number; onPress: () => void }) {
  const s = useStrings();
  const { used } = g;
  const left = untilStone(g);
  const tier = TIERS.find((f) => f.some((k) => !used.includes(k))) ?? TIERS[2]!;
  const done = tier.filter((k) => used.includes(k)).length;
  const room = width - PIPS_W - 14;
  const rows = height >= 84 ? 2 : 1;
  // Sixes do not fit at a readable size, so show the ones still open.
  const max = rows * Math.floor(room / 30);
  const list = tier.length > max ? tier.filter((k) => !used.includes(k)).slice(0, max) : tier;
  const size = Math.floor(Math.min(56, room / Math.ceil(list.length / rows), height / rows));
  return (
    <Pressable onPress={() => (answer(), onPress())} accessibilityRole="button" accessibilityLabel={`${s.used}, ${fill(s.found, { n: done, total: tier.length })}. ${left === 1 ? s.stoneNext : fill(s.stoneIn, { n: left })}`} hitSlop={6}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: size * Math.ceil(list.length / rows) }}>
        {list.map((k) => (
          <Item key={k} shape={k} size={size} used={used.includes(k)} />
        ))}
        </View>
        <View style={{ marginLeft: 'auto', alignItems: 'flex-end', gap: 4 }}>
          <Txt kind="small" style={{ fontVariant: ['tabular-nums'] }}>
            {done}/{tier.length}
          </Txt>
          <StonePips g={g} />
        </View>
      </View>
    </Pressable>
  );
}
