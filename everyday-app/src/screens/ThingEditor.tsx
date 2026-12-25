import { useRef, useState } from 'react';
import { View } from 'react-native';
import { diagBelongs } from '../engine/solve';
import type { Item, ItemKind, Measure } from '../engine/types';
import { newId, TYPICAL } from '../store/model';
import { update } from '../store';
import { buzz, useEnv } from '../ui/env';
import { Button, Choice, IconButton, LengthField, Notice, T, TextField, Unreadable } from '../ui/kit';
import { Ask, Page, useGuard, useNav } from '../ui/panels';
import { useTheme } from '../ui/theme';
import { ITEM_ICON, MeasureField } from './parts';

type Sides = { w?: Measure; d?: Measure; h?: Measure };

/** Add a thing, or change one. */
export function ThingPage({ item, seed, onSaved }: { item?: Item; seed?: Sides; onSaved?: () => void }) {
  const c = useTheme();
  const { t } = useEnv();
  const nav = useNav();
  const bad = useRef(new Set<string>());
  const [kind, setKind] = useState<ItemKind>(item?.kind ?? 'box');
  const [name, setName] = useState(item?.name ?? '');
  const [m, setM] = useState<Sides>(item ? { w: item.w, d: item.d, h: item.h } : (seed ?? {}));
  const [turn, setTurn] = useState(item?.turn ?? 'any');
  const [diag, setDiag] = useState(item?.diag);
  const [strip, setStrip] = useState(item?.strip ?? {});
  const [dirty, setDirty] = useState(!!seed);
  const touch = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => {
    fn(...a);
    setDirty(true);
  };
  const ready = !!(m.w && m.d && m.h);
  const build = (): Item => {
    const i: Item = { id: item?.id ?? newId(), name: name.trim() || t.fit.kinds[kind], kind, turn, createdAt: item?.createdAt ?? Date.now(), w: m.w!, d: m.d!, h: m.h! };
    if (diag && kind === 'sofa') i.diag = diag;
    if (strip.w || strip.d || strip.h) i.strip = strip;
    return i;
  };
  const save = () => {
    if (!ready) return;
    if (bad.current.size) return nav.toast(t.common.fixFirst);
    const i = build();
    update((s) => ({ items: item ? s.items.map((x) => (x.id === i.id ? i : x)) : [i, ...s.items], draft: s.draft.id === i.id ? i : s.draft }));
    buzz('done');
    onSaved?.();
    nav.close();
    nav.toast(t.save.saved);
  };
  useGuard(dirty, () => nav.open(
    <Ask title={ready ? t.common.leaveTitle : t.common.leaveBare} actions={[...(ready ? [{ title: t.common.keep, kind: 'main' as const, onPress: save }] : []), { title: ready ? t.common.discard : t.common.leave, onPress: nav.close }, ...(ready ? [] : [{ title: t.common.cancel, onPress: () => {} }])]} />, { small: true }));
  return (
    <Unreadable.Provider value={bad.current}>
      <Page title={item ? t.thing.edit : t.thing.new}
        right={item && <IconButton icon="trash" label={t.common.remove} color={c.bad} onPress={() => nav.open(
          <Ask title={`${t.common.remove}: ${item.name}?`} actions={[{ title: t.common.remove, kind: 'danger', onPress: () => { update((s) => ({ items: s.items.filter((x) => x.id !== item.id) })); nav.close(); } }, { title: t.common.cancel, onPress: () => {} }]} />, { small: true })} />}
        footer={<Button title={t.common.save} icon="check" disabled={!ready} onPress={save} />}>
        <Choice label={t.fit.name} value={kind} onChange={touch((k: ItemKind) => { setKind(k); setTurn(TYPICAL[k].turn); })}
          options={(Object.keys(ITEM_ICON) as ItemKind[]).map((k) => ({ key: k, title: t.fit.kinds[k], icon: ITEM_ICON[k] }))} />
        <TextField label={t.common.name} value={name} onChange={touch(setName)} placeholder={t.fit.kinds[kind]} maxLength={40} />
        {(['w', 'd', 'h'] as const).map((k) => (
          <MeasureField key={k} preset="listed" label={t.fit.size[k]} target={name.trim() || t.fit.kinds[kind]} value={m[k]} onChange={touch((v) => setM((o) => ({ ...o, [k]: v })))} />
        ))}
        <CarryFields kind={kind} turn={turn} onTurn={touch(setTurn)} diag={diag} sides={m} onDiag={touch(setDiag)} strip={strip} onStrip={touch(setStrip)} />
      </Page>
    </Unreadable.Provider>
  );
}

/** How it may be carried and what comes off. Shared with the fit screen. */
export function CarryFields({ kind, turn, onTurn, diag, onDiag, sides, strip, onStrip }: {
  kind: ItemKind; turn: Item['turn']; onTurn: (t: Item['turn']) => void; diag?: Measure; onDiag: (m: Measure | undefined) => void; sides: Sides;
  strip: NonNullable<Item['strip']>; onStrip: (s: NonNullable<Item['strip']>) => void;
}) {
  const c = useTheme();
  const { t } = useEnv();
  const odd = !!(diag && sides.d && sides.h) && !diagBelongs(diag.mm, sides.d.mm, sides.h.mm);
  return (
    <View style={{ gap: 20 }}>
      <View style={{ gap: 8 }}>
        <T kind="small" color={c.soft}>{t.fit.turn}</T>
        <Choice label={t.fit.turn} value={turn} onChange={onTurn} options={(['any', 'tilt', 'upright'] as const).map((k) => ({ key: k, title: t.fit.turns[k] }))} />
      </View>
      {kind === 'sofa' && (
        <View style={{ gap: 6 }}>
          <LengthField label={t.fit.diag} mm={diag?.mm ?? null} onChange={(mm) => onDiag(mm ? { mm, err: 5, how: 'listed' } : undefined)} />
          {odd ? <Notice kind="small" color={c.warn}>{t.fit.diagOdd}</Notice> : <T kind="small" color={c.soft}>{t.fit.diagHint}</T>}
        </View>
      )}
      <View style={{ gap: 8 }}>
        <T kind="strong">{t.fit.strip}</T>
        <T kind="small" color={c.soft}>{t.fit.stripHint}</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['w', 'd', 'h'] as const).map((k) => (
            <LengthField key={k} big group={t.fit.strip} label={t.fit.size[k]} mm={strip[k] || null} onChange={(mm) => onStrip({ ...strip, [k]: mm ?? 0 })} />
          ))}
        </View>
      </View>
    </View>
  );
}
