import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { countText } from '../engine/format';
import { agreeing, CARD_LONG, learn, looksWrong, possible, measureWith, measureWithFixed, PAPERS, tape, type UnitKey } from '../engine/hand';
import type { Measure } from '../engine/types';
import { getState, update, useStore } from '../store';
import { Hops, UnitMark, type HopKind } from '../draw/Hops';
import { buzz, say, useEnv, useLayout } from '../ui/env';
import { Button, Icon, IconButton, LengthField, NATIVE, Notice, Pair, T, Tap } from '../ui/kit';
import { useBack, useNav } from '../ui/panels';
import { RADIUS, useTheme } from '../ui/theme';
import { Ruler } from './Ruler';
import { SavePage } from './Save';
import { AgainstRow } from './Against';
import { HandPage } from './Hand';

type Mode = HopKind | 'ruler';
const MODES: Mode[] = ['span', 'thumb', 'pace', 'paper', 'card', 'ruler'];
const isBody = (m: Mode): m is UnitKey => m === 'span' || m === 'thumb' || m === 'pace';
const PARTS = [0, 0.25, 0.5, 0.75] as const;

type Count = { whole: number; part: number; done: number[] };
type Tally = Count & { undo: Count[]; taped: Measure | null };
const EMPTY: Tally = { whole: 0, part: 0, done: [], undo: [], taped: null };

/** Counting spans, thumbs, steps, sheets or cards, and what they add up to. */
export function MeasureView({ onUse }: { onUse?: (m: Measure) => void }) {
  const c = useTheme();
  const { t, f } = useEnv();
  const nav = useNav();
  const { wide, short, width, height } = useLayout();
  // Side by side only when that leaves both halves a good shape; an unfolded phone is better stacked.
  const beside = wide && (height < 720 || width >= 1000);
  const hand = useStore((s) => s.hand);
  const paper = useStore((s) => s.settings.paper);
  const [mode, setMode] = useState<Mode>('span');
  // Each way of measuring keeps its own count, so a look at another one loses nothing.
  const [tallies, setTallies] = useState<Partial<Record<Mode, Tally>>>({});
  const { whole, part, done, undo } = tallies[mode] ?? EMPTY;
  const taped = tallies[mode]?.taped ?? null;
  const [rulerMm, setRulerMm] = useState(30);
  const [box, setBox] = useState({ w: 320, h: 200 });

  const now = whole + part;
  // One short of the last count may be a slip, or just the tap before the last. A pause tells them apart.
  const [rested, setRested] = useState(false);
  useEffect(() => {
    setRested(false);
    const id = setTimeout(() => setRested(true), 1300);
    return () => clearTimeout(id);
  }, [now]);
  // Partway through a second count, the first one still stands: half a count is not a shorter length.
  const least = Math.min(...done);
  const partway = done.length > 0 && now > 0 && (now < least - 1.1 || (now < least - 0.75 && !rested));
  const counts = now > 0 && !partway ? [...done, now] : done;
  /** Every change to the count goes through here, so every one can be taken back. */
  const put = (next: Partial<Tally>) =>
    setTallies((all) => {
      const old = all[mode] ?? EMPTY;
      return { ...all, [mode]: { ...old, taped: null, ...next, undo: [...old.undo, { whole: old.whole, part: old.part, done: old.done }].slice(-200) } };
    });
  const reset = () => setTallies((all) => ({ ...all, [mode]: EMPTY }));

  let result: Measure | null = null;
  if (mode === 'ruler') result = { mm: rulerMm, err: 1, how: 'ruler' };
  else if (counts.length) {
    if (!isBody(mode)) result = measureWithFixed(mode, mode === 'paper' ? PAPERS[paper].long : CARD_LONG, counts);
    else if (hand) result = measureWith(mode, hand[mode], counts);
  }
  const agree = agreeing(counts);
  const shown = taped ?? result;
  const tellCounts = partway ? t.measure.nth(done.length + 1, t.units.count[mode as HopKind](countText(now, f.comma), now <= 1)) : agree.counts.length < counts.length ? t.measure.leftOut(agree.counts.length, counts.length) : t.measure.goes(counts.length);
  const unit = isBody(mode) && hand ? hand[mode] : null;
  const rough = (unit?.from === 'height' || unit?.from === 'average') && unit.checks.length === 0;
  const needsHand = isBody(mode) && !hand;

  const hop = () => {
    if (whole >= 199) return;
    buzz();
    put({ whole: whole + 1 });
  };
  const back = () => {
    const last = undo[undo.length - 1];
    if (last) setTallies((all) => ({ ...all, [mode]: { ...last, taped: null, undo: undo.slice(0, -1) } }));
  };
  const again = () => {
    put({ done: [...done, now], whole: 0, part: 0 });
  };
  const finish = () => {
    if (!shown) return;
    if (onUse) onUse(shown);
    else nav.open(<SavePage measure={shown} onSaved={reset} />);
  };

  const paperName = paper === 'a4' ? 'A4' : t.units.letter;
  const ends = shown && f.ends(shown);
  // The big number shrinks to fit narrow phones; a browser will not do that by itself.
  const big = shown ? Math.floor(Math.min(short ? 46 : 64, (box.w - 48) / (f.measure(shown).length * 0.56))) : 64;
  const per = shown && result?.count ? shown.err / (result.mm / result.count) : 0;

  // Said after each tap: the count first, because that is what someone who cannot see the screen has to keep track of.
  const spoken = mode !== 'ruler' && shown && ends && counts.length ? t.a11y.counted(partway ? tellCounts : taped ? t.measure.byTape : `${t.units.count[mode](countText(counts[counts.length - 1]!, f.comma), counts[counts.length - 1]! <= 1)}${counts.length > 1 ? `. ${tellCounts}` : ''}`, f.measure(shown), ends[0], ends[1]) : '';
  const heard = useRef(spoken);
  useEffect(() => {
    if (spoken && spoken !== heard.current) say(spoken);
    heard.current = spoken;
  }, [spoken]);

  const modes = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} accessibilityRole="radiogroup" accessibilityLabel={t.measure.ways}>
      {MODES.map((m) => {
        const on = m === mode;
        const fg = on ? c.ground : c.ink;
        return (
          <Tap key={m} role="radio" state={{ selected: on }} label={t.units[m]} onPress={() => setMode(m)} style={[st.mode, { backgroundColor: on ? c.ink : c.surface }]}>
            {m === 'ruler' ? <Icon name="ruler" size={18} color={on ? c.ground : c.link} /> : <UnitMark kind={m} size={20} color={on ? c.ground : c.link} />}
            <T kind="small" color={fg}>{t.units[m]}</T>
          </Tap>
        );
      })}
    </ScrollView>
  );

  if (mode === 'ruler') {
    return (
      <View style={{ flex: 1, gap: 12 }}>
        {modes}
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
          <Ruler mm={rulerMm} onChange={setRulerMm} height={Math.max(260, Math.min(460, height - 420))}>
            <View style={{ gap: 14 }}>
              {!onUse && <AgainstRow shown={shown} />}
              <Button title={onUse ? t.measure.use : t.common.save} icon="check" onPress={finish} />
            </View>
          </Ruler>
        </ScrollView>
      </View>
    );
  }

  const field = needsHand ? (
    <View style={[st.field, { backgroundColor: c.tape, justifyContent: 'center', gap: 12 }]}>
      <T kind="title" color={c.onTape}>{t.measure.setUp}</T>
      <T color={c.onTapeSoft}>{t.measure.setUpBody}</T>
      <Button kind="onTape" title={t.hand.set} onPress={() => nav.open(<HandPage />)} />
    </View>
  ) : (
    <View style={{ flex: 1 }}>
      <Tap fill testID="hop-field" onPress={hop} label={!spoken ? t.measure.tap[mode] : NATIVE ? spoken : `${spoken}. ${t.measure.tap[mode]}`} hint={spoken ? t.measure.tap[mode] : undefined} style={[st.field, { backgroundColor: c.tape }]}>
        <View style={{ gap: 2, paddingRight: 48 }}>
          {shown && ends ? (
            <>
              <T kind="huge" color={c.onTape} numberOfLines={1} adjustsFontSizeToFit testID="reading" style={{ fontSize: big, lineHeight: Math.ceil(big * 1.2) }}>{f.measure(shown)}</T>
              <T kind="strong" color={c.onTape} aria-live={NATIVE ? undefined : 'polite'}>{t.measure.between(ends[0], ends[1])}</T>
              <T kind="small" color={c.onTapeSoft}>
                {taped ? t.measure.byTape : partway || counts.length > 1 ? tellCounts : t.units.count[mode](countText(counts[0]!, f.comma), counts[0]! <= 1)}
              </T>
            </>
          ) : (
            <>
              <T kind="title" color={c.onTape} accessibilityRole="text">{t.measure.tap[mode]}</T>
              <T color={c.onTapeSoft}>{mode === 'paper' ? t.units.how.paper(paperName) : t.units.how[mode]}</T>
            </>
          )}
        </View>
        <View style={{ flex: 1, minHeight: 60, justifyContent: 'flex-end' }} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
          <Hops kind={mode} count={now} err={now ? per : 0} width={box.w} height={Math.min(box.h, 220)} />
        </View>
      </Tap>
      {undo.length > 0 && (
        <View style={{ position: 'absolute', right: 12, top: 12 }}>
          <IconButton icon="undo-2" label={t.measure.minusOne} onPress={back} color={c.onTape} bg={c.tapeDeep} />
        </View>
      )}
    </View>
  );

  const saveBtn = <Button title={onUse ? t.measure.use : t.common.save} icon="check" disabled={!shown} onPress={finish} testID="measure-save" />;
  const controls = !needsHand && (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 8 }}>
        <T kind="small" color={c.soft}>{t.measure.leftover}</T>
        <View style={{ flexDirection: 'row', gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={t.measure.leftoverHint[mode]}>
          {PARTS.map((q) => {
            const on = part === q;
            return (
              <View key={q} style={{ flex: 1 }}>
                <Tap role="radio" state={{ selected: on }} label={t.measure.parts[q]} testID={`part-${q}`}
                  onPress={() => { if (q !== part) put({ part: q }); buzz(); }}
                  style={[st.part, { backgroundColor: on ? c.ink : c.surface }]}>
                  <T kind="num" color={on ? c.ground : c.ink}>{q === 0 ? '0' : countText(q, f.comma)}</T>
                </Tap>
              </View>
            );
          })}
        </View>
      </View>
      {agree.apart && !taped && (
        <View style={[st.hint, { backgroundColor: c.warnWash }]}>
          <Icon name="circle-question-mark" size={20} color={c.warn} />
          <Notice kind="small" color={c.warn} style={{ flex: 1 }}>{t.measure.apart}</Notice>
        </View>
      )}
      {!onUse && <AgainstRow shown={shown} />}
      {rough && shown && !taped && !agree.apart && (
        <Tap onPress={() => nav.open(<HandPage />)} style={[st.hint, { backgroundColor: c.wash }]}>
          <Icon name="hand" size={20} color={c.link} />
          <T kind="small" style={{ flex: 1 }}>{t.measure.rough}</T>
          <Icon name="chevron-right" size={18} color={c.link} />
        </Tap>
      )}
      <Pair>
        <Button kind="quiet" title={t.measure.again} disabled={!now || !!taped} onPress={again} />
        {isBody(mode) && (
          <Button kind="quiet" title={t.measure.checkTape} disabled={!counts.length || !!taped}
            onPress={() => nav.open(<TapePage unit={mode} counts={agree.counts} onTape={(m) => put({ taped: m })} />, { small: true })} />
        )}
      </Pair>
      {!beside && saveBtn}
    </View>
  );

  return (
    <View style={{ flex: 1, gap: 12 }}>
      {modes}
      {beside ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 20, paddingHorizontal: 20, paddingBottom: 20 }}>
          <View style={{ flex: 1.4 }}>{field}</View>
          {controls && (
            <View style={{ flex: 1, gap: 14 }}>
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', gap: 14 }}>
                {unit && isBody(mode) && height >= 480 ? (
                  <Tap onPress={() => nav.open(<HandPage />)} label={`${t.measure.yours[mode]}: ${f.len(unit.mm)}`} style={{ backgroundColor: c.surface, borderRadius: RADIUS.m, padding: 16, gap: 2 }}>
                    <T kind="small" color={c.soft}>{t.measure.yours[mode]}</T>
                    <T kind="title" accessibilityRole="text">{f.len(unit.mm)}</T>
                  </Tap>
                ) : <View />}
                {controls}
              </ScrollView>
              {saveBtn}
            </View>
          )}
        </View>
      ) : (
        // Fills the screen when it can, and scrolls when the phone is small or the text is large.
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, gap: 14, paddingHorizontal: 20, paddingBottom: 16 }}>
          <View style={{ flexGrow: 1, flexShrink: 0, flexBasis: short ? 236 : 260 }}>{field}</View>
          {controls}
        </ScrollView>
      )}
    </View>
  );
}

/** The same counting, opened for one particular side of a place or thing. */
export function MeasurePage({ target, onUse }: { target: string; onUse: (m: Measure) => void }) {
  const c = useTheme();
  const { t } = useEnv();
  const back = useBack();
  const { close } = useNav();
  const { wide } = useLayout();
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.ground, paddingBottom: wide ? 0 : inset.bottom }}>
      <PageBar title={target} onBack={back} label={t.common.back} />
      <MeasureView onUse={(m) => { onUse(m); close(); }} />
    </View>
  );
}

function PageBar({ title, onBack, label }: { title: string; onBack: () => void; label: string }) {
  const { wide } = useLayout();
  return (
    <SafeTop off={wide}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8 }}>
        <IconButton icon="chevron-left" label={label} onPress={onBack} />
        <T kind="head" style={{ flex: 1 }} numberOfLines={2}>{title}</T>
      </View>
    </SafeTop>
  );
}

/** Compare a count with a real tape, and learn from it. */
function TapePage({ unit, counts, onTape }: { unit: UnitKey; counts: number[]; onTape: (m: Measure) => void }) {
  const c = useTheme();
  const { t, f } = useEnv();
  const { close, toast } = useNav();
  const [mm, setMm] = useState<number | null>(null);
  const [odd, setOdd] = useState(false);
  const save = () => {
    const hand = getState().hand;
    if (!mm || !hand) return;
    // When the counts disagree, the tape tells which one was right. Their average would be no count at all.
    const right = mm / hand[unit].mm;
    const near = [...counts].sort((a, b) => Math.abs(a - right) - Math.abs(b - right))[0]!;
    const count = agreeing(counts).apart ? near : counts.reduce((a, b) => a + b, 0) / counts.length;
    const check = { count, mm, at: Date.now() };
    if (!odd && (looksWrong(unit, hand[unit], check) || !possible(unit, check))) return setOdd(true);
    if (!possible(unit, check)) {
      onTape(tape(mm)); // the tape may well be right, the count cannot be
      close();
      return;
    }
    const next = learn(unit, hand[unit], check);
    const diff = next.mm - hand[unit].mm;
    update(() => ({ hand: { ...hand, [unit]: next } }));
    buzz('done');
    onTape(tape(mm));
    close();
    toast(Math.abs(diff) < 0.5 ? t.tape.same : t.tape.learned[unit](f.fine(diff), diff > 0));
  };
  return (
    <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 24, gap: 14 }} keyboardShouldPersistTaps="handled">
      <T kind="head">{t.tape.title}</T>
      <T color={c.soft}>{t.tape.body}</T>
      <LengthField label={t.tape.field} mm={mm} onChange={(v) => { setMm(v); setOdd(false); }} onSubmit={save} testID="tape-input" />
      {odd && <Notice kind="strong" color={c.warn} urgent>{t.tape.odd}</Notice>}
      <Button title={odd ? t.tape.saveAnyway : t.common.save} onPress={save} disabled={!mm} testID="tape-save" />
      <Button kind="quiet" title={t.common.cancel} onPress={close} />
    </ScrollView>
  );
}

function SafeTop({ children, off }: { children: React.ReactNode; off: boolean }) {
  const inset = useSafeAreaInsets();
  return <View style={{ paddingTop: off ? 0 : inset.top }}>{children}</View>;
}

const st = StyleSheet.create({
  mode: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderRadius: 22, paddingHorizontal: 14 },
  field: { flex: 1, borderRadius: RADIUS.l, padding: 20, overflow: 'hidden', gap: 8 },
  part: { minHeight: 48, borderRadius: RADIUS.s, alignItems: 'center', justifyContent: 'center' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: RADIUS.s, padding: 12 },
});
