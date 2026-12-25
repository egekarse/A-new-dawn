import { useMemo } from 'react';
import { View } from 'react-native';
import { compare } from '../engine/against';
import { decimalsFor } from '../engine/format';
import type { Measure } from '../engine/types';
import { keptSizes, type Kept } from '../store/model';
import { update, useStore } from '../store';
import { useEnv } from '../ui/env';
import { Icon, T } from '../ui/kit';
import { Page, useNav } from '../ui/panels';
import { useTheme } from '../ui/theme';
import { ITEM_ICON, PLACE_ICON, Row } from './parts';

function useKept(): Kept[] {
  const places = useStore((s) => s.places);
  const items = useStore((s) => s.items);
  const notes = useStore((s) => s.notes);
  return useMemo(() => keptSizes({ places, items, notes }), [places, items, notes]);
}

function useWords() {
  const { t } = useEnv();
  return (k: Kept) => {
    if ('note' in k) return { name: k.note.name, side: '', icon: 'bookmark' as const };
    if ('place' in k) return { name: k.place.name, side: (t.place.fields[k.place.kind] as Record<string, string>)[k.side]!, icon: PLACE_ICON[k.place.kind] };
    return { name: k.item.name || t.fit.kinds[k.item.kind], side: t.fit.size[k.side], icon: ITEM_ICON[k.item.kind] };
  };
}

/** The length on screen beside one kept at home: "Shorter by 4 to 12 cm". */
export function AgainstRow({ shown }: { shown: Measure | null }) {
  const c = useTheme();
  const { t, f, lang } = useEnv();
  const nav = useNav();
  const words = useWords();
  const all = useKept();
  const key = useStore((s) => s.against);
  const kept = all.find((k) => k.key === key);
  if (!all.length) return null;
  const open = () => nav.open(<AgainstPage />);
  if (!kept) return <Row icon="arrow-left-right" title={t.against.pick} onPress={open} />;
  const w = words(kept);
  const title = `${w.name}${w.side ? `, ${w.side.toLocaleLowerCase(lang)}` : ''}`;
  if (!shown) return <Row icon={w.icon} title={title} sub={f.measure(kept.m)} onPress={open} label={`${t.against.title}: ${title}, ${f.measure(kept.m)}`} />;
  const g = compare(shown, kept.m);
  const d = decimalsFor(g.err, f.unit);
  const [lo, hi] = [f.len(g.lo, d), f.len(g.hi, d)];
  const says = g.way === 'same' ? (g.leans ? t.against.maybe[g.leans] : t.against.same) : t.against[g.way](lo === hi ? lo : t.against.range(lo.split(' ')[1] === hi.split(' ')[1] && lo.split(' ').length === 2 ? lo.split(' ')[0]! : lo, hi));
  return (
    <View accessibilityLiveRegion="polite">
      <Row icon={w.icon} title={says} sub={`${title}: ${f.measure(kept.m)}`} subColor={c.soft} onPress={open} label={`${title}, ${f.measure(kept.m)}: ${says}`} />
    </View>
  );
}

function AgainstPage() {
  const c = useTheme();
  const { t, f } = useEnv();
  const nav = useNav();
  const words = useWords();
  const all = useKept();
  const key = useStore((s) => s.against);
  const pick = (k: string) => { update(() => ({ against: k })); nav.close(); };
  // One heading per place or thing, its sides below it.
  const groups: { name: string; rows: Kept[] }[] = [];
  let last = '';
  for (const k of all) {
    const id = k.key.split(':').slice(0, k.key.startsWith('n') ? 1 : 2).join(':');
    if (id !== last) groups.push({ name: 'note' in k ? t.book.notes : words(k).name, rows: [] });
    last = id;
    groups[groups.length - 1]!.rows.push(k);
  }
  return (
    <Page title={t.against.title}>
      <T color={c.soft}>{t.against.body}</T>
      {key !== '' && <Row icon="x" title={t.against.none} onPress={() => pick('')} right={<View />} />}
      {groups.map((g, i) => (
        <View key={i} style={{ gap: 8 }}>
          <T kind="head">{g.name}</T>
          {g.rows.map((k) => {
            const w = words(k);
            const name = w.side || w.name;
            return <Row key={k.key} icon={w.icon} title={name} sub={f.measure(k.m)} label={`${g.name}, ${name}, ${f.measure(k.m)}`} onPress={() => pick(k.key)}
              right={k.key === key ? <Icon name="check" color={c.link} /> : <View />} />;
          })}
        </View>
      ))}
    </Page>
  );
}
