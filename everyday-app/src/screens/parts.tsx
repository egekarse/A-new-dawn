import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { guess, listed, tape } from '../engine/hand';
import type { ItemKind, Measure, PlaceKind, Status } from '../engine/types';
import { useEnv } from '../ui/env';
import type { IconName } from '../ui/icon-paths';
import { Icon, LengthField, T, Tap } from '../ui/kit';
import { useNav } from '../ui/panels';
import { RADIUS, useTheme } from '../ui/theme';
import { MeasurePage } from './Measure';

export const PLACE_ICON: Record<PlaceKind, IconName> = {
  opening: 'door-open', lift: 'arrow-up-down', corner: 'corner-down-right', stairs: 'footprints', spot: 'house', boot: 'car', bag: 'luggage',
};
export const ITEM_ICON: Record<ItemKind, IconName> = {
  sofa: 'sofa', fridge: 'refrigerator', wardrobe: 'door-open', table: 'armchair', mattress: 'bed-double', washer: 'washing-machine', tv: 'tv', bag: 'luggage', box: 'package',
};
export const STATUS_ICON: Record<Status, IconName> = { fits: 'circle-check', snug: 'circle-check', unsure: 'circle-question-mark', no: 'circle-x' };

export function useStatusLook(st: Status) {
  const c = useTheme();
  return { fits: { fg: c.ok, bg: c.okWash }, snug: { fg: c.warn, bg: c.warnWash }, unsure: { fg: c.warn, bg: c.warnWash }, no: { fg: c.bad, bg: c.badWash } }[st];
}

/** A row that opens something. */
export function Row({ icon, title, sub, subColor, right, onPress, label, tone }: {
  icon?: IconName; title: string; sub?: string; subColor?: string; right?: React.ReactNode; onPress?: () => void; label?: string; tone?: 'plain' | 'surface';
}) {
  const c = useTheme();
  const inner = (
    <>
      {icon && (
        <View style={[st.disc, { backgroundColor: c.wash }]}>
          <Icon name={icon} size={20} color={c.link} />
        </View>
      )}
      <View style={{ flex: 1, gap: 1 }}>
        <T kind="strong">{title}</T>
        {sub ? <T kind="small" color={subColor ?? c.soft}>{sub}</T> : null}
      </View>
      {right ?? (onPress && <Icon name="chevron-right" size={20} color={c.soft} />)}
    </>
  );
  const style = [st.row, tone === 'plain' ? { paddingHorizontal: 0 } : { backgroundColor: c.surface }];
  return onPress ? <Tap onPress={onPress} label={label ?? (sub ? `${title}, ${sub}` : title)} style={style}>{inner}</Tap> : <View style={style}>{inner}</View>;
}

const TYPED = ['tape', 'listed', 'guess'] as const;
const typed = { tape, listed, guess };

/** One side of a place or thing: type it, say how it was measured, or measure it by hand. */
export function MeasureField({ label, value, onChange, preset = 'tape', target }: {
  label: string; value: Measure | undefined; onChange: (m: Measure | undefined) => void; preset?: 'tape' | 'listed'; target: string;
}) {
  const c = useTheme();
  const { t, f } = useEnv();
  const nav = useNav();
  const [how, setHow] = useState<(typeof TYPED)[number]>(value && (TYPED as readonly string[]).includes(value.how) ? (value.how as 'tape') : preset);
  const now = value && (TYPED as readonly string[]).includes(value.how) ? (value.how as 'tape') : how;
  const byHand = value && !(TYPED as readonly string[]).includes(value.how);
  const cycle = () => {
    const next = TYPED[(TYPED.indexOf(now) + 1) % TYPED.length]!;
    setHow(next);
    if (value) onChange(typed[next](value.mm));
  };
  const name = t.place.how[byHand ? value.how : now];
  const pill = value && (
    <>
      <Icon name={byHand ? 'hand' : now === 'tape' ? 'ruler' : now === 'listed' ? 'tag' : 'eye'} size={16} color={c.soft} />
      <T kind="small" color={c.soft}>{name}, {f.plus(value)}</T>
    </>
  );
  return (
    <View style={{ gap: 8 }}>
      <LengthField label={label} mm={value?.mm ?? null} onChange={(mm) => onChange(mm ? typed[how](mm) : undefined)} right={
        <Tap
          onPress={() => nav.open(<MeasurePage target={t.measure.forTarget(label, target)} onUse={onChange} />)}
          label={`${t.place.byHand}: ${label}`}
          style={[st.handBtn, { backgroundColor: c.wash }]}>
          <Icon name="hand" color={c.link} />
        </Tap>} />
      {value && (
        <View style={{ flexDirection: 'row' }}>
          {byHand ? (
            // A count stays a count: calling it a tape reading would make it look far surer than it is.
            <View style={[st.how, { paddingHorizontal: 0 }]}>{pill}</View>
          ) : (
            <Tap onPress={cycle} label={`${t.place.howLabel} ${name}, ${f.plus(value)}`} hitSlop={8} style={[st.how, { backgroundColor: c.sunk }]}>{pill}</Tap>
          )}
        </View>
      )}
    </View>
  );
}

export const st = StyleSheet.create({
  row: { minHeight: 64, borderRadius: RADIUS.m, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  disc: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  handBtn: { width: 52, height: 52, borderRadius: RADIUS.s, alignItems: 'center', justifyContent: 'center' },
  how: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, paddingHorizontal: 10, minHeight: 28 },
});
