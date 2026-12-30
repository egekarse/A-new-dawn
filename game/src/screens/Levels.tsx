import { memo, useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { chapterOf, CHAPTERS, isOpen, LEVELS, nextLevel, PER_CHAPTER } from '../data/levels';
import { useDemo } from '../demo';
import { levelGame } from '../engine/game';
import { fill, useStrings } from '../i18n';
import { pressed as answer, refused } from '../feel';
import { useStore } from '../store';
import { Icon, LOCK, PLAY } from '../ui/Icon';
import { FREE_LEVELS } from '../shop/rules';
import { Lives } from '../ui/Goods';
import { MiniBoard } from '../ui/MiniBoard';
import { Slab } from '../ui/controls';
import { Txt } from '../ui/text';
import { edgeOf, mix, useTheme } from '../ui/theme';
import type { Go } from './nav';
import { Page } from './Page';

const COLS = 5;
const ROWS = PER_CHAPTER / COLS;

/** Places a sign of 64 in the middle of (x, y), `size` large. */
const at64 = (x: number, y: number, size: number) => `translate(${x - size / 2} ${y - size / 2}) scale(${size / 64})`;
const STAR = 'M32 7.5L39.4 23.2L56.6 25.4L44 37.3L47.2 54.3L32 46L16.8 54.3L20 37.3L7.4 25.4L24.6 23.2Z';

/** Fifteen tiles: solved ones are green, the next one is blue, the rest is still locked. A star: solved in one go. */
const Chapter = memo(function Chapter({ ch, u, near, solved, stars, next, go }: { ch: number; u: number; /** Whether it is in sight, or nearly. Else only its name is there. */ near: boolean; solved: ReadonlySet<number>; stars: ReadonlySet<number>; next: number; go: Go }) {
  const t = useTheme();
  const s = useStrings();
  const all = Array.from({ length: PER_CHAPTER }, (_, i) => ch * PER_CHAPTER + i);
  const at = (i: number) => [i % COLS, Math.floor((i % PER_CHAPTER) / COLS)] as const;
  const done = all.filter((i) => solved.has(i));
  const gold = done.filter((i) => stars.has(i)).length;
  const demo = useDemo();
  const open = (i: number) => demo || isOpen(i, solved);
  const g = u * 0.07;
  const h = u - 2 * g - 2;
  const draw = (list: number[]) => list.map((i) => at(i)).map(([x, y]) => `M${x * u + g + u * 0.18} ${y * u + g}h${h + 2 - u * 0.36}a${u * 0.18} ${u * 0.18} 0 0 1 ${u * 0.18} ${u * 0.18}v${h - u * 0.36}a${u * 0.18} ${u * 0.18} 0 0 1 ${-u * 0.18} ${u * 0.18}h${-(h + 2 - u * 0.36)}a${u * 0.18} ${u * 0.18} 0 0 1 ${-u * 0.18} ${-u * 0.18}v${-(h - u * 0.36)}a${u * 0.18} ${u * 0.18} 0 0 1 ${u * 0.18} ${-u * 0.18}z`).join('') || 'M0 0';
  const rest = draw(all.filter((i) => !solved.has(i) && i !== next));
  const green = draw(done.filter((i) => i !== next));
  const now = all.includes(next) ? draw([next]) : null;
  const sign = Math.max(15, u * 0.24);
  return (
    // As wide as its levels: a long line of text wraps instead of pushing the page wider.
    <View style={{ width: COLS * u - 2 * g, marginBottom: 26 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Txt kind="title" color={open(all[0]!) ? t.ink : t.soft} style={{ fontSize: 22, lineHeight: 30 }}>
          {s.chapters[ch]}
        </Txt>
        <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          {gold > 0 && (
            <>
              <Icon name="star" size={14} color={t.paper[0]!} />
              <Txt kind="small" style={{ marginRight: 7 }}>
                {gold}
              </Txt>
            </>
          )}
          <Txt kind="small">
            {done.length} / {PER_CHAPTER}
          </Txt>
        </View>
      </View>
      <Txt kind="small" style={{ marginBottom: 8 }}>
        {s.chapterNotes[ch]}
      </Txt>
      <View style={{ width: COLS * u, height: ROWS * u, marginHorizontal: -g }}>
        {near && <Svg width={COLS * u} height={ROWS * u + 4} style={StyleSheet.absoluteFill}>
          <Path d={rest} fill={t.under} transform="translate(0 2)" />
          <Path d={rest} fill={t.surface} />
          <Path d={green} fill={t.done[1]} transform="translate(0 2)" />
          <Path d={green} fill={t.done[0]} />
          {now && <Path d={now} fill={edgeOf(t.card[3]!)} transform="translate(0 2.5)" />}
          {now && <Path d={now} fill={t.card[3]} />}
          {all.map((i) => {
            const [x, y] = at(i);
            const [cx, cy] = [(x + 0.5) * u, (y + 0.69) * u];
            if (i === next && !solved.has(i)) return <Path key={i} d={PLAY} fill={t.onPaper} transform={at64(cx + 1, cy, sign * 0.8)} />;
            if (solved.has(i)) return stars.has(i) ? <Path key={i} d={STAR} fill={i === next ? t.onPaper : t.done[2]} stroke={i === next ? t.onPaper : t.done[2]} strokeWidth={5} strokeLinejoin="round" transform={at64(cx, cy, sign)} /> : <Path key={i} d="M14 33L27 46L53 18" fill="none" stroke={i === next ? t.onPaper : t.done[2]} strokeWidth={10.5} strokeLinecap="round" strokeLinejoin="round" transform={at64(cx, cy, sign)} />;
            return open(i) ? null : <Path key={i} d={LOCK} fill={t.soft} fillRule="evenodd" opacity={0.75} transform={at64(cx, cy, sign * 0.85)} />;
          })}
        </Svg>}
        {near && all.map((i) => {
          const [x, y] = at(i);
          const free = open(i);
          return (
            <Pressable
              key={i}
              onPress={() => {
                if (!free) return refused();
                answer();
                go({ name: 'level', index: i });
              }}
              accessibilityRole="button"
              accessibilityLabel={`${fill(s.level, { n: i + 1 })}${stars.has(i) ? `, ${s.starred}` : ''}`}
              aria-disabled={!free}
              accessibilityState={{ checked: solved.has(i) }}
              accessibilityHint={free ? undefined : s.locked}
              style={({ pressed }) => ({ position: 'absolute', left: x * u, top: y * u, width: u, height: u, alignItems: 'center', paddingTop: free && !solved.has(i) && i !== next ? u * 0.32 : u * 0.17, opacity: pressed ? 0.6 : 1 })}
            >
              <Txt kind="button" color={i === next ? t.onPaper : solved.has(i) ? t.done[2] : free ? t.ink : t.soft} maxFontSizeMultiplier={1.1} style={{ fontSize: Math.min(22, u * 0.27), lineHeight: Math.min(29, u * 0.36) }}>
                {i + 1}
              </Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

/** The level that is next, large, with its board as it stands. */
function Next({ index, go }: { index: number; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const attempt = useStore((d) => d.open[index]);
  const g = useMemo(() => attempt?.game ?? levelGame(LEVELS[index]!), [attempt, index]);
  const blue = t.card[3]!;
  return (
    <Slab face={blue} style={{ flexDirection: 'row', alignItems: 'center', gap: 20, padding: 16 }}>
      <MiniBoard g={g} u={Math.min(130 / g.w, 130 / g.h)} well="#2D41B0" ink={t.onPaper} stone={mix(blue, t.onPaper, 0.4)} />
      <View style={{ flex: 1, gap: 12 }}>
        <View>
          <Txt kind="title" color={t.onPaper} numberOfLines={1}>
            {fill(s.level, { n: index + 1 })}
          </Txt>
          <Txt kind="small" color={t.onPaper} numberOfLines={1} style={{ fontSize: 16, lineHeight: 21 }}>
            {s.chapters[chapterOf(index)]}
          </Txt>
        </View>
        <Pressable
          onPress={() => {
            answer();
            go({ name: 'level', index });
          }}
          accessibilityRole="button"
          accessibilityLabel={`${s.play}, ${fill(s.level, { n: index + 1 })}`}
          style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
        >
          <Slab face={t.onPaper} edge="#2539A1" r={14} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
            <Icon name="play" size={19} color={t.print} />
            <Txt kind="button" color={t.print} style={{ fontSize: 19, lineHeight: 25 }}>
              {s.play}
            </Txt>
          </Slab>
        </Pressable>
      </View>
    </Slab>
  );
}

export function LevelsScreen({ go }: { go: Go }) {
  const s = useStrings();
  const { width, height } = useWindowDimensions();
  const i = useSafeAreaInsets();
  const list = useStore((d) => d.solved);
  const solved = useMemo(() => new Set(list), [list]);
  const seals = useStore((d) => d.stars);
  const stars = useMemo(() => new Set(seals), [seals]);
  const next = nextLevel(solved);
  const room = width - i.left - i.right - 32;
  const two = room >= 640;
  const u = Math.floor(Math.min(two ? (Math.min(room, 860) - 48) / 2 : room, 440) / COLS);
  const chapters = Array.from({ length: CHAPTERS }, (_, c) => c);
  const ch = Math.floor(next / PER_CHAPTER);
  const per = two ? 2 : 1;
  /** How high a chapter is, with the space below it. */
  const tall = ROWS * u + 83;
  /** The rows of chapters whose levels are built. All of them at once make a cheap phone stand still for a second, so the others wait until they come near. */
  const near = useCallback((y: number, spare: number) => [Math.floor(y / tall) - spare, Math.ceil((y + height) / tall) + spare] as const, [tall, height]);
  /** Where the page begins. In a browser it always begins at the top. */
  const start = Math.floor(ch / per) * tall;
  const [built, setBuilt] = useState(() => near(Platform.OS === 'web' ? 0 : start, 0));
  const reach = useCallback(
    (y: number) => {
      const [a, b] = near(y, 1);
      setBuilt((o) => (a >= o[0] && b <= o[1] ? o : [Math.min(a, o[0]), Math.max(b, o[1])]));
    },
    [near],
  );
  return (
    <Page title={s.levels} go={go} right={next >= FREE_LEVELS && <Lives onPress={() => go({ name: 'shop', back: { name: 'levels' } })} />} max={two ? COLS * u * 2 + 48 : COLS * u} top={height >= 640 && !solved.has(next) && <Next index={next} go={go} />} offset={start} onScroll={reach}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 48 }}>
        {chapters.map((c) => {
          const row = Math.floor(c / per);
          return <Chapter key={c} ch={c} u={u} near={row >= built[0] && row < built[1]} solved={solved} stars={stars} next={next} go={go} />;
        })}
      </View>
    </Page>
  );
}

