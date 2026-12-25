import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Animated, BackHandler, Easing, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lastPressed, lastTouch, readFrom, say, TitleContext, useEnv, useLayout } from './env';
import { Button, IconButton, NATIVE, T, web } from './kit';
import { MOTION, RADIUS, useTheme } from './theme';

/**
 * Panels are the app's only navigation besides the three tabs: a small stack that grows from
 * the finger and shrinks back to it. No routes, so nothing depends on addresses.
 */
type Entry = { id: number; node: ReactNode; from: { x: number; y: number }; small: boolean; closing: boolean };
type Nav = {
  open: (node: ReactNode, o?: { small?: boolean }) => void;
  close: () => void;
  toast: (text: string) => void;
};

const NavContext = createContext<Nav>({ open: () => {}, close: () => {}, toast: () => {} });
export const useNav = () => useContext(NavContext);

/** Lets a panel ask before it closes. */
type Guard = RefObject<(() => boolean) | null>;
const GuardContext = createContext<Guard>({ current: null });
export function useGuard(dirty: boolean, onAsk: () => void) {
  const guard = useContext(GuardContext);
  useEffect(() => {
    guard.current = dirty ? () => (onAsk(), true) : null;
    return () => {
      guard.current = null;
    };
  });
}

/** Whether a panel is open, for back handlers of the screens underneath. */
export const panels = { open: false };

export function PanelHost({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Entry[]>([]);
  const [note, setNote] = useState<{ text: string; id: number } | null>(null);
  const ids = useRef(0);
  const guards = useRef(new Map<number, Guard>());
  const opened = useRef(0);
  // For a moment after a panel closes nothing below it can be pressed, so a double tap does not fall through.
  const [shield, setShield] = useState(0);
  useEffect(() => {
    if (!shield) return;
    const id = setTimeout(() => setShield(0), 260);
    return () => clearTimeout(id);
  }, [shield]);
  const live = useRef<Entry[]>([]);
  live.current = stack;

  const close = useCallback(() => {
    setShield((n) => n + 1);
    setNote(null);
    opened.current = 0;
    setStack((st) => {
      const top = [...st].reverse().find((e) => !e.closing);
      return top ? st.map((e) => (e === top ? { ...e, closing: true } : e)) : st;
    });
  }, []);

  const nav = useMemo<Nav>(
    () => ({
      open: (node, o) => {
        // Two quick taps are one wish.
        const now = Date.now();
        if (now - opened.current < 120) return;
        opened.current = now;
        const id = ++ids.current;
        guards.current.set(id, { current: null });
        setStack((st) => [...st, { id, node, from: { ...lastTouch }, small: !!o?.small, closing: false }]);
      },
      close,
      toast: (text) => {
        setNote({ text, id: ++ids.current });
        say(text, 600); // after the screen reader has moved back from the panel that just closed
      },
    }),
    [close],
  );

  /** What back buttons and the Escape key do. */
  const back = useCallback(() => {
    const top = [...live.current].reverse().find((e) => !e.closing);
    if (!top) return false;
    if (!guards.current.get(top.id)?.current?.()) close();
    return true;
  }, [close]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const f = (e: KeyboardEvent) => {
        if (e.key === 'Escape' && back()) e.preventDefault();
      };
      // Before the text fields, which keep their keys to themselves.
      window.addEventListener('keydown', f, true);
      return () => window.removeEventListener('keydown', f, true);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', back);
    return () => sub.remove();
  }, [back]);

  const covered = stack.some((e) => !e.closing);
  panels.open = covered;
  useBrowserBack(covered, back);

  const gone = useCallback((id: number) => {
    guards.current.delete(id);
    setStack((st) => st.filter((e) => e.id !== id));
  }, []);

  return (
    <NavContext.Provider value={nav}>
      <View style={{ flex: 1 }} aria-hidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={covered} {...inert(covered)}>
        {children}
      </View>
      {stack.map((e, i) => (
        <BackContext.Provider key={e.id} value={back}>
          <GuardContext.Provider value={guards.current.get(e.id)!}>
            <Panel entry={e} top={i === stack.length - 1} onGone={gone} onShade={back} />
          </GuardContext.Provider>
        </BackContext.Provider>
      ))}
      {shield > 0 && <View style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} aria-hidden />}
      {note && <Toast key={note.id} text={note.text} onDone={() => setNote((n) => (n?.id === note.id ? null : n))} />}
    </NavContext.Provider>
  );
}

/**
 * In a browser the back button closes a panel instead of leaving the app. While any panel is open
 * there is one extra step in the history to catch it.
 */
function useBrowserBack(covered: boolean, back: () => boolean) {
  const trap = useRef(false);
  const skip = useRef(false);
  const [, again] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const f = () => {
      if (skip.current) skip.current = false;
      else if (trap.current) {
        trap.current = false;
        back();
        again((n) => n + 1); // still open, because it asked first or there is another one: catch the next
      }
    };
    window.addEventListener('popstate', f);
    return () => window.removeEventListener('popstate', f);
  }, [back]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    try {
      if (covered && !trap.current && !skip.current) {
        window.history.pushState(null, '');
        trap.current = true;
      } else if (!covered && trap.current) {
        const id = setTimeout(() => {
          trap.current = false;
          skip.current = true;
          window.history.back();
        }, 400);
        return () => clearTimeout(id);
      }
    } catch {
      // Some frames do not allow it. The app's own back buttons still work.
    }
  });
}

const BackContext = createContext<() => boolean>(() => false);
/** Close the way a back button does: asks first when there are changes. */
export const useBack = () => useContext(BackContext);

/** Takes covered screens out of the tab order in a browser. */
const inert = (on: boolean): object => (Platform.OS === 'web' ? { inert: on } : {});

function Panel({ entry, top, onGone, onShade }: { entry: Entry; top: boolean; onGone: (id: number) => void; onShade: () => void }) {
  const c = useTheme();
  const { calm, t } = useEnv();
  const { width, height, wide } = useLayout();
  const born = useRef(Date.now());
  const box = useRef<ComponentRef<typeof View>>(null);
  useFocus(box, entry.closing);
  // On a phone: the screen reader starts at the title, and goes back to the button that opened this.
  const [title] = useState<{ node: typeof lastPressed.node }>({ node: null });
  useEffect(() => {
    if (entry.closing) return;
    const opener = lastPressed.node;
    const id = setTimeout(() => readFrom(title.node), MOTION + 120);
    return () => {
      clearTimeout(id);
      lastPressed.node = opener; // for a panel that takes this one's place
      setTimeout(() => readFrom(opener), MOTION);
    };
  }, [entry.closing, title]);
  const off = !top || entry.closing;
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: entry.closing ? 0 : 1,
      duration: calm ? 0 : entry.closing ? MOTION * 0.75 : MOTION,
      easing: entry.closing ? Easing.in(Easing.quad) : Easing.out(Easing.cubic),
      useNativeDriver: NATIVE,
    }).start(({ finished }) => finished && entry.closing && onGone(entry.id));
  }, [entry.closing, entry.id, calm, onGone, v]);

  const card = wide || entry.small;
  const w = card ? Math.min(560, width - 32) : width;
  const maxH = card ? height - 48 : height;
  // The panel grows from the finger: shift the scaling so that the touch point stays put.
  const k = entry.small ? 0.8 : 0.88;
  const dx = (entry.from.x - width / 2) * (1 - k);
  const dy = (entry.from.y - height / 2) * (1 - k);
  const move = {
    opacity: v,
    transform: [
      { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [dx, 0] }) },
      { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [dy, 0] }) },
      { scale: v.interpolate({ inputRange: [0, 1], outputRange: [k, 1] }) },
    ],
  };
  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents={entry.closing ? 'none' : 'auto'} importantForAccessibility={off ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={off} {...inert(off)}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.shade, opacity: v }]}>
        <View style={{ flex: 1 }} onStartShouldSetResponder={() => true} onResponderRelease={() => Date.now() - born.current > 350 && onShade()} accessibilityLabel={t.common.close} aria-hidden />
      </Animated.View>
      <Animated.View
        ref={box}
        role="dialog"
        aria-modal
        accessibilityViewIsModal
        style={[
          { width: w, maxHeight: maxH, backgroundColor: c.ground, overflow: 'hidden' },
          card ? { borderRadius: RADIUS.l } : { height },
          card && !entry.small && { height: Math.min(maxH, 860) },
          web({ outlineStyle: 'none' }),
          move,
        ]}>
        <KeyboardAvoidingView behavior="padding" enabled={NATIVE} style={entry.small ? { flexShrink: 1 } : { flex: 1 }}>
          <TitleContext.Provider value={title}>{entry.node}</TitleContext.Provider>
        </KeyboardAvoidingView>
      </Animated.View>
    </View>
  );
}

/** In a browser: focus moves into a panel, the panel is named after its title, and focus returns when it closes. */
function useFocus(ref: RefObject<ComponentRef<typeof View> | null>, closing: boolean) {
  useEffect(() => {
    if (Platform.OS !== 'web' || closing) return;
    const el = ref.current as unknown as HTMLElement | null;
    if (!el) return;
    const before = document.activeElement as HTMLElement | null;
    el.tabIndex = -1;
    const title = el.querySelector('[role="heading"], h1, h2')?.textContent;
    if (title) el.setAttribute('aria-label', title);
    if (!el.contains(before)) el.focus({ preventScroll: true });
    return () => {
      // The screen underneath is free again only after the next paint.
      setTimeout(() => {
        const now = document.activeElement;
        if (before?.isConnected && (!now || now === document.body || el.contains(now))) before.focus({ preventScroll: true });
      }, 60);
    };
  }, [ref, closing]);
}

/** The usual inside of a panel: a title with a way back, a scrolling body, and actions that stay in reach. */
export function Page({ title, children, footer, right, pad = true }: { title: string; children: ReactNode; footer?: ReactNode; right?: ReactNode; pad?: boolean }) {
  const c = useTheme();
  const { t } = useEnv();
  const { wide } = useLayout();
  const inset = useSafeAreaInsets();
  const back = useBack();
  return (
    <View style={{ flex: 1 }}>
      <View style={[st.bar, { paddingTop: (wide ? 0 : inset.top) + 8 }]}>
        <IconButton icon="chevron-left" label={t.common.back} onPress={back} />
        <T kind="head" style={{ flex: 1 }} numberOfLines={2}>{title}</T>
        {right}
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: pad ? 20 : 0, paddingTop: 8, paddingBottom: 28 + (footer || wide ? 0 : inset.bottom), gap: 20 }}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer && (
        <View style={[st.foot, { borderTopColor: c.line, paddingBottom: 12 + (wide ? 0 : inset.bottom) }]}>{footer}</View>
      )}
    </View>
  );
}

/** A small question with two or three answers. */
export function Ask({ title, body, actions }: { title: string; body?: string; actions: { title: string; kind?: 'main' | 'quiet' | 'danger'; onPress: () => void }[] }) {
  const c = useTheme();
  const { close } = useNav();
  return (
    <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 24, gap: 12 }}>
      <T kind="head">{title}</T>
      {body && <T color={c.soft}>{body}</T>}
      <View style={{ height: 4 }} />
      {actions.map((a) => (
        <Button key={a.title} title={a.title} kind={a.kind ?? 'quiet'} onPress={() => { close(); a.onPress(); }} />
      ))}
    </ScrollView>
  );
}

function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  const c = useTheme();
  const { calm } = useEnv();
  const inset = useSafeAreaInsets();
  const v = useRef(new Animated.Value(0)).current;
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const d = calm ? 0 : MOTION;
    const a = Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: d, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }),
      Animated.delay(Math.max(2600, text.length * 60)),
      Animated.timing(v, { toValue: 0, duration: d, useNativeDriver: NATIVE }),
    ]);
    a.start(({ finished }) => finished && done.current());
    return () => a.stop();
  }, [calm, text, v]);
  return (
    <View pointerEvents="none" style={[st.toastWrap, { top: inset.top + 10 }]}>
      <Animated.View role="status" aria-live={NATIVE ? undefined : 'polite'}
        style={[st.toast, { backgroundColor: c.ink, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }, web({ boxShadow: '0 6px 24px rgba(0,0,0,.25)' })]}>
        <T kind="strong" color={c.ground} center>{text}</T>
      </Animated.View>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingBottom: 8 },
  foot: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, gap: 8 },
  toastWrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center' },
  toast: { borderRadius: RADIUS.m, paddingHorizontal: 18, paddingVertical: 12, maxWidth: 480 },
});
