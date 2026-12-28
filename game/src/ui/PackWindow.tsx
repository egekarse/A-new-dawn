/**
 * The window of everything that is sold: what is in it and what it costs. Only its button starts a purchase. Once the store says that it
 * is paid, the chest opens, and what was in it flies into the counters. The wallet has it all before the first heart takes off.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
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
import { Chest, inChest, type Joy } from './Chest';
import { clock } from './clock';
import { Btn, Sheet } from './controls';
import { cheer, Hints, Lives, SOUND, useBuy, usePrices } from './Goods';
import { Art } from './Icon';
import { Pop } from './juice';
import { useCalm } from './motion';
import { CHEST, JOY, SINGLE } from './PackIcon';
import { GEM_MS, middleOf as middleOfShow, placeOf, Show, SOAR, timesOf, Warm, type Box, type Gem } from './Show';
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
const FLY_MS = 620;
const GAP_MS = 85;
// The show around an opening chest is in Show.tsx. Here is what the joy of a pack (see PackIcon) means for the window.
/** So many sparks appear, and so far the rays turn, in degrees. */
const SPARKLE = [3, 4, 6, 8] as const;
const TURN = [14, 30, 55, 95] as const;
/** The way up to where they hang in the air. */
const UP_MS = 520;
/** Out of the big chest they wind their way up around each other. */
const WIND_MS = 1250;
const WIND_GAP_MS = 70;

type Spot = { x: number; y: number };
type Flyer = {
  art: ArtName;
  from: Spot;
  to: 'heart' | 'hint';
  size: number;
  /** When it takes off for the counter. */
  wait: number;
  bend: number;
  /** Before that it leaps out of the chest and hangs in the air. */
  hang?: Spot & { at: number };
  /** Or it winds its way up around a line, to this height and this far from it. */
  wind?: Spot & { r: number; phase: number };
  /** It is the very one that lies in the chest, so it starts as large as it is there. */
  own?: boolean;
};

/** Up out of the chest in a bow, and small into the counter. */
const Fly = memo(function Fly({ f, aim }: { f: Flyer; aim: SharedValue<Spot> }) {
  const k = useSharedValue(0);
  const up = useSharedValue(f.hang ? 0 : 1);
  useEffect(() => {
    if (f.hang) up.value = withDelay(f.hang.at, withTiming(1, { duration: UP_MS, easing: Easing.out(Easing.back(1.5)) }));
    k.value = withDelay(f.wait, f.wind ? withTiming(1, { duration: WIND_MS, easing: Easing.linear }) : withTiming(1, { duration: FLY_MS, easing: Easing.bezier(0.3, 0.1, 0.6, 1) }));
  }, [k, up, f]);
  const move = useAnimatedStyle(() => {
    const q = k.value;
    const u = up.value;
    const to = aim.value;
    if (f.wind) {
      if (q <= 0 || q >= 1) return { opacity: 0, transform: [{ translateX: f.from.x }, { translateY: f.from.y }, { rotate: '0deg' }, { scale: 0.01 }] };
      const rise = Math.min(1, q / 0.74);
      const turn = f.wind.phase + rise * Math.PI * 3.6;
      const out = Math.min(1, rise * 2.6);
      // At the end the way to the counter takes over.
      const p = Math.max(0, Math.min(1, (q - 0.6) / 0.4));
      const go = p * p * (3 - 2 * p);
      const x = f.from.x + (f.wind.x - f.from.x) * out + f.wind.r * out * Math.sin(turn);
      const y = f.from.y + (f.wind.y - f.from.y) * rise;
      const near = 1 + 0.3 * out * Math.cos(turn);
      return {
        opacity: 1,
        transform: [
          { translateX: x + (to.x - x) * go - f.size / 2 },
          { translateY: y + (to.y - y) * go - f.size / 2 },
          { rotate: `${22 * out * Math.sin(turn) * (1 - go)}deg` },
          { scale: (f.own ? 1 : Math.min(1, 0.35 + q * 6)) * (near + (24 / f.size - near) * go) },
        ],
      };
    }
    const a = f.hang ?? f.from;
    const from = { x: f.from.x + (a.x - f.from.x) * u, y: f.from.y + (a.y - f.from.y) * u };
    const over = { x: from.x + f.bend, y: to.y + (from.y - to.y) * 0.3 };
    const at = (p: number, b: number, c: number) => (1 - q) * (1 - q) * p + 2 * q * (1 - q) * b + q * q * c;
    const big = f.own ? 1 : f.hang ? Math.min(1.1, 0.3 + 0.7 * u) : Math.min(1, 0.45 + q * 5);
    return {
      opacity: q >= 1 || (f.hang ? u <= 0 : q <= 0) ? 0 : 1,
      transform: [
        { translateX: at(from.x, over.x, to.x) - f.size / 2 },
        { translateY: at(from.y, over.y, to.y) - f.size / 2 },
        { rotate: `${f.bend * 0.5 * Math.sin(q * Math.PI) + (f.hang ? (1 - u) * f.bend * 2 : 0)}deg` },
        { scale: big * (1 + 0.18 * Math.sin(Math.min(1, q * 2.4) * Math.PI) + (24 / f.size - 1) * q * q) },
      ],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, move]}>
      <Art name={f.art} size={f.size} />
    </Animated.View>
  );
});

/** A counter that jumps a little when something lands in it. */
const jumped = () => withSequence(withTiming(1.12, { duration: 70 }), withSpring(1, { duration: 320, dampingRatio: 0.55 }));
function Jump({ v, children }: { v: SharedValue<number>; children: ReactNode }) {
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
/** `away`: the chest is in the show, and here is only its shadow. */
function Stage({ id, size, open, now, away, empty, line }: { id: ProductId; size: number; open: boolean; now: boolean; away: boolean; empty: boolean; line: string }) {
  const t = useTheme();
  const calm = useCalm();
  const kind = CHEST[id];
  const turn = useSharedValue(0);
  const pop = useSharedValue(1);
  const joy = JOY[id];
  /** When the light comes. */
  const from = kind ? timesOf(joy).light : WAIT_MS;
  useEffect(() => {
    if (!open || calm) return;
    // The show was in front of it.
    if (now) return void (turn.value = 1);
    turn.value = withDelay(from, withTiming(1, { duration: 1900, easing: Easing.out(Easing.cubic) }));
    if (!kind) pop.value = withDelay(WAIT_MS, withSequence(withTiming(0.92, { duration: 90 }), withSpring(1, { duration: 480, dampingRatio: 0.45 })));
  }, [open, now, calm, kind, turn, pop, from]);
  const rays = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * turn.value, transform: [{ rotate: `${turn.value * TURN[joy]}deg` }] }));
  const popped = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const middle = 62 + size / 2;
  return (
    <View style={{ height: size + 78, backgroundColor: FACE[id][0], overflow: 'hidden', alignItems: 'center' }}>
      <Animated.View style={[{ position: 'absolute', left: '50%', top: middle - 260, marginLeft: -260, width: 520, height: 520 }, rays]}>
        <Svg width={520} height={520} viewBox="0 0 400 400">
          <Path d={RAYS} fill="#FFFFFF" fillOpacity={0.2} />
        </Svg>
      </Animated.View>
      <Txt kind="small" center color={id === 'ultimate' ? '#FFFFFF' : t.print} accessibilityLiveRegion="polite" numberOfLines={1} style={{ position: 'absolute', top: 34, left: 16, right: 16, fontSize: 15, lineHeight: 21 }}>
        {line}
      </Txt>
      <View style={{ position: 'absolute', top: 62, width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        {kind ? (
          <>
            <Svg width={size} height={size} viewBox="0 0 128 128" style={StyleSheet.absoluteFill}>
              <Ellipse cx={64} cy={119} rx={56} ry={6} fill={FACE[id][1]} fillOpacity={0.7} />
            </Svg>
            <View style={{ opacity: away ? 0 : 1 }}>
              <Chest kind={kind} size={size} at={0} open={now} now={now} sound={null} empty={empty} />
            </View>
          </>
        ) : (
          <Animated.View style={popped}>
            <Art name={SINGLE[id as keyof typeof SINGLE]} size={size * 0.86} />
          </Animated.View>
        )}
        {open &&
          SPARKS.slice(0, SPARKLE[joy]).map((q, i) => (
            <Pop key={i} at={calm || now ? 0 : from + 120 + i * 55} style={{ position: 'absolute', left: size / 2 + q.x * size - q.s / 2, top: size / 2 + q.y * size - q.s / 2 }}>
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
  const heartIn = useSharedValue(1);
  const hintIn = useSharedValue(1);
  const here = useRef(true);
  /** Where the two counters are now. They grow with what lands in them and push each other aside, and whatever is in the air follows. */
  const heartAt = useSharedValue<Spot>({ x: 0, y: 0 });
  const hintAt = useSharedValue<Spot>({ x: 0, y: 0 });
  /** The chest is out of the window and opens in front of everything. */
  const [show, setShow] = useState<{ box: Box; ms: number; gone: { heart: number; hint: number } } | null>(null);
  /** What was in the chest has left it. */
  const [flown, setFlown] = useState(false);
  const joy: Joy = JOY[id];
  /** What the fullest chest shows one by one. */
  const gems = useMemo<Gem[]>(
    () =>
      joy === 3
      ? [
          { art: 'heart', text: fill(s.plusLives, { n: p.lives ?? 0 }), color: t.card[1]! },
          { art: 'hint', text: fill(s.plusHints, { n: p.hints ?? 0 }), color: t.card[5]! },
          { art: 'time', text: fill(s.hours, { n: p.hours ?? 0 }), color: t.card[4]! },
          { art: 'adfree', text: s.packs.no_ads, color: t.card[3]! },
        ]
      : [],
    [joy, p, s, t],
  );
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
    setShow(null);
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
    if (!o || !l?.w || !h?.w) return false;
    const at = (q: typeof l) => ({ x: q.x + 21 - o.x, y: q.y + q.h / 2 - o.y });
    // Everything in the air reads these, so they change only when a counter has moved.
    const set = (v: SharedValue<Spot>, q: Spot) => {
      if (first || Math.abs(v.value.x - q.x) + Math.abs(v.value.y - q.y) > 1) v.value = q;
    };
    set(heartAt, at(l));
    set(hintAt, at(h));
    return true;
  };
  /** Opens the chest and sends the hearts, the bulbs and the hours to the counters, each with its share. All of it is planned at once. */
  const begin = async (before: Wallet, tries = 0) => {
    const [o, c, seen] = await Promise.all([middleOf(layer.current), middleOf(stage.current), look(true)]);
    if (!here.current || !till.now()) return;
    // On a busy phone the layer can come late.
    if (!o?.w || !c?.w || !seen) return tries < 20 ? later(() => void begin(before, tries + 1), 50) : finish();
    const box: Box = { x: c.x + c.w / 2 - size / 2 - o.x, y: c.y + 62 - o.y, size };
    const time = timesOf(joy, gems.length);
    const high = middleOfShow(o.w, o.h).gem;
    const chest = kind ? placeOf(joy, box, o.w, o.h) : { x: box.x + size / 2, y: box.y + size / 2, size };
    const lie = kind ? inChest(kind) : { heart: [64, 64], hint: [64, 64] };
    const from = (what: 'heart' | 'hint') => ({ x: chest.x + (lie[what][0]! / 128 - 0.5) * chest.size, y: chest.y + (lie[what][1]! / 128 - 0.5) * chest.size });
    // Everything that was paid for flies, one by one. The last of each kind is the one that lies in the chest.
    const order = [...Array.from({ length: p.lives ?? 0 }, (_, i) => ({ art: 'heart' as const, i, n: p.lives! })), ...Array.from({ length: p.hints ?? 0 }, (_, i) => ({ art: 'hint' as const, i, n: p.hints! }))];
    // Two kinds wind around each other, so they take turns.
    if (joy === 2) order.sort((a, b) => (a.i + 0.5) / a.n - (b.i + 0.5) / b.n);
    const gone = { heart: gems.length ? time.gem[0]! : Infinity, hint: gems.length ? time.gem[1]! : Infinity };
    const list: Flyer[] = [];
    const lands: { at: number; what: 'heart' | 'hint'; wallet: Partial<Wallet> }[] = [];
    order.forEach(({ art, i, n }, nth) => {
      const heart = art === 'heart';
      const own = !!kind && joy < 3 && i === n - 1;
      const f: Flyer = { art, from: from(art), to: art, size: size * 0.34, wait: 0, bend: ((i % 3) - 1) * 44 + (heart ? -26 : 18), own };
      let way = FLY_MS;
      if (joy === 3) {
        // While it is shown large, they pour out of it.
        f.from = high;
        f.wait = time.gem[heart ? 0 : 1]! + 330 + i * (520 / n);
        f.bend = ((i % 5) - 2) * 46;
      } else if (joy === 2) {
        way = WIND_MS;
        f.size = size * 0.32;
        f.wait = time.light + 420 + nth * WIND_GAP_MS;
        f.wind = { x: chest.x, y: Math.max(o.h * 0.13, chest.y - chest.size * 1.45), r: Math.min(o.w * 0.3, chest.size * 0.52), phase: heart ? 0 : Math.PI };
      } else if (joy === 1) {
        const place = (i - (n - 1) / 2) * Math.min(56, (o.w - 40) / n);
        // The one in the chest first has to come up in it.
        f.hang = { x: chest.x + place, y: box.y - size * (heart ? 0.72 : 0.34) + Math.abs(place) * 0.22, at: own ? time.open + (heart ? 580 : 760) : time.light + 40 + nth * 45 };
        f.wait = time.light + 1080 + nth * GAP_MS;
      } else f.wait = kind ? time.leave + nth * GAP_MS : WAIT_MS + 240 + i * 2 * GAP_MS;
      if (own) gone[art] = f.hang?.at ?? f.wait;
      list.push(f);
      lands.push({ at: f.wait + way, what: art, wallet: heart ? { lives: before.lives + i + 1 } : { hints: before.hints + i + 1 } });
    });
    if (p.hours) {
      const wait = time.gem[2]! + GEM_MS - 130;
      list.push({ art: 'time', from: high, to: 'heart', size: size * 0.38, wait, bend: -26 });
      lands.push({ at: wait + FLY_MS, what: 'heart', wallet: { freeUntil: getData().wallet.freeUntil } });
    }
    // The numbers change at most every 80 ms: more often costs a slow phone its smoothness, and no finger feels it.
    let said = 0;
    let news: Partial<Wallet> = {};
    lands.forEach((q, i) => {
      news = { ...news, ...q.wallet };
      if (q.at - said < 80 && i < lands.length - 1 && lands[i + 1]!.at - q.at < 80) return;
      const all = news;
      said = q.at;
      news = {};
      later(() => {
        const was = till.now();
        if (was) till.put({ ...was, ...all });
        if (all.hints === undefined) heartIn.value = jumped();
        else if (all.lives === undefined) hintIn.value = jumped();
        else [heartIn.value, hintIn.value] = [jumped(), jumped()];
        feel.tick();
      }, q.at);
    });
    // Many of them are built behind the white of the flash, where nobody sees a picture that comes late.
    const built = joy === 3 ? time.light + 60 : 0;
    if (built) {
      for (const f of list) f.wait -= built;
      later(() => setFlyers(list), built);
    } else setFlyers(list);
    const end = Math.max(...lands.map((q) => q.at), joy === 3 ? time.leave : 0) + (kind ? 340 : 120);
    if (kind) setShow({ box, ms: end, gone });
    setFlown(!!kind);
    // The fullest chest has its sounds with what it shows.
    if (joy < 3) later(() => play(SOAR[joy]), list.reduce((m, f) => Math.min(m, f.wait), Infinity));
    later(finish, end + 20);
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
    ready(SOAR[joy]);
    opening.current = before;
    setStep('open');
  });
  /** What the counters showed when it was paid. The layer in front of the window has to be there before the chest opens. */
  const opening = useRef<Wallet | null>(null);
  useEffect(() => {
    const before = opening.current;
    opening.current = null;
    if (step === 'open' && before) later(() => void begin(before), 40);
    // Once for each purchase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const paying = useRef(false);
  const start = async () => {
    // The sheet of the store takes a while to come, so many touch the button twice. The second touch must not let go of the counters.
    if (paying.current) return;
    paying.current = true;
    till.hold();
    const r = await buy(id);
    paying.current = false;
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
          <Stage id={id} size={size} open={sold && (joy < 2 || step === 'had')} now={step === 'had'} away={!!show} empty={flown} line={line} />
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
      {kind && step === 'ask' && !calm && <Warm joy={joy} />}
      {step === 'open' && (
        <View ref={layer} collapsable={false} pointerEvents={joy === 3 ? 'box-none' : 'none'} style={[StyleSheet.absoluteFill, { zIndex: 55 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {show && kind && <Show kind={kind} joy={joy} box={show.box} gems={gems} ms={show.ms} gone={show.gone} />}
          {/* The same place as in the head of a page, so in the shop the counters seem to light up. */}
          <ThemeContext.Provider value={THEME}>
            <View style={{ position: 'absolute', top: inset.top + 10, left: inset.left, right: inset.right, alignItems: 'center' }}>
              <View style={{ width: '100%', maxWidth: 512, height: 48, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                <View ref={lives} collapsable={false} onLayout={() => void (flyers.length && look())}>
                  <Jump v={heartIn}>
                    <Lives />
                  </Jump>
                </View>
                <View ref={hints} collapsable={false} onLayout={() => void (flyers.length && look())}>
                  <Jump v={hintIn}>
                    <Hints />
                  </Jump>
                </View>
              </View>
            </View>
          </ThemeContext.Provider>
          {flyers.map((f, i) => (
            <Fly key={i} f={f} aim={f.to === 'heart' ? heartAt : hintAt} />
          ))}
          {/* The show that covers the screen ends at a touch. */}
          {joy === 3 && <Pressable style={StyleSheet.absoluteFill} onPress={finish} accessible={false} />}
        </View>
      )}
    </>
  );
}
