import { useMemo, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { LEVELS, nextLevel } from '../data/levels';
import { dateOf, onTime, shift, streakOf } from '../days';
import { ALBUM_TOTAL, DAILY_PIECES, FAMILIES, levelGame } from '../engine/game';
import { fill, num, useLang, useStrings } from '../i18n';
import { useAskToRemind } from '../remind/ask';
import { pressed as answer } from '../feel';
import { useStore } from '../store';
import { useToday } from '../useToday';
import { bounds, PAD } from '../ui/Blob';
import { IconBtn } from '../ui/controls';
import { Glyph } from '../ui/Glyph';
import { Lives } from '../ui/Goods';
import { Icon, type IconName } from '../ui/Icon';
import { AT, useLanding } from '../ui/intro';
import { Logo, LOGO_H, useWord } from '../ui/Logo';
import { MiniBoard } from '../ui/MiniBoard';
import { Offer } from '../ui/Offer';
import { outline } from '../ui/outline';
import { Txt } from '../ui/text';
import { edgeOf, mix, THEMES, useTheme } from '../ui/theme';
import type { Go } from './nav';

type Cell = readonly [number, number];
type Box = { x: number; y: number; w: number; h: number };

/** Reads a plan like 'KKKE/KKKE' into the squares of each piece. */
function read(plan: string) {
  const at: Record<string, Cell[]> = {};
  plan.split('/').forEach((row, y) => [...row].forEach((k, x) => (at[k] ??= []).push([x, y])));
  return at as Record<'K' | 'E' | 'D' | 'T', Cell[]>;
}

/**
 * The menu is four pieces that fit together: K the levels, E Endless, D the daily game, T the trophies. The taller the screen,
 * the more rows. The boxes say where the words and the picture of a piece go, in squares.
 */
type Plan = { cols: number; rows: number; cells: ReturnType<typeof read>; k: Box; e: Box; arm: Box; d: Box; /** Where its button stands. */ foot: Box; t: Box };
const TALL: Plan[] = [
  { cols: 4, rows: 7, cells: read('KKKE/KKKE/KKKE/KKKE/DDEE/DDEE/DTTT'), k: { x: 0, y: 0, w: 3, h: 4 }, e: { x: 2, y: 4, w: 2, h: 2 }, arm: { x: 3, y: 0, w: 1, h: 4 }, d: { x: 0, y: 4, w: 2, h: 2 }, foot: { x: 0, y: 6, w: 1, h: 1 }, t: { x: 1, y: 6, w: 3, h: 1 } },
  { cols: 4, rows: 6, cells: read('KKKE/KKKE/KKKE/DDEE/DDEE/DTTT'), k: { x: 0, y: 0, w: 3, h: 3 }, e: { x: 2, y: 3, w: 2, h: 2 }, arm: { x: 3, y: 0, w: 1, h: 3 }, d: { x: 0, y: 3, w: 2, h: 2 }, foot: { x: 0, y: 5, w: 1, h: 1 }, t: { x: 1, y: 5, w: 3, h: 1 } },
  { cols: 4, rows: 5, cells: read('KKKE/KKKE/KKKE/DDEE/DTTT'), k: { x: 0, y: 0, w: 3, h: 3 }, e: { x: 2, y: 3, w: 2, h: 1 }, arm: { x: 3, y: 0, w: 1, h: 3 }, d: { x: 0, y: 3, w: 2, h: 1 }, foot: { x: 0, y: 4, w: 1, h: 1 }, t: { x: 1, y: 4, w: 3, h: 1 } },
];
const WIDE: Plan = { cols: 8, rows: 5, cells: read('KKKKEEEE/KKKKEEEE/KKKKEDDD/KKKKEDDD/KTTTTDDD'), k: { x: 0, y: 0, w: 4, h: 4 }, e: { x: 4, y: 0, w: 4, h: 2 }, arm: { x: 4, y: 2, w: 1, h: 2 }, d: { x: 5, y: 2, w: 3, h: 3 }, foot: { x: 7, y: 2, w: 1, h: 1 }, t: { x: 1, y: 4, w: 4, h: 1 } };

/** How thick the pieces are, in squares. */
const DEEP = 0.11;

function Tile({ cells, u, color, label, intro, from, onPress, children }: { cells: Cell[]; u: number; color: string; label: string; intro: boolean; /** Order and side for the first start. */ from: { i: number; x?: number; y?: number }; onPress: () => void; children: ReactNode }) {
  const b = bounds(cells);
  const down = useSharedValue(0);
  const deep = u * DEEP;
  // The face sinks into its own edge, like a key.
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * deep * 0.8 }] }));
  const id = cells.join(';');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const d = useMemo(() => outline(cells.map(([x, y]) => [x - b.x, y - b.y] as const), u, u * 0.06, u * 0.25, u * 0.12, PAD * u), [id, u]);
  const size = { width: (b.w + 2 * PAD) * u, height: (b.h + 2 * PAD) * u };
  const under = { position: 'absolute' as const, left: -PAD * u, top: -PAD * u };
  const land = useLanding(intro, AT.menu + from.i * 70, { x: (from.x ?? 0) * u, y: (from.y ?? 0) * u });
  const press = {
    onPress: () => {
      answer();
      onPress();
    },
    onPressIn: () => (down.value = withTiming(1, { duration: 80 })),
    onPressOut: () => (down.value = withTiming(0, { duration: 160 })),
  };
  return (
    <Animated.View style={[{ position: 'absolute', left: b.x * u, top: b.y * u, width: b.w * u, height: b.h * u }, land]} pointerEvents="box-none">
      <View style={under} pointerEvents="none">
        <Svg {...size}>
          <Path d={d} fill={edgeOf(color)} transform={`translate(0 ${deep})`} />
        </Svg>
      </View>
      {/* As large as its parent: Android finds nothing outside of the bounds of a view. */}
      <Animated.View style={[{ flex: 1 }, move]} pointerEvents="box-none">
        <View style={under} pointerEvents="none">
          <Svg {...size}>
            <Path d={d} fill={color} />
          </Svg>
        </View>
        {/* One touch area per square, so the shape itself is the button. */}
        {cells.map(([x, y], i) => (
          <Pressable
            key={i}
            {...press}
            accessible={i === 0}
            accessibilityRole="button"
            accessibilityLabel={i === 0 ? label : undefined}
            aria-hidden={i > 0}
            tabIndex={i === 0 ? 0 : -1}
            style={{ position: 'absolute', left: (x - b.x) * u, top: (y - b.y) * u, width: u, height: u }}
          />
        ))}
        {/* What is on it is placed in squares of the whole menu. */}
        <View style={{ position: 'absolute', left: -b.x * u, top: -b.y * u, width: (b.x + b.w) * u, height: (b.y + b.h) * u }} pointerEvents="box-none">
          {children}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const spot = (b: Box, u: number, pad = 0.2) => ({ position: 'absolute' as const, left: (b.x + pad) * u, top: (b.y + pad) * u, width: (b.w - pad * 2) * u, height: (b.h - pad * 2) * u });

function Words({ title, note, u, big }: { title: string; note?: string; u: number; big?: boolean }) {
  const t = useTheme();
  const size = big ? Math.min(44, u * 0.4) : Math.min(30, u * 0.27);
  return (
    <View>
      <Txt kind="title" color={t.onPaper} numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontSize: size, lineHeight: size * 1.3 }}>
        {title}
      </Txt>
      {note !== undefined && (
        <Txt kind="small" color={t.onPaper} numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontSize: Math.min(18, Math.max(12, u * 0.16)), lineHeight: Math.min(24, Math.max(16, u * 0.21)), opacity: 0.92 }}>
          {note}
        </Txt>
      )}
    </View>
  );
}

/** The one coloured key in the top row, made like the pieces below it. */
function ShopKey({ onPress }: { onPress: () => void }) {
  const s = useStrings();
  const t = useTheme();
  const face = t.paper[0]!;
  const ink = THEMES.light.ink;
  return (
    <Pressable
      onPress={() => {
        answer();
        onPress();
      }}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={s.shop}
    >
      {({ pressed }) => (
        <View style={{ height: 46, borderRadius: 16, backgroundColor: edgeOf(face), paddingTop: pressed ? 3 : 0, paddingBottom: pressed ? 1 : 4 }}>
          <View style={{ flex: 1, borderRadius: 16, backgroundColor: face, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14 }}>
            <Icon name="shop" size={21} color={ink} />
            <Txt kind="button" color={ink} numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontSize: 16, lineHeight: 22 }}>
              {s.shop}
            </Txt>
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** The pale button on a piece. It only shows where to press: the whole piece is the button. */
function Knob({ icon, color, u, label }: { icon: IconName; color: string; u: number; label?: string }) {
  const h = Math.max(38, Math.min(60, u * 0.54));
  const cream = THEMES.light.bg;
  return (
    <View style={{ height: h + 4, width: label ? '100%' : h, borderRadius: label ? h * 0.36 : h / 2, backgroundColor: mix(color, '#1B0A20', 0.42), paddingBottom: 4 }}>
      <View style={{ flex: 1, borderRadius: label ? h * 0.36 : h / 2, backgroundColor: cream, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ marginLeft: icon === 'play' && !label ? h * 0.07 : 0 }}>
          <Icon name={icon} size={h * 0.42} color={label ? THEMES.light.ink : mix(color, '#1B0A20', 0.12)} solid={icon === 'play'} />
        </View>
        {label && (
          <Txt kind="button" color={THEMES.light.ink} numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontSize: Math.min(23, h * 0.4), lineHeight: Math.min(30, h * 0.54) }}>
            {label}
          </Txt>
        )}
      </View>
    </View>
  );
}

/** The pieces in the arm of Endless: they come from far away. */
const FALL = [FAMILIES[2]![0]!, FAMILIES[3]![2]!, FAMILIES[1]![0]!, FAMILIES[3]![3]!, FAMILIES[2]![1]!];

export function HomeScreen({ go, intro }: { go: Go; intro: boolean }) {
  const s = useStrings();
  const t = useTheme();
  const lang = useLang();
  const word = useWord();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const solved = useStore((d) => d.solved);
  const best = useStore((d) => d.best);
  const album = useStore((d) => d.album);
  const results = useStore((d) => d.results);
  const index = nextLevel(useMemo(() => new Set(solved), [solved]));
  const attempt = useStore((d) => d.open[index]);
  const board = useMemo(() => attempt?.game ?? levelGame(LEVELS[index]!), [attempt, index]);
  useAskToRemind();

  const W = width - inset.left - inset.right;
  const H = height - inset.top - inset.bottom;
  const gap = W < 380 ? 16 : 20;
  const wide = W > H * 0.85;
  /** On a phone held sideways the name stands between the buttons. */
  const flat = H < 480;
  const head = 10 + 46;
  const lu = flat ? 11 : Math.min((W - gap * 2) / word.wide, H * 0.038, 34);
  const room = H - head - (flat ? 8 : LOGO_H * lu + 36) - 12;
  const across = Math.min(W - gap * 2, wide ? 1080 : 560);
  // The plan that leaves the least empty.
  const plan = wide ? WIDE : TALL.reduce((a, b) => (Math.min(across / 4, room / b.rows) ** 2 * b.rows > Math.min(across / 4, room / a.rows) ** 2 * a.rows + 1 ? b : a));
  const u = Math.floor(Math.min(across / plan.cols, room / plan.rows));

  const day = useToday();
  const today = results.find((r) => r.day === day);
  const streak = streakOf(results, day);
  // Someone who comes back is told where they left off.
  const begun = useStore((d) => (d.daily?.day === day && d.daily.game.placed > 0 ? d.daily.game : null));
  const run = useStore((d) => (d.endless && d.endless.score > 0 ? d.endless.score : 0));
  const row = fill(s.streak, { n: streak });
  const daily = today
    ? streak > 1
      ? row
      : fill(s.dailyDone, { n: num(today.score, lang) })
    : begun
      ? fill(s.piecesLeft, { n: (begun.deck ?? 0) + begun.tray.filter(Boolean).length })
      : streak > 1
        ? row
        : fill(s.dailyNew, { n: DAILY_PIECES });
  const endless = run ? fill(s.goOnAt, { n: num(run, lang) }) : best ? fill(s.best, { n: num(best, lang) }) : s.bestNone;
  const played = onTime(results);
  const monday = shift(day, -((dateOf(day).getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => shift(monday, i));
  const shapes = FAMILIES.flat();
  const got = shapes.filter((k) => album[k]);
  const all = solved.length >= LEVELS.length;
  const count = fill(s.solvedOf, { n: solved.length, total: LEVELS.length });
  const blue = t.paper[3]!;
  const coral = t.paper[1]!;
  const purple = t.paper[5]!;
  const green = t.paper[4]!;
  const deep = (c: string, k = 0.2) => mix(c, '#1B0A20', k);

  // Pictures on the pieces.
  const words = Math.min(57, Math.max(36, u * 0.52)) + Math.max(38, Math.min(60, u * 0.54)) + 4 + u * 0.08;
  const bu = Math.min((plan.k.w - 0.4) * u / board.w, ((plan.k.h - 0.4) * u - words - u * 0.12) / board.h, u * 0.62);
  const wu = Math.min(((plan.d.w - 0.4) * u) / 7, 40);
  const strip = plan.d.h > 1;
  const mine = got.slice(-(plan.t.w > 3 ? 3 : 1));
  const arm = Math.round(plan.arm.h / 0.72);

  const name = <Logo u={lu} intro={intro} />;
  return (
    <View style={{ flex: 1, paddingTop: inset.top, paddingBottom: inset.bottom, paddingLeft: inset.left, paddingRight: inset.right, alignItems: 'center' }}>
      <View style={{ marginTop: 10, width: across, height: 46, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Lives onPress={() => go({ name: 'shop' })} />
        <View style={{ flex: 1, alignItems: 'center' }}>{flat && name}</View>
        <ShopKey onPress={() => go({ name: 'shop' })} />
        <IconBtn name="settings" label={s.settings} onPress={() => go({ name: 'settings' })} />
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'space-evenly' }}>
        {!flat && name}
        <View style={{ width: plan.cols * u, height: plan.rows * u }}>
          <Tile intro={intro} from={{ i: 0, x: -0.6 }} cells={plan.cells.K} u={u} color={blue} label={`${s.classic}. ${all ? count : fill(s.level, { n: index + 1 })}`} onPress={() => go(all ? { name: 'levels' } : { name: 'level', index })}>
            <View style={[spot(plan.k, u), { justifyContent: 'space-between' }]} pointerEvents="box-none">
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
                <MiniBoard g={board} u={bu} well={deep(blue, 0.24)} ink={t.onPaper} stone={mix(blue, t.onPaper, 0.4)} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }} pointerEvents="box-none">
                <View pointerEvents="none">
                  <Words big title={s.classic} u={u} />
                </View>
                <Pressable
                  onPress={() => {
                    answer();
                    go({ name: 'levels' });
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.levels}. ${count}`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: Math.max(34, Math.min(44, u * 0.42)), paddingHorizontal: 12, borderRadius: 14, backgroundColor: deep(blue, pressed ? 0.36 : 0.24) })}
                >
                  <Icon name="grid" size={16} color={t.onPaper} />
                  <Txt kind="button" color={t.onPaper} maxFontSizeMultiplier={1.1} style={{ fontSize: 14, lineHeight: 18, fontVariant: ['tabular-nums'] }}>
                    {solved.length}/{LEVELS.length}
                  </Txt>
                </Pressable>
              </View>
              <View style={{ marginTop: u * 0.08 }} pointerEvents="none">
                <Knob icon={all ? 'grid' : 'play'} color={blue} u={u} label={all ? s.levels : fill(s.level, { n: index + 1 })} />
              </View>
            </View>
          </Tile>
          <Tile intro={intro} from={{ i: 1, x: 0.6 }} cells={plan.cells.E} u={u} color={coral} label={`${s.endless}. ${endless}`} onPress={() => go({ name: 'endless' })}>
            <View style={[spot(plan.arm, u, 0.12), { alignItems: 'center', justifyContent: 'space-evenly' }]} pointerEvents="none">
              {Array.from({ length: arm }, (_, i) => (
                <View key={i} style={{ opacity: wide ? 0.4 - (0.24 * i) / arm : 0.12 + (0.33 * i) / Math.max(1, arm - 1), transform: [{ rotate: `${(i % 2) * 90}deg` }] }}>
                  <Glyph shape={FALL[i % FALL.length]!} size={u * 0.5} look="paper" ink={t.onPaper} />
                </View>
              ))}
            </View>
            <View style={[spot(plan.e, u), { justifyContent: wide ? 'space-between' : plan.e.h > 1 ? 'flex-end' : 'center' }]} pointerEvents="none">
              {wide && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  {FALL.map((k, i) => (
                    <View key={k} style={{ opacity: 0.45 - i * 0.07 }}>
                      <Glyph shape={k} size={u * 0.56} look="paper" ink={t.onPaper} />
                    </View>
                  ))}
                </View>
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Words title={s.endless} note={endless} u={u} />
                <Knob icon="play" color={coral} u={u} />
              </View>
            </View>
          </Tile>
          <Tile intro={intro} from={{ i: 2, y: 0.6 }} cells={plan.cells.D} u={u} color={purple} label={`${s.daily}. ${daily}`} onPress={() => go({ name: today ? 'days' : 'daily' })}>
            <View style={[spot(plan.d, u), { justifyContent: strip ? 'space-between' : 'center' }]} pointerEvents="none">
              <Words title={s.daily} note={daily} u={u} />
              {strip && (
                <Svg width={wu * 7} height={wu}>
                  <Path d={week.map((d, i) => (played.has(d) ? '' : outline([[i, 0]], wu, wu * 0.08, wu * 0.24, 0))).join('') || 'M0 0'} fill={deep(purple, 0.24)} />
                  {!today && <Path d={outline([[week.indexOf(day), 0]], wu, wu * 0.15, wu * 0.18, 0)} fill="none" stroke={t.onPaper} strokeWidth={wu * 0.1} />}
                  <Path d={outline(week.flatMap((d, i): Cell[] => (played.has(d) ? [[i, 0]] : [])), wu, wu * 0.08, wu * 0.24, wu * 0.1) || 'M0 0'} fill={t.onPaper} />
                </Svg>
              )}
            </View>
            <View style={[spot(plan.foot, u, 0), { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
              <Knob icon={today ? 'calendar' : 'play'} color={purple} u={u} />
            </View>
          </Tile>
          <Tile intro={intro} from={{ i: 3, y: 0.6 }} cells={plan.cells.T} u={u} color={green} label={`${s.shapes}. ${fill(s.found, { n: got.length, total: ALBUM_TOTAL })}`} onPress={() => go({ name: 'album' })}>
            <View style={[spot(plan.t, u, 0.1), { paddingHorizontal: u * 0.1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]} pointerEvents="none">
              <Words title={s.shapes} note={fill(s.found, { n: got.length, total: ALBUM_TOTAL })} u={u} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: u * 0.12 }}>
                {mine.map((k) => (
                  <Glyph key={k} shape={k} size={u * 0.44} look="paper" ink={t.onPaper} />
                ))}
                <Knob icon="next" color={green} u={u} />
              </View>
            </View>
          </Tile>
        </View>
      </View>
      <Offer />
    </View>
  );
}
