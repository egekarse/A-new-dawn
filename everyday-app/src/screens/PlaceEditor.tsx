import { useRef, useState } from 'react';
import { View } from 'react-native';
import { tape } from '../engine/hand';
import type { Field, Place, PlaceKind } from '../engine/types';
import { PLACE_FIELDS } from '../engine/types';
import { newId } from '../store/model';
import { getState, update } from '../store';
import { buzz, useEnv } from '../ui/env';
import { Button, Choice, IconButton, LengthField, T, TextField, Toggle, Unreadable } from '../ui/kit';
import { Ask, Page, useGuard, useNav } from '../ui/panels';
import { useTheme } from '../ui/theme';
import { MeasureField, PLACE_ICON } from './parts';

const ON_WAY: Record<PlaceKind, boolean> = { opening: true, lift: true, corner: true, stairs: true, spot: false, boot: false, bag: false };

/** Add a place, or change one. */
export function PlacePage({ place, seed, onSaved }: { place?: Place; seed?: { kind: PlaceKind; m: Place['m'] }; onSaved?: () => void }) {
  const c = useTheme();
  const { t } = useEnv();
  const nav = useNav();
  const bad = useRef(new Set<string>());
  const [kind, setKind] = useState<PlaceKind>(place?.kind ?? seed?.kind ?? 'opening');
  const [name, setName] = useState(place?.name ?? '');
  const [m, setM] = useState<Place['m']>(place?.m ?? seed?.m ?? {});
  // The inside of a lift or boot, kept in case the kind is only looked at as a door for a moment.
  const inside = useRef<Place['m']>({ w: undefined, h: undefined });
  const [way, setWay] = useState(place ? getState().way.includes(place.id) : ON_WAY[kind]);
  const [air, setAir] = useState(place?.air ?? 0);
  const [free, setFree] = useState(!!place?.free);
  const [dirty, setDirty] = useState(!!seed);
  const touch = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => {
    fn(...a);
    setDirty(true);
  };

  const save = () => {
    if (bad.current.size) return nav.toast(t.common.fixFirst);
    const fields = PLACE_FIELDS[kind] as readonly Field[];
    const p: Place = {
      id: place?.id ?? newId(), name: name.trim() || t.place.names[kind], kind, createdAt: place?.createdAt ?? Date.now(),
      m: Object.fromEntries(fields.flatMap((k) => (m[k] ? [[k, m[k]]] : []))),
    };
    if (place) p.own = true;
    if (kind === 'spot' && air) p.air = air;
    if (kind === 'spot' && free) p.free = true;
    update((s) => ({
      places: place ? s.places.map((x) => (x.id === p.id ? p : x)) : [...s.places, p],
      way: way ? (s.way.includes(p.id) ? s.way : [...s.way, p.id]) : s.way.filter((x) => x !== p.id),
    }));
    buzz('done');
    onSaved?.();
    nav.close();
    nav.toast(t.save.saved);
  };
  const remove = () => {
    update((s) => ({ places: s.places.filter((x) => x.id !== place!.id), way: s.way.filter((x) => x !== place!.id) }));
    nav.close();
  };
  useGuard(dirty, () => nav.open(
    <Ask title={t.common.leaveTitle} actions={[{ title: t.common.keep, kind: 'main', onPress: save }, { title: t.common.discard, onPress: nav.close }]} />, { small: true }));

  const pickKind = (k: PlaceKind) => {
    setKind(k);
    // A door's width is a door's width, whether it opens on a room, a lift or a car.
    const mouth = (x: PlaceKind) => x === 'lift' || x === 'boot';
    if (kind === 'opening' && mouth(k)) setM((o) => ({ ...o, dw: o.dw ?? o.w, dh: o.dh ?? o.h, ...inside.current }));
    if (mouth(kind) && k === 'opening') inside.current = { w: m.w, h: m.h };
    if (mouth(kind) && k === 'opening') setM((o) => ({ ...o, w: o.dw, h: o.dh, dw: undefined, dh: undefined }));
    if (!place) setWay(ON_WAY[k]);
  };
  const labels = t.place.fields[kind] as Record<string, string>;
  const shown = name.trim() || t.place.names[kind];
  return (
    <Unreadable.Provider value={bad.current}>
      <Page title={place ? t.place.edit : t.place.new}
        right={place && <IconButton icon="trash" label={t.common.remove} color={c.bad} onPress={() => nav.open(
          <Ask title={`${t.common.remove}: ${place.name}?`} actions={[{ title: t.common.remove, kind: 'danger', onPress: remove }, { title: t.common.cancel, onPress: () => {} }]} />, { small: true })} />}
        footer={<Button title={t.common.save} icon="check" onPress={save} testID="place-save" />}>
        <Choice label={t.place.kind} value={kind} onChange={touch(pickKind)}
          options={(Object.keys(PLACE_FIELDS) as PlaceKind[]).map((k) => ({ key: k, title: t.place.kinds[k], icon: PLACE_ICON[k] }))} />
        <TextField label={t.common.name} value={name} onChange={touch(setName)} placeholder={t.place.names[kind]} maxLength={40} />
        <View style={{ gap: 16 }}>
          {kind === 'opening' && <T kind="small" color={c.soft}>{t.place.clear}</T>}
          {PLACE_FIELDS[kind].map((k) => (
            <MeasureField key={k} label={labels[k]!} target={shown} value={m[k as Field]} onChange={touch((v) => setM((old) => ({ ...old, [k]: v })))} />
          ))}
        </View>
        {kind === 'spot' && (
          <View style={{ gap: 16 }}>
            <View style={{ gap: 6 }}>
              <LengthField label={t.place.air} mm={air || null} onChange={touch((v) => setAir(v ? tape(v).mm : 0))} />
              <T kind="small" color={c.soft}>{t.place.airHint}</T>
            </View>
            <Toggle title={t.place.free} value={free} onChange={touch(setFree)} />
          </View>
        )}
        <Toggle title={t.place.onWay} hint={t.place.onWayHint} value={way} onChange={touch(setWay)} />
      </Page>
    </Unreadable.Provider>
  );
}
