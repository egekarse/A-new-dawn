import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { checkStep, isComplete, leansOn, nearestFix, statusOf, straightRun, stripped, tightFor } from '../engine/check';
import { COMFORT } from '../engine/solve';
import type { Field, Measure, PartResult, Place } from '../engine/types';
import { update, useStore } from '../store';
import { MoveArt } from '../draw/MoveArt';
import { useEnv, useLayout } from '../ui/env';
import { Appear, Button, Choice, Icon, IconButton, T } from '../ui/kit';
import { Page, useNav } from '../ui/panels';
import { RADIUS, useTheme } from '../ui/theme';
import { spareText } from './Fit';
import { HandPage } from './Hand';
import { MeasurePage } from './Measure';
import { PlacePage } from './PlaceEditor';
import { STATUS_ICON, useStatusLook } from './parts';

/** One place up close: how to get the thing past it, and how sure that is. */
export function StepPage({ placeId }: { placeId: string }) {
  const c = useTheme();
  const env = useEnv();
  const { t, f } = env;
  const nav = useNav();
  const { width, wide, height } = useLayout();
  const place = useStore((s) => s.places.find((p) => p.id === placeId));
  const item = useStore((s) => s.draft);
  const guessed = useStore((s) => !s.hand || (s.hand.span.from !== 'tries' && s.hand.span.from !== 'typed' && !s.hand.span.checks.length));
  const cornered = useStore((s) => s.places.some((p) => p.kind === 'corner' && s.way.includes(p.id)));
  const [picked, setPicked] = useState<number | null>(null);
  const [replay, setReplay] = useState(0);
  useEffect(() => {
    if (!place) nav.close(); // it was deleted from its own editor
  }, [place, nav]);
  if (!place || !isComplete(place))
    return (
      <Page title={place?.name ?? ''}>
        {place && <T>{t.fit.missing}</T>}
        {place && <Button title={t.detail.editPlace} icon="pencil" onPress={() => nav.open(<PlacePage place={place} />)} />}
      </Page>
    );

  const r = checkStep(item, place);
  const k = picked !== null && picked < r.parts.length ? picked : r.deciding;
  const part = r.parts[k]!;
  const w = Math.min(560, wide ? width - 32 : width) - 40;
  // Only worth saying when a slightly smaller one would do.
  const near = r.margin < 0 ? nearestFix(item, [place]) : null;
  const fix = near && near.cut < item[near.side].mm * 0.25 ? near : null;
  const light = r.margin < 0 ? stripped(item) : null;
  const run = cornered ? null : straightRun(place, r); // a corner on the way in already says where the wall is
  const partName = (p: PartResult) => (place.kind === 'stairs' && p.part === 'through' ? t.detail.parts.flight : t.detail.parts[p.part]);
  const fields = t.place.fields[place.kind] as Record<string, string>;
  const how = part.margin < 0 && part.high < 0 ? (part.part === 'inside' ? t.detail.noRoom : t.detail.noWay) : moveText(env, part);
  const blur = r.status === 'unsure' ? r.blur : undefined;
  const lean = leansOn(item, place, r);
  const nameOf = (on: 'item' | 'place', field: string) => (on === 'place' ? fields[field]! : field === 'diag' ? t.fit.diag : t.fit.size[field as 'w']);
  const again = (blur: { on: 'item' | 'place'; field: string }) => {
    const label = nameOf(blur.on, blur.field);
    nav.open(<MeasurePage target={t.measure.forTarget(label, blur.on === 'place' ? place.name : t.fit.kinds[item.kind])} onUse={(m: Measure) =>
      update((s) => blur.on === 'place'
        ? { places: s.places.map((p): Place => (p.id === place.id ? { ...p, own: true, m: { ...p.m, [blur.field as Field]: m } } : p)) }
        : { draft: { ...s.draft, [blur.field]: m } })} />);
  };

  const banner = <Banner part={part} text={how} tight={tightFor(place)} />;
  const tall = Math.hypot(item.h.mm, Math.min(item.w.mm, item.d.mm));

  return (
    <Page title={place.name} right={<IconButton icon="pencil" label={t.detail.editPlace} onPress={() => nav.open(<PlacePage place={place} />)} />}>
      {r.parts.length > 1 && (
        <Choice label={place.name} value={String(k)} onChange={(x) => setPicked(Number(x))}
          options={r.parts.map((p, i) => ({ key: String(i), title: partName(p), icon: p.margin < 0 ? 'circle-x' : p.low < 0 ? 'circle-question-mark' : 'circle-check' }))} />
      )}
      {height < 440 && banner}
      <View>
        <MoveArt item={item} place={place} part={part} width={w} height={Math.min(320, w * 0.82)} label={`${t.a11y.drawing}. ${how}`} replayKey={replay} />
        <View style={{ position: 'absolute', right: 0, bottom: 0 }}>
          <IconButton icon="rotate-ccw" label={t.common.replay} bg={c.surface} onPress={() => setReplay(replay + 1)} />
        </View>
      </View>
      <Appear k={`${k}${part.pose.move}`} style={{ gap: 16 }}>
        {height >= 440 && banner}
        <SpareBar part={part} />
      </Appear>
      {blur && (
        <View style={{ gap: 12 }}>
          <T>{(blur.on === 'place' ? t.detail.blurPlace : t.detail.blurItem)(nameOf(blur.on, blur.field))}</T>
          <Button title={t.detail.remeasure} icon="hand" onPress={() => again(blur)} testID="remeasure" />
        </View>
      )}
      {lean && (
        <View style={{ gap: 12 }}>
          <T>{lean.why === 'once' ? t.detail.once(nameOf(lean.on, lean.field)) : t.detail.guessed}</T>
          {lean.why === 'rough' && guessed ? (
            <Button kind="quiet" title={t.hand.set} icon="hand" onPress={() => nav.open(<HandPage />)} />
          ) : (
            <Button kind="quiet" title={t.detail.remeasure} icon="hand" onPress={() => again(lean)} testID="remeasure" />
          )}
        </View>
      )}
      {run && <T>{t.detail.run(f.len(run))}</T>}
      {fix && <T>{t.detail.fix[fix.side](f.len(fix.max))}</T>}
      {part.stand && part.margin < COMFORT && <T>{(UPRIGHT.includes(part.pose.move) ? t.detail.standUp : t.detail.turnOver)(f.len(part.stand))}</T>}
      {place.kind === 'spot' && !place.free && item.turn === 'any' && item.h.mm > Math.max(item.w.mm, item.d.mm) && tall >= 2300 && <T>{t.detail.raiseRoom(f.len(tall))}</T>}
      {item.kind === 'mattress' && r.status !== 'fits' && <T>{t.detail.stiff}</T>}
      {light && <T>{['fits', 'snug'].includes(checkStep(light, place).status) ? t.detail.strippedOk : t.detail.strippedNo}</T>}
      {r.margin >= 0 && r.status !== 'unsure' && <T kind="small" color={c.soft}>{t.detail.allow}</T>}
      {place.kind === 'spot' && !!place.air && <T kind="small" color={c.soft}>{t.detail.air(f.len(place.air))}</T>}
      {place.kind === 'stairs' && <T kind="small" color={c.soft}>{t.detail.stairsNote}</T>}
    </Page>
  );
}

/** What to do here, in one line. */
function Banner({ part, text, tight }: { part: PartResult; text: string; tight: number }) {
  const status = statusOf(part.margin, part.low, part.high, tight);
  const look = useStatusLook(status);
  const env = useEnv();
  return (
    <View style={{ backgroundColor: look.bg, borderRadius: RADIUS.m, padding: 16, flexDirection: 'row', gap: 12 }}>
      <Icon name={STATUS_ICON[status]} size={26} color={look.fg} />
      <View style={{ flex: 1, gap: 2 }}>
        <T kind="strong">{status === 'unsure' ? env.t.fit.status.unsure : text}</T>
        <T kind="small" color={look.fg}>{spareText(env, { ...part, status })}</T>
        {status === 'unsure' && <T kind="small" style={{ marginTop: 4 }}>{env.t.detail.bestTry(text)}</T>}
      </View>
    </View>
  );
}

const UPRIGHT = ['asis', 'quarter', 'end'];
function moveText({ t, f }: ReturnType<typeof useEnv>, { pose, part, stand }: PartResult): string {
  const m = t.detail.moves;
  if (stand && UPRIGHT.includes(pose.move)) return m.standIn;
  const a = f.angle(pose.angle);
  switch (pose.move) {
    case 'tilt': return m.tilt(a);
    // Turned on the floor without tipping it at all: that is not leaning.
    case 'lean': return Math.max(...pose.R.slice(3, 6).map(Math.abs)) > 0.999 ? m.across : m.lean(a);
    case 'raise': return m.raise(a);
    case 'side': return part === 'inside' ? m.sideIn : m.side;
    default: return m[pose.move];
  }
}

/** Spare room as a band: left of the line is too big, right of it is room to spare. */
function SpareBar({ part }: { part: PartResult }) {
  const c = useTheme();
  const { t, f } = useEnv();
  const reach = Math.max(100, Math.abs(part.low), Math.abs(part.high)) * 1.12;
  const at = (x: number) => `${(50 + (x / reach) * 50).toFixed(2)}%` as const;
  const seg = (lo: number, hi: number, color: string) =>
    hi > lo ? <View style={{ position: 'absolute', left: at(lo), width: `${(((hi - lo) / reach) * 50).toFixed(2)}%`, top: 6, height: 16, backgroundColor: color, borderRadius: 4, minWidth: 4 }} /> : null;
  return (
    <View accessible accessibilityLabel={`${t.detail.range}: ${spareText({ t, f }, { ...part, status: part.low < 0 && part.high > 0 ? 'unsure' : 'fits' })}`} style={{ gap: 4 }}>
      <View style={{ height: 28, borderRadius: 8, backgroundColor: c.sunk, overflow: 'hidden' }}>
        {seg(part.low, Math.min(0, part.high), c.bad)}
        {seg(Math.max(0, part.low), part.high, c.ok)}
        <View style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: c.ink }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T kind="small" color={c.soft}>{t.fit.over(f.len(reach / 1.12, 0))}</T>
        <T kind="small" color={c.soft}>{t.fit.spare(f.len(reach / 1.12, 0))}</T>
      </View>
    </View>
  );
}
