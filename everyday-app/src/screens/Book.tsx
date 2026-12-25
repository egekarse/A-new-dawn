import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Field, Item, Note, Place, Status } from '../engine/types';
import { PLACE_FIELDS } from '../engine/types';
import { bottleneck, isComplete, stepFor } from '../engine/check';
import { isExample } from '../store/model';
import { update, useStore } from '../store';
import { useEnv, useLayout } from '../ui/env';
import { Button, Icon, IconButton, Pair, T, TextField } from '../ui/kit';
import { Ask, useGuard, useNav } from '../ui/panels';
import { useTheme } from '../ui/theme';
import { ITEM_ICON, PLACE_ICON, Row, STATUS_ICON, useStatusLook } from './parts';
import { PlacePage } from './PlaceEditor';
import { SavePage } from './Save';
import { ThingPage } from './ThingEditor';

/** Everything that was kept: the way in, other places, things and loose lengths. */
export function BookView({ onCheck }: { onCheck: () => void }) {
  const c = useTheme();
  const { t, f, lang } = useEnv();
  const nav = useNav();
  const { wide } = useLayout();
  const { places, way, items, notes } = useStore((s) => s);
  const [q, setQ] = useState('');
  const low = (x: string) => x.toLocaleLowerCase(lang);
  const hit = (name: string) => !q.trim() || low(name).includes(low(q.trim()));
  const onWay = way.flatMap((i) => places.find((p) => p.id === i) ?? []).filter((p) => hit(p.name));
  const path = useMemo(() => way.flatMap((i) => places.find((p) => p.id === i) ?? []).filter(isComplete), [way, places]);
  const rest = places.filter((p) => !way.includes(p.id) && hit(p.name));
  const things = items.filter((i) => hit(i.name));
  const lengths = notes.filter((n) => hit(n.name));
  const total = places.length + items.length + notes.length;
  const none = total > 0 && !onWay.length && !rest.length && !things.length && !lengths.length;

  const dims = (p: Place) => {
    if (!Object.keys(p.m).length) return t.fit.missing;
    const all = (PLACE_FIELDS[p.kind] as readonly Field[]).filter((k) => p.m[k] || !(p.kind === 'stairs' && k === 'l'));
    const text = (ks: Field[]) => `${ks.map((k) => (p.m[k] ? f.num(p.m[k]!.mm) : '?')).join('\u00a0× ')}\u00a0${f.sym}`;
    const door = all.filter((k) => k === 'dw' || k === 'dh');
    return door.length ? t.book[p.kind === 'boot' ? 'mouthInside' : 'doorInside'](text(door), text(all.filter((k) => k !== 'dw' && k !== 'dh'))) : text(all);
  };
  // After a move another row lies under the finger. A second tap in the same spot still means the first one.
  const lastMove = useRef({ id: '', from: -1, by: 0, at: 0 });
  const move = (tapped: string, by: -1 | 1) =>
    update((s) => {
      const w = [...s.way];
      const last = lastMove.current;
      const from = w.indexOf(tapped);
      const same = Date.now() - last.at < 1200 && last.by === by && last.from === from && last.id !== tapped;
      const id = same ? last.id : tapped;
      lastMove.current = { id, from, by, at: Date.now() };
      const i = w.indexOf(id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= w.length) return {};
      [w[i], w[j]] = [w[j]!, w[i]!];
      return { way: w };
    });
  const placeRow = (p: Place, i?: number) => (
    <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <View style={{ flex: 1 }}>
        <Row icon={PLACE_ICON[p.kind]} title={p.name} sub={dims(p)} onPress={() => nav.open(<PlacePage place={p} />)} />
      </View>
      {i !== undefined && !q && onWay.length > 1 && (
        <View>
          <IconButton size={36} icon="chevron-up" label={`${t.common.up}: ${p.name}`} disabled={i === 0} onPress={() => move(p.id, -1)} />
          <IconButton size={36} icon="chevron-down" label={`${t.common.down}: ${p.name}`} disabled={i === onWay.length - 1} onPress={() => move(p.id, 1)} />
        </View>
      )}
    </View>
  );
  const openThing = (i: Item) => nav.open(<ThingSheet item={i} onCheck={onCheck} />, { small: true });
  const openNote = (n: Note) => nav.open(<NoteSheet note={n} />, { small: true });

  const a = (
    <View style={{ gap: 24 }}>
      {onWay.length > 0 && <Section title={t.book.way} sub={t.book.wayBody}>{onWay.map((p, i) => placeRow(p, i))}</Section>}
      {rest.length > 0 && <Section title={onWay.length ? t.book.places : t.book.allPlaces}>{rest.map((p) => placeRow(p))}</Section>}
      {places.some(isExample) && !q && (
        <Button kind="quiet" title={t.book.clearExample} onPress={() => update((s) => ({ places: s.places.filter((p) => !isExample(p)), way: s.way.filter((i) => !s.places.some((p) => p.id === i && isExample(p))) }))} />
      )}
    </View>
  );
  const b = (
    <View style={{ gap: 24 }}>
      {things.length > 0 && (
        <Section title={t.book.things}>
          {things.map((i) => <ThingRow key={i.id} item={i} way={path} onPress={() => openThing(i)} />)}
        </Section>
      )}
      {lengths.length > 0 && (
        <Section title={t.book.notes}>
          {lengths.map((n) => (
            <Row key={n.id} icon="bookmark" title={n.name} sub={t.place.how[n.m.how]} onPress={() => openNote(n)}
              right={<View style={{ alignItems: 'flex-end' }}><T kind="num">{f.measure(n.m)}</T><T kind="small" color={c.soft}>{f.plus(n.m)}</T></View>} />
          ))}
        </Section>
      )}
    </View>
  );
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingTop: 0, gap: 24 }} keyboardShouldPersistTaps="handled">
      {total === 0 && (
        <View style={{ gap: 8 }}>
          <T kind="head">{t.book.empty}</T>
          <T color={c.soft}>{t.book.emptyBody}</T>
        </View>
      )}
      {(total > 6 || q !== '') && <TextField label={t.book.search} value={q} onChange={setQ} returnKeyType="search" />}
      {none && <T color={c.soft}>{t.book.noMatch}</T>}
      {wide && (things.length > 0 || lengths.length > 0) && places.length > 0 ? <View style={{ flexDirection: 'row', gap: 24 }}><View style={{ flex: 1 }}>{a}</View><View style={{ flex: 1 }}>{b}</View></View> : <>{a}{b}</>}
      <Pair>
        <Button kind="quiet" icon="plus" title={t.book.addPlace} onPress={() => nav.open(<PlacePage />)} />
        <Button kind="quiet" icon="plus" title={t.book.addThing} onPress={() => nav.open(<ThingPage />)} />
      </Pair>
    </ScrollView>
  );
}

/** A kept thing, with the answer for the way in once it has been worked out. */
function ThingRow({ item, way, onPress }: { item: Item; way: Place[]; onPress: () => void }) {
  const { t, f } = useEnv();
  const [status, setStatus] = useState<Status>();
  useEffect(() => {
    // After the screen is drawn, so a long list never holds it up.
    const id = setTimeout(() => setStatus(bottleneck(way.map((p) => stepFor(item, p)))?.status), 30);
    return () => clearTimeout(id);
  }, [item, way]);
  const look = useStatusLook(status ?? 'unsure');
  const size = `${f.num(item.w.mm)}\u00a0× ${f.num(item.d.mm)}\u00a0× ${f.num(item.h.mm)}\u00a0${f.sym}`;
  const says = status && { fits: t.fit.getsIn, snug: t.fit.getsInSnug, unsure: t.fit.getsInUnsure, no: t.fit.staysOut }[status];
  return (
    <Row icon={ITEM_ICON[item.kind]} title={item.name} sub={size} label={says ? `${item.name}, ${size}, ${says}` : undefined} onPress={onPress}
      right={status && <Icon name={STATUS_ICON[status]} size={26} color={look.fg} />} />
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  const c = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <View>
        <T kind="head">{title}</T>
        {sub && <T kind="small" color={c.soft}>{sub}</T>}
      </View>
      {children}
    </View>
  );
}

function ThingSheet({ item, onCheck }: { item: Item; onCheck: () => void }) {
  const { t, f } = useEnv();
  const nav = useNav();
  return (
    <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 24, gap: 12 }}>
      <T kind="head">{item.name}</T>
      <T>{(['w', 'd', 'h'] as const).map((k) => `${t.fit.size[k]} ${f.measure(item[k])}`).join('\n')}</T>
      <Button title={t.thing.check} icon="check" onPress={() => { update(() => ({ draft: { ...item } })); nav.close(); onCheck(); }} />
      <Button kind="quiet" title={t.common.edit} icon="pencil" onPress={() => { nav.close(); nav.open(<ThingPage item={item} />); }} />
      <Button kind="quiet" title={t.common.close} onPress={nav.close} />
    </ScrollView>
  );
}

function NoteSheet({ note }: { note: Note }) {
  const c = useTheme();
  const { t, f, lang } = useEnv();
  const nav = useNav();
  const [name, setName] = useState(note.name);
  const [lo, hi] = f.ends(note.m);
  useGuard(name.trim() !== note.name && !!name.trim(), () => nav.open(
    <Ask title={t.common.leaveTitle} actions={[{ title: t.common.keep, kind: 'main', onPress: save }, { title: t.common.discard, onPress: nav.close }]} />, { small: true }));
  const rename = () => update((s) => ({ notes: s.notes.map((n) => (n.id === note.id ? { ...n, name: name.trim() || n.name } : n)) }));
  const save = () => {
    rename();
    nav.close();
  };
  return (
    <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 24, gap: 12 }} keyboardShouldPersistTaps="handled">
      <T kind="title" accessibilityRole="text">{f.measure(note.m)}</T>
      <T color={c.soft}>{t.measure.between(lo, hi)}</T>
      <T kind="small" color={c.soft}>{t.place.how[note.m.how]}, {new Date(note.createdAt).toLocaleDateString(lang)}</T>
      <TextField label={t.common.name} value={name} onChange={setName} maxLength={60} onSubmitEditing={save} returnKeyType="done" />
      <Button title={t.common.save} icon="check" onPress={save} />
      <Button kind="quiet" title={t.save.assign} onPress={() => { rename(); nav.close(); nav.open(<SavePage measure={note.m} onSaved={() => {}} assign />); }} />
      <Button kind="danger" icon="trash" title={t.common.remove} onPress={() => nav.open(
        <Ask title={`${t.common.remove}: ${note.name}?`} actions={[{ title: t.common.remove, kind: 'danger', onPress: () => { update((s) => ({ notes: s.notes.filter((n) => n.id !== note.id) })); nav.close(); } }, { title: t.common.cancel, onPress: () => {} }]} />, { small: true })} />
    </ScrollView>
  );
}
