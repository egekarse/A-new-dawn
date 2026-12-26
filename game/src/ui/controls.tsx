import { useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pressed as answer } from '../feel';
import { ART } from './art';
import { DayIcon, Icon, type IconName } from './Icon';
import { Nudge } from './juice';
import { COME, GO, useCalm, useLeaving } from './motion';
import { Txt } from './text';
import { edgeOf, mix, useTheme } from './theme';

/** A card with a hard lower edge. */
export function Slab({ face, edge, r = 20, deep = 3, style, children }: { face: string; edge?: string; r?: number; deep?: number; /** Of the face. */ style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return (
    <View style={{ borderRadius: r, backgroundColor: edge ?? edgeOf(face), paddingBottom: deep }}>
      <View style={[{ borderRadius: r, backgroundColor: face }, style]}>{children}</View>
    </View>
  );
}

/** The switch of the settings. */
export function Toggle({ on }: { on: boolean }) {
  const t = useTheme();
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(on ? 1 : 0, { duration: 160 });
  }, [on, v]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: v.value * 21 }] }));
  const green = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <View style={{ width: 51, height: 30, borderRadius: 15, backgroundColor: mix(t.well, t.ink, 0.12), overflow: 'hidden' }}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#049E7D' }, green]} />
      <Animated.View style={[{ position: 'absolute', left: 3.5, top: 3.5, width: 23, height: 23, borderRadius: 12, backgroundColor: '#FFFFFF' }, knob]} />
    </View>
  );
}

/** Presses down into its own hard edge, like the pieces. */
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
  /** A card colour. Yellow gets dark words. */
  color?: string;
  quiet?: boolean;
  icon?: IconName;
  /** Shows the icon alone; the label is still read aloud. */
  iconOnly?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const face = quiet ? t.surface : (color ?? t.card[3]!);
  const text = quiet ? t.ink : face === t.card[0] ? t.print : t.onPaper;
  const down = useSharedValue(0);
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * 2 }] }));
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
      style={[{ borderRadius: 16, backgroundColor: quiet ? t.under : edgeOf(face), paddingBottom: quiet ? 2 : 3 }, style]}
    >
      <Animated.View style={[styles.btn, { backgroundColor: face }, move]}>
        {!quiet && <View style={[styles.light, { backgroundColor: mix(face, '#FFFFFF', 0.28) }]} />}
        {icon && <Icon name={icon} size={quiet && icon in ART ? 26 : 20} color={quiet ? undefined : text} />}
        {!iconOnly && (
          <Txt kind="button" color={text} center numberOfLines={2} style={{ flexShrink: 1 }}>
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
  day,
  nudge,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
  badge?: string | number;
  /** On the calendar: the day it shows. */
  day?: string;
  /** Rocks its picture now and then: this could help now. */
  nudge?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge === undefined ? label : `${label}, ${badge}`}
      accessibilityState={{ disabled: !!disabled, selected: !!active }}
      disabled={disabled}
      onPress={() => {
        answer();
        onPress();
      }}
      hitSlop={4}
      style={({ pressed }) => ({ borderRadius: 14, backgroundColor: active ? edgeOf(t.card[0]!) : t.under, opacity: disabled ? 0.45 : 1, paddingTop: pressed ? 2 : 0, paddingBottom: pressed ? 0 : 2 })}
    >
      <View style={[styles.icon, badge !== undefined && styles.wide, { backgroundColor: active ? t.card[0] : t.surface }]}>
        <Nudge on={!!nudge && !disabled}>
          {day ? <DayIcon day={day} size={30} /> : <Icon name={name} size={name in ART ? 28 : 23} />}
        </Nudge>
        {badge !== undefined && (
          <Txt kind="button" color={active ? t.print : t.ink}>
            {badge}
          </Txt>
        )}
      </View>
    </Pressable>
  );
}

/** The round button of a help below the tray, with what is left of it on its shoulder. */
export function HelpBtn({ kind, label, left, disabled, nudge, small, onPress }: { kind: 'undo' | 'hint'; label: string; left?: number; disabled?: boolean; nudge?: boolean; /** Without its word, where there is little room. */ small?: boolean; onPress: () => void }) {
  const t = useTheme();
  const [face, edge] = t.help[kind];
  const d = small ? 48 : 60;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={left === undefined ? label : `${label}, ${left}`}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        answer();
        onPress();
      }}
      hitSlop={6}
      style={{ alignItems: 'center', gap: 3, minWidth: small ? 0 : 84, opacity: disabled ? 0.45 : 1 }}
    >
      {({ pressed }) => (
        <>
          <View style={{ width: d, height: d + 3, borderRadius: d, backgroundColor: edge, paddingTop: pressed ? 2 : 0 }}>
            <View style={{ width: d, height: d, borderRadius: d, backgroundColor: face, alignItems: 'center', justifyContent: 'center' }}>
              <Nudge on={!!nudge && !disabled}>
                <Icon name={kind} size={d * 0.6} />
              </Nudge>
            </View>
            {left !== undefined && (
              <View style={{ position: 'absolute', right: -7, top: -5, minWidth: 25, height: 25, borderRadius: 13, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: t.name === 'dark' ? t.bg : edge }}>
                <Txt kind="small" color={t.print} maxFontSizeMultiplier={1} style={{ fontSize: 13, lineHeight: 17 }}>
                  {left}
                </Txt>
              </View>
            )}
          </View>
          {!small && (
            <Txt kind="small" color={t.ink} numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {label}
            </Txt>
          )}
        </>
      )}
    </Pressable>
  );
}

/**
 * A card that rises from the bottom edge, or sits in the middle on wide screens. Put it in a Presence, so that it can leave too.
 * `beside` is for a card that must not hide the board: a place next to it, a lighter veil, and the screen's own buttons stay in use.
 */
export function Sheet({ children, onClose, beside, middle }: { children: ReactNode; onClose?: () => void; /** A small card in the middle, on every screen. */ middle?: boolean; beside?: { x: number; w: number } | true }) {
  const t = useTheme();
  const calm = useCalm();
  const leaving = useLeaving();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const wide = middle || width > 620;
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
  const spot = beside && beside !== true && wide ? { position: 'absolute' as const, left: beside.x - 8, width: beside.w + 16 } : middle ? { width: Math.min(334, width - 40) } : { width: '100%' as const, maxWidth: 520 };
  return (
    <View
      style={[StyleSheet.absoluteFill, { zIndex: 50, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center' }]}
      pointerEvents={leaving ? 'none' : 'box-none'}
      accessibilityViewIsModal={!beside}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: beside ? 'rgba(12,9,32,0.25)' : 'rgba(12,9,32,0.58)' }, back]} pointerEvents={beside ? 'none' : 'auto'}>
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
  btn: { minHeight: 52, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 11, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  light: { position: 'absolute', left: 14, right: 14, top: 1, height: 1.6, borderRadius: 1 },
  icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  wide: { width: 'auto', minWidth: 68, paddingHorizontal: 12, flexDirection: 'row', gap: 7 },
});
