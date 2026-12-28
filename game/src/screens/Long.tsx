import { useCallback, useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { blobsOf, fromStage, newGame, points, stageOf, status, STONE, untilStone, type Game, type Pair } from '../engine/game';
import { knows, type LessonId } from '../data/lessons';
import { goalOf, longDate, onTime, shift, streakOf } from '../days';
import { hashSeed } from '../engine/rng';
import { shapeKey } from '../engine/shape';
import { fill, num, useLang, useStrings } from '../i18n';
import { getData, update, useStore } from '../store';
import { feel } from '../feel';
import { play } from '../sound';
import { ads } from '../shop/ads';
import { giftOf, GOAL_HINTS, LONG_GAME } from '../shop/rules';
import { wallet } from '../shop/wallet';
import { Btn, HelpBtn, IconBtn, Sheet } from '../ui/controls';
import { LessonCard } from '../ui/Lesson';
import { Rules } from '../ui/Rules';
import { SMALL_MS, useGiftChest } from '../ui/GiftChest';
import { Glyph } from '../ui/Glyph';
import { ShapeStrip } from '../ui/ShapeStrip';
import { BAR_H, GoalBar } from '../ui/GoalBar';
import { useGiftText } from '../ui/Gifts';
import { GiftTime } from '../ui/GiftTime';
import { Strip } from '../ui/Strip';
import { MEET_MS } from '../ui/Board';
import { Art, DayIcon } from '../ui/Icon';
import { Climb, Gold, Pop } from '../ui/juice';
import { Burst } from '../ui/Medal';
import { useHover } from '../ui/hover';
import { Presence } from '../ui/motion';
import { Txt } from '../ui/text';
import { useTheme } from '../ui/theme';
import { openDay, useFact, useGame } from '../useGame';
import type { Go } from './nav';
import { Scissors, Table, useFrame } from './Table';

/** The last score climbs from nothing: when it starts, how long it takes, and when it has as good as arrived. */
const CLIMB = { delay: 320, ms: 1000 };
const ARRIVED = CLIMB.delay + CLIMB.ms * 0.75;
/** The day joins its week after the score, and after the star of a goal. */
const JOINS = CLIMB.delay + CLIMB.ms;

const newSeed = () => (Date.now() ^ (Math.random() * 2 ** 31)) | 0;

function Stat({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Txt kind="title" style={big && { fontSize: 40, lineHeight: 48 }}>
        {value}
      </Txt>
      <Txt kind="small" center>
        {label}
      </Txt>
    </View>
  );
}

type Lesson = 'usedNow' | 'growIt' | 'cutEarned' | 'stoneLeft';

const stones = (g: Game) => g.cells.filter((c) => c === STONE).length;

/** What someone has to know for the first move, if they came here before the levels taught it. */
/** From here on the count of the pieces that are left is red. */
const LAST_PIECES = 5;
const firstRule = () => (['match', 'turn'] as const).find((id) => !knows(id, getData())) ?? null;

/** Explains a rule in the moment it first matters, twice at most, and only until the next move. */
function useLesson(g: Game, show: (id: LessonId) => void): Lesson | null {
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
    // A rule gets its card before it matters: used shapes after the first pair, stones just before the first one,
    // scissors when a cut is earned. They wait until the pair is gone.
    const rules: [LessonId, boolean][] = [
      ['once', g.used.length > 0],
      ['fifth', untilStone(g) === 1 || stones(g) > 0],
      ['cut', g.snips > old.snips],
    ];
    const card = rules.find(([id, now]) => now && !knows(id, getData()))?.[0];
    if (card && status(g) === 'playing') {
      setLesson(null);
      const id = setTimeout(() => show(card), 1400);
      return () => clearTimeout(id);
    }
    const due: [Lesson, boolean][] = [
      ['stoneLeft', stones(g) > stones(old)],
      ['usedNow', g.used.length > old.used.length],
      ['growIt', outlined(g) > outlined(old)],
      ['cutEarned', g.snips > old.snips],
    ];
    const next = due.find(([k, now]) => now && seen.filter((q) => q === k).length < 2)?.[0] ?? null;
    if (next) update((d) => ({ seen: [...d.seen, next] }));
    setLesson(next);
  }, [g, show]);
  return lesson;
}

/** Endless and daily: one long game for points. `past` is the earlier day that is being caught up on. */
export function LongScreen({ mode, past, go }: { mode: 'endless' | 'daily'; past?: string; go: Go }) {
  const s = useStrings();
  const t = useTheme();
  const lang = useLang();
  const { height } = useWindowDimensions();
  const daily = mode === 'daily';
  const [day] = useState(() => past ?? openDay());
  const goal = daily ? goalOf(day) : null;
  const slot = past ? 'past' : 'daily';
  const fresh = useCallback(() => newGame(mode, daily ? hashSeed(`daily ${day}`) : newSeed()), [mode, daily, day]);
  const [start] = useState(() => {
    const d = getData();
    const saved = daily ? (d[slot]?.day === day ? d[slot].game : null) : d.endless;
    // After a lost game that reached a stone, Endless goes on from there. "Start over" stands in the header.
    return saved ?? (!daily && d.stage ? fromStage(d.stage, newSeed()) : fresh());
  });
  const label = useCallback(
    (p: Pair) => (p.family ? `${fill(s.family, { n: p.family })} +${p.points + p.bonus}` : `+${p.points}`),
    [s],
  );
  /** The stage before the last one, for the one move that can be taken back. */
  const earlier = useFact('earlier', () => ({ stage: null as Game | null }));
  const onChange = useCallback(
    (g: Game) => {
      if (daily) return update({ [slot]: { day, game: g } });
      const { stage } = getData();
      const reached = stage ? stageOf(stage) : 1;
      if (stageOf(g) > reached) earlier.stage = stage;
      update({ endless: g, ...(stageOf(g) > reached ? { stage: g } : stageOf(g) < reached && { stage: earlier.stage }) });
    },
    [daily, slot, day, earlier],
  );
  const stage = useStore((d) => (daily ? null : d.stage));
  const best = useStore((d) => d.best);
  const results = useStore((d) => d.results);
  /** The best before this game, and whether this game has been counted. */
  const record = useFact('record', () => ({ best, counted: false, cheered: false }));
  /** Whether a finished game got where it was meant to. Such an end does not sound like a defeat. */
  const great = (g: Game) => (daily ? goal !== null && g.score >= goal : record.best > 0 && g.score > record.best);
  const c = useGame({ start, undoDepth: 1, label, onChange, ending: (g) => (great(g) ? 'win' : 'over') });
  /** A shape in the making that cannot pair any more. */
  const late = useHover(c.hover, (h) => (h?.tooLate ? h.key : null));
  useEffect(() => {
    if (late !== null) feel.no();
  }, [late]);
  const layout = useFrame(c.game, 96, 150, true);
  /** Today was not finished yet when the screen opened, so it may join the week while you watch. */
  const joins = useFact('joins', () => !results.some((r) => r.day === day));
  const [sheet, setSheet] = useState<'used' | 'restart' | null>(null);
  const [rules, setRules] = useState(false);
  const over = c.state === 'over';
  const g = c.game;

  useEffect(() => {
    if (!over || !c.settled || record.counted) return;
    record.counted = true;
    if (!daily || joins) {
      if (daily && g.score >= (goal ?? Infinity)) wallet.addHints(GOAL_HINTS);
      if (daily && !past && !getData().results.some((r) => r.day === day)) wallet.gift(giftOf(streakOf([...getData().results, { day, score: 0, log: [] }], day)));
      wallet.finished(LONG_GAME);
    }
    update((d) => {
      if (daily) return d.results.some((r) => r.day === day) ? {} : { results: [...d.results, { day, score: g.score, log: g.log, used: g.used, ...(past && { late: true }) }] };
      return { best: Math.max(d.best, g.score), endless: null };
    });
  }, [over, c.settled, record, daily, day, past, g.score, g.log, g.used]);

  const cheers = over && c.settled && great(g);
  useEffect(() => {
    if (!cheers || record.cheered) return;
    const id = setTimeout(() => {
      record.cheered = true;
      play('star');
      feel.pair();
    }, ARRIVED);
    return () => clearTimeout(id);
  }, [cheers, record]);

  const again = async (from: Game | null = null) => {
    // The ad follows the tap that goes on after a lost game, never a move. A short game, lost before the first stone, ends without one.
    if (over && stageOf(g) > 1 && wallet.adDue() && (await ads.show('interstitial'))) wallet.adShown();
    record.best = getData().best;
    record.counted = false;
    record.cheered = false;
    if (!daily && !from) update({ stage: null });
    c.restart(from ? fromStage(from, newSeed()) : fresh());
    setSheet(null);
  };
  const giftText = useGiftText();
  const streak = streakOf(results, day);
  const left = (g.deck ?? 0) + g.tray.filter(Boolean).length;
  const newBest = !daily && over && great(g);
  /** How far away the best score or the goal still was. */
  const short = daily ? (goal ?? 0) - g.score : record.best > 0 ? record.best - g.score : 0;
  /** What this game was made of: every pair in order, or the last ones of a very long game. */
  const made = g.used.slice(-36);
  const top = g.log.length ? Math.max(...g.log) : 0;
  const up = () => go(past ? { name: 'days', day: past } : { name: 'home' });
  /** The last seven days, today at the end. */
  const week = Array.from({ length: 7 }, (_, i) => shift(day, i - 6));
  const played = onTime(results);
  const gift = daily && !past && joins && played.has(day) ? giftOf(streak) : null;
  const chestSize = height < 700 ? 76 : Math.min(150, Math.max(96, layout.board.h * 0.36));
  /** Two gifts come out of a chest, once the score has been counted. */
  const chest = useGiftChest(gift?.chest, gift, chestSize);
  const { start: openChest } = chest;
  const opener = useRef(openChest);
  opener.current = openChest;
  const hasChest = over && c.settled && !!gift?.chest;
  useEffect(() => {
    if (!hasChest) return;
    const id = setTimeout(() => opener.current(), JOINS);
    return () => clearTimeout(id);
  }, [hasChest]);
  const met = goal !== null && g.score >= goal;
  const dayAt = met ? JOINS + 400 : JOINS;
  /** What the bar under the score fills up to. */
  const target = daily ? (goal ?? 0) : record.best;
  const firstTime = best === 0 && results.length === 0 && g.placed < 2;
  /** Says before the first move that a daily puzzle has an end. */
  const [intro, setIntro] = useState(daily && g.placed === 0);
  const [card, setCard] = useState<LessonId | null>(() => (g.placed === 0 ? firstRule() : null));
  // Everyone starts with two cuts, so the scissors may be picked up before one is earned.
  useEffect(() => {
    if (c.cutting && !knows('cut', getData())) setCard('cut');
  }, [c.cutting]);
  const lesson = useLesson(g, setCard);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ position: 'absolute', left: layout.head.x, top: layout.head.y, width: layout.head.w, flexDirection: 'row', gap: 8 }}>
        <IconBtn name="back" label={past ? s.back : s.home} onPress={up} />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          {layout.head.w >= 320 && (
            <Txt kind="title" numberOfLines={1} style={{ fontSize: past ? 17 : !daily && !layout.help && layout.head.w < 380 ? 19 : 23, lineHeight: 30 }}>
              {past ? longDate(past, lang) : daily ? s.daily : s.endless}
            </Txt>
          )}
        </View>
        {!daily && <IconBtn name="restart" label={s.fromStart} disabled={g.placed === 0 || over} onPress={() => setSheet('restart')} />}
        {/* Without the row below the tray, undo and scissors stand here as well, and there may be no room left. */}
        {(layout.help || (daily && layout.head.w >= 345)) && <IconBtn name="help" label={s.rules} onPress={() => setRules(true)} />}
        {!daily && !layout.help && <IconBtn name="undo" label={s.undo} disabled={!c.past.length || over} onPress={() => c.undo()} />}
        {daily && !past && <IconBtn name="calendar" day={day} label={s.calendar} onPress={() => go({ name: 'days' })} />}
        {!layout.help && <Scissors c={c} />}
      </View>
      {layout.help && (
        <View style={{ position: 'absolute', left: layout.help.x, top: layout.help.y, width: layout.help.w, height: layout.help.h, flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 36 }}>
          {!daily && <HelpBtn kind="undo" label={s.undo} disabled={!c.past.length || over} onPress={() => c.undo()} />}
          <Scissors c={c} round />
        </View>
      )}
      <View style={{ position: 'absolute', left: layout.info.x, top: layout.info.y, width: layout.info.w, height: layout.info.h }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 52 }}>
          {late !== null ? (
            <>
              <Glyph shape={late} size={48} cell={16} look="used" />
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
              <View style={{ flex: 1 }}>
                <Climb to={g.score} delay={MEET_MS} label={`${s.score} ${g.score}`} />
              </View>
              {daily ? (
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  {goal !== null && <Txt kind="small">{met ? s.goalMet : fill(s.goal, { n: goal })}</Txt>}
                  <View style={{ borderRadius: 13, paddingHorizontal: 11, paddingVertical: 2, backgroundColor: t.card[left > LAST_PIECES ? 5 : 1] }}>
                    <Txt kind="small" color={t.onPaper} maxFontSizeMultiplier={1.15} style={{ fontSize: 15, lineHeight: 21 }}>
                      {fill(s.piecesLeft, { n: left })}
                    </Txt>
                  </View>
                </View>
              ) : (
                <Txt kind="small">{best > 0 ? fill(s.best, { n: num(Math.max(best, g.score), lang) }) : ''}</Txt>
              )}
            </>
          )}
        </View>
        <View style={{ height: 6 + BAR_H + 2 }}>{target > 0 && <GoalBar score={g.score} goal={target} color={t.paper[daily ? 5 : 1]!} width={layout.info.w} />}</View>
        <ShapeStrip g={g} width={layout.info.w} height={Math.max(36, Math.min(92, layout.info.h - 60 - BAR_H))} onPress={() => setSheet('used')} />
      </View>
      <Table c={c} layout={layout} />
      <Rules open={rules} onClose={() => setRules(false)} />
      <Presence>
        {intro && (
          <Sheet title={past ? longDate(past, lang) : s.dailyTitle} tone={t.card[5]} art={<DayIcon day={day} size={height < 700 ? 84 : 112} />} onClose={() => setIntro(false)}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Stat big label={s.piecesLabel} value={String(left)} />
              {goal !== null && <Stat big label={s.goalLabel} value={num(goal, lang)} />}
            </View>
            <Txt center>{fill(s.dailyIntro, { n: left })}</Txt>
            <Btn label={s.begin} icon="play" color={t.card[5]} onPress={() => setIntro(false)} />
          </Sheet>
        )}
      </Presence>
      <Presence>{!intro && card && <LessonCard id={card} key={card} onClose={() => setCard(card === 'match' ? firstRule() : null)} />}</Presence>
      <Presence>
        {sheet === 'used' && (
          <Sheet title={s.used} onClose={() => setSheet(null)}>
            <Txt center>{s.usedHint}</Txt>
            {g.used.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
                {[...g.used].sort((a, b) => a.length - b.length).map((k) => (
                  <Glyph key={k} shape={k} size={52} cell={13} look="used" />
                ))}
              </View>
            )}
            <Btn label={s.gotIt} color={t.card[3]} onPress={() => setSheet(null)} />
          </Sheet>
        )}
      </Presence>
      <Presence>
        {sheet === 'restart' && (
          <Sheet title={s.fromStart} onClose={() => setSheet(null)}>
            {stage && <Txt center>{fill(s.stageBody, { p: num(stage.score, lang) })}</Txt>}
            {(stage ? [stage, null] : [null]).map((from) => (
              <Btn
                key={from ? 'stage' : 'start'}
                label={from ? s.fromStage : s.fromStart}
                color={from || !stage ? t.card[1] : t.card[3]}
                icon={from ? undefined : 'restart'}
                onPress={() => {
                  if (g.score > getData().best) update({ best: g.score });
                  again(from);
                }}
              />
            ))}
            <Btn label={s.cancel} quiet onPress={() => setSheet(null)} />
          </Sheet>
        )}
      </Presence>
      {over && c.settled && (newBest || met) && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: '27%', zIndex: 60 }} pointerEvents="none">
          <Burst size={110} delay={ARRIVED} />
        </View>
      )}
      <Presence>
        {over && c.settled && (
          <Sheet
            quiet
            title={past ? longDate(past, lang) : daily && left === 0 ? s.dailyOver : newBest ? s.newBest : s.over}
            tone={newBest || met ? t.card[0] : daily ? t.card[5] : t.card[1]}
            art={newBest && <Art name="trophy" size={height < 700 ? 84 : 124} />}
          >
            {met && (
              // Keeps its place while the score is still climbing.
              <View style={{ height: 32, alignItems: 'center' }}>
                <Pop at={ARRIVED}>
                  <Gold icon="star" label={`${s.goalBeaten} · ${GOAL_HINTS === 1 ? s.plusHint : fill(s.plusHints, { n: GOAL_HINTS })}`} />
                </Pop>
              </View>
            )}
            <View>
              <Climb to={g.score} from={0} {...CLIMB} center style={{ fontSize: 64, lineHeight: 74 }} />
              {(short > 0 || newBest) && (
                <Txt kind="small" center style={{ fontSize: 16, lineHeight: 22 }}>
                  {fill(daily ? s.toGoal : newBest ? s.oldBest : s.toBest, { n: num(newBest ? record.best : short, lang) })}
                </Txt>
              )}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, justifyContent: 'center' }}>
              {made.map((k, i) => (
                <Pop key={k} at={CLIMB.delay + i * Math.min(80, CLIMB.ms / made.length)}>
                  <Glyph shape={k} size={made.length > 12 ? 30 : 42} cell={made.length > 12 ? 8 : 12} look="paper" />
                </Pop>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginVertical: 4 }}>
              <Stat label={s.pairs} value={String(g.log.length)} />
              {goal ? <Stat label={s.goalLabel} value={num(goal, lang)} /> : <Stat label={s.biggest} value={String(top)} />}
              {past ? <Stat label={s.biggest} value={String(top)} /> : daily ? <Stat label={s.streakLabel} value={String(streakOf(results))} /> : <Stat label={s.newShapes} value={String(c.newShapes.length)} />}
            </View>
            {chest.art}
            {daily && !past && !gift?.chest && <Strip rings wait={dayAt} done={week.map((d) => played.has(d))} joins={joins ? 6 : null} color={t.paper[5]!} width={300} label={fill(s.streak, { n: streakOf(results) })} />}
            {/* What the big chest holds is said after its show. Its place is kept, so that the window stays as it is. */}
            {gift?.chest === 'big' && (!chest.opened || chest.hidden) && <Txt kind="button" center style={{ opacity: 0 }} aria-hidden>{fill(s.puzzleGift, { g: giftText(gift) })}</Txt>}
            {gift && (gift.chest !== 'big' || (chest.opened && !chest.hidden)) && (
              <Pop at={gift.chest === 'big' ? 0 : gift.chest ? JOINS + SMALL_MS : dayAt + 200} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Txt kind="button" center>
                  {fill(s.puzzleGift, { g: giftText(gift) })}
                </Txt>
                {gift.lives > 0 && <GiftTime size={24} />}
              </Pop>
            )}
            {daily ? <Btn label={s.calendar} icon="calendar" color={t.card[5]} onPress={() => go({ name: 'days', day })} /> : (
              <>
                {stage && <Btn label={s.fromStage} color={t.card[1]} onPress={() => again(stage)} />}
                <Btn label={stage ? s.fromStart : s.again} color={stage ? t.card[3] : t.card[1]} onPress={() => again()} />
              </>
            )}
            <Btn label={s.home} quiet onPress={() => go({ name: 'home' })} />
          </Sheet>
        )}
      </Presence>
      {over && c.settled && chest.layer}
    </View>
  );
}
