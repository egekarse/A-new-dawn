import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Pressable, StyleProp, StyleSheet, Text, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { bitmap } from '../core/motifs';
import { plainPath } from '../core/weave';
import { feel } from './feel';
import { useStore } from './store';
import { SPEED, TYPE, useTheme } from './theme';

export function Txt({ kind = 'body', color, style, ...rest }: TextProps & { kind?: keyof typeof TYPE; color?: string; style?: StyleProp<TextStyle> }) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={1.35} minimumFontScale={0.75} {...rest} style={[TYPE[kind], { color: color ?? t.ink }, style]} />;
}

/** Icons are drawn on the same stepped grid as the motifs. */
const ICONS = {
  back: 'M21 10h-9V4H9v3H6v3H3v4h3v3h3v3h3v-6h9z',
  close: 'M4 4h5v3h2v3h2V7h2V4h5v5h-3v2h-3v2h3v2h3v5h-5v-3h-2v-3h-2v3H9v3H4v-5h3v-2h3v-2H7V9H4z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  gear: 'M10 2h4v3h3V4h3v3h-1v3h3v4h-3v3h1v3h-3v-1h-3v3h-4v-3H7v1H4v-3h1v-3H2v-4h3V7H4V4h3v1h3zM10 9v1H9v4h1v1h4v-1h1v-4h-1V9z',
  share: 'M10 2h4v3h3v3h-3v7h-4V8H7V5h3zM4 12h3v7h10v-7h3v10H4z',
  kilim: 'M3 3h18v3H3zM3 18h18v3H3zM3 8h3v8H3zM18 8h3v8h-3zM10 8h4v2h2v4h-2v2h-4v-2H8v-4h2zM11 11v2h2v-2z',
  words: 'M3 4h18v13h-8v3h-3v-3H3zM6 7v7h12V7zM8 9h8v3H8z',
  check: 'M18 5h3v3h-3v3h-3v3h-3v3H8v-3H5v-3H3v-2h3v2h3v3h1v-3h3V8h3z',
  note: 'M3 4h18v3H3zM3 7h3v13H3zM18 7h3v13h-3zM6 17h12v3H6zM8 9h3v6H8zM13 9h3v2h-3zM13 13h3v2h-3z',
  go: 'M3 10h9V4h3v3h3v3h3v4h-3v3h-3v3h-3v-6H3z',
};
export type IconName = keyof typeof ICONS;
export function Icon({ name, size = 24, color }: { name: IconName; size?: number; color?: string }) {
  const t = useTheme();
  return <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICONS[name]} fill={color ?? t.ink} fillRule="evenodd" /></Svg>;
}

/** A motif the way it looks to everyone, with no stretch. */
export const Motif = memo(function Motif({ id, size, color }: { id: string; size: number; color: string }) {
  const d = useMemo(() => plainPath(bitmap(id), size), [id, size]);
  return <Svg width={size} height={size}><Path d={d} fill={color} /></Svg>;
});

type Press = { onPress: () => void; disabled?: boolean };

export function Button({ label, onPress, icon, tone = 'gold', style, disabled }: Press & { label: string; icon?: IconName; tone?: 'gold' | 'plain'; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const ink = tone === 'gold' ? t.onGold : t.ink;
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={() => { feel('tap'); onPress(); }}
      style={({ pressed }) => [st.button, { backgroundColor: tone === 'gold' ? t.gold : t.card, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, tone === 'plain' && { borderWidth: 1.5, borderColor: t.line }, style]}>
      {icon && <Icon name={icon} size={20} color={ink} />}
      <Txt kind="label" color={ink} style={{ textAlign: 'center', flexShrink: 1 }}>{label}</Txt>
    </Pressable>
  );
}

export function IconButton({ name, label, onPress, color }: Press & { name: IconName; label: string; color?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={() => { feel('tap'); onPress(); }} style={({ pressed }) => [st.iconButton, pressed && { opacity: 0.5 }]}>
      <Icon name={name} color={color} />
    </Pressable>
  );
}

export function Segments<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[st.segments, { backgroundColor: t.press }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={String(o.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { feel('tap'); onChange(o.value); }}
            style={[st.segment, on && { backgroundColor: t.ink }]}>
            <Txt kind="small" color={on ? t.bg : t.ink} numberOfLines={1} adjustsFontSizeToFit>{o.label}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ value, onChange, label, note }: { value: boolean; onChange: (v: boolean) => void; label: string; note?: string }) {
  const t = useTheme();
  const { reduced } = useStore();
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => { Animated.timing(x, { toValue: value ? 1 : 0, duration: reduced ? 0 : 160, useNativeDriver: true }).start(); }, [value, reduced, x]);
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: value }} aria-checked={value} accessibilityLabel={label} onPress={() => { feel('tap'); onChange(!value); }} style={st.row}>
      <View style={{ flex: 1 }}>
        <Txt kind="label">{label}</Txt>
        {note && <Txt kind="small" color={t.soft}>{note}</Txt>}
      </View>
      <View style={[st.track, { backgroundColor: value ? t.gold : 'transparent', borderColor: value ? t.gold : t.soft }]}>
        <Animated.View style={[st.thumb, { backgroundColor: value ? t.onGold : t.soft, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) }] }]} />
      </View>
    </Pressable>
  );
}

/** Rises into place once, when it first shows. */
export function Rise({ children, delay = 0, style, from = 14 }: { children: React.ReactNode; delay?: number; style?: StyleProp<ViewStyle>; from?: number }) {
  const { reduced } = useStore();
  const a = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (!reduced) Animated.timing(a, { toValue: 1, duration: SPEED, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [a, delay, reduced]);
  return <Animated.View style={[style, { opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>{children}</Animated.View>;
}

const st = StyleSheet.create({
  button: { minHeight: 54, borderRadius: 4, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  segments: { flexDirection: 'row', borderRadius: 4, padding: 3 },
  segment: { flex: 1, minHeight: 44, borderRadius: 3, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56, paddingVertical: 8 },
  track: { width: 52, height: 30, borderRadius: 4, borderWidth: 2, padding: 2 },
  thumb: { width: 22, height: 22, borderRadius: 2 },
});
