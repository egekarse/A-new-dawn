import type { ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LEVELS, nextLevel } from '../data/levels';
import { ALBUM_TOTAL, DAILY_PIECES, FAMILIES } from '../engine/game';
import { dayKey, streakOf } from '../days';
import { fill, num, useLang, useStrings } from '../i18n';
import { useStore } from '../store';
import { Blob, bounds, PAD } from '../ui/Blob';
import { AskReminders } from '../ui/AskReminders';
import { IconBtn } from '../ui/controls';
import { useLanding } from '../ui/intro';
import { Logo, LOGO_H, LOGO_W } from '../ui/Logo';
import { Offer } from '../ui/Offer';
import { Txt } from '../ui/text';
import { useTheme } from '../ui/theme';
import type { Go } from './nav';

type Cell = readonly [number, number];
// The menu is four pieces that fit together, 4 columns by 4 rows.
const LEVELS_AT: Cell[] = [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]];
const ENDLESS_AT: Cell[] = [[3, 0], [3, 1], [3, 2], [2, 2]];
const DAILY_AT: Cell[] = [[0, 2], [1, 2], [0, 3]];
const SHAPES_AT: Cell[] = [[1, 3], [2, 3], [3, 3]];

function Tile({ cells, u, color, label, note, text, big, intro, from, onPress }: { cells: Cell[]; u: number; color: string; label: string; note: string; text: Cell; big?: boolean; intro: boolean; /** Order and side for the first start. */ from: { i: number; x?: number; y?: number }; onPress: () => void }) {
  const t = useTheme();
  const b = bounds(cells);
  const down = useSharedValue(0);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * 0.03 }] }));
  const land = useLanding(intro, 620 + from.i * 80, { x: (from.x ?? 0) * u, y: (from.y ?? 0) * u });
  const press = {
    onPress,
    onPressIn: () => (down.value = withTiming(1, { duration: 80 })),
    onPressOut: () => (down.value = withTiming(0, { duration: 160 })),
  };
  return (
    <Animated.View style={[{ position: 'absolute', left: b.x * u, top: b.y * u, width: b.w * u, height: b.h * u }, land]} pointerEvents="box-none">
    <Animated.View style={move} pointerEvents="box-none">
      <View style={{ position: 'absolute', left: -PAD * u, top: -PAD * u }} pointerEvents="none">
        <Blob cells={cells} u={u} color={color} />
      </View>
      {/* One touch area per square, so the shape itself is the button. */}
      {cells.map(([x, y], i) => (
        <Pressable
          key={i}
          {...press}
          accessible={i === 0}
          accessibilityRole="button"
          accessibilityLabel={i === 0 ? `${label}. ${note}` : undefined}
          aria-hidden={i > 0}
          tabIndex={i === 0 ? 0 : -1}
          style={{ position: 'absolute', left: (x - b.x) * u, top: (y - b.y) * u, width: u, height: u }}
        />
      ))}
      <View pointerEvents="none" style={{ position: 'absolute', left: (text[0] - b.x) * u + u * 0.2, top: (text[1] - b.y) * u, height: big ? 2 * u : u, justifyContent: big ? 'flex-end' : 'center', paddingBottom: big ? u * 0.16 : 0 }}>
        <Txt kind="title" color={t.onPaper} numberOfLines={1} style={{ fontSize: big ? Math.min(40, u * 0.42) : Math.min(26, u * 0.27), lineHeight: big ? Math.min(52, u * 0.55) : Math.min(34, u * 0.36) }}>
          {label}
        </Txt>
        <Txt kind="small" color={t.onPaper} numberOfLines={1} style={{ fontSize: Math.min(15, Math.max(12, u * 0.155)), opacity: 0.92 }}>
          {note}
        </Txt>
      </View>
    </Animated.View>
    </Animated.View>
  );
}

export function HomeScreen({ go, intro }: { go: Go; intro: boolean }) {
  const s = useStrings();
  const t = useTheme();
  const lang = useLang();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const solved = useStore((d) => d.solved);
  const best = useStore((d) => d.best);
  const album = useStore((d) => d.album);
  const results = useStore((d) => d.results);
  const line = useLanding(intro, 760, { y: 10 });
  const W = width - inset.left - inset.right;
  const H = height - inset.top - inset.bottom;
  const wide = W > H * 0.82;
  const gap = Math.max(16, Math.min(28, W * 0.045));
  const u = wide ? Math.min((H - 40) / 4, (W - gap * 3) / 2 / 4, 130) : Math.min((W - gap * 2) / 4, (H - 90) / 6.6, 130);
  const lu = wide ? Math.min((W - gap * 3 - u * 4) / LOGO_W, H / 7, 60) : Math.min((u * 4) / LOGO_W, (H - 4 * u - 120) / LOGO_H, 60);
  const today = results.find((r) => r.day === dayKey());
  const streak = streakOf(results);
  const found = FAMILIES.flat().filter((k) => album[k]).length;
  const daily = today ? (streak > 1 ? fill(s.streak, { n: streak }) : fill(s.dailyDone, { n: num(today.score, lang) })) : fill(s.dailyNew, { n: DAILY_PIECES });

  const settings: ReactNode = (
    <View style={{ position: 'absolute', top: inset.top + 10, right: inset.right + gap, zIndex: 5, flexDirection: 'row', gap: 8 }}>
      <IconBtn name="shop" label={s.shop} onPress={() => go({ name: 'shop' })} />
      <IconBtn name="settings" label={s.settings} onPress={() => go({ name: 'settings' })} />
    </View>
  );
  const first = solved.length === 0;
  return (
    <View style={{ flex: 1 }}>
      {settings}
      <View
        style={{
          flex: 1,
          paddingTop: inset.top + (wide ? 0 : 56),
          paddingBottom: inset.bottom + 14,
          paddingLeft: inset.left,
          paddingRight: inset.right,
          flexDirection: wide ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: wide ? 'space-evenly' : 'space-between',
        }}
      >
        <View style={{ flex: wide ? undefined : 1, justifyContent: 'center', gap: lu * 0.55 }}>
          <Logo u={lu} intro={intro} />
          <Animated.View style={line}>
            <Txt kind="title" style={{ fontSize: Math.max(18, lu * 0.72), lineHeight: Math.max(26, lu) }}>
              {s.tagline}
            </Txt>
          </Animated.View>
        </View>
        <View style={{ width: 4 * u, height: 4 * u }}>
          <Tile big intro={intro} from={{ i: 0, x: -0.6 }} cells={LEVELS_AT} u={u} color={t.paper[3]!} label={first ? s.play : s.levels} note={fill(s.solvedOf, { n: solved.length, total: LEVELS.length })} text={[0, 0]} onPress={() => go(first ? { name: 'level', index: nextLevel(new Set()) } : { name: 'levels' })} />
          <Tile intro={intro} from={{ i: 1, x: 0.6 }} cells={ENDLESS_AT} u={u} color={t.paper[1]!} label={s.endless} note={best ? fill(s.best, { n: num(best, lang) }) : s.bestNone} text={[2, 2]} onPress={() => go({ name: 'endless' })} />
          <Tile intro={intro} from={{ i: 2, y: 0.6 }} cells={DAILY_AT} u={u} color={t.paper[5]!} label={s.daily} note={daily} text={[0, 2]} onPress={() => go({ name: today ? 'days' : 'daily' })} />
          <Tile intro={intro} from={{ i: 3, y: 0.6 }} cells={SHAPES_AT} u={u} color={t.paper[4]!} label={s.shapes} note={fill(s.found, { n: found, total: ALBUM_TOTAL })} text={[1, 3]} onPress={() => go({ name: 'album' })} />
        </View>
      </View>
      <Offer />
      <AskReminders />
    </View>
  );
}
