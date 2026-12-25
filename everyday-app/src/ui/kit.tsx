import { Children, cloneElement, isValidElement, type ComponentRef, type ReactNode, createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import {
  Animated, Easing, Platform, Pressable, StyleSheet, Text, TextInput, View,
  type AccessibilityRole, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';
import { ICONS, type IconName, type IconNode } from './icon-paths';
import { lastPressed, say, TitleContext, useEnv, useLayout } from './env';
import { FONT, MOTION, RADIUS, useTheme, type Palette } from './theme';

export const NATIVE = Platform.OS !== 'web';

// ---- Text ----

/** Line heights leave room for İ and Ğ above and ç, ş, g below. */
const TEXT = {
  huge: { fontFamily: FONT.head, fontSize: 64, lineHeight: 76 },
  title: { fontFamily: FONT.head, fontSize: 28, lineHeight: 35 },
  head: { fontFamily: FONT.headMid, fontSize: 20, lineHeight: 26 },
  num: { fontFamily: FONT.headMid, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: FONT.body, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: FONT.strong, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: FONT.mid, fontSize: 14, lineHeight: 19 },
} as const satisfies Record<string, TextStyle>;

export type TextKind = keyof typeof TEXT;

/** A long word breaks rather than pushing its neighbours off the screen. */
const LONG_WORDS = Platform.OS === 'web' ? ({ overflowWrap: 'anywhere' } as object) : null;

export function T({ kind = 'body', color, style, center, ...rest }: TextProps & { kind?: TextKind; color?: string; center?: boolean }) {
  const c = useTheme();
  const heading = (kind === 'title' || kind === 'head') && !rest.accessibilityRole;
  const first = useContext(TitleContext);
  return (
    <Text
      ref={heading && first ? (node) => { if (node && !first.node) first.node = node; } : undefined}
      aria-level={heading && !NATIVE ? (kind === 'title' ? 1 : 2) : undefined}
      accessibilityRole={heading ? 'header' : undefined}
      maxFontSizeMultiplier={kind === 'huge' ? 1.2 : 1.6}
      {...rest}
      style={[TEXT[kind], { color: color ?? c.ink }, LONG_WORDS, center && { textAlign: 'center' }, style]}
    />
  );
}

/** A message that appears because of something just done, so it is also spoken. */
export function Notice({ children, urgent, ...rest }: Omit<Parameters<typeof T>[0], 'children'> & { children: string; urgent?: boolean }) {
  useEffect(() => say(children), [children]);
  return <T {...rest} aria-live={NATIVE ? undefined : urgent ? 'assertive' : 'polite'}>{children}</T>;
}

// ---- Icons ----

export function Icon({ name, size = 22, color, width = 2 }: { name: IconName; size?: number; color?: string; width?: number }) {
  const c = useTheme();
  const stroke = color ?? c.ink;
  return (
    <Svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {(ICONS[name] as IconNode).map(([tag, a], i) => {
        if (tag === 'path') return <Path key={i} d={a.d!} />;
        if (tag === 'circle') return <Circle key={i} cx={a.cx!} cy={a.cy!} r={a.r!} fill={a.fill ? stroke : 'none'} />;
        if (tag === 'rect') return <Rect key={i} x={a.x!} y={a.y!} width={a.width!} height={a.height!} rx={a.rx ?? 0} />;
        if (tag === 'line') return <Line key={i} x1={a.x1!} y1={a.y1!} x2={a.x2!} y2={a.y2!} />;
        return <Polyline key={i} points={a.points!} />;
      })}
    </Svg>
  );
}

// ---- Things you press ----

type TapProps = {
  onPress?: () => void;
  label?: string;
  hint?: string;
  role?: AccessibilityRole;
  state?: { selected?: boolean; checked?: boolean; disabled?: boolean; expanded?: boolean };
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
  testID?: string;
  hitSlop?: number;
  /** Take all the room the parent gives. */
  fill?: boolean;
  /** Get as tall as a taller neighbour. */
  grow?: boolean;
};

/** The base for everything you can press: a quick dip in size, a visible focus ring. */
export function Tap({ onPress, label, hint, role = 'button', state, disabled, style, children, testID, hitSlop, fill, grow }: TapProps) {
  const c = useTheme();
  const { calm } = useEnv();
  const v = useRef(new Animated.Value(1)).current;
  const [focus, setFocus] = useState(false);
  const self = useRef<ComponentRef<typeof View>>(null);
  const to = (x: number) =>
    !calm && Animated.timing(v, { toValue: x, duration: x === 1 ? 160 : 80, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
  return (
    <Animated.View style={[fill && { flex: 1 }, grow && { flexGrow: 1 }, { transform: [{ scale: v }] }]} {...choiceKeys(role, disabled ? undefined : onPress)}>
      <Pressable
        testID={testID}
        accessibilityRole={role}
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ ...state, disabled }}
        aria-selected={role === 'tab' ? !!state?.selected : undefined}
        aria-checked={role === 'radio' || role === 'switch' ? !!(state?.checked ?? state?.selected) : undefined}
        disabled={disabled}
        hitSlop={hitSlop}
        ref={self}
        onPress={() => { lastPressed.node = self.current; onPress?.(); }}
        onPressIn={() => to(fill ? 0.985 : 0.97)}
        onPressOut={() => to(1)}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[style, disabled && { opacity: 0.45 }, web(focusRing(focus, c))]}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

/** In a browser: Space chooses, and arrows walk through a group of choices or tabs. */
function choiceKeys(role: AccessibilityRole, onPress?: () => void): object {
  if (Platform.OS !== 'web' || !onPress || !(role === 'radio' || role === 'switch' || role === 'tab')) return {};
  return {
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        return onPress();
      }
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      const el = e.target as HTMLElement;
      const all = role === 'switch' ? [] : [...(el.closest('[role=radiogroup],[role=tablist]')?.querySelectorAll<HTMLElement>(`[role=${role}]`) ?? [])];
      const next = by && all[(all.indexOf(el) + by + all.length) % all.length];
      if (!next) return;
      e.preventDefault();
      next.focus();
      next.click();
    },
  };
}

/** Styles only a browser understands. */
export const web = (s: object | null | undefined | false): ViewStyle => (Platform.OS === 'web' && s ? (s as ViewStyle) : {});
const focusRing = (on: boolean, c: Palette) => ({
  outlineStyle: 'none',
  // :focus-visible has no inline form, so the ring shows only after a key press (see App.tsx).
  boxShadow: on && keyboard.on ? `0 0 0 2px ${c.ground}, 0 0 0 5px ${c.link}` : undefined,
});
export const keyboard = { on: false };

export function Button({ title, onPress, icon, kind = 'main', disabled, style, label, testID, grow }: {
  title: string; onPress: () => void; icon?: IconName; kind?: 'main' | 'quiet' | 'plain' | 'danger' | 'onTape'; disabled?: boolean;
  style?: StyleProp<ViewStyle>; label?: string; testID?: string; grow?: boolean;
}) {
  const c = useTheme();
  const look = {
    main: { bg: c.tape, fg: c.onTape },
    quiet: { bg: c.quiet, fg: c.ink },
    plain: { bg: 'transparent', fg: c.link },
    danger: { bg: c.badWash, fg: c.bad },
    onTape: { bg: c.onTape, fg: '#1E47B0' },
  }[kind];
  return (
    <View style={[grow && { flexGrow: 1 }, style]}>
      <Tap grow={grow} onPress={onPress} disabled={disabled} label={label ?? title} testID={testID} style={[s.button, { backgroundColor: look.bg, flexGrow: 1 }]}>
        {icon && <Icon name={icon} size={20} color={look.fg} />}
        <T kind="strong" color={look.fg} center style={{ flexShrink: 1 }}>{title}</T>
      </Tap>
    </View>
  );
}

/** Two buttons side by side, or one above the other when the text is large. */
export function Pair({ children }: { children: ReactNode }) {
  const { large } = useLayout();
  return (
    <View style={{ flexDirection: large ? 'column' : 'row', gap: 8 }}>
      {Children.map(children, (x) => isValidElement<{ grow?: boolean }>(x) && <View style={large ? null : { flex: 1 }}>{cloneElement(x, { grow: true })}</View>)}
    </View>
  );
}

export function IconButton({ icon, label, onPress, color, bg, size = 44, disabled }: {
  icon: IconName; label: string; onPress: () => void; color?: string; bg?: string; size?: number; disabled?: boolean;
}) {
  return (
    <Tap onPress={onPress} label={label} disabled={disabled} hitSlop={4}
      style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
      <Icon name={icon} color={color} />
    </Tap>
  );
}

/** One choice out of a few. Wraps on narrow screens instead of clipping. */
export function Choice<K extends string>({ options, value, onChange, label, tone = 'ground' }: {
  options: readonly { key: K; title: string; icon?: IconName }[]; value: K; onChange: (k: K) => void; label: string; tone?: 'ground' | 'surface';
}) {
  const c = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.wrap}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Tap key={o.key} role="radio" state={{ selected: on, checked: on }} label={o.title} onPress={() => onChange(o.key)}
            style={[s.chip, { backgroundColor: on ? c.ink : tone === 'surface' ? c.sunk : c.surface }]}>
            {o.icon && <Icon name={o.icon} size={18} color={on ? c.ground : c.soft} />}
            <T kind="small" color={on ? c.ground : c.ink}>{o.title}</T>
          </Tap>
        );
      })}
    </View>
  );
}

export function Toggle({ title, hint, value, onChange }: { title: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useTheme();
  const { calm } = useEnv();
  const v = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: value ? 1 : 0, duration: calm ? 0 : 160, useNativeDriver: NATIVE }).start();
  }, [value, calm, v]);
  return (
    <Tap role="switch" label={title} hint={hint} state={{ checked: value }} onPress={() => onChange(!value)} style={s.toggle}>
      <View style={{ flex: 1, gap: 2 }}>
        <T kind="strong">{title}</T>
        {hint && <T kind="small" color={c.soft}>{hint}</T>}
      </View>
      <View style={[s.track, { backgroundColor: value ? c.tape : c.soft }]}>
        <Animated.View style={[s.knob, { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }]} />
      </View>
    </Tap>
  );
}

// ---- Fields ----

export function TextField({ label, value, onChange, hint, ...rest }: Omit<TextInputProps, 'onChange'> & {
  label: string; value: string; onChange: (s: string) => void; hint?: string;
}) {
  const c = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T kind="small" color={c.soft}>{label}</T>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholderTextColor={c.soft}
        maxFontSizeMultiplier={1.4}
        {...rest}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={[s.input, { backgroundColor: c.sunk, color: c.ink, borderColor: focus ? c.link : 'transparent' }, web({ outlineStyle: 'none' }), rest.style]}
      />
      {hint && <T kind="small" color={c.soft}>{hint}</T>}
    </View>
  );
}

/** Which length fields hold something that is not a length. A page looks here before it saves. */
export const Unreadable = createContext<Set<string>>(new Set());

/** A length you type. Keeps what was typed, reports mm, and marks what it cannot read. */
export function LengthField({ label, mm, onChange, big, onSubmit, testID, autoFocus, group, right }: {
  label: string; mm: number | null; onChange: (mm: number | null) => void; big?: boolean; onSubmit?: () => void; testID?: string; autoFocus?: boolean; /** Read out before the label, where the label alone is not enough. */ group?: string; /** Beside the box, and level with it. */ right?: ReactNode;
}) {
  const c = useTheme();
  const { t, f } = useEnv();
  const id = useId();
  const unreadable = useContext(Unreadable);
  const [text, setText] = useState(mm ? f.num(mm) : '');
  const [focus, setFocus] = useState(false);
  const [tight, setTight] = useState(false);
  const seen = useRef(mm);
  const unit = useRef(f.sym);
  useEffect(() => {
    // Follow changes made elsewhere, never the ones typed here.
    if (seen.current !== mm || unit.current !== f.sym) {
      setText(mm ? f.num(mm) : '');
      seen.current = mm;
      unit.current = f.sym;
    }
  }, [mm, f]);
  const bad = text.trim() !== '' && f.parse(text) === null;
  // Halfway through typing "32 1/2" is not a mistake yet, so the words wait a moment.
  const [say, setSay] = useState(false);
  useEffect(() => {
    if (bad) unreadable.add(id);
    else unreadable.delete(id);
    const timer = bad ? setTimeout(() => setSay(true), 700) : undefined;
    if (!bad) setSay(false);
    return () => clearTimeout(timer);
  }, [bad, text, id, unreadable]);
  useEffect(() => () => void unreadable.delete(id), [id, unreadable]);
  return (
    <View style={{ gap: 6, flex: big ? 1 : undefined }}>
      <T kind="small" color={c.soft} numberOfLines={big ? 1 : undefined} adjustsFontSizeToFit={big} minimumFontScale={0.7}>{label}</T>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
      <View onLayout={(e) => big && setTight(e.nativeEvent.layout.width < 100)} style={[s.lenBox, { flex: 1 }, big && { minHeight: 56 }, { backgroundColor: c.sunk, borderColor: bad ? c.bad : focus ? c.link : 'transparent' }]}>
        <TextInput
          testID={testID}
          accessibilityLabel={`${group ? `${group}: ` : ''}${label}, ${f.sym}`}
          aria-invalid={bad}
          value={text}
          selectTextOnFocus
          // Feet and inches need ' and ", which number pads do not have.
          inputMode={f.unit === 'cm' ? 'decimal' : 'text'}
          keyboardType={f.unit === 'cm' ? 'decimal-pad' : Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default'}
          returnKeyType="done"
          maxFontSizeMultiplier={1.3}
          maxLength={14}
          autoFocus={autoFocus}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          onChangeText={(x) => {
            setText(x);
            const v = f.parse(x);
            seen.current = v;
            onChange(v);
          }}
          style={[big ? TEXT.head : TEXT.num, { color: c.ink, flex: 1, minWidth: 0, paddingVertical: 0, paddingHorizontal: 0, lineHeight: undefined, alignSelf: 'stretch', minHeight: 44 }, web({ outlineStyle: 'none', width: '100%' })]}
        />
        {!tight && <T kind="small" color={c.soft}>{f.sym}</T>}
      </View>
      {right}
      </View>
      {bad && say && !big && <Notice kind="small" color={c.bad}>{t.common.cantRead[f.unit]}</Notice>}
    </View>
  );
}

// ---- Bits ----

export const Gap = ({ h = 16 }: { h?: number }) => <View style={{ height: h }} />;

/** Fades and lifts its children in once. Used only when an answer changes. */
export function Appear({ children, style, k }: { children: ReactNode; style?: StyleProp<ViewStyle>; k?: string | number }) {
  const { calm } = useEnv();
  const v = useRef(new Animated.Value(calm ? 1 : 0)).current;
  useEffect(() => {
    if (calm) return v.setValue(1);
    v.setValue(0);
    Animated.timing(v, { toValue: 1, duration: MOTION, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
  }, [k, calm, v]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Drives a number from 0 to 1 on the screen's clock, for drawings made of paths. */
export function useProgress(ms: number, key: unknown, calm: boolean, rest = 1): [number, () => void] {
  const [p, setP] = useState(calm ? rest : 0);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (calm) return setP(rest);
    let id = 0;
    let t0 = 0;
    const tick = (now: number) => {
      t0 ||= now;
      const x = Math.min(1, (now - t0) / ms);
      setP(x);
      if (x < 1) id = requestAnimationFrame(tick);
    };
    setP(0);
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [ms, key, calm, run, rest]);
  return [p, () => setRun((r) => r + 1)];
}

export const s = StyleSheet.create({
  button: { minHeight: 52, borderRadius: RADIUS.m, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 52, paddingVertical: 6, borderRadius: RADIUS.s },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3 },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF' },
  input: { minHeight: 52, borderRadius: RADIUS.s, borderWidth: 2, paddingHorizontal: 14, paddingVertical: 10, fontFamily: FONT.mid, fontSize: 17 },
  lenBox: { minHeight: 52, borderRadius: RADIUS.s, borderWidth: 2, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
});
