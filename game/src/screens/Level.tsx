import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { chapterOf, LEVELS, PER_CHAPTER } from '../data/levels';
import { praise } from '../data/praise';
import { coached, debutOf, lessonFor } from '../data/lessons';
import { useDemo } from '../demo';
import { levelGame, type Pair } from '../engine/game';
import { coachFor } from '../engine/coach';
import { hintFor, type Step } from '../engine/hint';
import { fill, useStrings } from '../i18n';
import { getData, saveNow, update, useStore, type Attempt } from '../store';
import { feel } from '../feel';
import { play } from '../sound';
import { ads } from '../shop/ads';
import { canSpend, CHAPTER_HINTS, FREE_LEVELS, grown, isFree, MAX_LIVES, nextLife, productOf, UNDOS } from '../shop/rules';
import { useWallet, wallet } from '../shop/wallet';
import { Btn, HelpBtn, IconBtn, Sheet, Swap } from '../ui/controls';
import { clock } from '../ui/clock';
import { Count, Lives, useBuy, usePrices, WatchBtn, WatchLife } from '../ui/Goods';
import { Glyph } from '../ui/Glyph';
import { Art, Icon } from '../ui/Icon';
import { LevelMark } from '../ui/LevelMark';
import { LessonCard } from '../ui/Lesson';
import { Rules } from '../ui/Rules';
import type { Rect } from '../ui/layout';
import { Gold, Pop } from '../ui/juice';
import { Burst } from '../ui/Medal';
import { Presence, useCalm } from '../ui/motion';
import { useHover } from '../ui/hover';
import { JOIN_MS, Strip } from '../ui/Strip';
import { Txt } from '../ui/text';
import { CHAPTER_PAPER, T, useTheme } from '../ui/theme';
import { useFact, useGame } from '../useGame';
import type { Go } from './nav';
import { Scissors, Table, useFrame, useIdle } from './Table';

/** Three dots under the words of the first level. */
function Steps({ at }: { at: number }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ width: i === at ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i <= at ? t.accent : t.line }} />
      ))}
    </View>
  );
}

/** The last square of a chapter waits for the seal. */
const WHOLE_MS = 1250;

/** Takes the place of the empty tray: how far the chapter is, and the way on. The board above stays in view. */
function Won({ index, rect, isNew, gift, trophies, go }: { index: number; rect: Rect; isNew: boolean; gift: boolean; /** Shapes that were paired for the first time ever. */ trophies: number; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const calm = useCalm();
  const solved = useStore((d) => d.solved);
  const last = index === LEVELS.length - 1;
  const [leaving, setLeaving] = useState(false);
  const on = async () => {
    if (leaving) return;
    setLeaving(true);
    if (index >= FREE_LEVELS && wallet.adDue() && (await ads.show('interstitial'))) wallet.adShown();
    go(last ? { name: 'endless' } : { name: 'level', index: index + 1 });
  };
  const v = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(1, { duration: T });
  }, [v]);
  useEffect(() => {
    if (!gift) return;
    const id = setTimeout(() => {
      play('family');
      feel.pair();
    }, WHOLE_MS + JOIN_MS);
    return () => clearTimeout(id);
  }, [gift]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 24 }] }));
  const width = Math.min(rect.w, 420);
  const ch = chapterOf(index);
  const done = Array.from({ length: PER_CHAPTER }, (_, i) => solved.includes(ch * PER_CHAPTER + i));
  return (
    <Animated.View style={[{ position: 'absolute', left: rect.x + (rect.w - width) / 2, top: rect.y, width, height: rect.h, justifyContent: 'center', gap: 16 }, style]}>
      {gift && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: '20%', zIndex: 5 }} pointerEvents="none">
          <Burst size={84} delay={WHOLE_MS + JOIN_MS} />
        </View>
      )}
      <Strip wait={gift ? WHOLE_MS : undefined} done={done} joins={isNew ? index % PER_CHAPTER : null} color={t.paper[CHAPTER_PAPER[ch]!]!} width={width} label={`${s.chapters[ch]}, ${fill(s.solvedOf, { n: done.filter(Boolean).length, total: PER_CHAPTER })}`} />
      {(trophies > 0 || gift) && (
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
          {trophies > 0 && (
            <Pop at={700}>
              <Gold icon="trophy" label={trophies > 1 ? fill(s.newTrophies, { n: trophies }) : s.newTrophy} />
            </Pop>
          )}
          {gift && <Txt kind="button">{fill(s.plusHints, { n: CHAPTER_HINTS })}</Txt>}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn label={s.menu} icon="grid" iconOnly quiet onPress={() => go({ name: 'levels' })} />
        {last ? (
          <Btn label={s.endless} color={t.card[1]} style={{ flex: 1 }} onPress={on} />
        ) : (
          <Btn label={s.next} color={t.card[4]} style={{ flex: 1 }} onPress={on} />
        )}
      </View>
    </Animated.View>
  );
}

/** Ways to a life. The first one is to wait or to play something else; paying comes after. */
function MoreLives({ toShop, go }: { toShop: () => void; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const { w, now } = useWallet();
  const { prices } = usePrices();
  const { buy } = useBuy();
  return (
    <>
      <Txt center>{fill(s.nextLife, { t: clock(nextLife(w, now) ?? 0) })}</Txt>
      <WatchLife />
      {prices?.lives_5 && <Btn label={`${fill(s.nLives, { n: productOf('lives_5')!.lives! })} · ${prices.lives_5}`} icon="heart" color={t.card[1]} onPress={() => buy('lives_5')} />}
      <Btn label={s.packsAll} icon="shop" quiet onPress={toShop} />
      <Btn label={s.playEndless} quiet onPress={() => go({ name: 'endless' })} />
    </>
  );
}

/** Stands in front of a level while there is no life to play it with. Goes away by itself when one arrives. */
function NoLives({ toShop, go }: { toShop: () => void; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const { w, now } = useWallet();
  return (
    <Presence>
      {!canSpend(w, now) && (
        <Sheet title={s.noLives} tone={t.card[1]} art={<Art name="heart" size={92} />} onClose={() => go({ name: 'levels' })}>
          <MoreLives toShop={toShop} go={go} />
        </Sheet>
      )}
    </Presence>
  );
}

/** The lives that are left, and the one that has just gone. */
function LifeLost({ left }: { left: number }) {
  const s = useStrings();
  const t = useTheme();
  const calm = useCalm();
  const [gone] = useState(left);
  const v = useSharedValue(calm ? 0 : 1);
  useEffect(() => {
    v.value = withDelay(T, withSequence(withTiming(1.3, { duration: T }), withTiming(0, { duration: T })));
  }, [v]);
  const style = useAnimatedStyle(() => ({ position: 'absolute', opacity: Math.min(1, v.value), transform: [{ scale: v.value }] }));
  const heart = <Icon name="heart" size={32} />;
  const leaving = <Animated.View style={style}>{heart}</Animated.View>;
  return (
    <View accessible accessibilityLabel={fill(s.livesLeft, { n: left })} style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
      {left >= MAX_LIVES ? (
        <View>
          <Count icon="heart" n={left} size={30} />
          {leaving}
        </View>
      ) : (
        Array.from({ length: MAX_LIVES }, (_, i) => (
          <View key={i}>
            {i < left ? heart : <Icon name="heart" size={32} color={t.well} />}
            {i === gone && i >= left && leaving}
          </View>
        ))
      )}
    </View>
  );
}

/** Giving up halfway. */
function GiveUp() {
  const s = useStrings();
  const { w, now } = useWallet();
  return <Txt center>{!isFree(w, now) && grown(w, now).lives === 1 ? `${s.lastLife} ${s.livesBody}` : s.livesBody}</Txt>;
}

/** The level was not solved. Where lives count, one goes here, and both ways on are paid for with it. */
function Failed({ title, beside, limited, undo, startOver, toShop, go }: { title: string; beside: { x: number; w: number } | true; limited: boolean; undo: () => void; startOver: () => void; toShop: () => void; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const { w, now } = useWallet();
  const costs = limited && !isFree(w, now);
  const none = limited && !canSpend(w, now);
  return (
    <Sheet quiet title={title} tone={t.card[1]} beside={beside}>
      {costs && <LifeLost left={grown(w, now).lives} />}
      {none ? (
        <MoreLives toShop={toShop} go={go} />
      ) : (
        <>
          <Txt center>{costs ? s.lifeLost : s.lostBody}</Txt>
          <Btn label={s.undo} icon="undo" onPress={undo} />
          <Btn label={s.restart} quiet icon="restart" onPress={startOver} />
        </>
      )}
    </Sheet>
  );
}

export function LevelScreen({ index, go }: { index: number; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const level = LEVELS[index]!;
  const start = useMemo(() => levelGame(level), [level]);
  /** The first chapter is for learning: everything in it is free. */
  const unlimited = useDemo();
  /** The rule this level brings to this player. The game takes them by the hand here, so nothing can be lost either. */
  const taught = useFact('taught', () => {
    const d = getData();
    const id = unlimited ? debutOf(index) : d.solved.includes(index) ? null : (lessonFor(index, d) ?? debutOf(index));
    return coached(id) ? id : null;
  });
  const limited = index >= FREE_LEVELS && !unlimited && !taught;
  const [saved] = useState(() => getData().open[index]);
  const c = useGame({ start: saved?.game ?? start, history: saved?.past, undoDepth: 50, label: useCallback((p: Pair, nth: number) => (p.chained ? `×${nth + 1}` : ''), []) });
  const undos = useStore((d) => d.open[index]?.undos ?? UNDOS);
  const hints = useStore((d) => d.wallet.hints);
  const [sheet, setSheet] = useState<'restart' | 'undos' | 'hints' | null>(null);
  const [rules, setRules] = useState(false);
  const paid = useStore((d) => d.open[index]?.paid);
  // With scissors the title needs less room where no rule is explained below it.
  const layout = useFrame(c.game, level.s && !s.tips[String(index + 1)] && index % 15 && !level.u?.length ? 64 : 84, 92, true, !!level.s);
  const beside = !!level.s && !layout.tool;
  const last = index === LEVELS.length - 1;
  const [hint, setHint] = useState<Step | null>(null);
  const won = c.state === 'won';
  const failed = c.state === 'over';
  const lost = useStore((d) => !!d.open[index]?.lost);
  const ch = chapterOf(index);
  /** Whether this level was already solved when it was opened. */
  const before = useFact('before', () => getData().solved.includes(index));
  const solved = useStore((d) => d.solved);
  const whole = won && !before && Array.from({ length: PER_CHAPTER }, (_, i) => ch * PER_CHAPTER + i).every((i) => solved.includes(i));
  const helped = useStore((d) => !!d.open[index]?.helped);
  /** The note is gone once the level is solved, so remember what it said. */
  const end = useFact('end', () => ({ helped, counted: false, gift: false }));
  if (!won) end.helped = helped;
  const star = !end.helped;
  /** What stands under the cheer: another line with every win, the same as long as it is on screen. The first star after the guided level says once how it is earned. */
  const under = useMemo(() => ({ luck: [won ? Math.random() : 0, won ? Math.random() : 0] as const, tell: won && star && (index > 0 || before) && !getData().seen.includes('star') }), [won, star, index, before]);
  const pairs = useMemo(() => (won ? { pairs: c.game.used.slice(level.u?.length ?? 0), star } : undefined), [won, star, c.game.used, level]);
  const lines = star ? s.flawless : s.cleared;
  const said = praise({ star, chapter: whole, headings: s.won.length, lines: lines.length, luck: under.luck });
  const cheer = last ? s.wonLast : whole ? fill(s.chapterDone, { name: s.chapters[ch]! }) : s.won[said.heading]!;

  useEffect(() => {
    if (!won) return;
    update((d) => ({ ...(!d.solved.includes(index) && { solved: [...d.solved, index] }), ...(star && !d.stars.includes(index) && { stars: [...d.stars, index] }) }));
    if (index >= FREE_LEVELS && !end.counted) wallet.finished();
    end.counted = true;
    if (under.tell) update((d) => (d.seen.includes('star') ? {} : { seen: [...d.seen, 'star'] }));
  }, [won, index, star, end, under]);
  useEffect(() => {
    if (whole && !end.gift) wallet.addHints(CHAPTER_HINTS);
    end.gift ||= whole;
  }, [whole, end]);

  const note = useCallback((n: Partial<Attempt>) => update((d) => ({ open: { ...d.open, [index]: { ...(d.open[index] ?? { game: c.game, past: c.past, undos: UNDOS }), ...n } } })), [index, c.game, c.past]);
  // The level waits as it is when the player leaves. Coming back goes on, so leaving is no way around a life.
  useEffect(() => {
    update((d) => {
      const { [index]: old, ...rest } = d.open;
      const left = old?.undos ?? UNDOS;
      if (won || (!c.past.length && left === UNDOS && !old?.helped)) return old ? { open: rest } : {};
      return { open: { ...rest, [index]: { game: c.game, past: c.past, undos: left, lost: failed && old?.lost, helped: (failed && !taught) || old?.helped, paid: old?.paid } } };
    });
  }, [won, failed, index, taught, c.game, c.past]);
  // A failure takes its life once, also when the app is closed on it and opened again.
  useEffect(() => {
    if (!limited || !failed || !c.settled || lost) return;
    wallet.spend();
    update((d) => ({ open: { ...d.open, [index]: { ...d.open[index]!, lost: true } } }));
    saveNow().catch(() => {});
  }, [limited, failed, c.settled, lost, index]);
  useEffect(() => {
    if (limited) ads.prepare();
  }, [limited]);

  const undo = () => {
    // The life that went with the failure pays for this step.
    if (failed) return c.undo();
    if (limited && undos <= 0) return setSheet('undos');
    note({ helped: !taught, undos: limited ? undos - 1 : undos });
    c.undo();
  };
  const startOver = () => {
    if (limited && !failed) wallet.spend();
    setSheet(null);
    note({ helped: !taught, undos: UNDOS, paid: undefined });
    c.restart(start);
  };
  const moreUndos = () => {
    setSheet(null);
    note({ helped: true, undos: UNDOS - 1 });
    c.undo();
  };

  const boardKey = c.game.cells.join();
  useEffect(() => setHint(null), [boardKey]);
  const idle = useIdle(c, hint);

  const askHint = () => {
    const h = hintFor(level, c.game, c.past);
    if (!h) return;
    if (limited) {
      // Paid by the position the hint leads back to, which is where it is shown.
      const at = [...c.past, c.game].at(-1 - h.undo)!.cells.join();
      if (paid !== at) {
        if (hints <= 0) return setSheet('hints');
        wallet.addHints(-1);
        note({ paid: at });
      }
    }
    note({ helped: true });
    if (h.undo) c.undo(h.undo);
    // The board effect above clears hints, so show this one after it.
    setTimeout(() => {
      setHint(h.step);
      play('hint');
      if (h.step.kind === 'x') c.setCutting(true);
    }, 30);
  };

  /** The first two levels show their first move. The very first one goes step by step: look, drag, let go. */
  const guided = index === 0 && !before;
  const fresh = c.past.length === 0;
  const [looked, setLooked] = useState(!guided || !fresh);
  useEffect(() => {
    if (looked) return;
    const id = setTimeout(() => setLooked(true), 2200);
    return () => clearTimeout(id);
  }, [looked]);
  /** The piece in the air is about to make a shape that is used up. Letting go stays possible: some solutions grow such a shape with the next piece. */
  const blocked = useHover(c.hover, (h) => (h?.used ? h.key : null));
  useEffect(() => {
    if (blocked !== null) feel.no();
  }, [blocked]);
  const near = useHover(c.hover, (h) => (!h ? null : !guided && !taught ? null : h.twin ? 'twin' : 'some'));
  const look = !looked && fresh && !near;
  const demo = index < 2 && !before && fresh && !look ? hintFor(level, start, [])!.step : null;
  const step = look ? 'look' : near === 'twin' ? 'drop' : near ? 'near' : 'drag';
  const [lesson, setLesson] = useState(() => (unlimited ? debutOf(index) : before ? null : lessonFor(index, getData())));
  const coach = useMemo(() => (taught && !lesson && !won && !failed && c.settled ? coachFor(level, c.game, c.past, c.cutting) : null), [taught, lesson, won, failed, c.settled, level, c.game, c.past, c.cutting]);
  const say = !taught || lesson || won ? null : near === 'twin' ? s.coach.drop : !coach ? null : (coach.do === 'put' && !c.past.some((g) => g.placed < c.game.placed) && s.coach.first[taught]) || s.coach[coach.do];
  const tip = say ?? s.tips[String(index + 1)] ?? (index % 15 === 0 ? s.chapterNotes[ch] : undefined);
  const line = c.early ? s.otherFirst : c.cutting && !tip ? s.snipHere : guided && fresh ? s.guide[step] : tip;

  const toShop = () => go({ name: 'shop', back: { name: 'level', index } });
  const helps = (small: boolean) => (
    <>
      <HelpBtn kind="undo" small={small} label={s.undo} left={limited ? undos : undefined} disabled={!c.past.length || won || (limited && failed)} nudge={coach?.do === 'undo'} onPress={undo} />
      <HelpBtn kind="hint" small={small} label={s.hint} left={limited ? hints : undefined} disabled={won || (limited && failed)} nudge={!taught && idle && (!limited || hints > 0)} onPress={askHint} />
    </>
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={{ position: 'absolute', left: layout.head.x, top: layout.head.y, width: layout.head.w, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconBtn name="back" label={s.back} onPress={() => go({ name: 'levels' })} />
        <View style={{ flex: 1 }} />
        {layout.help && limited && <Lives still onPress={toShop} />}
        <IconBtn name="restart" label={s.restart} disabled={!c.past.length || won || (limited && failed)} onPress={() => (limited ? setSheet('restart') : startOver())} />
        <IconBtn name="help" label={s.rules} onPress={() => setRules(true)} />
        {!layout.help && helps(true)}
      </View>
      {layout.help && !won && <View style={{ position: 'absolute', left: layout.help.x, top: layout.help.y, width: layout.help.w, height: layout.help.h, flexDirection: 'row', justifyContent: 'center', gap: 36 }}>{helps(false)}</View>}
      <View style={{ position: 'absolute', left: layout.info.x, top: layout.info.y, width: layout.info.w, height: layout.info.h }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 38, gap: 10 }}>
          {/* The cheer rises in; the number of a new level comes with its screen. */}
          <Swap id={won && c.settled ? 'won' : 'on'} style={{ flexShrink: 1 }}>
            {won && c.settled ? (
              // The name of a chapter can be long; then the line is smaller instead of cut off.
              <Txt kind="title" numberOfLines={1} maxFontSizeMultiplier={1.1} style={{ fontSize: Math.min(28, layout.info.w / (cheer.length * 0.56)), lineHeight: 38 }}>
                {cheer}
              </Txt>
            ) : (
              <LevelMark n={index + 1} />
            )}
          </Swap>
          <Txt kind="small" numberOfLines={1} style={{ flex: 1, fontSize: 16, lineHeight: 21, textAlign: beside || (limited && !layout.help) ? 'left' : 'right' }}>
            {won && c.settled ? '' : /* No room next to the scissors and the lives. */ beside && limited && !layout.help && layout.head.w < 380 ? '' : s.chapters[ch]}
          </Txt>
          {won && c.settled && !whole && !last && <LevelMark n={index + 1} small />}
          {!(won && c.settled) && (beside || (limited && !layout.help)) && (
            <View style={{ alignSelf: 'center', flexDirection: 'row', gap: 8 }}>
              {beside && <Scissors c={c} now={coach?.do === 'scissors'} quiet={!!taught} />}
              {limited && !layout.help && <Lives still onPress={toShop} />}
            </View>
          )}
        </View>
        {won ? (
          c.settled ? (
            <Swap id="note">
              <Txt style={{ marginTop: 2 }}>{guided ? s.guide.done : last ? s.wonLastBody : under.tell ? s.forStar : lines[said.line]}</Txt>
            </Swap>
          ) : null
        ) : level.u?.length ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: tip ? 2 : 6 }}>
            {tip ? (
              <Txt numberOfLines={2} style={{ flexShrink: 1 }}>
                {tip}
              </Txt>
            ) : (
              <Txt kind="small">{s.usedHere}</Txt>
            )}
            {level.u.map((k) => (
              <Glyph key={k} shape={k} size={40} cell={14} look="used" />
            ))}
          </View>
        ) : guided && fresh ? (
          <>
            <Swap id={step}>
              <Txt style={{ marginTop: 2 }} numberOfLines={2}>
                {line}
              </Txt>
            </Swap>
            <Steps at={step === 'look' ? 0 : step === 'drop' ? 2 : 1} />
          </>
        ) : line ? (
          <Swap id={taught ? line : 'tip'}>
            <Txt style={{ marginTop: 2 }} numberOfLines={2}>
              {line}
            </Txt>
          </Swap>
        ) : null}
        {/* Where there is no room below the title it covers the title for that moment. */}
        {blocked !== null && !won && (
          <View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 0, right: 0, top: layout.info.h < 84 ? -3 : 42, height: 44, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, paddingHorizontal: 12, backgroundColor: t.surface }}>
            <Glyph shape={blocked} size={32} cell={13} look="used" />
            <Txt kind="button" numberOfLines={2} maxFontSizeMultiplier={1.1} style={{ flex: 1, fontSize: Math.min(15.5, layout.info.w * 0.044), lineHeight: 19 }}>
              {s.already}
            </Txt>
          </View>
        )}
      </View>
      {layout.tool && !(won && c.settled) && (
        <View style={{ position: 'absolute', left: layout.tool.x, top: layout.tool.y, width: layout.tool.w, height: layout.tool.h, alignItems: 'center', justifyContent: 'center' }}>
          <Scissors c={c} now={coach?.do === 'scissors'} quiet={!!taught} />
        </View>
      )}
      <Table c={c} layout={layout} hint={look ? { kind: 'x', cells: start.cells.flatMap((q, i) => (q > 0 ? [i] : [])) } : hint} demo={demo} coach={coach} teach={guided || !!taught} finished={pairs} />
      {won && c.settled && <Won index={index} rect={layout.help && !layout.wide ? { ...layout.tray, h: layout.help.y + layout.help.h - layout.tray.y } : layout.tray} isNew={!before} gift={whole} trophies={c.newShapes.length} go={go} />}
      <Presence>{failed && c.settled && (lost || !limited) && <Failed beside={layout.wide ? layout.head : true} title={c.game.tray.some(Boolean) ? s.lost : s.lostLevel} limited={limited} undo={undo} startOver={startOver} toShop={toShop} go={go} />}</Presence>
      <Rules open={rules} level={index} onClose={() => setRules(false)} />
      {limited && !lesson && !won && !failed && <NoLives toShop={toShop} go={go} />}
      <Presence>{lesson && <LessonCard id={lesson} key={lesson} onClose={() => setLesson(unlimited ? null : lessonFor(index, getData()))} />}</Presence>
      <Presence>
        {sheet === 'restart' && (
          <Sheet title={s.restartAsk} onClose={() => setSheet(null)}>
            <GiveUp />
            <Btn label={s.restartLife} icon="heart" color={t.card[1]} onPress={startOver} />
            <Btn label={s.keepOn} quiet onPress={() => setSheet(null)} />
          </Sheet>
        )}
      </Presence>
      <Presence>
        {sheet === 'undos' && (
          <Sheet title={s.noUndos} tone={t.card[4]} art={<Icon name="undo" size={84} />} onClose={() => setSheet(null)}>
            <WatchBtn label={fill(s.watchUndos, { n: UNDOS })} onEarned={moreUndos} />
            <Btn label={s.restartLife} icon="heart" onPress={startOver} />
            <Btn label={s.keepOn} quiet onPress={() => setSheet(null)} />
          </Sheet>
        )}
      </Presence>
      <Presence>
        {sheet === 'hints' && (
          <Sheet title={s.noHints} tone={t.card[0]} art={<Icon name="hint" size={92} />} onClose={() => setSheet(null)}>
            <Txt center>{s.hintsBody}</Txt>
            <WatchBtn
              label={s.watchHint}
              onEarned={() => {
                wallet.addHints(1);
                setSheet(null);
              }}
            />
            <Btn label={s.shop} icon="shop" onPress={toShop} />
            <Btn label={s.keepOn} quiet onPress={() => setSheet(null)} />
          </Sheet>
        )}
      </Presence>
    </View>
  );
}
