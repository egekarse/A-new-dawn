import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { handFromHeight, measureWith, PAPERS, rebuild, unitFromTries, unitTyped, UNIT_LIMITS, type Hand, type Unit, type UnitKey } from '../engine/hand';
import { getState, update, useStore } from '../store';
import { Hello } from '../draw/Hello';
import { UnitMark } from '../draw/Hops';
import { buzz, useEnv, useLayout } from '../ui/env';
import { Appear, Button, Icon, LengthField, Notice, T, Tap } from '../ui/kit';
import { Ask, Page, useNav, panels } from '../ui/panels';
import { RADIUS, useTheme } from '../ui/theme';
import { Row } from './parts';
import { Ruler } from './Ruler';

const UNITS: UnitKey[] = ['span', 'thumb', 'pace'];

/** Save one unit. Without a hand yet, the others start from an average grown-up and say so by their wide range. */
function saveUnit(key: UnitKey, u: Unit) {
  const hand: Hand = getState().hand ?? handFromHeight(1700, 'average');
  update(() => ({ hand: { ...hand, [key]: u } }));
}

/** What the app knows about your hand, and how sure it is. */
export function HandPage() {
  const c = useTheme();
  const { t, f } = useEnv();
  const nav = useNav();
  const { large } = useLayout();
  const hand = useStore((s) => s.hand);
  const near = f.unit === 'cm' ? 1000 : 914.4;
  const nearText = f.unit === 'cm' ? '1 m' : '3 ft';
  return (
    <Page title={t.hand.title}>
      {UNITS.map((k) => {
        const u = hand?.[k];
        const m = u && measureWith(k, u, [near / u.mm]);
        return (
          <View key={k} style={{ backgroundColor: c.surface, borderRadius: RADIUS.m, padding: 16, gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <UnitMark kind={k} size={36} color={c.link} />
              <View style={{ flex: 1 }}>
                <T kind="strong">{t.hand[k]}</T>
                {u && <T kind="small" color={c.soft}>{u.checks.length ? t.hand.checks(u.checks.length) : t.hand.from[u.from]}</T>}
              </View>
              {u && !large && <T kind="head" accessibilityRole="text">{f.len(u.mm)}</T>}
            </View>
            {u && large && <T kind="head" accessibilityRole="text">{f.len(u.mm)}</T>}
            {m && <T kind="small" color={c.soft}>{t.hand.within(f.len(m.err), nearText)}</T>}
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Button style={{ flexGrow: 1 }} kind={k === 'span' && (!u || ((u.from === 'height' || u.from === 'average') && !u.checks.length)) ? 'main' : 'quiet'} title={t.hand.set} label={`${t.hand.set}: ${t.hand[k]}`} onPress={() => (u?.checks.length
                ? nav.open(<Ask title={t.hand.again} body={t.hand.againBody} actions={[{ title: t.hand.set, kind: 'main', onPress: () => nav.open(<SetPage unit={k} />) }, { title: t.common.cancel, onPress: () => {} }]} />, { small: true })
                : nav.open(<SetPage unit={k} />))} testID={`set-${k}`} />
              {u && u.checks.length > 0 && <Button style={{ flexGrow: 1 }} kind="quiet" title={t.hand.reset} onPress={() => nav.open(
                <Ask title={`${t.hand.reset}?`} body={t.hand.againBody} actions={[{ title: t.hand.reset, kind: 'danger', onPress: () => saveUnit(k, rebuild(k, { ...u, checks: [] })) }, { title: t.common.cancel, onPress: () => {} }]} />, { small: true })} />}
            </View>
          </View>
        );
      })}
      <T color={c.soft}>{t.hand.why}</T>
    </Page>
  );
}

/** Set one unit: type it, or for the span use a sheet of paper and the screen ruler. */
function SetPage({ unit, onDone }: { unit: UnitKey; onDone?: () => void }) {
  const c = useTheme();
  const { t, f } = useEnv();
  const nav = useNav();
  const paper = useStore((s) => s.settings.paper);
  const [way, setWay] = useState<'pick' | 'type' | 'paper'>(unit === 'span' ? 'pick' : 'type');
  const [mm, setMm] = useState<number | null>(null);
  const [tries, setTries] = useState<number[]>([]);
  const { height: tall } = useWindowDimensions();
  const [lo, hi] = UNIT_LIMITS[unit];
  const good = mm !== null && mm >= lo && mm <= hi;
  const finish = (u: Unit) => {
    saveUnit(unit, u);
    buzz('done');
    nav.close();
    onDone?.();
  };
  const half = PAPERS[paper].long / 2;
  // The line waits near where this hand is expected to end.
  const [past, setPast] = useState(() => Math.max(20, Math.round((getState().hand?.span.mm ?? 200) - half)));
  const span = half + past;
  const spanOk = span >= lo && span <= hi;
  return (
    <Page title={t.hand[unit]}>
      {way === 'pick' && (
        <View style={{ gap: 10 }}>
          <T kind="head">{t.hand.howTo}</T>
          <Row icon="ruler" title={t.hand.typeIt} sub={t.hand.typeItBody} onPress={() => setWay('type')} />
          <Row icon="file-text" title={t.hand.paper} sub={t.hand.paperBody} onPress={() => setWay('paper')} />
        </View>
      )}
      {way === 'type' && (
        <Appear style={{ gap: 16 }}>
          <T>{unit === 'span' ? t.hand.typeSpan : unit === 'thumb' ? t.hand.typeThumb : t.hand.typePace}</T>
          <LengthField label={t.hand[unit]} mm={mm} onChange={setMm} onSubmit={() => good && finish(unitTyped(unit, mm!))} testID="unit-input" />
          {mm !== null && !good && <Notice kind="small" color={c.bad}>{t.hand.limits(f.len(lo), f.len(hi))}</Notice>}
          <Button title={t.common.save} icon="check" disabled={!good} onPress={() => finish(unitTyped(unit, mm!))} testID="unit-save" />
        </Appear>
      )}
      {way === 'paper' && (
        <Appear style={{ gap: 18 }}>
          <Numbered n={1} text={t.hand.paperStep1(paper === 'a4' ? 'A4' : t.units.letter)} />
          <Numbered n={2} text={t.hand.paperStep2} />
          <Ruler mm={past} onChange={setPast} height={Math.max(340, Math.min(tall - 150, 780))} body="">
            {tries.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {tries.map((x, i) => (
                  <Tap key={i} label={`${t.common.remove}: ${f.len(x)}`} onPress={() => setTries(tries.filter((_, j) => j !== i))}
                    style={{ flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: c.wash }}>
                    <T kind="strong">{f.len(x)}</T>
                    <Icon name="x" size={16} color={c.soft} />
                  </Tap>
                ))}
              </View>
            )}
            <T kind="small" color={spanOk ? c.soft : c.bad}>{spanOk ? t.hand.tryMore : t.hand.limits(f.len(lo), f.len(hi))}</T>
            <Button kind="quiet" title={`${t.hand.another} (${f.len(span)})`} disabled={!spanOk || tries.length >= 5} onPress={() => { setTries([...tries, span]); buzz(); }} />
            <Button title={t.hand.enough} icon="check" disabled={!spanOk && !tries.length} onPress={() => finish(unitFromTries('span', tries.length ? tries : [span]))} />
          </Ruler>
        </Appear>
      )}
    </Page>
  );
}

function Numbered({ n, text }: { n: number; text: string }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <T kind="head" color={c.link} style={{ minWidth: 18 }}>{n}</T>
      <T style={{ flex: 1 }}>{text}</T>
    </View>
  );
}

/** First run: height in, a first guess out, then straight to work. */
export function StartView() {
  const c = useTheme();
  const { t, f } = useEnv();
  const nav = useNav();
  const [step, setStep] = useState<'hello' | 'height' | 'guess'>('hello');
  const [height, setHeight] = useState<number | null>(null);
  const hand = useStore((s) => s.hand);
  // "1,75" means metres, even though the field says cm.
  const real = height === null ? null : f.unit === 'cm' ? (height > 10 && height < 25 ? height * 100 : height) : height;
  const ok = real !== null && real >= 1000 && real <= 2300;
  const at = useRef(step);
  at.current = step;
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (panels.open || at.current === 'hello') return false;
      setStep(at.current === 'guess' ? 'height' : 'hello');
      return true;
    });
    return () => sub.remove();
  }, []);
  const begin = () => update(() => ({ started: true }));
  const guess = () => {
    if (!ok) return;
    update(() => ({ hand: handFromHeight(real!) }));
    buzz('done');
    setStep('guess');
  };
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 24, maxWidth: 560, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
      <Hello step={step} />
      <Appear k={step} style={{ gap: 16 }}>
        {step === 'hello' && (
          <>
            <T kind="title" style={{ fontSize: 34, lineHeight: 42 }}>{t.start.title}</T>
            <T color={c.soft}>{t.start.body}</T>
            <Button title={t.start.go} icon="hand" onPress={() => setStep('height')} testID="start-go" />
            <Button kind="plain" title={t.start.look} onPress={begin} testID="start-look" />
          </>
        )}
        {step === 'height' && (
          <>
            <T kind="title">{t.start.heightTitle}</T>
            <T color={c.soft}>{t.start.heightBody}</T>
            <LengthField label={t.start.height} mm={height} onChange={setHeight} onSubmit={guess} autoFocus testID="height" />
            {height !== null && !ok && <T kind="small" color={height > 300 ? c.bad : c.soft}>{t.hand.limits(f.len(1000), f.len(2300))}</T>}
            <Button title={t.common.next} disabled={!ok} onPress={guess} testID="height-next" />
            <Button kind="plain" title={t.common.back} onPress={() => setStep('hello')} />
          </>
        )}
        {step === 'guess' && hand && (
          <>
            <T kind="title">{t.start.guessTitle(f.len(hand.span.mm, 0))}</T>
            <T color={c.soft}>{t.start.guessBody}</T>
            <Button title={t.start.check} icon="check" onPress={() => nav.open(<SetPage unit="span" onDone={begin} />)} testID="start-check" />
            <Button kind="quiet" title={t.start.skip} onPress={begin} testID="start-skip" />
          </>
        )}
      </Appear>
    </ScrollView>
  );
}

