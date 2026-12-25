import { useRef, useState } from 'react';
import { View } from 'react-native';
import type { Field, Item, Measure, Place, PlaceKind } from '../engine/types';
import { PLACE_FIELDS } from '../engine/types';
import { newId } from '../store/model';
import { update, useStore } from '../store';
import { buzz, useEnv } from '../ui/env';
import { Appear, Button, Icon, T, TextField } from '../ui/kit';
import { Page, useGuard, useNav } from '../ui/panels';
import { useTheme } from '../ui/theme';
import { PLACE_ICON, ITEM_ICON, Row } from './parts';
import { PlacePage } from './PlaceEditor';
import { ThingPage } from './ThingEditor';

type Step = { at: 'what' } | { at: 'place' } | { at: 'thing' } | { at: 'note' } | { at: 'kind' } | { at: 'side'; place?: Place; kind?: PlaceKind; item?: Item | 'new' };

/** After measuring: say what it was. */
export function SavePage({ measure, onSaved, assign }: { measure: Measure; onSaved: () => void; assign?: boolean }) {
  const c = useTheme();
  const { t, f, lang } = useEnv();
  const nav = useNav();
  const places = useStore((s) => s.places);
  const items = useStore((s) => s.items);
  const [path, setPath] = useState<Step[]>([{ at: 'what' }]);
  const step = path[path.length - 1]!;
  const setStep = (s: Step) => setPath([...path, s]);
  // Back goes one question back, not out.
  useGuard(path.length > 1, () => setPath(path.slice(0, -1)));
  const [name, setName] = useState('');

  const saved = useRef(false);
  const done = (then?: () => void) => {
    onSaved();
    buzz('done');
    nav.close();
    nav.toast(t.save.saved);
    then?.();
  };
  const toPlace = (field: Field) => {
    if (step.at !== 'side') return;
    if (step.place) {
      const id = step.place.id;
      update((s) => ({ places: s.places.map((p) => (p.id === id ? { ...p, own: true, m: { ...p.m, [field]: measure } } : p)) }));
      done();
    } else if (step.kind) {
      const kind = step.kind;
      nav.close();
      nav.open(<PlacePage seed={{ kind, m: { [field]: measure } }} onSaved={onSaved} />);
    }
  };
  const toItem = (side: 'w' | 'd' | 'h') => {
    if (step.at !== 'side' || !step.item) return;
    if (step.item === 'new') {
      nav.close();
      nav.open(<ThingPage seed={{ [side]: measure }} onSaved={onSaved} />);
    } else {
      const id = step.item.id;
      update((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, [side]: measure } : i)), draft: s.draft.id === id ? { ...s.draft, [side]: measure } : s.draft }));
      done();
    }
  };
  const keepNote = () => {
    if (saved.current) return; // Enter pressed twice
    saved.current = true;
    update((s) => ({ notes: [{ id: newId(), name: name.trim() || t.save.unnamed(new Date().toLocaleDateString(lang, { day: 'numeric', month: 'short' })), m: measure, createdAt: Date.now() }, ...s.notes] }));
    done();
  };

  const kind = step.at === 'side' ? (step.place?.kind ?? step.kind) : undefined;
  return (
    <Page title={step.at === 'side' ? t.save.pickSide : t.save.title}>
      <T kind="title" accessibilityRole="text">{f.measure(measure)} <T color={c.soft}>{f.plus(measure)}</T></T>
      <Appear k={step.at} style={{ gap: 10 }}>
        {step.at === 'what' && (
          <>
            <Row icon="door-open" title={t.save.place} sub={t.save.placeBody} onPress={() => setStep({ at: places.length ? 'place' : 'kind' })} />
            <Row icon="sofa" title={t.save.thing} sub={t.save.thingBody} onPress={() => setStep(items.length ? { at: 'thing' } : { at: 'side', item: 'new' })} />
            {!assign && <Row icon="bookmark" title={t.save.note} sub={t.save.noteBody} onPress={() => setStep({ at: 'note' })} />}
          </>
        )}
        {step.at === 'place' && (
          <>
            {places.map((p) => <Row key={p.id} icon={PLACE_ICON[p.kind]} title={p.name} sub={t.place.kinds[p.kind]} onPress={() => setStep({ at: 'side', place: p })} />)}
            <Row icon="plus" title={t.save.newPlace} onPress={() => setStep({ at: 'kind' })} />
          </>
        )}
        {step.at === 'kind' && (Object.keys(PLACE_FIELDS) as PlaceKind[]).map((k) => (
          <Row key={k} icon={PLACE_ICON[k]} title={t.place.kinds[k]} onPress={() => setStep({ at: 'side', kind: k })} />
        ))}
        {step.at === 'thing' && (
          <>
            {items.map((i) => <Row key={i.id} icon={ITEM_ICON[i.kind]} title={i.name || t.fit.kinds[i.kind]} onPress={() => setStep({ at: 'side', item: i })} />)}
            <Row icon="plus" title={t.save.newThing} onPress={() => setStep({ at: 'side', item: 'new' })} />
          </>
        )}
        {step.at === 'side' && kind && PLACE_FIELDS[kind].map((k) => {
          const old = step.place?.m[k as Field];
          return <Row key={k} title={(t.place.fields[kind] as Record<string, string>)[k]!} sub={old ? f.measure(old) : undefined} onPress={() => toPlace(k as Field)} right={<Icon name="check" color={c.link} />} />;
        })}
        {step.at === 'side' && step.item && (['w', 'd', 'h'] as const).map((k) => (
          <Row key={k} title={t.fit.size[k]} sub={step.item !== 'new' ? f.measure((step.item as Item)[k]) : undefined} onPress={() => toItem(k)} right={<Icon name="check" color={c.link} />} />
        ))}
        {step.at === 'note' && (
          <View style={{ gap: 16 }}>
            <TextField label={t.common.name} value={name} onChange={setName} placeholder={t.save.notePlaceholder} maxLength={60} autoFocus onSubmitEditing={keepNote} returnKeyType="done" />
            <Button title={t.common.save} icon="check" onPress={keepNote} />
          </View>
        )}
      </Appear>
    </Page>
  );
}
