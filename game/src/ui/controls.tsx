import { useEffect, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from './Icon';
import { useCalm } from './motion';
import { Txt } from './text';
import { edgeOf, T, useTheme } from './theme';

/** Presses down into its own cut edge, like the paper pieces. */
export function Btn({
  label,
  onPress,
  color,
  quiet,
  icon,
  iconOnly,
  style,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  quiet?: boolean;
  icon?: IconName;
  /** Shows the icon alone; the label is still read aloud. */
  iconOnly?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const face = quiet ? t.surface : (color ?? t.accent);
  const text = quiet ? t.ink : t.onPaper;
  const down = useSharedValue(0);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * 3 }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={() => (down.value = withTiming(1, { duration: 60 }))}
      onPressOut={() => (down.value = withTiming(0, { duration: 140 }))}
      style={[{ borderRadius: 18, backgroundColor: quiet ? t.line : edgeOf(face), paddingBottom: 4 }, style]}
    >
      <Animated.View style={[styles.btn, { backgroundColor: face }, move]}>
        {icon && <Icon name={icon} size={20} color={text} />}
        {!iconOnly && (
          <Txt kind="button" color={text} numberOfLines={1}>
            {label}
          </Txt>
        )}
      </Animated.View>
    </Pressable>
  );
}

export function IconBtn({
  name,
  label,
  onPress,
  disabled,
  active,
  badge,
  corner,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
  badge?: string | number;
  /** A small number on the corner, where a wide badge has no room. */
  corner?: number;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={(badge ?? corner) === undefined ? label : `${label}, ${badge ?? corner}`}
      accessibilityState={{ disabled: !!disabled, selected: !!active }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.icon,
        badge !== undefined && styles.wide,
        { backgroundColor: active ? t.paper[1] : t.surface, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
      ]}
    >
      <Icon name={name} size={22} color={active ? t.onPaper : t.ink} />
      {badge !== undefined && (
        <Txt kind="button" color={active ? t.onPaper : t.ink} style={{ fontVariant: ['tabular-nums'] }}>
          {badge}
        </Txt>
      )}
      {corner !== undefined && (
        <View style={{ position: 'absolute', right: -5, top: -5, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: t.ink }}>
          <Txt kind="small" color={t.bg} maxFontSizeMultiplier={1} style={{ fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] }}>
            {corner}
          </Txt>
        </View>
      )}
    </Pressable>
  );
}

/** A card that rises from the bottom edge, or sits in the middle on wide screens. */
export function Sheet({ children, onClose, dim = true }: { children: ReactNode; onClose?: () => void; dim?: boolean }) {
  const t = useTheme();
  const calm = useCalm();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const wide = width > 620;
  const v = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(1, { duration: T });
  }, [v]);
  const back = useAnimatedStyle(() => ({ opacity: v.value }));
  const card = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 60 }] }));
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 50, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center' }]} pointerEvents="box-none" accessibilityViewIsModal={dim}>
      {/* Without the dimming the way back at the top stays in view, so it has to work too. */}
      {dim && (
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(27,10,32,0.45)' }, back]}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="" importantForAccessibility="no" />
        </Animated.View>
      )}
      <Animated.View
        style={[
          {
            backgroundColor: t.bg,
            width: '100%',
            maxWidth: 520,
            maxHeight: height - inset.top - 24,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderBottomLeftRadius: wide ? 28 : 0,
            borderBottomRightRadius: wide ? 28 : 0,
          },
          card,
        ]}
      >
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 24 + (wide ? 0 : inset.bottom), gap: 14 }} bounces={false}>
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: 52, borderRadius: 18, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  wide: { width: 'auto', minWidth: 68, paddingHorizontal: 14, flexDirection: 'row', gap: 8 },
});
