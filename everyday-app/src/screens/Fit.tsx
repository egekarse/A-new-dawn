import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { bottleneck, stepFor, isComplete, largest, leansOn, straightRun, stripped } from '../engine/check';
import { listed } from '../engine/hand';
import type { Item, ItemKind, Place, Status, StepResult } from '../engine/types';
import { EXAMPLE_WAY, exampleHome, isExample, newId, TYPICAL, typicalItem } from '../store/model';
import { getState, update, useStore } from '../store';
import { BoxArt } from '../draw/MoveArt';
import { buzz, useEnv, useLayout, type Env } from '../ui/env';
import { Appear, Button, Icon, LengthField, Pair, T, Tap, TextField, Unreadable } from '../ui/kit';
import { Page, useNav } from '../ui/panels';
import { RADIUS, useTheme } from '../ui/theme';
import { shareText } from '../ui/share';
import { ITEM_ICON, PLACE_ICON, Row, STATUS_ICON, useStatusLook } from './parts';
import { PlacePage } from './PlaceEditor';
import { StepPage } from './Step';
import { CarryFields } from './ThingEditor';

/** "4 cm to spare", "3 cm too big", or the honest in-between. */
export function spareText({ t, f }: Pick<Env, 't' | 'f'>, r: Pick<StepResult, 'status' | 'margin' | 'low' | 'high'>): string {
  if (r.status === 'unsure') return t.fit.maybe(f.fine(r.low), f.fine(r.high));
  return r.margin >= 0 ? t.fit.spare(f.fine(r.margin)) : t.fit.over(f.fine(r.margin));
}

function addExample(t: Env['t']) {
  const n = t.place.names;
  update((s) => ({
    places: [...s.places.filter((p) => !isExample(p)), ...exampleHome({ door: n.opening, lift: n.lift, corner: n.corner, niche: n.spot, boot: n.boot }).filter((e) => !s.places.some((p) => p.id === e.id && !isExample(p)))],
    way: [...new Set([...s.way, ...EXAMPLE_WAY])],
  }));
}

export function FitView() {
  const c = useTheme();
  const env = useEnv();
  const { t } = env;
  const nav = useNav();
  const { wide, width, short } = useLayout();
  const draft = useStore((s) => s.draft);
  const places = useStore((s) => s.places);
  const way = useStore((s) => s.way);
  const [typed, setTyped] = useState<Record<'w' | 'd' | 'h', boolean>>({ w: true, d: true, h: true });
  const [more, setMore] = useState(false);
  const lastWritten = useRef(draft);
  const bad = useRef(new Set<string>());
  const put = (d: Item) => {
    lastWritten.current = d;
    update(() => ({ draft: d }));
  };
  const set = (p: Partial<Item>) => put({ ...getState().draft, ...p });
  // When another screen puts a thing here, a field left empty before must not stay empty.
  useEffect(() => {
    if (draft !== lastWritten.current) setTyped({ w: true, d: true, h: true });
  }, [draft]);
  const opened = useStore((s) => s.items.find((i) => i.id === s.draft.id));
  const ready = typed.w && typed.d && typed.h;

  const pick = (kind: ItemKind) => {
    if (kind === draft.kind) return;
    const plain = typicalItem(draft.kind);
    const own = (['w', 'd', 'h'] as const).some((k) => plain[k].mm !== draft[k].mm);
    // Sizes somebody typed stay. Only our example sizes make way for the next example.
    const next = typicalItem(kind);
    const turn = draft.turn === plain.turn ? next.turn : draft.turn;
    put(own ? { ...next, w: draft.w, d: draft.d, h: draft.h, turn, diag: draft.diag, strip: draft.strip } : next);
    if (!own) setTyped({ w: true, d: true, h: true });
  };

  // Typing stays quick: the answers follow a moment later.
  const settled = useDeferredValue(draft);
  const { onWay, others, results } = useMemo(() => {
    const byId = new Map(places.map((p) => [p.id, p]));
    const on = way.flatMap((i) => byId.get(i) ?? []);
    const rest = places.filter((p) => !way.includes(p.id));
    const res = new Map(places.filter(isComplete).map((p) => [p.id, stepFor(settled, p)]));
    return { onWay: on, others: rest, results: res };
  }, [places, way, settled]);
  const wayResults = onWay.flatMap((p) => results.get(p.id) ?? []);
  const worst = bottleneck(wayResults);
  const bare = worst?.status === 'no' ? stripped(settled) : null;
  const bareOk = !!bare && onWay.every((p) => isComplete(p) && ['fits', 'snug'].includes(stepFor(bare, p).status));
  // A door with a wall close behind it stops long things, and only a corner on the way tells us about the wall.
  const run = onWay.some((p) => p.kind === 'corner') ? 0 : Math.max(0, ...onWay.map((p) => { const r = results.get(p.id); return (r && straightRun(p, r)) || 0; }));
  // Said once, for the first place whose "yes" rests on a single count or a guessed hand.
  const lean = useMemo(() => {
    if (worst?.status !== 'fits' && worst?.status !== 'snug') return null;
    for (const p of onWay) {
      const l = isComplete(p) && leansOn(settled, p, stepFor(settled, p));
      if (l) return { text: l.why === 'rough' ? t.detail.guessed : t.detail.once(l.on === 'item' ? t.fit.size[l.field as 'w'] : `${p.name}, ${(t.place.fields[p.kind] as Record<string, string>)[l.field]}`) };
    }
    return null;
  }, [onWay, settled, worst?.status, t]);
  // One unmeasured door is enough to not know, unless something else already stops it.
  const gap = onWay.find((p) => !isComplete(p));

  const art = (
    <View style={{ alignItems: 'center' }}>
      <BoxArt w={draft.w.mm} d={draft.d.mm} h={draft.h.mm} width={wide ? Math.min(420, width * 0.38) : Math.min(420, width - 40)} height={short ? 130 : wide ? 240 : 170}
        label={`${t.fit.kinds[draft.kind]}, ${env.f.measure(draft.w)} × ${env.f.measure(draft.d)} × ${env.f.measure(draft.h)}`} />
    </View>
  );
  const input = (
    <Unreadable.Provider value={bad.current}>
      <View style={{ gap: 16 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} accessibilityRole="radiogroup" accessibilityLabel={t.fit.name}>
          {(Object.keys(TYPICAL) as ItemKind[]).map((k) => {
            const on = draft.kind === k;
            return (
              <Tap key={k} role="radio" state={{ selected: on }} label={k === 'washer' ? t.a11y.washer : t.fit.kinds[k]} onPress={() => pick(k)}
                style={{ minHeight: 44, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: on ? c.ink : c.surface }}>
                <Icon name={ITEM_ICON[k]} size={18} color={on ? c.ground : c.soft} />
                <T kind="small" color={on ? c.ground : c.ink}>{t.fit.kinds[k]}</T>
              </Tap>
            );
          })}
        </ScrollView>
        {art}
        {opened && <T kind="head" center>{opened.name}</T>}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['w', 'd', 'h'] as const).map((k) => (
            <LengthField key={k} big testID={`dim-${k}`} label={t.fit.size[k]} mm={typed[k] ? draft[k].mm : null}
              onChange={(mm) => {
                setTyped((o) => ({ ...o, [k]: !!mm }));
                // Emptied: go back to an ordinary size, not to the last digit that was left.
                set({ [k]: mm ? listed(mm) : typicalItem(draft.kind)[k] });
              }} />
          ))}
        </View>
        {more && (
          <Appear>
            <CarryFields kind={draft.kind} turn={draft.turn} onTurn={(turn) => set({ turn })} diag={draft.diag} sides={draft} onDiag={(diag) => set({ diag })} strip={draft.strip ?? {}} onStrip={(strip) => set({ strip })} />
          </Appear>
        )}
        <Pair>
          <Button kind="quiet" title={more ? t.fit.less : t.fit.more} onPress={() => setMore(!more)} />
          <Button kind="quiet" icon="bookmark" title={t.common.save} label={t.fit.keep} disabled={!ready} onPress={() => (bad.current.size ? nav.toast(t.common.fixFirst) : nav.open(<KeepPage draft={draft} opened={opened} />, { small: true }))} />
        </Pair>
      </View>
    </Unreadable.Provider>
  );

  const line = (p: Place) => {
    const r = results.get(p.id);
    return r ? (
      <ResultRow key={p.id} place={p} r={r} onPress={() => nav.open(<StepPage placeId={p.id} />)} />
    ) : (
      <Row key={p.id} icon={PLACE_ICON[p.kind]} title={p.name} sub={t.fit.missing} onPress={() => nav.open(<PlacePage place={p} />)} />
    );
  };
  const at = places.find((p) => p.id === worst?.placeId)?.name ?? '';
  const verdict: Record<Status, string> = {
    fits: t.fit.getsIn, snug: t.fit.getsInSnug, unsure: t.fit.unsureAt(at), no: t.fit.stuck(at),
  };

  const answers = !places.length ? (
    <View style={{ gap: 12, paddingTop: 8 }}>
      <T kind="head">{t.fit.empty}</T>
      <T color={c.soft}>{t.fit.emptyBody}</T>
      <Button title={t.fit.addPlace} icon="plus" onPress={() => nav.open(<PlacePage />)} testID="add-place" />
      <Button kind="quiet" title={t.fit.example} onPress={() => addExample(t)} testID="example" />
    </View>
  ) : !ready ? (
    <T color={c.soft}>{t.fit.needSize}</T>
  ) : (
    <View style={{ gap: 20 }}>
      {onWay.length > 0 && (
        <View style={{ gap: 8 }}>
          {gap && worst?.status !== 'no' ? <Verdict status="unsure" title={t.fit.missing} sub={t.fit.first(gap.name)} /> : worst && <Verdict status={worst.status} title={verdict[worst.status]} sub={bareOk ? `${spareText(env, worst)}. ${t.detail.strippedOk}` : spareText(env, worst)} />}
          {!!run && worst?.status !== 'no' && <T kind="small" color={c.soft}>{t.detail.run(env.f.len(run))}</T>}
          {lean && !gap && <T kind="small" color={c.soft}>{lean.text}</T>}
          <T kind="small" color={c.soft} style={{ marginTop: 6 }}>{t.book.way}</T>
          {onWay.map(line)}
          {!gap && <Button kind="plain" title={t.fit.limits} onPress={() => nav.open(<LimitsPage />)} />}
        </View>
      )}
      {others.length > 0 && (
        <View style={{ gap: 8 }}>
          <T kind="small" color={c.soft}>{onWay.length ? t.book.places : t.book.allPlaces}</T>
          {others.map(line)}
        </View>
      )}
      <Button kind="quiet" title={t.fit.addPlace} icon="plus" onPress={() => nav.open(<PlacePage />)} />
    </View>
  );

  if (wide) {
    return (
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingTop: 0 }} keyboardShouldPersistTaps="handled">{input}</ScrollView>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingTop: 0 }}>{answers}</ScrollView>
      </View>
    );
  }
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingTop: 0, gap: 24 }} keyboardShouldPersistTaps="handled">
      {input}
      {answers}
    </ScrollView>
  );
}

function Verdict({ status, title, sub }: { status: Status; title: string; sub: string }) {
  const look = useStatusLook(status);
  return (
    <View accessible accessibilityLiveRegion="polite" testID="verdict" style={{ backgroundColor: look.bg, borderRadius: RADIUS.m, padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }}>
      <Icon name={STATUS_ICON[status]} size={30} color={look.fg} />
      <View style={{ flex: 1 }}>
        <T kind="head" color={look.fg} accessibilityRole="text">{title}</T>
        <T kind="small">{sub}</T>
      </View>
    </View>
  );
}

function ResultRow({ place, r, onPress }: { place: Place; r: StepResult; onPress: () => void }) {
  const env = useEnv();
  const { t } = env;
  const look = useStatusLook(r.status);
  const spare = spareText(env, r);
  return (
    <Row icon={PLACE_ICON[place.kind]} title={place.name} sub={r.status === 'unsure' ? t.fit.status.unsure : `${t.fit.status[r.status]}, ${spare}`} subColor={look.fg} label={t.a11y.result(place.name, t.fit.status[r.status], spare)} onPress={onPress}
      right={<Icon name={STATUS_ICON[r.status]} size={26} color={look.fg} />} />
  );
}

/** Name the thing and keep it in the notebook. */
function KeepPage({ draft, opened }: { draft: Item; opened?: Item }) {
  const { t } = useEnv();
  const { close, toast } = useNav();
  const [name, setName] = useState('');
  const saved = useRef(false);
  const renew = () => {
    update((s) => ({ items: s.items.map((i) => (i.id === opened!.id ? { ...draft, name: opened!.name, createdAt: opened!.createdAt } : i)) }));
    buzz('done');
    close();
    toast(t.fit.kept);
  };
  const save = () => {
    if (saved.current) return; // Enter pressed twice
    saved.current = true;
    const kept = { ...draft, id: newId(), name: name.trim() || t.fit.kinds[draft.kind], createdAt: Date.now() };
    update((s) => ({ items: [kept, ...s.items], draft: { ...kept } }));
    buzz('done');
    close();
    toast(t.fit.kept);
  };
  return (
    <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 24, gap: 14 }} keyboardShouldPersistTaps="handled">
      {opened && <Button title={t.fit.renew(opened.name)} icon="check" onPress={renew} />}
      <T kind="head">{opened ? t.fit.asNew : t.fit.keep}</T>
      <TextField label={t.common.name} value={name} onChange={setName} placeholder={t.fit.kinds[draft.kind]} maxLength={40} autoFocus={!opened} onSubmitEditing={save} returnKeyType="done" />
      <Button kind={opened ? 'quiet' : 'main'} title={t.common.save} icon="check" onPress={save} />
      <Button kind="quiet" title={t.common.cancel} onPress={close} />
    </ScrollView>
  );
}

const LIMIT_KINDS = ['sofa', 'wardrobe', 'table', 'mattress', 'fridge', 'box'] as const;
/** Below this width nobody would call it that any more. */
const LEAST: Record<(typeof LIMIT_KINDS)[number], number> = { sofa: 1200, wardrobe: 500, table: 800, mattress: 800, fridge: 500, box: 200 };

/** The largest of each kind that gets in: a list to take to the shop. */
function LimitsPage() {
  const c = useTheme();
  const { t, f } = useEnv();
  const { toast } = useNav();
  const places = useStore((s) => s.places);
  const way = useStore((s) => s.way);
  const lines = useMemo(() => {
    const on = way.flatMap((i) => places.find((p) => p.id === i) ?? []).filter(isComplete);
    return LIMIT_KINDS.map((k) => {
      const typical = typicalItem(k);
      // Shrink the places to the short end of their ranges, so the answer is one to rely on.
      const safe = on.map((p) => ({ ...p, m: Object.fromEntries(Object.entries(p.m).map(([key, m]) => [key, { ...m!, mm: m!.mm - m!.err }])) as Place['m'] }));
      const max = largest(typical, 'w', safe);
      const [name, w, d, h] = [t.fit.kinds[k], f.len(typical.w.mm), f.len(typical.d.mm), f.len(typical.h.mm)];
      if (max === null || max < LEAST[k]) {
        // The usual depth cannot pass at a sensible width, so say how deep it may be instead.
        const deep = largest(typical, 'd', safe);
        return { k, text: deep && deep >= typical.d.mm / 2 ? t.fit.limitDeep(name, f.len(deep), w, h) : t.fit.limitNone(name, d, h) };
      }
      return { k, text: max >= 6000 ? t.fit.limitAny(name, d, h) : t.fit.limitLine(name, f.len(max), d, h) };
    });
  }, [places, way, t, f]);
  return (
    <Page title={t.fit.limits} footer={<Button title={t.common.share} icon="share-2" onPress={async () => {
      const how = await shareText(t.fit.shareTitle, `${t.fit.shareTitle}\n\n${lines.map((l) => l.text).join('\n')}`);
      if (how === 'copied') toast(t.common.copied);
    }} />}>
      <T color={c.soft}>{t.fit.limitsBody}</T>
      <View style={{ gap: 8 }}>{lines.map((l) => <Row key={l.k} icon={ITEM_ICON[l.k]} title={l.text} />)}</View>
    </Page>
  );
}
