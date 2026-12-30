/** Hearts, hints and the buttons that bring more of them. */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { dayKey } from '../days';
import { feel, pressed as answer } from '../feel';
import { fill, useStrings } from '../i18n';
import { ads } from '../shop/ads';
import { billing } from '../shop/billing';
import { canWatch, grown, isFree, LIFE_ADS, MAX_LIVES, nextLife, type ProductId } from '../shop/rules';
import { stage } from '../shop/testAds';
import type { Bought } from '../shop/testBilling';
import { useWallet, wallet } from '../shop/wallet';
import { play } from '../sound';
import type { SoundName } from '../soundFiles';
import { demoOn } from '../demo';
import { PICTURES } from './pictures';
import { clock } from './clock';
import { Btn, IconBtn, Slab } from './controls';
import { GiftTime } from './GiftTime';
import { Icon, type IconName } from './Icon';
import { Txt } from './text';
import { useShown } from './till';
import { useTheme } from './theme';

/** A pack is a chest, and the fuller it is, the more there is to hear. Anything else drops in as one thing. */
/** What is heard when it is paid and no chest opens. Those with one have more to say: src/ui/Show.tsx. */
export const SOUND: Record<ProductId, SoundName> = { starter: 'soar1', small_pack: 'soar2', big_pack: 'soar3', ultimate: 'soar4', lives_5: 'soar1', hints_5: 'soar1', no_ads: 'soar1' };
/** The store or the ad is still leaving the screen. */
export const cheer = (name: SoundName) =>
  setTimeout(() => {
    play(name);
    feel.pair();
  }, 250);

/** Hints in the top row, like the lives. */
export function Hints() {
  const t = useTheme();
  const { w } = useShown();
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
      <Icon name={icon} size={size} color={icon in PICTURES ? undefined : color} />
      <Txt kind="button" color={color} style={{ fontVariant: ['tabular-nums'] }}>
        {n}
      </Txt>
    </View>
  );
}

/** Lives, and while some are missing the time to the next one. Opens the shop. */
export function Lives({ onPress, still }: { onPress?: () => void; /** Only the number: inside a level a running clock looks like the time left to solve it. */ still?: boolean }) {
  const s = useStrings();
  const t = useTheme();
  const { w, now } = useShown();
  const { lives, extra } = grown(w, now);
  const wait = nextLife(w, now);
  const free = isFree(w, now);
  // Six of five: the sixth is a gift. Bought lives are a number of their own.
  const n = free ? '∞' : lives - extra > MAX_LIVES ? lives : `${lives}/${MAX_LIVES}`;
  const gift = !free && extra > 0;
  const time = still ? null : free ? clock(w.freeUntil - now) : wait === null ? null : clock(wait);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.surface, borderRadius: 13, paddingLeft: 9, paddingRight: 13, height: 38 }}>
      <Pressable
        onPress={() => {
          answer();
          onPress?.();
        }}
        disabled={!onPress}
        hitSlop={{ top: 8, bottom: 8, left: 12, right: gift && !still ? 0 : 12 }}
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
      {gift && !still && <GiftTime />}
    </View>
  );
}

/** A life for two ads, one after the other. The card in the shop only shows the life, so it asks first: `ask` gets what starts the ads. */
export function WatchLife({ quiet, ask }: { quiet?: boolean; ask?: (start: () => void) => void }) {
  const s = useStrings();
  const { w } = useWallet();
  const more = LIFE_ADS - w.lifeAds;
  return <WatchBtn label={more === 1 ? s.watchLifeLast : fill(s.watchLife, { n: more })} onEarned={wallet.lifeAd} times={more} quiet={quiet} tile={ask && { art: 'heart', gain: s.gainLife, ask }} begun={w.lifeAds > 0} />;
}

/** Whether there is anything left to earn with ads today. */
export function useCanWatch() {
  const { w } = useWallet();
  return demoOn() || w.lifeAds > 0 || canWatch(w, dayKey());
}

/** An ad by choice. It says what it pays, and only pays when it was watched to the end. */
export function WatchBtn({ label, onEarned, times = 1, quiet, color, begun, tile }: { label: string; onEarned: () => void; /** So many ads, one after the other. Each one that was watched counts, also when the next does not come. */ times?: number; quiet?: boolean; color?: string; /** Half a row of the shop, with what it brings. */ tile?: { art: 'heart' | 'hint'; gain: string; ask?: (start: () => void) => void }; /** Something was watched for this already, so it can be finished in any case. */ begun?: boolean }) {
  const { width, fontScale } = useWindowDimensions();
  const small = width / Math.min(1.25, fontScale) < 340;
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
    for (let i = 1; i <= times; i++) {
      const ok = demoOn() || (await ads.show('rewarded', () => here.current, i < times));
      // One that was watched is no failure, and the card can finish it later.
      if (!ok) return setState(i > 1 ? 'idle' : 'none');
      wallet.watched();
      onEarned();
    }
    cheer('gain');
    setState('idle');
  };
  const said = state === 'loading' ? s.adLoading : state === 'none' ? s.adNone : null;
  if (tile)
    return (
      <Pressable
        onPress={() => {
          answer();
          if (tile.ask && state !== 'loading') tile.ask(watch);
          else void watch();
        }}
        accessibilityRole="button"
        accessibilityLabel={said ?? label}
        style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.7 : 1 })}
      >
        <Slab face={t.surface} edge={t.under} r={15} deep={2} style={{ minHeight: 66, paddingHorizontal: small ? 8 : 10, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: small ? 5 : 9 }}>
          <Icon name="ad" size={small ? 20 : 24} />
          {!said && <Icon name={tile.art} size={small ? 23 : 28} />}
          <Txt kind={said ? 'small' : 'button'} numberOfLines={2} style={[{ flex: 1 }, !said && { fontSize: 15.5, lineHeight: 21 }]}>
            {said ?? tile.gain}
          </Txt>
        </Slab>
      </Pressable>
    );
  return <Btn label={said ?? label} icon="ad" color={color ?? t.card[4]} quiet={quiet} onPress={watch} />;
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

/** Apple says that it is paid while its sheet is still up, and may put "You're all set" over the game after it. The sheet leaves for a moment in between. */
const CLEAR_MS = Platform.OS === 'ios' ? 400 : 0;
/** Resolves once nothing of the store covers the game any more, so that what happens then is seen. */
const inFront = () =>
  new Promise<void>((done) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      clearTimeout(timer);
      if (AppState.currentState === 'inactive' || AppState.currentState === 'background') return;
      timer = setTimeout(() => {
        sub.remove();
        done();
      }, CLEAR_MS);
    };
    const sub = AppState.addEventListener('change', look);
    look();
  });

/** Buys and reports. Nothing is said when the player simply changed their mind. `onDone` takes over what is seen and heard after it. */
export function useBuy(onDone?: () => void) {
  const [busy, setBusy] = useState<ProductId | null>(null);
  const [last, setLast] = useState<Bought | null>(null);
  /** Two quick touches come before the screen is drawn again. */
  const on = useRef(false);
  const buy = async (id: ProductId) => {
    if (on.current) return;
    on.current = true;
    setBusy(id);
    setLast(null);
    const r = await billing.buy(id).catch((): Bought => 'failed');
    if (r === 'done') await inFront();
    on.current = false;
    setBusy(null);
    setLast(r);
    if (r === 'done') (onDone ?? (() => cheer(SOUND[id])))();
    return r;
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
      <Txt kind="title" color={t.onPaper} center>
        {ad.kind === 'rewarded' ? s.adTestReward : s.adTest}
      </Txt>
      <Txt color={t.onPaper} center>
        {left > 0 ? left : ' '}
      </Txt>
      <View style={{ position: 'absolute', top: 48, right: 20, opacity: left > 0 && ad.kind === 'interstitial' ? 0 : 1 }}>
        <IconBtn name="close" label={s.close} onPress={() => ad.done(left === 0)} />
      </View>
    </View>
  );
}
