import { View } from 'react-native';
import { fill, useStrings } from '../i18n';
import { GIFTS, type Gift } from '../shop/rules';
import { ShutChest } from './Chest';
import { KIND } from './GiftChest';
import { Art, Icon } from './Icon';
import { Txt } from './text';
import { useTheme } from './theme';

/** What a gift holds, in words. */
export function useGiftText() {
  const s = useStrings();
  return (g: Gift) => [g.lives && fill(g.lives === 1 ? s.plusLife : s.plusLives, { n: g.lives }), g.hints && fill(g.hints === 1 ? s.plusHint : s.plusHints, { n: g.hints }), g.minutes && fill(s.minutes, { n: g.minutes })].filter(Boolean).join(', ');
}

/** The seven gifts of a week in a row, on the purple card. `next` is the one still to be had today. The small and the big chest stand on their days. */
export function Gifts({ done, next }: { done: number; next: number | null }) {
  const s = useStrings();
  const t = useTheme();
  const text = useGiftText();
  return (
    <View style={{ flexDirection: 'row', gap: 5 }}>
      {GIFTS.map((g, i) => {
        const had = i < done;
        const now = i === next;
        return (
          <View
            key={i}
            accessible
            accessibilityLabel={`${fill(s.giftDay, { n: i + 1 })}, ${text(g)}${had ? `, ${s.giftHad}` : ''}`}
            style={{ flex: 1, height: 66, borderRadius: 11, alignItems: 'center', paddingTop: 5, gap: 2, backgroundColor: had ? '#FFFFFF' : now ? '#FFF3D0' : '#6526AC', borderWidth: 2.5, borderColor: now ? '#FFCD39' : had ? '#FFFFFF' : '#6526AC' }}
          >
            <Txt kind="small" color={had || now ? '#4F2099' : '#EBD2FF'} maxFontSizeMultiplier={1} style={{ fontSize: 13, lineHeight: 17 }}>
              {i + 1}
            </Txt>
            {g.chest ? <ShutChest kind={KIND[g.chest]} size={g.chest === 'big' ? 34 : 30} /> : <Art name={g.lives ? 'heart' : g.hints ? 'hint' : 'time'} size={26} />}
            {had && (
              <View style={{ position: 'absolute', right: -5, bottom: -5, width: 19, height: 19, borderRadius: 10, backgroundColor: t.card[4], alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#FFFFFF' }}>
                <Icon name="check" size={10} color="#FFFFFF" />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}
