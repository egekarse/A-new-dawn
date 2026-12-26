/** Hearts, hints and the buttons that bring more of them. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { dayKey } from '../days';
import { fill, useStrings } from '../i18n';
import { ads } from '../shop/ads';
import { billing } from '../shop/billing';
import { canWatch, grown, isFree, LIFE_ADS, MAX_LIVES, nextLife, type ProductId } from '../shop/rules';
import { stage } from '../shop/testAds';
import type { Bought } from '../shop/testBilling';
import { useWallet, wallet } from '../shop/wallet';
import { demoOn } from '../demo';
import { ART } from './art';
import { clock } from './clock';
import { Btn, IconBtn, Slab } from './controls';
import { GiftTime } from './GiftTime';
import { Icon, type IconName } from './Icon';
import { Txt } from './text';
import { useTheme } from './theme';

/** Hints in the top row, like the lives. */
export function Hints() {
  const t = useTheme();
  const { w } = useWallet();
  return (
    <View style={{ backgroundColor: t.surface, borderRadius: 13, paddingLeft: 9, paddingRight: 13, height: 38, justifyContent: 'center' }}>
      <Count icon="hint" n={w.hints} />
    </View>
  );
}

/** An icon with a number, for hearts, hints and what a pack holds. */
export function Count({ icon, n, color, size = 24 }: { icon: IconName; n: string | number; color?: string; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Icon name={icon} size={size} color={icon in ART ? undefined : color} />
      <Txt kind="button" color={color} style={{ fontVariant: ['tabular-nums'] }}>
        {n}
      </Txt>
    </View>
  );
}

/** Lives, and while some are missing the time to the next one. Opens the shop. */
export function Lives({ onPress }: { onPress?: () => void }) {
  const s = useStrings();
  const t = useTheme();
  const { w, now } = useWallet();
  const { lives, extra } = grown(w, now);
  const wait = nextLife(w, now);
  const free = isFree(w, now);
  // Six of five: the sixth is a gift. Bought lives are a number of their own.
  const n = free ? '∞' : lives - extra > MAX_LIVES ? lives : `${lives}/${MAX_LIVES}`;
  const gift = !free && extra > 0;
  const time = free ? clock(w.freeUntil - now) : wait === null ? null : clock(wait);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.surface, borderRadius: 13, paddingLeft: 9, paddingRight: 13, height: 38 }}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        hitSlop={{ top: 8, bottom: 8, left: 12, right: gift ? 0 : 12 }}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={free ? s.livesFree : fill(s.livesLeft, { n: lives })}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.6 : 1 })}
      >
        <Count icon="heart" n={n} />
        {time !== null && (
          <Txt kind="small" style={{ fontVariant: ['tabular-nums'] }}>
            {time}
          </Txt>
        )}
      </Pressable>
      {gift && <GiftTime />}
    </View>
  );
}

/** A life for two ads. Each is a choice of its own, and it says how many are still to come. */
export function WatchLife({ quiet, tile }: { quiet?: boolean; /** Half a row of the shop, with a square for each ad. */ tile?: boolean }) {
  const s = useStrings();
  const { w } = useWallet();
  const more = LIFE_ADS - w.lifeAds;
  return <WatchBtn label={more === 1 ? s.watchLifeLast : fill(s.watchLife, { n: more })} onEarned={wallet.lifeAd} quiet={quiet} tile={tile ? { art: 'heart', gain: s.gainLife, cost: fill(s.adsSeen, { a: w.lifeAds, n: LIFE_ADS }), seen: w.lifeAds, of: LIFE_ADS } : undefined} begun={w.lifeAds > 0} />;
}

/** Whether there is anything left to earn with ads today. */
export function useCanWatch() {
  const { w } = useWallet();
  return demoOn() || w.lifeAds > 0 || canWatch(w, dayKey());
}

/** An ad by choice. It says what it pays, and only pays when it was watched to the end. */
export function WatchBtn({ label, onEarned, quiet, begun, tile }: { label: string; onEarned: () => void; quiet?: boolean; /** Half a row of the shop: what it brings and what it costs. */ tile?: { art: 'heart' | 'hint'; gain: string; cost: string; seen?: number; of?: number }; /** Something was watched for this already, so it can be finished in any case. */ begun?: boolean }) {
  const s = useStrings();
  const t = useTheme();
  const { w } = useWallet();
  const [state, setState] = useState<'idle' | 'loading' | 'none'>('idle');
  /** An ad can take a few seconds to arrive. It must not come up in the middle of whatever the player does by then. */
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  if (!demoOn() && !begun && !canWatch(w, dayKey())) return null;
  const watch = async () => {
    if (state === 'loading') return;
    setState('loading');
    const ok = demoOn() || (await ads.show('rewarded', () => here.current));
    setState(ok ? 'idle' : 'none');
    if (!ok) return;
    wallet.watched();
    onEarned();
  };
  const said = state === 'loading' ? s.adLoading : state === 'none' ? s.adNone : null;
  if (tile)
    return (
      <Pressable onPress={watch} accessibilityRole="button" accessibilityLabel={said ?? label} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.7 : 1 })}>
        <Slab face={t.surface} edge={t.under} r={15} deep={2} style={{ minHeight: 66, paddingHorizontal: 10, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 37, height: 38, justifyContent: 'center' }}>
            <Icon name={tile.art} size={32} />
            <View style={{ position: 'absolute', right: 0, bottom: 0, backgroundColor: t.surface, borderRadius: 7, padding: 1 }}>
              <Icon name="ad" size={18} />
            </View>
          </View>
          {said ? (
            <Txt kind="small" style={{ flex: 1 }}>
              {said}
            </Txt>
          ) : (
            <>
              <View style={{ flex: 1 }}>
                <Txt kind="button" numberOfLines={1} style={{ fontSize: 15.5, lineHeight: 21 }}>
                  {tile.gain}
                </Txt>
                <Txt kind="small" numberOfLines={1}>
                  {tile.cost}
                </Txt>
              </View>
              {tile.of && (
                <View style={{ gap: 4 }}>
                  {Array.from({ length: tile.of }, (_, i) => (
                    <View key={i} style={{ width: 15, height: 15, borderRadius: 5, backgroundColor: i < tile.seen! ? t.card[3] : t.well, alignItems: 'center', justifyContent: 'center' }}>
                      {i < tile.seen! && <Icon name="check" size={10} color="#FFFFFF" />}
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
        </Slab>
      </Pressable>
    );
  return <Btn label={said ?? label} icon="ad" color={t.card[4]} quiet={quiet} onPress={watch} />;
}

/** The prices of the store, asked for once and again when it could not be reached. */
let known: Partial<Record<ProductId, string>> | null = null;
export function usePrices() {
  const [prices, setPrices] = useState(known);
  const [asked, setAsked] = useState(known !== null);
  useEffect(() => {
    let here = true;
    if (!known)
      billing.prices().then((p) => {
        known = p;
        if (!here) return;
        setPrices(p);
        setAsked(true);
      });
    return () => void (here = false);
  }, []);
  return { prices, asked };
}

/** Buys and reports. Nothing is said when the player simply changed their mind. */
export function useBuy(onDone?: () => void) {
  const [busy, setBusy] = useState<ProductId | null>(null);
  const [last, setLast] = useState<Bought | null>(null);
  const buy = async (id: ProductId) => {
    if (busy) return;
    setBusy(id);
    setLast(null);
    const r = await billing.buy(id);
    setBusy(null);
    setLast(r);
    if (r === 'done') onDone?.();
  };
  return { busy, last, buy };
}

/** Draws the stand-in ad of the test version over everything. */
export function AdStage() {
  const s = useStrings();
  const t = useTheme();
  const ad = useSyncExternalStore(stage.subscribe, stage.now, stage.now);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!ad) return;
    setLeft(3);
    const id = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(id);
  }, [ad]);
  if (!ad) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 99, backgroundColor: t.ink, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 }]} accessibilityViewIsModal>
      <Txt kind="title" color={t.bg} center>
        {ad.kind === 'rewarded' ? s.adTestReward : s.adTest}
      </Txt>
      <Txt color={t.bg} center>
        {left > 0 ? left : ' '}
      </Txt>
      <View style={{ position: 'absolute', top: 48, right: 20, opacity: left > 0 && ad.kind === 'interstitial' ? 0 : 1 }}>
        <IconBtn name="close" label={s.close} onPress={() => ad.done(left === 0)} />
      </View>
    </View>
  );
}
