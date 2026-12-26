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
import { Btn, IconBtn } from './controls';
import { Icon, type IconName } from './Icon';
import { Txt } from './text';
import { useTheme } from './theme';

export function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const mm = `${Math.floor((s % 3600) / 60)}`.padStart(s >= 3600 ? 2 : 1, '0');
  return `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ''}${mm}:${`${s % 60}`.padStart(2, '0')}`;
}

/** An icon with a number, for hearts, hints and what a pack holds. */
export function Count({ icon, n, color, size = 20 }: { icon: IconName; n: string | number; color?: string; size?: number }) {
  const t = useTheme();
  const heart = icon === 'heart';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Icon name={icon} size={size} color={color ?? (heart ? t.paper[1]! : t.ink)} solid={heart} />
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
  const { lives, extra, extraUntil } = grown(w, now);
  const wait = nextLife(w, now);
  const free = isFree(w, now);
  // Six of five: the sixth is a gift. Bought lives are a number of their own.
  const n = free ? '∞' : lives - extra > MAX_LIVES ? lives : `${lives}/${MAX_LIVES}`;
  const time = free ? clock(w.freeUntil - now) : extra ? (extraUntil - now > 3_600_000 ? fill(s.shortHours, { n: Math.ceil((extraUntil - now) / 3_600_000) }) : clock(extraUntil - now)) : wait === null ? null : clock(wait);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={8}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={free ? s.livesFree : `${fill(s.livesLeft, { n: lives })}${extra ? `. ${fill(s.giftLeft, { t: clock(extraUntil - now) })}` : ''}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.6 : 1, backgroundColor: t.surface, borderRadius: 14, paddingHorizontal: 12, height: 34 })}
    >
      <Count icon="heart" n={n} />
      {time !== null && (
        <Txt kind="small" style={{ fontVariant: ['tabular-nums'] }}>
          {time}
        </Txt>
      )}
    </Pressable>
  );
}

/** Says what the clock beside a sixth life means. */
export function GiftLeft() {
  const s = useStrings();
  const { w, now } = useWallet();
  const { extra, extraUntil } = grown(w, now);
  return extra && !isFree(w, now) ? <Txt kind="small" style={{ marginTop: -6, marginBottom: 14, fontVariant: ['tabular-nums'] }}>{fill(s.giftLeft, { t: clock(extraUntil - now) })}</Txt> : null;
}

/** A life for two ads. Each is a choice of its own, and it says how many are still to come. */
export function WatchLife({ quiet }: { quiet?: boolean }) {
  const s = useStrings();
  const { w } = useWallet();
  const more = LIFE_ADS - w.lifeAds;
  return <WatchBtn label={more === 1 ? s.watchLifeLast : fill(s.watchLife, { n: more })} onEarned={wallet.lifeAd} quiet={quiet} begun={w.lifeAds > 0} />;
}

/** An ad by choice. It says what it pays, and only pays when it was watched to the end. */
export function WatchBtn({ label, onEarned, quiet, begun }: { label: string; onEarned: () => void; quiet?: boolean; /** Something was watched for this already, so it can be finished in any case. */ begun?: boolean }) {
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
  return <Btn label={state === 'loading' ? s.adLoading : state === 'none' ? s.adNone : label} icon="play" color={t.paper[4]} quiet={quiet} onPress={watch} />;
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
