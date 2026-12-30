import { useEffect, useRef, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pressed as answer } from '../feel';
import { useStrings } from '../i18n';
import { play } from '../sound';
import { PICTURES } from './pictures';
import { DayIcon, Icon, type IconName } from './Icon';
import { Nudge, Snipping } from './juice';
import { COME, GO, useCalm, useLeaving } from './motion';
import { Txt } from './text';
import { edgeOf, mix, ThemeContext, useTheme, WINDOW } from './theme';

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
  const was = useRef(on);
  useEffect(() => {
    v.value = withTiming(on ? 1 : 0, { duration: 160 });
    // It clicks when it moves, not when it is touched: the phone may still say no to a reminder.
    if (was.current !== on) play(on ? 'on' : 'off');
    was.current = on;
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
  slim,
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
  /** Two of them share a row, and their words should stay in one line. */
  slim?: boolean;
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
      <Animated.View style={[styles.btn, { backgroundColor: face }, slim && { paddingHorizontal: 4 }, move]}>
        {!quiet && <View style={[styles.light, { backgroundColor: mix(face, '#FFFFFF', 0.28) }]} />}
        {icon && <Icon name={icon} size={quiet && icon in PICTURES ? 26 : 20} color={quiet ? undefined : text} />}
        {!iconOnly && (
          <Txt kind="button" color={text} center numberOfLines={2} style={[{ flexShrink: 1 }, slim && { fontSize: 15.5 }]}>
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
  tool,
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
  /** Something to play with, not a way to another place: it stands out. */
  tool?: boolean;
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
      style={({ pressed }) => ({ borderRadius: 14, backgroundColor: active ? edgeOf(t.card[0]!) : tool ? t.help.hint[1] : t.under, opacity: disabled ? 0.45 : 1, paddingTop: pressed ? 2 : 0, paddingBottom: pressed ? 0 : 2 })}
    >
      <View style={[styles.icon, badge !== undefined && styles.wide, { backgroundColor: active ? t.card[0] : tool ? t.help.hint[0] : t.surface }]}>
        {name === 'scissors' ? (
          <Snipping on={!!nudge && !disabled} size={28} />
        ) : (
          <Nudge on={!!nudge && !disabled}>
            {day ? <DayIcon day={day} size={30} /> : <Icon name={name} size={name in PICTURES ? 28 : 23} />}
          </Nudge>
        )}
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
export function HelpBtn({ kind, label, word = label, left, disabled, nudge, active, small, onPress }: { kind: 'undo' | 'hint' | 'scissors'; label: string; /** Below it, where that is not its name. */ word?: string; left?: number; disabled?: boolean; nudge?: boolean; /** In use, as the scissors are until they have cut. */ active?: boolean; /** Without its word, where there is little room. */ small?: boolean; onPress: () => void }) {
  const t = useTheme();
  const [face, edge] = kind === 'scissors' ? [t.card[0]!, edgeOf(t.card[0]!)] : t.help[kind];
  // The scissors are the main tool of the long games.
  const d = small ? 48 : kind === 'scissors' ? 68 : 60;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={left === undefined ? label : `${label}, ${left}`}
      accessibilityState={{ disabled: !!disabled, selected: !!active }}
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
            <View style={{ width: d, height: d, borderRadius: d, backgroundColor: face, borderWidth: active ? 4 : 0, borderColor: t.ink, alignItems: 'center', justifyContent: 'center' }}>
              {kind === 'scissors' ? (
                <Snipping on={!!nudge && !disabled} size={d * 0.6} />
              ) : (
                <Nudge on={!!nudge && !disabled}>
                  <Icon name={kind} size={d * 0.6} />
                </Nudge>
              )}
            </View>
            {left !== undefined && (
              <View style={{ position: 'absolute', right: -7, top: -5, minWidth: 25, height: 25, borderRadius: 13, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: edge }}>
                <Txt kind="small" color={t.print} maxFontSizeMultiplier={1} style={{ fontSize: 13, lineHeight: 17 }}>
                  {left}
                </Txt>
              </View>
            )}
          </View>
          {!small && (
            <Txt kind="small" color={t.ink} numberOfLines={1} maxFontSizeMultiplier={1.1}>
              {word}
            </Txt>
          )}
        </>
      )}
    </Pressable>
  );
}

/** The system back button closes what is open before it leaves the screen. */
function useBack(onClose: (() => void) | undefined, leaving: boolean) {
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
}

/** Windows rustle when they come and go. A `quiet` one comes together with a sound that says more. */
function useRustle(leaving: boolean, quiet?: boolean) {
  useEffect(() => {
    if (leaving) play('close');
    else if (!quiet) play('open');
  }, [leaving, quiet]);
}

/** A card that rises from the bottom edge, or sits in the middle on wide screens. For the cards that teach a rule, where the board stays in sight above them, and for the settings. */
export function Drawer({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const t = WINDOW;
  const calm = useCalm();
  const leaving = useLeaving();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const wide = width > 620;
  const low = wide ? 28 : 0;
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = leaving ? withTiming(0, GO) : withTiming(1, COME);
  }, [v, leaving]);
  useBack(onClose, leaving);
  useRustle(leaving);
  const back = useAnimatedStyle(() => ({ opacity: v.value }));
  const card = useAnimatedStyle(() => ({
    opacity: Math.min(1, v.value * 1.6),
    transform: [{ translateY: calm ? 0 : (1 - v.value) * (wide ? 28 : 90) }, { scale: calm || !wide ? 1 : 0.95 + 0.05 * v.value }],
  }));
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 50, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center' }]} pointerEvents={leaving ? 'none' : 'box-none'} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(12,9,32,0.58)' }, back]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="" importantForAccessibility="no" />
      </Animated.View>
      <Animated.View style={[{ width: '100%', maxWidth: 520, backgroundColor: t.bg, maxHeight: height - inset.top - 24, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomLeftRadius: low, borderBottomRightRadius: low }, card]}>
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 24 + (wide ? 0 : inset.bottom), gap: 14 }} bounces={false}>
          <ThemeContext.Provider value={WINDOW}>{children}</ThemeContext.Provider>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

/** Springs open a touch too far, as things in a game do. */
const POP = { duration: 420, dampingRatio: 0.66, reduceMotion: ReduceMotion.Never } as const;

/**
 * The window of the game: it springs open in the middle of the screen, with its name on a coloured plate that sits on the upper
 * edge and, where it has one, a picture that stands on the plate. Put it in a Presence, so that it can leave too.
 * `beside` is for a window next to the board on wide screens: a lighter veil, and the screen's own buttons stay in use.
 */
export function Sheet({
  title,
  broad,
  tone,
  icon,
  art,
  children,
  onClose,
  beside,
  quiet,
}: {
  title: string;
  /** A long title: the plate is as wide as it can be, so that the words stay in one line. */
  broad?: boolean;
  /** Colour of the plate. */
  tone?: string;
  icon?: IconName;
  art?: ReactNode;
  children: ReactNode;
  onClose?: () => void;
  beside?: { x: number; w: number } | true;
  /** It comes with a sound of its own. */
  quiet?: boolean;
}) {
  const t = WINDOW;
  const s = useStrings();
  const calm = useCalm();
  const leaving = useLeaving();
  const { width, height } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const next = beside && beside !== true && width > 620 ? beside : null;
  const wide = next ? Math.min(next.w, 380) : Math.min(broad && width > 620 ? 600 : 372, width - 36);
  const tight = broad && (width < 350 || height < 400);
  const face = tone ?? t.card[3]!;
  const words = face === t.card[0] ? t.print : t.onPaper;
  /** The veil and the way out. */
  const v = useSharedValue(0);
  const pop = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    v.value = leaving ? withTiming(0, GO) : withTiming(1, COME);
    if (!leaving && !calm) pop.value = withSpring(1, POP);
  }, [v, pop, leaving, calm]);
  useBack(onClose, leaving);
  useRustle(leaving, quiet);
  const back = useAnimatedStyle(() => ({ opacity: v.value }));
  const card = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 1.8), transform: [{ scale: calm ? 1 : (0.72 + 0.28 * pop.value) * (0.9 + 0.1 * v.value) }] }));
  return (
    <View
      style={[StyleSheet.absoluteFill, { zIndex: 50, justifyContent: 'center', alignItems: 'center', paddingTop: inset.top + 12, paddingBottom: inset.bottom + 12 }]}
      pointerEvents={leaving ? 'none' : 'box-none'}
      accessibilityViewIsModal={!beside}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: next ? 'rgba(12,9,32,0.25)' : 'rgba(12,9,32,0.62)' }, back]} pointerEvents={next ? 'none' : 'auto'}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="" importantForAccessibility="no" />
      </Animated.View>
      <Animated.View style={[{ width: wide, maxHeight: height - inset.top - inset.bottom - 24 }, next && { position: 'absolute', left: next.x + (next.w - wide) / 2 }, card]} pointerEvents="box-none">
        {art && (
          <View style={{ alignItems: 'center', marginBottom: -12, zIndex: 1 }} pointerEvents="none">
            {art}
          </View>
        )}
        <View style={{ alignSelf: 'center', minWidth: '62%', maxWidth: wide - (broad ? 24 : 64), marginBottom: -26, zIndex: 2 }} pointerEvents="none">
          <Slab face={face} r={18} deep={4} style={{ minHeight: 48, paddingHorizontal: broad ? 12 : 20, paddingVertical: 8, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
            {icon && <Icon name={icon} size={21} color={words} />}
            <Txt kind="title" color={words} center accessibilityRole="header" maxFontSizeMultiplier={broad ? 1 : 1.15} style={{ flexShrink: 1, fontSize: tight && width < 350 ? 17 : broad ? 19.5 : 21, lineHeight: 27 }}>
              {title}
            </Txt>
          </Slab>
        </View>
        <View style={{ flexShrink: 1, borderRadius: 30, backgroundColor: t.under, paddingBottom: 6 }}>
          <View style={{ flexShrink: 1, borderRadius: 30, backgroundColor: t.bg, overflow: 'hidden' }}>
            <ScrollView contentContainerStyle={{ paddingHorizontal: tight ? 14 : 22, paddingTop: 44, paddingBottom: tight ? 14 : 22, gap: tight ? 10 : 14 }} bounces={false}>
              <ThemeContext.Provider value={WINDOW}>{children}</ThemeContext.Provider>
            </ScrollView>
          </View>
          {onClose && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={s.close}
              hitSlop={10}
              onPress={() => {
                answer();
                onClose();
              }}
              style={({ pressed }) => ({ position: 'absolute', right: -9, top: -11, width: 40, height: 43, borderRadius: 20, backgroundColor: edgeOf(t.card[1]!), paddingTop: pressed ? 2 : 0, zIndex: 3 })}
            >
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.card[1], alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={22} color={t.onPaper} />
              </View>
            </Pressable>
          )}
        </View>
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
