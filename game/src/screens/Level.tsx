import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { chapterOf, LEVELS, PER_CHAPTER } from '../data/levels';
import { levelGame } from '../engine/game';
import { hintFor, type Step } from '../engine/hint';
import { fill, useStrings } from '../i18n';
import { getData, update, useStore } from '../store';
import { ads } from '../shop/ads';
import { canSpend, CHAPTER_HINTS, FREE_LEVELS, nextLife, UNDOS } from '../shop/rules';
import { useWallet, wallet } from '../shop/wallet';
import { Btn, IconBtn, Sheet } from '../ui/controls';
import { clock, Lives, useBuy, usePrices, WatchBtn } from '../ui/Goods';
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
function Won({ index, rect, isNew, gift, go }: { index: number; rect: Rect; isNew: boolean; gift: boolean; go: Go }) {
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
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 24 }] }));
  const width = Math.min(rect.w, 420);
  const ch = chapterOf(index);
  const done = Array.from({ length: PER_CHAPTER }, (_, i) => solved.includes(ch * PER_CHAPTER + i));
  return (
    <Animated.View style={[{ position: 'absolute', left: rect.x + (rect.w - width) / 2, top: rect.y, width, height: rect.h, justifyContent: 'center', gap: 16 }, style]}>
      <Strip done={done} joins={isNew ? index % PER_CHAPTER : null} color={t.paper[CHAPTER_PAPER[ch]!]!} width={width} label={`${s.chapters[ch]}, ${fill(s.solvedOf, { n: done.filter(Boolean).length, total: PER_CHAPTER })}`} />
      {gift && (
        <Txt kind="button" center>
          {fill(s.plusHints, { n: CHAPTER_HINTS })}
        </Txt>
      )}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn label={s.menu} icon="grid" iconOnly quiet onPress={() => go({ name: 'levels' })} />
        {last ? (
          <Btn label={s.endless} color={t.paper[1]} style={{ flex: 1 }} onPress={on} />
        ) : (
          <Btn label={s.next} color={t.paper[4]} style={{ flex: 1 }} onPress={on} />
        )}
      </View>
    </Animated.View>
  );
}

/** Out of lives. The first way on is to wait or to play something else; paying comes after. */
function NoLives({ onClose, toShop, go }: { onClose: () => void; toShop: () => void; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const { w, now } = useWallet();
  const { prices } = usePrices();
  const { buy } = useBuy(onClose);
  const wait = nextLife(w, now);
  const some = canSpend(w, now);
  useEffect(() => {
    if (some) onClose();
  }, [some, onClose]);
  return (
    <Sheet onClose={onClose}>
      <Txt kind="title">{s.noLives}</Txt>
      <Txt>{fill(s.nextLife, { t: clock(wait ?? 0) })}</Txt>
      <WatchBtn label={s.watchLife} onEarned={wallet.addLife} />
      {prices?.lives_5 && <Btn label={`${fill(s.nLives, { n: 5 })} · ${prices.lives_5}`} icon="heart" color={t.paper[1]} onPress={() => buy('lives_5')} />}
      <Btn label={s.packsAll} icon="shop" quiet onPress={toShop} />
      <Btn label={s.playEndless} quiet onPress={() => go({ name: 'endless' })} />
    </Sheet>
  );
}

export function LevelScreen({ index, go }: { index: number; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const level = LEVELS[index]!;
  const start = useMemo(() => levelGame(level), [level]);
  /** The first chapter is for learning: everything in it is free. */
  const limited = index >= FREE_LEVELS;
  const [saved] = useState(() => getData().open[index]);
  const c = useGame({ start: saved?.game ?? start, history: saved?.past, undoDepth: 50, label: useCallback(() => '', []) });
  const undos = useStore((d) => d.open[index]?.undos ?? UNDOS);
  const hints = useStore((d) => d.wallet.hints);
  const [sheet, setSheet] = useState<'restart' | 'undos' | 'hints' | 'lives' | null>(null);
  /** The position the last hint was paid for. Asking again there is free. */
  const paid = useRef('');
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
    if (!won) return;
    update((d) => (d.solved.includes(index) ? {} : { solved: [...d.solved, index] }));
    if (index >= FREE_LEVELS) wallet.finished();
  }, [won, index]);
  useEffect(() => {
    if (whole) wallet.addHints(CHAPTER_HINTS);
  }, [whole]);

  const setUndos = useCallback((n: number) => update((d) => ({ open: { ...d.open, [index]: { ...(d.open[index] ?? { game: c.game, past: c.past }), undos: n } } })), [index, c.game, c.past]);
  // The level waits as it is when the player leaves. Coming back goes on, so leaving is no way around a life.
  useEffect(() => {
    update((d) => {
      const { [index]: old, ...rest } = d.open;
      const left = old?.undos ?? UNDOS;
      if (won || (!c.past.length && left === UNDOS)) return old ? { open: rest } : {};
      return { open: { ...rest, [index]: { game: c.game, past: c.past, undos: left } } };
    });
  }, [won, index, c.game, c.past]);
  useEffect(() => {
    if (limited) ads.prepare();
  }, [limited]);

  const undo = () => {
    if (limited && undos <= 0) return setSheet('undos');
    if (limited) setUndos(undos - 1);
    c.undo();
  };
  const startOver = () => {
    if (limited && !wallet.spend()) return setSheet('lives');
    setSheet(null);
    paid.current = '';
    setUndos(UNDOS);
    c.restart(start);
  };
  const moreUndos = () => {
    setSheet(null);
    setUndos(UNDOS - 1);
    c.undo();
  };

  const boardKey = c.game.cells.join();
  useEffect(() => setHint(null), [boardKey]);

  const askHint = () => {
    const h = hintFor(level, c.game, c.past);
    if (!h) return;
    if (limited) {
      // Paid by the position the hint leads back to, which is where it is shown.
      const at = [...c.past, c.game].at(-1 - h.undo)!.cells.join();
      if (paid.current !== at) {
        if (hints <= 0) return setSheet('hints');
        wallet.addHints(-1);
        paid.current = at;
      }
    }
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

  const toShop = () => go({ name: 'shop', back: { name: 'level', index } });

  return (
    <View style={{ flex: 1 }}>
      <View style={{ position: 'absolute', left: layout.head.x, top: layout.head.y, width: layout.head.w, flexDirection: 'row', gap: 8 }}>
        <IconBtn name="back" label={s.back} onPress={() => go({ name: 'levels' })} />
        <View style={{ flex: 1 }} />
        <IconBtn name="restart" label={s.restart} disabled={!c.past.length || won} onPress={() => (limited ? setSheet('restart') : startOver())} />
        <IconBtn name="undo" label={s.undo} corner={limited ? undos : undefined} disabled={!c.past.length || won} onPress={undo} />
        <IconBtn name="hint" label={s.hint} corner={limited ? hints : undefined} disabled={won} onPress={askHint} />
        {!!level.s && <Scissors c={c} />}
      </View>
      <View style={{ position: 'absolute', left: layout.info.x, top: layout.info.y, width: layout.info.w, height: layout.info.h }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <Txt kind="title" numberOfLines={1}>{won && c.settled ? cheer : fill(s.level, { n: index + 1 })}</Txt>
          <Txt kind="small" numberOfLines={1} style={{ flex: 1 }}>
            {won && c.settled ? (whole || last ? '' : fill(s.level, { n: index + 1 })) : s.chapters[ch]}
          </Txt>
          {limited && !(won && c.settled) && (
            <View style={{ alignSelf: 'center' }}>
              <Lives onPress={toShop} />
            </View>
          )}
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
      {won && c.settled && <Won index={index} rect={layout.tray} isNew={!before} gift={whole} go={go} />}
      {c.state === 'over' && c.settled && !sheet && (
        <Sheet dim={false}>
          <Txt kind="title" center>
            {c.game.tray.some(Boolean) ? s.lost : s.lostLevel}
          </Txt>
          <Txt center>{s.lostBody}</Txt>
          {limited && undos <= 0 ? (
            <>
              <WatchBtn label={fill(s.watchUndos, { n: UNDOS })} onEarned={moreUndos} />
              <Btn label={s.restartLife} icon="heart" onPress={startOver} />
              <Btn label={s.levels} quiet onPress={() => go({ name: 'levels' })} />
            </>
          ) : (
            <>
              <Btn label={limited ? fill(s.undoLeft, { n: undos }) : s.undo} icon="undo" onPress={undo} />
              <Btn label={limited ? s.restartLife : s.restart} quiet icon={limited ? 'heart' : 'restart'} onPress={startOver} />
            </>
          )}
        </Sheet>
      )}
      {sheet === 'restart' && (
        <Sheet onClose={() => setSheet(null)}>
          <Txt kind="title">{s.restartAsk}</Txt>
          <Txt>{s.livesBody}</Txt>
          <Btn label={s.restartLife} icon="heart" color={t.paper[1]} onPress={startOver} />
          <Btn label={s.keepOn} quiet onPress={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet === 'undos' && (
        <Sheet onClose={() => setSheet(null)}>
          <Txt kind="title">{s.noUndos}</Txt>
          <WatchBtn label={fill(s.watchUndos, { n: UNDOS })} onEarned={moreUndos} />
          <Btn label={s.restartLife} icon="heart" onPress={startOver} />
          <Btn label={s.keepOn} quiet onPress={() => setSheet(null)} />
        </Sheet>
      )}
      {sheet === 'hints' && (
        <Sheet onClose={() => setSheet(null)}>
          <Txt kind="title">{s.noHints}</Txt>
          <Txt>{s.hintsBody}</Txt>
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
      {sheet === 'lives' && <NoLives onClose={() => setSheet(null)} toShop={toShop} go={go} />}
    </View>
  );
}
