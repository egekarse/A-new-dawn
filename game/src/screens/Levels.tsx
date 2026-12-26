import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { CHAPTERS, isOpen, nextLevel, PER_CHAPTER } from '../data/levels';
import { useDemo } from '../demo';
import { fill, useStrings } from '../i18n';
import { pressed as answer } from '../feel';
import { useStore } from '../store';
import { Icon } from '../ui/Icon';
import { FREE_LEVELS } from '../shop/rules';
import { Lives } from '../ui/Goods';
import { outline } from '../ui/outline';
import { Txt } from '../ui/text';
import { CHAPTER_PAPER, edgeOf, useTheme } from '../ui/theme';
import type { Go } from './nav';
import { Page } from './Page';

const COLS = 5;
const ROWS = PER_CHAPTER / COLS;

/** Fifteen squares. Solved ones turn into paper and fuse with solved neighbours. */
const Chapter = memo(function Chapter({ ch, u, solved, stars, next, go }: { ch: number; u: number; solved: ReadonlySet<number>; stars: ReadonlySet<number>; next: number; go: Go }) {
  const t = useTheme();
  const s = useStrings();
  const color = t.paper[CHAPTER_PAPER[ch]!]!;
  const all = Array.from({ length: PER_CHAPTER }, (_, i) => ch * PER_CHAPTER + i);
  const at = (i: number) => [i % COLS, Math.floor((i % PER_CHAPTER) / COLS)] as const;
  const done = all.filter((i) => solved.has(i));
  const gold = done.filter((i) => stars.has(i)).length;
  const wells = all.filter((i) => !solved.has(i)).map((i) => outline([at(i % PER_CHAPTER)], u, u * 0.05, u * 0.24, 0)).join('');
  const paper = outline(done.map((i) => at(i % PER_CHAPTER)), u, u * 0.05, u * 0.24, u * 0.13);
  const demo = useDemo();
  const start = demo || isOpen(all[0]!, solved);
  return (
    <View style={{ marginBottom: 30 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <Txt kind="title" color={start ? t.ink : t.soft} style={{ fontSize: 22, lineHeight: 30 }}>
          {s.chapters[ch]}
        </Txt>
        <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          {gold > 0 && (
            <>
              <Icon name="star" size={13} color={gold === PER_CHAPTER ? t.paper[0]! : t.soft} solid />
              <Txt kind="small" style={{ marginRight: 7, fontVariant: ['tabular-nums'] }}>
                {gold}
              </Txt>
            </>
          )}
          <Txt kind="small" style={{ fontVariant: ['tabular-nums'] }}>
            {done.length}/{PER_CHAPTER}
          </Txt>
        </View>
      </View>
      <Txt kind="small" style={{ marginBottom: 8 }}>
        {s.chapterNotes[ch]}
      </Txt>
      <View style={{ width: COLS * u, height: ROWS * u }}>
        <Svg width={COLS * u} height={ROWS * u + 6} style={StyleSheet.absoluteFill}>
          <Path d={wells} fill={t.well} />
          {paper !== '' && <Path d={paper} fill={edgeOf(color)} transform={`translate(0 ${u * 0.06})`} />}
          {paper !== '' && <Path d={paper} fill={color} />}
        </Svg>
        {all.map((i) => {
          const [x, y] = at(i % PER_CHAPTER);
          const open = demo || isOpen(i, solved);
          const has = solved.has(i);
          return (
            <Pressable
              key={i}
              disabled={!open}
              onPress={() => {
                answer();
                go({ name: 'level', index: i });
              }}
              accessibilityRole="button"
              accessibilityLabel={`${fill(s.level, { n: i + 1 })}${stars.has(i) ? `, ${s.starred}` : ''}`}
              accessibilityState={{ disabled: !open, checked: has }}
              accessibilityHint={open ? undefined : s.locked}
              style={({ pressed }) => ({ position: 'absolute', left: x * u, top: y * u, width: u, height: u, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
            >
              {i === next && <View style={{ position: 'absolute', left: u * 0.05, top: u * 0.05, right: u * 0.05, bottom: u * 0.05, borderRadius: u * 0.24, borderWidth: 3, borderColor: color }} />}
              {open ? (
                <Txt kind="button" color={has ? t.onPaper : t.ink}>
                  {i + 1}
                </Txt>
              ) : (
                <Icon name="lock" size={16} color={t.soft} />
              )}
              {has && stars.has(i) && (
                <View style={{ position: 'absolute', bottom: u * 0.09 }}>
                  <Icon name="star" size={Math.max(11, u * 0.18)} color={t.onPaper} solid />
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

export function LevelsScreen({ go }: { go: Go }) {
  const s = useStrings();
  const { width } = useWindowDimensions();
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
  return (
    <Page title={s.levels} go={go} right={next >= FREE_LEVELS && <Lives onPress={() => go({ name: 'shop', back: { name: 'levels' } })} />} max={two ? COLS * u * 2 + 48 : COLS * u} offset={(two ? Math.floor(ch / 2) : ch) * (ROWS * u + 88)}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 48 }}>
        {chapters.map((c) => (
          <Chapter key={c} ch={c} u={u} solved={solved} stars={stars} next={next} go={go} />
        ))}
      </View>
    </Page>
  );
}

