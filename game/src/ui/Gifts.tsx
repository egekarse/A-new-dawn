import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fill, useStrings } from '../i18n';
import { GIFTS, type Gift } from '../shop/rules';
import { Icon } from './Icon';
import { outline } from './outline';
import { Txt } from './text';
import { edgeOf, useTheme } from './theme';

/** What a gift holds, in words. */
export function useGiftText() {
  const s = useStrings();
  return (g: Gift) => [g.lives && fill(g.lives === 1 ? s.plusLife : s.plusLives, { n: g.lives }), g.hints && fill(g.hints === 1 ? s.plusHint : s.plusHints, { n: g.hints })].filter(Boolean).join(', ');
}

/** The seven gifts of a week in a row. Days that were played are paper and join, `next` is the one still to be had today. */
export function Gifts({ done, next, u, color }: { done: number; next: number | null; u: number; color: string }) {
  const s = useStrings();
  const t = useTheme();
  const text = useGiftText();
  const draw = (cells: number[]) => outline(cells.map((i) => [i, 0] as const), u, u * 0.05, u * 0.24, u * 0.13);
  const all = GIFTS.map((_, i) => i);
  const paper = draw(all.filter((i) => i < done));
  const wells = all.filter((i) => i >= done).map((i) => draw([i])).join('');
  return (
    <View style={{ width: u * GIFTS.length, height: u + 4 }}>
      <Svg width={u * GIFTS.length} height={u + 4} style={StyleSheet.absoluteFill}>
        {wells !== '' && <Path d={wells} fill={t.well} />}
        {paper !== '' && <Path d={paper} fill={edgeOf(color)} transform={`translate(0 ${u * 0.06})`} />}
        {paper !== '' && <Path d={paper} fill={color} />}
      </Svg>
      {GIFTS.map((g, i) => {
        const had = i < done;
        const ink = had ? t.onPaper : t.ink;
        const parts = ([['heart', g.lives], ['hint', g.hints]] as const).filter(([, n]) => n > 0);
        const size = parts.length > 1 ? u * 0.27 : u * 0.36;
        return (
          <View
            key={i}
            accessible
            accessibilityLabel={`${fill(s.giftDay, { n: i + 1 })}, ${text(g)}${had ? `, ${s.giftHad}` : ''}`}
            style={{ position: 'absolute', left: i * u, width: u, height: u, alignItems: 'center', justifyContent: 'center' }}
          >
            {i === next && <View style={{ position: 'absolute', left: u * 0.05, top: u * 0.05, right: u * 0.05, bottom: u * 0.05, borderRadius: u * 0.24, borderWidth: 3, borderColor: color }} />}
            {parts.map(([icon, n]) => (
              <View key={icon} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <Icon name={icon} size={size} color={icon === 'heart' && !had ? t.paper[1]! : ink} solid={icon === 'heart'} />
                <Txt kind="button" color={ink} style={{ fontSize: Math.round(size * 0.92), lineHeight: Math.round(size * 1.25) }}>
                  {n}
                </Txt>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}
