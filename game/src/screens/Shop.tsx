import { useCallback, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { pressed as answer } from '../feel';
import { fill, useStrings } from '../i18n';
import { billing } from '../shop/billing';
import { offer } from '../shop/offer';
import { offerLeft, onOffer, type Product, type ProductId } from '../shop/rules';
import { useWallet, wallet } from '../shop/wallet';
import { Btn, Slab } from '../ui/controls';
import { clock } from '../ui/clock';
import { Count, Hints, Lives, useCanWatch, usePrices, WatchBtn, WatchLife } from '../ui/Goods';
import type { ArtName } from '../ui/art';
import { useTroupe, type Troupe } from '../ui/Chest';
import { Art, Icon } from '../ui/Icon';
import { CHEST, PackIcon } from '../ui/PackIcon';
import { FACE, PackWindow } from '../ui/PackWindow';
import { Presence } from '../ui/motion';
import { Txt } from '../ui/text';
import { TwoAds } from '../ui/TwoAds';
import { useTheme } from '../ui/theme';
import type { Go, Route } from './nav';
import { Page } from './Page';

const isPack = (id: ProductId) => id in CHEST;

type CardProps = { p: Product; price?: string; /** How long it is still on sale. */ until?: string; owned: boolean; /** Opens the window that shows what is inside. */ onOpen: () => void };

/** What the screen reader says and when it can be pressed, the same for every card. */
function useCard({ p, price, owned, onOpen }: CardProps) {
  const s = useStrings();
  const what = [p.lives && fill(s.nLives, { n: p.lives }), p.hints && fill(s.nHints, { n: p.hints }), p.hours && fill(s.nHours, { n: p.hours })].filter(Boolean).join(', ');
  return {
    disabled: owned || !price,
    onPress: () => {
      answer();
      onOpen();
    },
    accessibilityRole: 'button' as const,
    accessibilityLabel: [s.packs[p.id], s.packNotes[p.id], what, owned ? s.owned : (price ?? '')].filter(Boolean).join('. '),
    accessibilityState: { disabled: owned || !price },
    style: ({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? 0.85 : 1, transform: [{ translateY: pressed ? 2 : 0 }] }),
  };
}

/** A pack is a chest on its own colour. The whole card is the button. */
function Pack(props: CardProps & { troupe: Troupe }) {
  const { p, price, until, owned, troupe } = props;
  const s = useStrings();
  const t = useTheme();
  const press = useCard(props);
  const [face, edge] = FACE[p.id];
  const best = p.id === 'ultimate';
  const ink = best ? '#FFFFFF' : t.print;
  // On a small phone, or with large type, the chest leaves more room for the words.
  const { width, fontScale } = useWindowDimensions();
  const room = width / Math.min(1.25, fontScale);
  const tight = room < 375;
  // Narrower still, the price moves under the words: a name on a thing for sale is never cut off.
  const narrow = room < 355;
  const cost = (
    <Slab face={best ? t.card[0]! : '#FFFEFA'} edge={best ? '#C9A83F' : 'rgba(37,28,58,0.22)'} r={14} style={{ minHeight: 46, minWidth: tight ? 84 : 100, alignSelf: narrow ? 'stretch' : 'auto', paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' }}>
      {owned ? (
        <Icon name="check" size={20} color={t.print} />
      ) : (
        <Txt kind="button" color={t.print} numberOfLines={1} style={{ fontSize: 16, lineHeight: 22 }}>
          {price ?? '–'}
        </Txt>
      )}
    </Slab>
  );
  return (
    <Pressable {...press}>
      <Slab face={face} edge={edge} style={{ padding: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <PackIcon id={p.id} size={tight ? 72 : 90} troupe={troupe} />
          <View style={{ flex: 1, gap: 7, alignItems: 'flex-start' }}>
            <Txt kind="button" color={ink} numberOfLines={2}>
              {s.packs[p.id]}
            </Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: tight ? 6 : 9, backgroundColor: '#FFFDF6', borderRadius: 11, height: 34, paddingHorizontal: tight ? 7 : 9 }}>
              <Count icon="heart" n={p.lives!} color={t.print} size={tight ? 19 : 22} />
              <View style={{ width: 1.2, height: 16, backgroundColor: '#E1DBD4' }} />
              <Count icon="hint" n={p.hints!} color={t.print} size={tight ? 19 : 22} />
            </View>
            {narrow && cost}
          </View>
          {!narrow && cost}
        </View>
        {best ? (
          <View style={{ backgroundColor: '#3244C4', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, gap: 6 }}>
            <Extra art="time" text={fill(s.hours, { n: p.hours! })} />
            <Extra art="adfree" text={s.packNotes.ultimate} />
          </View>
        ) : (
          s.packNotes[p.id] !== '' && (
            <Txt kind="small" color={ink} style={{ paddingHorizontal: 4 }}>
              {s.packNotes[p.id]}
            </Txt>
          )
        )}
        {until && (
          <Txt kind="small" color={ink} center>
            {until}
          </Txt>
        )}
      </Slab>
    </Pressable>
  );
}

function Extra({ art, text }: { art: ArtName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
      <Art name={art} size={23} />
      <Txt kind="small" color="#FFFFFF" style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

/** One thing alone. `long` takes the whole row, with its price at the end. What it holds stands in its window. */
function Single({ long, ...props }: CardProps & { long?: boolean }) {
  const { p, price, owned } = props;
  const s = useStrings();
  const t = useTheme();
  const press = useCard(props);
  const { width, fontScale } = useWindowDimensions();
  const room = width / Math.min(1.25, fontScale);
  const small = room < 300;
  const under = !long || room < 355;
  const cost = owned ? (
    <Icon name="check" size={20} color={t.ink} />
  ) : (
    <Txt kind="button" color={t.accent} numberOfLines={1} style={{ fontSize: 16, lineHeight: 22 }}>
      {price ?? '–'}
    </Txt>
  );
  return (
    <View style={long ? undefined : { flex: 1 }}>
      <Pressable {...press}>
        <Slab face={t.surface} edge={t.under} r={15} deep={2} style={{ minHeight: 66, paddingHorizontal: small ? 8 : 11, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: small ? 7 : 10 }}>
          <PackIcon id={p.id} size={small ? 30 : 38} />
          <View style={{ flex: 1 }}>
            <Txt kind="button" numberOfLines={1} style={{ fontSize: 15.5, lineHeight: 21 }}>
              {s.packs[p.id]}
            </Txt>
            {under && cost}
          </View>
          {!under && cost}
        </Slab>
      </Pressable>
    </View>
  );
}

const Head = ({ children }: { children: string }) => (
  <Txt kind="title" accessibilityRole="header" style={{ fontSize: 19, lineHeight: 26, marginTop: 12 }}>
    {children}
  </Txt>
);

/** Everything that costs money, in one place. Nothing in the game opens it by itself. */
export function ShopScreen({ back, go }: { back?: Route; go: Go }) {
  const s = useStrings();
  const { w, now } = useWallet();
  const left = offerLeft(w, now);
  const { prices, asked } = usePrices();
  /** Whose window is open. */
  const [look, setLook] = useState<ProductId | null>(null);
  const shut = useCallback(() => setLook(null), []);
  const troupe = useTroupe(!look);
  const [restored, setRestored] = useState<boolean | null>(null);
  const said = restored === null ? null : restored ? s.restored : s.shopClosed;
  const card = (p: Product): CardProps & { key: string } => ({ key: p.id, p, until: p.id === 'ultimate' && left ? fill(s.offerEnds, { t: clock(left) }) : undefined, price: prices?.[p.id], owned: (p.id === 'ultimate' && w.ultimate) || (p.id === 'no_ads' && w.noAds), onOpen: () => setLook(p.id) });
  const all = onOffer(w, now);
  const packs = all.filter((p) => isPack(p.id));
  const ads = useCanWatch();
  /** What starts the ads for a life, while the card asks. */
  const [ask, setAsk] = useState<(() => void) | null>(null);
  const quiet = all.find((p) => p.id === 'no_ads');
  return (
    <>
      <Page
        title={s.shop}
        go={go}
        max={480}
        up={back}
        right={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Lives />
            <Hints />
          </View>
        }
      >
        <View style={{ gap: 11 }}>
          {asked && !prices && <Txt>{s.shopClosed}</Txt>}
          {packs.map((p) => {
            const { key, ...c } = card(p);
            return <Pack key={key} {...c} troupe={troupe} />;
          })}
          <Head>{s.singles}</Head>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {all.filter((p) => p.id === 'lives_5' || p.id === 'hints_5').map((p) => {
              const { key, ...c } = card(p);
              return <Single key={key} {...c} />;
            })}
          </View>
          {quiet && <Single {...(({ key: _, ...c }) => c)(card(quiet))} long />}
          {ads && (
            <>
              <Head>{s.watchTitle}</Head>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <WatchLife ask={(start) => setAsk(() => start)} />
                <WatchBtn label={s.watchHint} onEarned={() => wallet.addHints(1)} tile={{ art: 'hint', gain: s.gainHint }} />
              </View>
            </>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            answer();
            billing.restore().then(setRestored);
          }}
          style={({ pressed }) => ({ alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, marginTop: 14, opacity: pressed ? 0.6 : 1 })}
        >
          <Txt center style={{ textDecorationLine: 'underline' }}>
            {s.restore}
          </Txt>
        </Pressable>
        <Txt kind="small" center accessibilityLiveRegion="polite" style={{ minHeight: 22 }}>
          {said ?? ''}
        </Txt>
        {billing.test && (
          <Txt kind="small" center style={{ marginTop: 6 }}>
            {s.testShop}
          </Txt>
        )}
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
      <Presence>{look && <PackWindow id={look} onClose={shut} />}</Presence>
      <Presence>{ask && <TwoAds start={ask} close={() => setAsk(null)} />}</Presence>
    </>
  );
}
