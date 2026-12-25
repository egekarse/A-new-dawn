import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, BackHandler, Platform, useColorScheme, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeFormat } from './src/engine/format';
import { deviceLang, strings, type Lang } from './src/i18n';
import { BookView } from './src/screens/Book';
import { FitView } from './src/screens/Fit';
import { StartView } from './src/screens/Hand';
import { MeasureView } from './src/screens/Measure';
import { SettingsPage } from './src/screens/Settings';
import { flush, load, setSaveErrorHandler, useStore } from './src/store';
import { EnvContext, lastTouch, useCalm, useEnv, useLayout } from './src/ui/env';
import type { IconName } from './src/ui/icon-paths';
import { Button, Icon, IconButton, keyboard, T, Tap } from './src/ui/kit';
import { PanelHost, useNav } from './src/ui/panels';
import { PALETTES, ThemeContext, useTheme } from './src/ui/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});

type Tab = 'measure' | 'fit' | 'book';
const TABS: { key: Tab; icon: IconName }[] = [
  { key: 'measure', icon: 'hand' },
  { key: 'fit', icon: 'box' },
  { key: 'book', icon: 'book-open' },
];

export default function App() {
  const [fonts, fontError] = useFonts({ Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Gabarito_600SemiBold, Gabarito_700Bold });
  const [ready, setReady] = useState<{ unreadable: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const settings = useStore((s) => s.settings);
  const scheme = useColorScheme();
  const calm = useCalm();

  const start = () => {
    setFailed(false);
    load().then(setReady, () => setFailed(true));
  };
  useEffect(() => {
    start();
    const sub = AppState.addEventListener('change', (s) => s !== 'active' && flush());
    if (Platform.OS === 'web') return browserSetup();
    return () => sub.remove();
  }, []);

  const lang: Lang = settings.lang === 'auto' ? deviceLang() : settings.lang;
  const theme = settings.theme === 'auto' ? PALETTES[scheme === 'dark' ? 'dark' : 'light'] : PALETTES[settings.theme];
  const env = useMemo(() => ({ t: strings(lang), f: makeFormat(settings.unit, lang === 'tr'), lang, calm }), [lang, settings.unit, calm]);
  const up = !!ready && (fonts || !!fontError);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.ground).catch(() => {});
    if (Platform.OS === 'web') {
      document.documentElement.lang = lang;
      document.body.style.backgroundColor = theme.ground;
      document.documentElement.style.colorScheme = theme.dark ? 'dark' : 'light';
    }
  }, [theme, lang]);
  useEffect(() => {
    if (up || failed) void SplashScreen.hideAsync().catch(() => {});
  }, [up, failed]);

  if (failed) return <SafeAreaProvider><ThemeContext.Provider value={theme}><EnvContext.Provider value={env}><View style={{ flex: 1, backgroundColor: theme.ground }}><Broken onRetry={start} /></View></EnvContext.Provider></ThemeContext.Provider></SafeAreaProvider>;
  if (!up) return <View style={{ flex: 1, backgroundColor: theme.ground }} />;
  return (
    <SafeAreaProvider>
      <ThemeContext.Provider value={theme}>
        <EnvContext.Provider value={env}>
          <StatusBar style={theme.dark ? 'light' : 'dark'} />
          <View
            style={{ flex: 1, backgroundColor: theme.ground }}
            onStartShouldSetResponderCapture={(e) => {
              lastTouch.x = e.nativeEvent.pageX;
              lastTouch.y = e.nativeEvent.pageY;
              return false;
            }}>
            <Catch>
              <PanelHost>
                <Shell unreadable={ready.unreadable} />
              </PanelHost>
            </Catch>
          </View>
        </EnvContext.Provider>
      </ThemeContext.Provider>
    </SafeAreaProvider>
  );
}

function browserSetup() {
  const key = () => (keyboard.on = true);
  const pointer = () => (keyboard.on = false);
  window.addEventListener('keydown', key, true);
  window.addEventListener('pointerdown', pointer, true);
  window.addEventListener('pagehide', flush);
  return () => {
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('pointerdown', pointer, true);
    window.removeEventListener('pagehide', flush);
  };
}

function Shell({ unreadable }: { unreadable: boolean }) {
  const c = useTheme();
  const { t } = useEnv();
  const nav = useNav();
  const { wide, height } = useLayout();
  // A phone on its side has no room for a title. The tabs already say where you are.
  const low = wide && height < 440;
  const inset = useSafeAreaInsets();
  const started = useStore((s) => s.started);
  const [tab, setTab] = useState<Tab>('measure');

  // Android's back goes to the first tab before it leaves. Panels, set up later, are asked first.
  const at = useRef(tab);
  at.current = started ? tab : 'measure';
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => at.current !== 'measure' && (setTab('measure'), true));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    setSaveErrorHandler(() => nav.toast(t.error.save));
    return () => setSaveErrorHandler(null);
  }, [nav, t]);
  const told = useRef(false);
  useEffect(() => {
    if (unreadable && !told.current) nav.toast(t.error.load);
    told.current = true;
  }, [unreadable, nav, t]);

  if (!started) return <View style={{ flex: 1, paddingTop: inset.top, paddingBottom: inset.bottom }}><StartView /></View>;

  const items = TABS.map(({ key, icon }) => {
    const on = tab === key;
    return (
      <View key={key} style={wide ? undefined : { flex: 1 }}>
        <Tap role="tab" state={{ selected: on }} label={t.tabs[key]} onPress={() => setTab(key)} testID={`tab-${key}`}
          style={{ alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 56, paddingHorizontal: 4, borderRadius: 16 }}>
          <View style={{ paddingHorizontal: 18, paddingVertical: 4, borderRadius: 16, backgroundColor: on ? c.wash : 'transparent' }}>
            <Icon name={icon} color={on ? c.link : c.soft} />
          </View>
          <T kind="small" color={on ? c.link : c.soft} center maxFontSizeMultiplier={1.2} style={{ fontSize: 13 }}>{t.tabs[key]}</T>
        </Tap>
      </View>
    );
  });
  const page = (key: Tab, node: ReactNode) => (
    // Kept alive, so a half-finished count survives a look at another tab.
    <View key={key} style={{ flex: 1, display: tab === key ? 'flex' : 'none' }}>{node}</View>
  );
  const gear = <IconButton icon="settings" label={t.common.settings} onPress={() => nav.open(<SettingsPage />)} />;
  const title = { measure: 'Karış', fit: t.fit.title, book: t.book.title }[tab];
  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', paddingTop: inset.top, paddingLeft: inset.left, paddingRight: inset.right }}>
      {wide && <View accessibilityRole="tablist" accessibilityLabel={t.common.menu} style={{ width: 88, justifyContent: 'center', gap: low ? 4 : 12, padding: 4, borderRightWidth: 1, borderRightColor: c.line }}>{items}{low && <View style={{ alignItems: 'center' }}>{gear}</View>}</View>}
      <View style={{ flex: 1 }}>
        {low ? <View style={{ height: 12 }} /> : <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 10, paddingVertical: 6 }}>
          <T kind="title" style={{ flex: 1 }}>{title}</T>
          {gear}
        </View>}
        {page('measure', <MeasureView />)}
        {page('fit', <FitView />)}
        {page('book', <BookView onCheck={() => setTab('fit')} />)}
      </View>
      {!wide && (
        <View accessibilityRole="tablist" accessibilityLabel={t.common.menu} style={{ flexDirection: 'row', paddingHorizontal: 8, paddingTop: 6, paddingBottom: inset.bottom + 6, borderTopWidth: 1, borderTopColor: c.line }}>{items}</View>
      )}
    </View>
  );
}

/** A last net: if a screen breaks, say so and offer a way back instead of a blank page. */
class Catch extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  render() {
    return this.state.broken ? <Broken onRetry={() => this.setState({ broken: false })} /> : this.props.children;
  }
}

function Broken({ onRetry }: { onRetry: () => void }) {
  const { t } = useEnv();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12 }}>
      <T kind="title">{t.error.title}</T>
      <T>{t.error.body}</T>
      <Button title={t.error.retry} onPress={onRetry} />
    </View>
  );
}
