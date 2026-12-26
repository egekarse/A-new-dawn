import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { fill, useStrings } from '../i18n';
import { billing } from '../shop/billing';
import { offer } from '../shop/offer';
import { offerLeft, onOffer, type Product } from '../shop/rules';
import { useWallet, wallet } from '../shop/wallet';
import { Btn } from '../ui/controls';
import { clock } from '../ui/clock';
import { Count, Lives, useBuy, usePrices, WatchBtn, WatchLife } from '../ui/Goods';
import { Icon } from '../ui/Icon';
import { PackIcon } from '../ui/PackIcon';
import { Txt } from '../ui/text';
import { edgeOf, useTheme } from '../ui/theme';
import type { Go, Route } from './nav';
import { Page } from './Page';

const PAPER = { ultimate: 3, starter: 1, big_pack: 4, small_pack: 6, no_ads: 5, lives_5: 2, hints_5: 7 } as const;

/** One piece of paper for each pack. The whole card is the button. */
function Card({ p, price, until, owned, busy, onBuy }: { p: Product; price?: string; /** How long it is still on sale. */ until?: string; owned: boolean; busy: boolean; onBuy: () => void }) {
  const s = useStrings();
  const t = useTheme();
  const face = t.paper[PAPER[p.id]]!;
  const on = t.onPaper;
  const what = [p.lives && fill(s.nLives, { n: p.lives }), p.hints && fill(s.nHints, { n: p.hints }), p.hours && fill(s.nHours, { n: p.hours })].filter(Boolean).join(', ');
  const note = s.packNotes[p.id];
  // On a small phone, or with large type, the picture leaves more room for the words.
  const { width, fontScale } = useWindowDimensions();
  const tile = width / Math.min(1.25, fontScale) < 350 ? 48 : 62;
  return (
    <Pressable
      disabled={owned || busy || !price}
      onPress={onBuy}
      accessibilityRole="button"
      accessibilityLabel={[s.packs[p.id], note, what, owned ? s.owned : (price ?? '')].filter(Boolean).join('. ')}
      accessibilityState={{ disabled: owned || !price }}
      style={({ pressed }) => ({ borderRadius: 22, backgroundColor: edgeOf(face), paddingBottom: pressed ? 1 : 5, marginTop: pressed ? 4 : 0, marginBottom: 12, opacity: busy ? 0.6 : 1 })}
    >
      <View style={{ borderRadius: 22, backgroundColor: face, padding: 12, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: tile / 5 }}>
          <View style={{ width: tile, height: tile, borderRadius: 14, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
            <PackIcon id={p.id} size={tile - 10} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Txt kind="title" color={on} style={{ fontSize: 21, lineHeight: 28 }}>
              {s.packs[p.id]}
            </Txt>
            {!!(p.lives || p.hints) && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 }}>
                {!!p.lives && <Count icon="heart" n={p.lives} color={on} />}
                {!!p.hints && <Count icon="hint" n={p.hints} color={on} />}
              </View>
            )}
          </View>
          <View style={{ backgroundColor: t.bg, borderRadius: 14, minHeight: 40, minWidth: 76, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' }}>
            {owned ? <Icon name="check" size={22} color={t.ink} /> : <Txt kind="button">{price ?? '–'}</Txt>}
          </View>
        </View>
        {/* Longer words go below, over the whole width. */}
        {!!(p.hours || note || until) && (
          <View style={{ gap: 4, paddingHorizontal: 4, paddingBottom: 2 }}>
            {!!p.hours && <Count icon="infinity" n={fill(s.hours, { n: p.hours })} color={on} />}
            {note !== '' && (
              <Txt color={on} style={{ fontSize: 15, lineHeight: 21 }}>
                {note}
              </Txt>
            )}
            {until && (
              <Txt color={on} style={{ fontSize: 15, lineHeight: 21, fontVariant: ['tabular-nums'] }}>
                {until}
              </Txt>
            )}
          </View>
        )}
      </View>
    </Pressable>
  );
}

/** Everything that costs money, in one place. Nothing in the game opens it by itself. */
export function ShopScreen({ back, go }: { back?: Route; go: Go }) {
  const s = useStrings();
  const { w, now } = useWallet();
  const left = offerLeft(w, now);
  const { prices, asked } = usePrices();
  const { busy, last, buy } = useBuy();
  const [restored, setRestored] = useState<boolean | null>(null);
  const said = last === 'done' ? s.bought : last === 'failed' ? s.buyFailed : restored === null ? null : restored ? s.restored : s.shopClosed;
  return (
    <Page title={s.shop} go={go} max={480} up={back}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 16 }}>
        <Lives />
        <Count icon="hint" n={w.hints} />
      </View>
      <View style={{ gap: 10, marginBottom: 20 }}>
        <WatchLife quiet />
        <WatchBtn label={s.watchHint} onEarned={() => wallet.addHints(1)} quiet />
      </View>
      {asked && !prices && <Txt style={{ marginBottom: 14 }}>{s.shopClosed}</Txt>}
      {onOffer(w, now).map((p) => (
        <Card key={p.id} p={p} until={p.id === 'ultimate' && left ? fill(s.offerEnds, { t: clock(left) }) : undefined} price={prices?.[p.id]} owned={(p.id === 'ultimate' && w.ultimate) || (p.id === 'no_ads' && w.noAds)} busy={busy === p.id} onBuy={() => buy(p.id)} />
      ))}
      <Txt center accessibilityLiveRegion="polite" style={{ minHeight: 28 }}>
        {said ?? ''}
      </Txt>
      <Btn label={s.restore} quiet onPress={() => billing.restore().then(setRestored)} />
      <Txt kind="small" center style={{ marginTop: 14 }}>
        {billing.test ? s.testShop : s.shopNote}
      </Txt>
      {billing.test && !w.noAds && (
        <View style={{ marginTop: 14 }}>
          <Btn
            label={s.offerTry}
            quiet
            onPress={() => {
              offer.preview();
              go({ name: 'home' });
            }}
          />
        </View>
      )}
    </Page>
  );
}
