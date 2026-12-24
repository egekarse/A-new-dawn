import { useState } from 'react';
import { View } from 'react-native';
import type { Field, Item, Measure, Place, PlaceKind } from '../engine/types';
import { PLACE_FIELDS } from '../engine/types';
import { newId } from '../store/model';
import { update, useStore } from '../store';
import { buzz, useEnv } from '../ui/env';
import { Appear, Button, Icon, T, TextField } from '../ui/kit';
import { Page, useNav } from '../ui/panels';
import { useTheme } from '../ui/theme';
import { PLACE_ICON, ITEM_ICON, Row } from './parts';
import { PlacePage } from './PlaceEditor';
import { ThingPage } from './ThingEditor';

type Step = { at: 'what' } | { at: 'place' } | { at: 'thing' } | { at: 'note' } | { at: 'kind' } | { at: 'side'; place?: Place; kind?: PlaceKind; item?: Item | 'new' };

/** After measuring: say what it was. */
export function SavePage({ measure, onSaved }: { measure: Measure; onSaved: () => void }) {
  const c = useTheme();
  const { t, f } = useEnv();
  const nav = useNav();
  const places = useStore((s) => s.places);
  const items = useStore((s) => s.items);
  const [step, setStep] = useState<Step>({ at: 'what' });
  const [name, setName] = useState('');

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
      update((s) => ({ places: s.places.map((p) => (p.id === id ? { ...p, m: { ...p.m, [field]: measure } } : p)) }));
      done();
    } else if (step.kind) {
      const kind = step.kind;
      onSaved();
      nav.close();
      nav.open(<PlacePage seed={{ kind, m: { [field]: measure } }} />);
    }
  };
  const toItem = (side: 'w' | 'd' | 'h') => {
    if (step.at !== 'side' || !step.item) return;
    if (step.item === 'new') {
      onSaved();
      nav.close();
      nav.open(<ThingPage seed={{ [side]: measure }} />);
    } else {
      const id = step.item.id;
      update((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, [side]: measure } : i)) }));
      done();
    }
  };
  const keepNote = () => {
    update((s) => ({ notes: [{ id: newId(), name: name.trim() || t.save.notePlaceholder, m: measure, createdAt: Date.now() }, ...s.notes] }));
    done();
  };

  const kind = step.at === 'side' ? (step.place?.kind ?? step.kind) : undefined;
  return (
    <Page title={step.at === 'side' ? t.save.pickSide : t.save.title}>
      <T kind="title">{f.measure(measure)} <T color={c.soft}>{f.plus(measure)}</T></T>
      <Appear k={step.at} style={{ gap: 10 }}>
        {step.at === 'what' && (
          <>
            <Row icon="door-open" title={t.save.place} sub={t.save.placeBody} onPress={() => setStep({ at: places.length ? 'place' : 'kind' })} />
            <Row icon="sofa" title={t.save.thing} sub={t.save.thingBody} onPress={() => setStep(items.length ? { at: 'thing' } : { at: 'side', item: 'new' })} />
            <Row icon="bookmark" title={t.save.note} sub={t.save.noteBody} onPress={() => setStep({ at: 'note' })} />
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
