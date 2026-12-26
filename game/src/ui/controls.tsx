import { useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pressed as answer } from '../feel';
import { Icon, type IconName } from './Icon';
import { Nudge } from './juice';
import { COME, GO, useCalm, useLeaving } from './motion';
import { Txt } from './text';
import { edgeOf, useTheme } from './theme';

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
      onPress={() => {
        answer();
        onPress();
      }}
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
  nudge,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
  badge?: string | number;
  /** A small number on the corner, where a wide badge has no room. */
  corner?: number;
  /** Rocks its picture now and then: this could help now. */
  nudge?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={(badge ?? corner) === undefined ? label : `${label}, ${badge ?? corner}`}
      accessibilityState={{ disabled: !!disabled, selected: !!active }}
      disabled={disabled}
      onPress={() => {
        answer();
        onPress();
      }}
      hitSlop={4}
      style={({ pressed }) => [
        styles.icon,
        badge !== undefined && styles.wide,
        { backgroundColor: active ? t.paper[1] : t.surface, opacity: disabled ? 0.4 : pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.93 : 1 }] },
      ]}
    >
      <Nudge on={!!nudge && !disabled}>
        <Icon name={name} size={22} color={active ? t.onPaper : t.ink} />
      </Nudge>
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

/**
 * A card that rises from the bottom edge, or sits in the middle on wide screens. Put it in a Presence, so that it can leave too.
 * `beside` is for a card that must not hide the board: a place next to it, a lighter veil, and the screen's own buttons stay in use.
 */
export function Sheet({ children, onClose, beside }: { children: ReactNode; onClose?: () => void; beside?: { x: number; w: number } | true }) {
  const t = useTheme();
  const calm = useCalm();
  const leaving = useLeaving();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const wide = width > 620;
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = leaving ? withTiming(0, GO) : withTiming(1, COME);
  }, [v, leaving]);
  // The system back button closes the card before it leaves the screen.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (leaving) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close.current?.();
      return !!close.current;
    });
    return () => sub.remove();
  }, [leaving]);
  const back = useAnimatedStyle(() => ({ opacity: v.value }));
  const card = useAnimatedStyle(() => ({
    opacity: Math.min(1, v.value * 1.6),
    transform: [{ translateY: calm ? 0 : (1 - v.value) * (wide ? 28 : 90) }, { scale: calm || !wide ? 1 : 0.95 + 0.05 * v.value }],
  }));
  const spot = beside && beside !== true && wide ? { position: 'absolute' as const, left: beside.x - 8, width: beside.w + 16 } : { width: '100%' as const, maxWidth: 520 };
  return (
    <View
      style={[StyleSheet.absoluteFill, { zIndex: 50, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center' }]}
      pointerEvents={leaving ? 'none' : 'box-none'}
      accessibilityViewIsModal={!beside}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: beside ? 'rgba(27,10,32,0.22)' : 'rgba(27,10,32,0.45)' }, back]} pointerEvents={beside ? 'none' : 'auto'}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="" importantForAccessibility="no" />
      </Animated.View>
      <Animated.View
        style={[
          spot,
          {
            backgroundColor: t.bg,
            maxHeight: height - inset.top - 24,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderBottomLeftRadius: wide ? 28 : 0,
            borderBottomRightRadius: wide ? 28 : 0,
            boxShadow: '0 8px 40px rgba(27,10,32,0.28)',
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

/** Text or anything else that changes while you look: the new one rises into place. `id` says when it is a new one. */
export function Swap({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Rise key={id} style={style}>
      {children}
    </Rise>
  );
}
function Rise({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const calm = useCalm();
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withTiming(1, COME);
  }, [v]);
  const move = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: calm ? 0 : (1 - v.value) * 12 }] }));
  return <Animated.View style={[style, move]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  btn: { minHeight: 52, borderRadius: 18, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  wide: { width: 'auto', minWidth: 68, paddingHorizontal: 14, flexDirection: 'row', gap: 8 },
});
