/**
 * The window of everything that is sold: what is in it and what it costs. Only its button starts a purchase. Once the store says that it
 * is paid, the chest opens, and what was in it flies into the counters. The wallet has it all before the first heart takes off.
 */
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { feel } from '../feel';
import { fill, useStrings } from '../i18n';
import { offerLeft, productOf, type ProductId, type Wallet } from '../shop/rules';
import { useWallet } from '../shop/wallet';
import { play, ready } from '../sound';
import { getData } from '../store';
import type { ArtName } from './art';
import { Chest, CHEST_MS, inChest, leadOf } from './Chest';
import { clock } from './clock';
import { Btn, Sheet } from './controls';
import { cheer, Hints, Lives, SOUND, useBuy, usePrices } from './Goods';
import { Art } from './Icon';
import { Pop } from './juice';
import { Burst } from './Medal';
import { useCalm } from './motion';
import { CHEST, JOY, SINGLE } from './PackIcon';
import { Txt } from './text';
import { till } from './till';
import { THEME, ThemeContext, useTheme } from './theme';

/** Face and edge of each pack, on its card and in its window. */
export const FACE = {
  ultimate: ['#465AE7', '#3241AD'],
  big_pack: ['#23C7AC', '#09A18B'],
  small_pack: ['#FF9DBD', '#D9698F'],
  starter: ['#FFD153', '#F5B333'],
  lives_5: ['#FFC2B5', '#E2917F'],
  hints_5: ['#FFE08A', '#E0B24A'],
  no_ads: ['#BCC4F0', '#8C97D6'],
} as const satisfies Record<ProductId, readonly [string, string]>;
/** The plate with the name, as a place in the theme's card colours. */
const PLATE: Record<ProductId, number> = { ultimate: 5, big_pack: 4, small_pack: 2, starter: 1, lives_5: 1, hints_5: 3, no_ads: 3 };

/** The payment sheet is still leaving the screen. */
const WAIT_MS = 260;
/** The lock is heard when the lock jumps, and the notes when the hearts come up. */
const SOUND_MS = 170;
const FLY_MS = 620;
const GAP_MS = 85;
// What the joy of a pack (see PackIcon) decides. Even the fullest has only a few things to move, for slow phones.
/** So many of a kind fly at most. The number beside them still arrives in full. */
const MOST = [3, 3, 4, 5] as const;
/** So many sparks appear, and so far the rays turn, in degrees. */
const SPARKLE = [3, 4, 6, 8] as const;
const TURN = [14, 30, 55, 95] as const;
/** Offcuts that are thrown from the chest. */
const BITS = [0, 0, 8, 14] as const;

type Spot = { x: number; y: number };
type Flyer = { art: ArtName; from: Spot; to: 'heart' | 'hint'; size: number; wait: number; bend: number };

/** Up out of the chest in a bow, and small into the counter. */
function Fly({ f, aim }: { f: Flyer; aim: SharedValue<Spot> }) {
  const k = useSharedValue(0);
  useEffect(() => {
    k.value = withDelay(f.wait, withTiming(1, { duration: FLY_MS, easing: Easing.bezier(0.3, 0.1, 0.6, 1) }));
  }, [k, f]);
  const move = useAnimatedStyle(() => {
    const q = k.value;
    const to = aim.value;
    const over = { x: f.from.x + f.bend, y: to.y + (f.from.y - to.y) * 0.3 };
    const at = (a: number, b: number, c: number) => (1 - q) * (1 - q) * a + 2 * q * (1 - q) * b + q * q * c;
    return {
      opacity: q <= 0 || q >= 1 ? 0 : 1,
      transform: [{ translateX: at(f.from.x, over.x, to.x) - f.size / 2 }, { translateY: at(f.from.y, over.y, to.y) - f.size / 2 }, { rotate: `${f.bend * 0.5 * Math.sin(q * Math.PI)}deg` }, { scale: Math.min(1, 0.45 + q * 5) * (1 + 0.18 * Math.sin(Math.min(1, q * 2.4) * Math.PI) + (24 / f.size - 1) * q * q) }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, move]}>
      <Art name={f.art} size={f.size} />
    </Animated.View>
  );
}

/** Jumps a little each time `n` grows. */
function Jump({ n, children }: { n: number; children: ReactNode }) {
  const v = useSharedValue(1);
  useEffect(() => {
    if (n) v.value = withSequence(withTiming(1.12, { duration: 70 }), withSpring(1, { duration: 320, dampingRatio: 0.55 }));
  }, [n, v]);
  const jump = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  return <Animated.View style={jump}>{children}</Animated.View>;
}

const RAYS = Array.from({ length: 12 }, (_, i) => {
  const at = (a: number) => `${(200 + 290 * Math.sin(a)).toFixed(1)} ${(200 - 290 * Math.cos(a)).toFixed(1)}`;
  return `M200 200L${at((i / 12) * Math.PI * 2 - 0.13)}L${at((i / 12) * Math.PI * 2 + 0.13)}Z`;
}).join('');
const SPARK = 'M12 1Q13.4 10.6 23 12Q13.4 13.4 12 23Q10.6 13.4 1 12Q10.6 10.6 12 1Z';
/** Places around the chest, in its own size from its middle. */
const SPARKS = [
  { x: -0.72, y: -0.3, s: 19, sun: false },
  { x: 0.7, y: -0.4, s: 15, sun: false },
  { x: 0.86, y: -0.06, s: 24, sun: true },
  { x: -0.9, y: 0.12, s: 23, sun: true },
  { x: 0.76, y: 0.34, s: 14, sun: false },
  { x: -0.7, y: 0.42, s: 13, sun: false },
  { x: 1.02, y: 0.2, s: 16, sun: false },
  { x: -1.04, y: -0.14, s: 17, sun: false },
];

/** The coloured upper half: the chest in rays of light, and sparks once it is open. */
function Stage({ id, size, open, now, line }: { id: ProductId; size: number; open: boolean; now: boolean; line: string }) {
  const t = useTheme();
  const calm = useCalm();
  const kind = CHEST[id];
  const turn = useSharedValue(0);
  const pop = useSharedValue(1);
  const flash = useSharedValue(0);
  const joy = JOY[id];
  /** The lid begins to move. */
  const from = WAIT_MS + (kind ? leadOf(joy) : 0);
  useEffect(() => {
    if (!open || calm) return;
    turn.value = withDelay(from, withTiming(1, { duration: 1900, easing: Easing.out(Easing.cubic) }));
    if (!kind) pop.value = withDelay(WAIT_MS, withSequence(withTiming(0.92, { duration: 90 }), withSpring(1, { duration: 480, dampingRatio: 0.45 })));
    if (joy > 1) flash.value = withDelay(from + 250, withTiming(1, { duration: 620, easing: Easing.out(Easing.quad) }));
  }, [open, calm, kind, turn, pop, flash, from, joy]);
  const rays = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * turn.value, transform: [{ rotate: `${turn.value * TURN[joy]}deg` }] }));
  const flashed = useAnimatedStyle(() => ({ opacity: flash.value <= 0 ? 0 : 0.6 * (1 - flash.value), transform: [{ scale: 0.35 + (joy > 2 ? 2 : 1.3) * flash.value }] }));
  const popped = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const middle = 62 + size / 2;
  return (
    <View style={{ height: size + 78, backgroundColor: FACE[id][0], overflow: 'hidden', alignItems: 'center' }}>
      <Animated.View style={[{ position: 'absolute', left: '50%', top: middle - 260, marginLeft: -260, width: 520, height: 520 }, rays]}>
        <Svg width={520} height={520} viewBox="0 0 400 400">
          <Path d={RAYS} fill="#FFFFFF" fillOpacity={0.2} />
        </Svg>
      </Animated.View>
      {joy > 1 && <Animated.View style={[{ position: 'absolute', top: middle - size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: '#FFFFFF' }, flashed]} />}
      <Txt kind="small" center color={id === 'ultimate' ? '#FFFFFF' : t.print} accessibilityLiveRegion="polite" numberOfLines={1} style={{ position: 'absolute', top: 34, left: 16, right: 16, fontSize: 15, lineHeight: 21 }}>
        {line}
      </Txt>
      <View style={{ position: 'absolute', top: 62, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {kind ? (
          <>
            <Svg width={size} height={size} viewBox="0 0 128 128" style={StyleSheet.absoluteFill}>
              <Ellipse cx={64} cy={119} rx={56} ry={6} fill={FACE[id][1]} fillOpacity={0.7} />
            </Svg>
            <Chest kind={kind} size={size} at={WAIT_MS} open={open} now={now} joy={joy} sound={SOUND[id]} soundAt={SOUND_MS} />
          </>
        ) : (
          <Animated.View style={popped}>
            <Art name={SINGLE[id as keyof typeof SINGLE]} size={size * 0.86} />
          </Animated.View>
        )}
        {open &&
          SPARKS.slice(0, SPARKLE[joy]).map((q, i) => (
            <Pop key={i} at={calm || now ? 0 : from + (kind ? 420 : 120) + i * 55} style={{ position: 'absolute', left: size / 2 + q.x * size - q.s / 2, top: size / 2 + q.y * size - q.s / 2 }}>
              <Svg width={q.s} height={q.s} viewBox="0 0 24 24">
                <Path d={SPARK} fill={q.sun && id !== 'starter' && id !== 'hints_5' ? '#FFE169' : '#FFFFFF'} />
              </Svg>
            </Pop>
          ))}
      </View>
    </View>
  );
}

/** Lives or hints as a tile of their own. */
function Tile({ art, text }: { art: ArtName; text: string }) {
  const t = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const tight = width / Math.min(1.25, fontScale) < 350;
  return (
    <View style={{ flex: 1, minHeight: 58, borderRadius: 15, backgroundColor: t.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: tight ? 5 : 8, padding: tight ? 5 : 8 }}>
      <Art name={art} size={tight ? 25 : 32} />
      <Txt kind="button" numberOfLines={1} style={[{ flexShrink: 1 }, tight && { fontSize: 15 }]}>
        {text}
      </Txt>
    </View>
  );
}
function Row({ art, text, line }: { art: ArtName; text: string; line?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4, paddingTop: line ? 12 : 0, borderTopWidth: line ? 1.5 : 0, borderColor: t.line }}>
      <Art name={art} size={32} />
      <Txt kind="small" color={t.ink} style={{ flex: 1, fontSize: 15, lineHeight: 20 }}>
        {text}
      </Txt>
    </View>
  );
}

/** The middle of something on the screen. */
const middleOf = (v: ComponentRef<typeof View> | null) => new Promise<{ x: number; y: number; w: number; h: number } | null>((done) => (v ? v.measureInWindow((x, y, w, h) => done({ x, y, w, h })) : done(null)));

/** `offered`: it came up by itself, so there is a plain way to say no. `extra` stands below the button until something is bought. */
export function PackWindow({ id, onClose, offered, extra }: { id: ProductId; onClose: () => void; offered?: boolean; extra?: ReactNode }) {
  const s = useStrings();
  const t = useTheme();
  const calm = useCalm();
  const { height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const { w, now } = useWallet();
  const { prices } = usePrices();
  const p = productOf(id)!;
  const kind = CHEST[id];
  const size = height < 700 ? 104 : 150;
  /** ask: for sale. open: it is being handed over. had: all of it has landed. back: it was bought long ago, and only what lasts came back. */
  const [step, setStep] = useState<'ask' | 'open' | 'had' | 'back'>('ask');
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [landed, setLanded] = useState({ lives: 0, hints: 0 });
  const here = useRef(true);
  /** Where the two counters are now. They grow with what lands in them and push each other aside, and whatever is in the air follows. */
  const heartAt = useSharedValue<Spot>({ x: 0, y: 0 });
  const hintAt = useSharedValue<Spot>({ x: 0, y: 0 });
  /** Where the offcuts are thrown from. */
  const [throwAt, setThrowAt] = useState<Spot | null>(null);
  const joy = JOY[id];
  const lead = kind ? leadOf(joy) : 0;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const layer = useRef<ComponentRef<typeof View>>(null);
  const stage = useRef<ComponentRef<typeof View>>(null);
  const lives = useRef<ComponentRef<typeof View>>(null);
  const hints = useRef<ComponentRef<typeof View>>(null);
  const later = (f: () => void, ms: number) => void timers.current.push(setTimeout(f, ms));

  /** Everything is where it belongs, at once. */
  const finish = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    till.put(null);
    setFlyers([]);
    setThrowAt(null);
    setStep((q) => (q === 'open' ? 'had' : q));
  }, []);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      timers.current.forEach(clearTimeout);
      till.put(null);
    };
  }, []);

  const look = async (first = false) => {
    const [o, l, h] = await Promise.all([middleOf(layer.current), middleOf(lives.current), middleOf(hints.current)]);
    if (!o || !l || !h) return false;
    const at = (q: typeof l) => ({ x: q.x + 21 - o.x, y: q.y + q.h / 2 - o.y });
    heartAt.value = first ? at(l) : withTiming(at(l), { duration: 120 });
    hintAt.value = first ? at(h) : withTiming(at(h), { duration: 120 });
    return true;
  };
  /** Sends the hearts, the bulbs and the hours to the counters, each with its share. */
  const send = async (before: Wallet) => {
    const [o, c, seen] = await Promise.all([middleOf(layer.current), middleOf(stage.current), look(true)]);
    if (!here.current || !till.now()) return;
    if (!o || !c?.w || !seen) return finish();
    const box = { x: c.x + c.w / 2 - size / 2 - o.x, y: c.y + 62 - o.y };
    const lie = kind ? inChest(kind) : { heart: [64, 64], hint: [64, 64] };
    const from = (what: 'heart' | 'hint') => ({ x: box.x + (lie[what][0]! / 128) * size, y: box.y + ((lie[what][1]! - (kind ? 12 : 0)) / 128) * size });
    const list: Flyer[] = [];
    const add = (art: ArtName, what: 'heart' | 'hint', n: number, land: (share: number) => Partial<Wallet>) => {
      const many = Math.min(MOST[joy], n);
      for (let i = 1; i <= many; i++) {
        const wait = list.length * GAP_MS;
        list.push({ art, from: from(what), to: what, size: size * 0.34, wait, bend: ((i % 3) - 1) * 44 + (what === 'heart' ? -26 : 18) });
        later(() => {
          const was = till.now();
          if (was) till.put({ ...was, ...land(i / many) });
          setLanded((q) => (what === 'heart' ? { ...q, lives: q.lives + 1 } : { ...q, hints: q.hints + 1 }));
          feel.tick();
        }, wait + FLY_MS);
      }
    };
    add('heart', 'heart', p.lives ?? 0, (k) => ({ lives: before.lives + Math.round(p.lives! * k) }));
    add('hint', 'hint', p.hints ?? 0, (k) => ({ hints: before.hints + Math.round(p.hints! * k) }));
    if (p.hours) add('time', 'heart', 1, () => ({ freeUntil: getData().wallet.freeUntil }));
    setFlyers(list);
    later(() => play('gain'), FLY_MS - 60);
    later(finish, (list.length - 1) * GAP_MS + FLY_MS + 120);
  };

  const { busy, last, buy } = useBuy(() => {
    const before = till.now();
    const after = getData().wallet;
    // The window was closed meanwhile. It is in the wallet all the same.
    if (!here.current) return void cheer(SOUND[id]);
    const holds = !!(p.lives || p.hints);
    // Bought before on another phone: only what lasts comes back, so no chest may open.
    if (before && p.hints && after.hints < before.hints + p.hints) {
      till.put(null);
      return setStep('back');
    }
    if (!holds || calm || !before) {
      till.put(null);
      if (!kind || calm) cheer(SOUND[id]);
      return setStep('had');
    }
    ready('gain');
    setStep('open');
    if (BITS[joy])
      later(async () => {
        const [o, c] = await Promise.all([middleOf(layer.current), middleOf(stage.current)]);
        if (o && c?.w && here.current) setThrowAt({ x: c.x + c.w / 2 - o.x, y: c.y + 62 + size * 0.42 - o.y });
      }, WAIT_MS);
    later(() => void send(before), lead + (kind ? WAIT_MS + CHEST_MS - 90 : WAIT_MS + 240));
  });
  const start = async () => {
    till.hold();
    const r = await buy(id);
    // A closed window has let go of the counters already, and another one may hold them by now.
    if (r !== 'done' && here.current) till.put(null);
  };

  const left = id === 'ultimate' ? offerLeft(w, now) : 0;
  // When the time is up the offer goes, also while it is open. A purchase that has begun may finish.
  const over = id === 'ultimate' && step === 'ask' && left <= 0 && !busy;
  useEffect(() => {
    if (over) onClose();
  }, [over, onClose]);

  const sold = step === 'open' || step === 'had';
  const price = prices?.[id];
  const line = sold ? s.bought : step === 'back' ? s.restored : id === 'ultimate' ? s.offer : id === 'starter' ? s.packNotes.starter : '';
  const note = last === 'failed' ? s.buyFailed : last === 'pending' ? s.payPending : null;
  return (
    <>
      {/* A touch beside the window first brings what is still on its way. */}
      <Sheet title={s.packs[id]} tone={t.card[PLATE[id]]} onClose={step === 'open' ? finish : onClose}>
        <Pressable ref={stage} disabled={step !== 'open'} onPress={finish} accessible={false} style={{ marginHorizontal: -22, marginTop: -44 }}>
          <Stage id={id} size={size} open={sold} now={step === 'had'} line={line} />
        </Pressable>
        {(p.lives || p.hints) && (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
            {p.lives && <Tile art="heart" text={fill(sold ? s.plusLives : s.nLives, { n: p.lives })} />}
            {p.hints && <Tile art="hint" text={fill(sold ? s.plusHints : s.nHints, { n: p.hints })} />}
          </View>
        )}
        {p.hours && <Row art="time" text={fill(s.hours, { n: p.hours })} />}
        {id === 'ultimate' && <Row art="adfree" text={s.packNotes.ultimate} line />}
        {id === 'no_ads' && (
          <Txt center style={{ marginTop: 2 }}>
            {s.packNotes.no_ads}
          </Txt>
        )}
        {step !== 'ask' ? (
          <Btn
            label={s.carryOn}
            color={t.card[0]}
            onPress={() => {
              finish();
              onClose();
            }}
          />
        ) : last === 'pending' ? (
          <>
            <Txt center accessibilityLiveRegion="polite">
              {note}
            </Txt>
            <Btn label={s.gotIt} onPress={onClose} />
          </>
        ) : (
          <>
            <Btn label={busy ? s.adLoading : `${s.offerBuy} · ${price ?? ''}`} onPress={() => void (price && start())} />
            {extra}
            {offered && <Btn label={s.notNow} quiet onPress={onClose} />}
            {(note || left > 0) && (
              <Txt kind="small" center accessibilityLiveRegion={note ? 'polite' : 'none'} style={{ fontVariant: ['tabular-nums'] }}>
                {note ?? fill(s.offerEnds, { t: clock(left) })}
              </Txt>
            )}
          </>
        )}
      </Sheet>
      {step === 'open' && (
        <View ref={layer} collapsable={false} pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 55 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {/* The same place as in the head of a page, so in the shop the counters seem to light up. */}
          <ThemeContext.Provider value={THEME}>
            <View style={{ position: 'absolute', top: inset.top + 10, left: inset.left, right: inset.right, alignItems: 'center' }}>
              <View style={{ width: '100%', maxWidth: 512, height: 48, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                <View ref={lives} collapsable={false} onLayout={() => void (flyers.length && look())}>
                  <Jump n={landed.lives}>
                    <Lives />
                  </Jump>
                </View>
                <View ref={hints} collapsable={false} onLayout={() => void (flyers.length && look())}>
                  <Jump n={landed.hints}>
                    <Hints />
                  </Jump>
                </View>
              </View>
            </View>
          </ThemeContext.Provider>
          {throwAt && (
            <View style={{ position: 'absolute', left: throwAt.x, top: throwAt.y, width: 0, height: 0 }}>
              <Burst size={joy > 2 ? 104 : 74} delay={lead + 330} n={BITS[joy]} />
            </View>
          )}
          {flyers.map((f, i) => (
            <Fly key={i} f={f} aim={f.to === 'heart' ? heartAt : hintAt} />
          ))}
        </View>
      )}
    </>
  );
}
