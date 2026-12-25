import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { chapterOf, LEVELS, PER_CHAPTER } from '../data/levels';
import { levelGame } from '../engine/game';
import { hintFor, type Step } from '../engine/hint';
import { fill, useStrings } from '../i18n';
import { getData, update, useStore } from '../store';
import { Btn, IconBtn, Sheet } from '../ui/controls';
import { Glyph } from '../ui/Glyph';
import type { Rect } from '../ui/layout';
import { useCalm } from '../ui/motion';
import { Strip } from '../ui/Strip';
import { Txt } from '../ui/text';
import { CHAPTER_PAPER, T, useTheme } from '../ui/theme';
import { useGame } from '../useGame';
import type { Go } from './nav';
import { Scissors, Table, useFrame } from './Table';

/** Takes the place of the empty tray: how far the chapter is, and the way on. The board above stays in view. */
function Won({ index, rect, isNew, go }: { index: number; rect: Rect; isNew: boolean; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const calm = useCalm();
  const solved = useStore((d) => d.solved);
  const last = index === LEVELS.length - 1;
  const v = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(1, { duration: T });
  }, [v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 24 }] }));
  const width = Math.min(rect.w, 420);
  const ch = chapterOf(index);
  const done = Array.from({ length: PER_CHAPTER }, (_, i) => solved.includes(ch * PER_CHAPTER + i));
  return (
    <Animated.View style={[{ position: 'absolute', left: rect.x + (rect.w - width) / 2, top: rect.y, width, height: rect.h, justifyContent: 'center', gap: 16 }, style]}>
      <Strip done={done} joins={isNew ? index % PER_CHAPTER : null} color={t.paper[CHAPTER_PAPER[ch]!]!} width={width} label={`${s.chapters[ch]}, ${fill(s.solvedOf, { n: done.filter(Boolean).length, total: PER_CHAPTER })}`} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn label={s.menu} icon="grid" iconOnly quiet onPress={() => go({ name: 'levels' })} />
        {last ? (
          <Btn label={s.endless} color={t.paper[1]} style={{ flex: 1 }} onPress={() => go({ name: 'endless' })} />
        ) : (
          <Btn label={s.next} color={t.paper[4]} style={{ flex: 1 }} onPress={() => go({ name: 'level', index: index + 1 })} />
        )}
      </View>
    </Animated.View>
  );
}

export function LevelScreen({ index, go }: { index: number; go: Go }) {
  const s = useStrings();
  const level = LEVELS[index]!;
  const start = useMemo(() => levelGame(level), [level]);
  const c = useGame({ start, undoDepth: 50, label: useCallback(() => '', []) });
  const layout = useFrame(c.game, 92);
  const last = index === LEVELS.length - 1;
  const [hint, setHint] = useState<Step | null>(null);
  const won = c.state === 'won';
  const ch = chapterOf(index);
  /** Whether this level was already solved when it was opened. */
  const [before] = useState(() => getData().solved.includes(index));
  const solved = useStore((d) => d.solved);
  const whole = !before && Array.from({ length: PER_CHAPTER }, (_, i) => ch * PER_CHAPTER + i).every((i) => solved.includes(i));
  const pairs = useMemo(() => (won ? c.game.used.slice(level.u?.length ?? 0) : undefined), [won, c.game.used, level]);
  const cheer = last ? s.wonLast : whole ? fill(s.chapterDone, { name: s.chapters[ch]! }) : s.won[index % s.won.length]!;

  useEffect(() => {
    if (won) update((d) => (d.solved.includes(index) ? {} : { solved: [...d.solved, index] }));
  }, [won, index]);

  const boardKey = c.game.cells.join();
  useEffect(() => setHint(null), [boardKey]);

  const askHint = () => {
    const h = hintFor(level, c.game, c.past);
    if (!h) return;
    if (h.undo) c.undo(h.undo);
    // The board effect above clears hints, so show this one after it.
    setTimeout(() => {
      setHint(h.step);
      if (h.step.kind === 'x') c.setCutting(true);
    }, 30);
  };

  const demo = index === 0 && c.past.length === 0 ? hintFor(level, start, [])!.step : null;
  const tip = s.tips[String(index + 1)] ?? (index % 15 === 0 ? s.chapterNotes[ch] : undefined);
  const note = c.hover?.tooLate ? s.already : c.cutting && !tip ? s.snipHere : tip;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ position: 'absolute', left: layout.head.x, top: layout.head.y, width: layout.head.w, flexDirection: 'row', gap: 8 }}>
        <IconBtn name="back" label={s.back} onPress={() => go({ name: 'levels' })} />
        <View style={{ flex: 1 }} />
        <IconBtn name="restart" label={s.restart} disabled={!c.past.length} onPress={() => c.restart(start)} />
        <IconBtn name="undo" label={s.undo} disabled={!c.past.length || won} onPress={() => c.undo()} />
        <IconBtn name="hint" label={s.hint} disabled={won} onPress={askHint} />
        {!!level.s && <Scissors c={c} />}
      </View>
      <View style={{ position: 'absolute', left: layout.info.x, top: layout.info.y, width: layout.info.w, height: layout.info.h }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <Txt kind="title">{won && c.settled ? cheer : fill(s.level, { n: index + 1 })}</Txt>
          <Txt kind="small" numberOfLines={1} style={{ flex: 1 }}>
            {won && c.settled ? (whole || last ? '' : fill(s.level, { n: index + 1 })) : s.chapters[ch]}
          </Txt>
        </View>
        {won ? (
          last && c.settled ? <Txt style={{ marginTop: 2 }}>{s.wonLastBody}</Txt> : null
        ) : level.u?.length && !tip && !c.hover?.tooLate ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
            <Txt kind="small">{s.usedHere}</Txt>
            {level.u.map((k) => (
              <Glyph key={k} shape={k} size={40} cell={11} look="used" />
            ))}
          </View>
        ) : note ? (
          <Txt style={{ marginTop: 2 }} numberOfLines={2}>
            {note}
          </Txt>
        ) : null}
      </View>
      <Table c={c} layout={layout} hint={hint} demo={demo} finished={pairs} />
      {won && c.settled && <Won index={index} rect={layout.tray} isNew={!before} go={go} />}
      {c.state === 'over' && c.settled && (
        <Sheet dim={false}>
          <Txt kind="title" center>
            {c.game.tray.some(Boolean) ? s.lost : s.lostLevel}
          </Txt>
          <Txt center>{s.lostBody}</Txt>
          <Btn label={s.undo} icon="undo" onPress={() => c.undo()} />
          <Btn label={s.restart} quiet icon="restart" onPress={() => c.restart(start)} />
        </Sheet>
      )}
    </View>
  );
}
