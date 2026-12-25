import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { blobsOf, fitsAnywhere, levelGame, newGame, points, STONE, type Game, type Pair } from '../engine/game';
import { hintFor, type Step } from '../engine/hint';
import { hashSeed } from '../engine/rng';
import { shapeKey } from '../engine/shape';
import { chapterOf, LEVELS, PER_CHAPTER } from '../data/levels';
import { fill, num, useLang, useStrings } from '../i18n';
import { pairPicture } from '../share';
import { getData, streakOf, update, useStore } from '../store';
import { Board } from '../ui/Board';
import { ChapterStrip } from '../ui/ChapterStrip';
import { Btn, IconBtn, Sheet } from '../ui/controls';
import { Glyph } from '../ui/Glyph';
import { gameLayout, type Rect } from '../ui/layout';
import { StonePips } from '../ui/StonePips';
import { ShapeStrip } from '../ui/ShapeStrip';
import { Txt } from '../ui/text';
import { T, useTheme } from '../ui/theme';
import { useCalm, useTaps } from '../ui/motion';
import { Demo, newMotion, PieceFace, TrayPiece, type Motion } from '../ui/Tray';
import { openDay, useGame } from '../useGame';
import type { Go } from './nav';

const newSeed = () => (Date.now() ^ (Math.random() * 2 ** 31)) | 0;

function useFrame(g: Pick<Game, 'w' | 'h' | 'tray'>, info: number, infoMax = info) {
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  return useMemo(() => gameLayout(width, height, inset, g.w, g.h, g.tray.length, info, infoMax), [width, height, inset, g.w, g.h, g.tray.length, info, infoMax]);
}

type Controller = ReturnType<typeof useGame>;

/** Board and tray, the same for every mode. */
function Table({ c, layout, hint, demo, finished }: { c: Controller; layout: ReturnType<typeof useFrame>; hint?: Step | null; demo?: Step | null; finished?: readonly string[] }) {
  const numbers = useStore((d) => d.settings.numbers);
  const { board, u, slots } = layout;
  const taps = useTaps();
  const s = useStrings();
  const said = useRef(c.game.log.length);
  useEffect(() => {
    const { log } = c.game;
    if (log.length > said.current) AccessibilityInfo.announceForAccessibility(fill(s.paired, { n: log.at(-1)! }));
    said.current = log.length;
  }, [c.game, s]);
  const g = c.game;
  const kinds = hint && hint.kind !== 'x' ? g.tray.findIndex((p) => p?.kind === hint.kind) : -1;
  // One set of values for each piece in the tray. A piece that comes back with undo starts afresh.
  const motions = useRef(new Map<number, Motion>());
  const next = new Map<number, Motion>();
  for (const p of g.tray) if (p) next.set(p.id, motions.current.get(p.id) ?? newMotion());
  motions.current = next;
  const demoSlot = demo ? g.tray.findIndex((p) => p?.kind === demo.kind) : -1;
  return (
    <>
      <View style={{ position: 'absolute', left: board.x, top: board.y }}>
        <Board g={g} u={u} hover={c.hover} hint={hint?.cells ?? null} cutting={c.cutting} numbers={numbers} fx={c.fx} finished={finished} onCut={c.onCut} onCell={taps ? c.onCell : undefined} />
      </View>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {demo && demoSlot >= 0 && !c.hover && (
          <Demo
            piece={g.tray[demoSlot]!}
            rect={slots[demoSlot]!}
            layout={layout}
            to={{ x: Math.min(...demo.cells.map((q) => q % g.w)), y: Math.min(...demo.cells.map((q) => Math.floor(q / g.w))) }}
          />
        )}
        {g.tray.map((p, i) => p && <PieceFace key={p.id} piece={p} rect={slots[i]!} u={u} fits={fitsAnywhere(g, p)} ring={i === kinds || i === c.picked} motion={next.get(p.id)!} />)}
      </View>
      {g.tray.map(
        (p, i) =>
          p && (
            <TrayPiece
              key={p.id}
              piece={p}
              slot={i}
              rect={slots[i]!}
              layout={layout}
              fits={fitsAnywhere(g, p)}
              motion={next.get(p.id)!}
              onGrab={c.onGrab}
              onHover={c.onHover}
              onDrop={c.onDrop}
              onLand={c.onLand}
              onTurn={c.onTurn}
              picked={i === c.picked}
              onPick={taps ? c.onPick : undefined}
            />
          ),
      )}
    </>
  );
}

function Scissors({ c }: { c: Controller }) {
  const s = useStrings();
  return <IconBtn name="scissors" label={s.scissors} badge={c.game.snips} active={c.cutting} disabled={c.game.snips === 0 || c.state === 'won' || c.state === 'over'} onPress={() => c.setCutting(!c.cutting)} />;
}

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
  return (
    <Animated.View style={[{ position: 'absolute', left: rect.x + (rect.w - width) / 2, top: rect.y, width, height: rect.h, justifyContent: 'center', gap: 16 }, style]}>
      <ChapterStrip index={index} solved={solved} width={width} isNew={isNew} />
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
  const t = useTheme();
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

/** Some frames refuse the clipboard API but still allow the old way. */
async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    document.body.appendChild(box);
    box.select();
    const ok = document.execCommand('copy');
    box.remove();
    if (!ok) throw new Error('copy refused');
  }
}

function useShare() {
  const s = useStrings();
  const lang = useLang();
  const [copied, setCopied] = useState(false);
  const share = async (day: string, score: number, used: readonly string[]) => {
    const [y, m, d] = day.split('-').map(Number) as [number, number, number];
    const date = new Date(y, m - 1, d, 12).toLocaleDateString(lang === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long' });
    const message = fill(s.shareText, { date, score: num(score, lang), pairs: used.length, picture: pairPicture(used) }).trim();
    try {
      if (Platform.OS === 'web') {
        await copyText(message);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } else await Share.share({ message });
    } catch {
      // The user closed the share sheet, or the browser refused the clipboard.
    }
  };
  return { share, copied };
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Txt kind="title">{value}</Txt>
      <Txt kind="small" center>
        {label}
      </Txt>
    </View>
  );
}

type Lesson = 'usedNow' | 'growIt' | 'cutEarned' | 'stoneLeft';

const stones = (g: Game) => g.cells.filter((c) => c === STONE).length;

/** Explains a rule in the moment it first matters, twice at most, and only until the next move. */
function useLesson(g: Game): Lesson | null {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const before = useRef(g);
  useEffect(() => {
    const old = before.current;
    before.current = g;
    if (g.placed <= old.placed) {
      if (g.placed < old.placed) setLesson(null);
      return;
    }
    const outlined = (x: Game) => [...blobsOf(x).values()].filter((b) => x.used.includes(shapeKey(points(x, b)))).length;
    const seen = getData().seen;
    const due: [Lesson, boolean][] = [
      ['stoneLeft', stones(g) > stones(old)],
      ['usedNow', g.used.length > old.used.length],
      ['growIt', outlined(g) > outlined(old)],
      ['cutEarned', g.snips > old.snips],
    ];
    const next = due.find(([k, now]) => now && seen.filter((q) => q === k).length < 2)?.[0] ?? null;
    if (next) update((d) => ({ seen: [...d.seen, next] }));
    setLesson(next);
  }, [g]);
  return lesson;
}

/** Endless and daily: one long game for points. */
export function LongScreen({ mode, go }: { mode: 'endless' | 'daily'; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const lang = useLang();
  const daily = mode === 'daily';
  const [day] = useState(openDay);
  const fresh = useCallback(() => newGame(mode, daily ? hashSeed(`daily ${day}`) : newSeed()), [mode, daily, day]);
  const [start] = useState(() => {
    const d = getData();
    const saved = daily ? (d.daily?.day === day ? d.daily.game : null) : d.endless;
    return saved ?? fresh();
  });
  const label = useCallback(
    (p: Pair) => (p.family ? `${fill(s.family, { n: p.family })} +${p.points + p.bonus}` : `+${p.points}`),
    [s],
  );
  const onChange = useCallback((g: Game) => update(daily ? { daily: { day, game: g } } : { endless: g }), [daily, day]);
  const c = useGame({ start, undoDepth: 1, label, onChange });
  const layout = useFrame(c.game, 96, 150);
  const best = useStore((d) => d.best);
  const results = useStore((d) => d.results);
  const [record] = useState({ best });
  const [sheet, setSheet] = useState<'used' | 'restart' | null>(null);
  const { share, copied } = useShare();
  const over = c.state === 'over';
  const g = c.game;

  useEffect(() => {
    if (!over || !c.settled) return;
    update((d) => {
      if (daily) return d.results.some((r) => r.day === day) ? {} : { results: [...d.results, { day, score: g.score, log: g.log }] };
      return { best: Math.max(d.best, g.score), games: d.games + 1, endless: null };
    });
  }, [over, c.settled, daily, day, g.score, g.log]);

  const again = () => {
    record.best = getData().best;
    c.restart(fresh());
    setSheet(null);
  };
  const left = (g.deck ?? 0) + g.tray.filter(Boolean).length;
  const newBest = !daily && over && g.score > record.best && record.best > 0;
  /** What this game was made of: every pair in order, or the last ones of a very long game. */
  const made = g.used.slice(-36);
  const top = g.log.length ? Math.max(...g.log) : 0;
  const firstTime = !daily && best === 0 && g.placed < 2;
  const lesson = useLesson(g);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ position: 'absolute', left: layout.head.x, top: layout.head.y, width: layout.head.w, flexDirection: 'row', gap: 8 }}>
        <IconBtn name="back" label={s.home} onPress={() => go({ name: 'home' })} />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          {layout.head.w >= 320 && (
            <Txt kind="button" numberOfLines={1}>
              {daily ? s.daily : s.endless}
            </Txt>
          )}
        </View>
        {!daily && <IconBtn name="restart" label={s.restart} disabled={g.placed === 0} onPress={() => setSheet('restart')} />}
        {!daily && <IconBtn name="undo" label={s.undo} disabled={!c.past.length || over} onPress={() => c.undo()} />}
        <Scissors c={c} />
      </View>
      <View style={{ position: 'absolute', left: layout.info.x, top: layout.info.y, width: layout.info.w, height: layout.info.h }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 52 }}>
          {c.hover?.tooLate ? (
            <>
              <Glyph shape={c.hover.key} size={48} cell={16} look="used" />
              <Txt style={{ flex: 1, marginLeft: 12 }} numberOfLines={2}>
                {s.already}
              </Txt>
            </>
          ) : c.cutting || c.state === 'stuck' || firstTime || lesson ? (
            <Txt style={{ flex: 1 }} numberOfLines={2}>
              {c.cutting ? s.snipHere : c.state === 'stuck' ? s.stuck : lesson ? s[lesson] : s.endlessTip}
            </Txt>
          ) : (
            <>
              <Txt kind="number" style={{ flex: 1 }} accessibilityLabel={`${s.score} ${g.score}`}>
                {num(g.score, lang)}
              </Txt>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Txt kind="small">{daily ? fill(s.piecesLeft, { n: left }) : best > 0 ? fill(s.best, { n: num(Math.max(best, g.score), lang) }) : ''}</Txt>
                <StonePips g={g} />
              </View>
            </>
          )}
        </View>
        <View style={{ height: 6 }} />
        <ShapeStrip used={g.used} width={layout.info.w} height={Math.max(36, Math.min(92, layout.info.h - 58))} onPress={() => setSheet('used')} />
      </View>
      <Table c={c} layout={layout} />
      {sheet === 'used' && (
        <Sheet onClose={() => setSheet(null)}>
          <Txt kind="title">{s.used}</Txt>
          <Txt>{s.usedHint}</Txt>
          {g.used.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {[...g.used].sort((a, b) => a.length - b.length).map((k) => (
                <Glyph key={k} shape={k} size={52} cell={13} look="used" />
              ))}
            </View>
          )}
          <Btn label={s.close} quiet onPress={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet === 'restart' && (
        <Sheet onClose={() => setSheet(null)}>
          <Txt kind="title">{s.restart}</Txt>
          <Btn label={s.restart} color={t.paper[1]} icon="restart" onPress={() => {
              if (g.score > getData().best) update({ best: g.score });
              again();
            }} />
          <Btn label={s.cancel} quiet onPress={() => setSheet(null)} />
        </Sheet>
      )}
      {over && c.settled && (
        <Sheet>
          <Txt kind="small" center style={{ fontSize: 16, lineHeight: 22 }}>
            {newBest ? s.newBest : daily && left === 0 ? s.dailyOver : s.over}
          </Txt>
          <Txt kind="number" center style={{ fontSize: 64, lineHeight: 74 }}>
            {num(g.score, lang)}
          </Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, justifyContent: 'center' }}>
            {made.map((k) => (
              <Glyph key={k} shape={k} size={made.length > 12 ? 30 : 42} cell={made.length > 12 ? 8 : 12} look="paper" />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, marginVertical: 4 }}>
            <Stat label={s.pairs} value={String(g.log.length)} />
            <Stat label={s.biggest} value={String(top)} />
            {daily ? <Stat label={s.streakLabel} value={String(streakOf(results))} /> : <Stat label={s.newShapes} value={String(c.newShapes.length)} />}
          </View>
          {daily ? <Btn label={copied ? s.copied : s.share} icon={copied ? 'check' : 'share'} color={t.paper[3]} onPress={() => share(day, g.score, g.used)} /> : <Btn label={s.again} color={t.paper[1]} onPress={again} />}
          <Btn label={s.home} quiet onPress={() => go({ name: 'home' })} />
        </Sheet>
      )}
    </View>
  );
}

