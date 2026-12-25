import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { blobsOf, newGame, points, STONE, type Game, type Pair } from '../engine/game';
import { hashSeed } from '../engine/rng';
import { shapeKey } from '../engine/shape';
import { fill, num, useLang, useStrings } from '../i18n';
import { pairPicture } from '../share';
import { getData, streakOf, update, useStore } from '../store';
import { Btn, IconBtn, Sheet } from '../ui/controls';
import { Glyph } from '../ui/Glyph';
import { ShapeStrip } from '../ui/ShapeStrip';
import { Txt } from '../ui/text';
import { useTheme } from '../ui/theme';
import { openDay, useGame } from '../useGame';
import type { Go } from './nav';
import { Scissors, Table, useFrame } from './Table';

const newSeed = () => (Date.now() ^ (Math.random() * 2 ** 31)) | 0;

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
      return { best: Math.max(d.best, g.score), endless: null };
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
  const firstTime = best === 0 && results.length === 0 && g.placed < 2;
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
              <Txt kind="small">{daily ? fill(s.piecesLeft, { n: left }) : best > 0 ? fill(s.best, { n: num(Math.max(best, g.score), lang) }) : ''}</Txt>
            </>
          )}
        </View>
        <View style={{ height: 6 }} />
        <ShapeStrip g={g} width={layout.info.w} height={Math.max(36, Math.min(92, layout.info.h - 58))} onPress={() => setSheet('used')} />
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
