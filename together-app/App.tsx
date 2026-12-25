import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Run, RunMode, dailyRun, dayKey, makeRun } from './src/core/levels';
import type { Finished } from './src/core/save';
import { Game } from './src/screens/Game';
import { Home, Place } from './src/screens/Home';
import { Kilim } from './src/screens/Kilim';
import { Learn } from './src/screens/Learn';
import { Result } from './src/screens/Result';
import { Note } from './src/screens/Note';
import { Privacy, SettingsScreen } from './src/screens/Settings';
import { Words } from './src/screens/Words';
import { useBack } from './src/ui/back';
import { warmUp } from './src/ui/feel';
import { StoreProvider, useStore } from './src/ui/store';
import { LIGHT_BOARD, SPEED, useBoard, useTheme } from './src/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

type Route =
  | { at: 'home' | Place | 'learn' | 'privacy' }
  | { at: 'game'; run: Run }
  | { at: 'result'; result: Finished; run: Run };

const newRun = (mode: RunMode, tight: 0 | 1 | 2) =>
  mode === 'daily' ? dailyRun(dayKey(new Date())) : makeRun(mode, tight, Math.floor(Math.random() * 2 ** 31));

function Shell() {
  const t = useTheme();
  const board = useBoard();
  const { save, set, learned, addBand, reduced } = useStore();
  const [stack, setStack] = useState<Route[]>([{ at: save.learned ? 'home' : 'learn' }]);
  const top = stack[stack.length - 1];
  const { width, height } = useWindowDimensions();
  const touch = useRef({ x: width / 2, y: height / 2 });
  const [origin, setOrigin] = useState(touch.current);

  useEffect(() => { SplashScreen.hideAsync().catch(() => {}); warmUp(); }, []);

  const go = useCallback((next: Route[]) => { setOrigin({ ...touch.current }); setStack(next); }, []);
  const push = (r: Route) => go([...stack, r]);
  const back = useCallback(() => { if (stack.length > 1) go(stack.slice(0, -1)); }, [stack, go]);
  const home = () => go([{ at: 'home' }]);
  const play = (mode: RunMode, tight = save.settings.tight) => {
    if (tight !== save.settings.tight) set({ tight });
    go([{ at: 'home' }, { at: 'game', run: newRun(mode, tight) }]);
  };

  useBack(() => { if (stack.length < 2) return false; back(); });

  let screen: React.ReactNode;
  switch (top.at) {
    case 'home': screen = <Home onPlay={(m) => play(m)} onOpen={(p) => push({ at: p })} />; break;
    case 'learn': {
      const first = !save.learned;
      screen = <Learn first={first} onDone={() => { learned(); if (first) play('match'); else back(); }} onClose={() => { learned(); if (first) home(); else back(); }} />;
      break;
    }
    case 'game': {
      const { run } = top;
      screen = <Game run={run} onLeave={home} onDone={(band) => go([{ at: 'home' }, { at: 'result', result: addBand(band), run }])} />;
      break;
    }
    case 'result': screen = <Result result={top.result} onAgain={play} onHome={home} />; break;
    case 'kilim': screen = <Kilim onBack={back} />; break;
    case 'note': screen = <Note onBack={back} />; break;
    case 'words': screen = <Words onBack={back} />; break;
    case 'settings': screen = <SettingsScreen onBack={back} onHow={() => push({ at: 'learn' })} onPrivacy={() => push({ at: 'privacy' })} />; break;
    case 'privacy': screen = <Privacy onBack={back} />; break;
  }

  const key = top.at === 'game' ? `game-${top.run.seed}` : `${top.at}-${stack.length}`;
  const dark = top.at === 'game' || top.at === 'learn' ? board !== LIGHT_BOARD : top.at === 'home' || t.name !== 'light';
  return (
    <View style={{ flex: 1, backgroundColor: top.at === 'game' ? board.bg : t.bg, overflow: 'hidden' }}
      onTouchStart={(e) => { touch.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }; }}
      {...(Platform.OS === 'web' ? { onMouseDown: (e: { nativeEvent: { pageX: number; pageY: number } }) => { touch.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }; } } : {})}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Grow key={key} origin={origin} reduced={reduced}>{screen}</Grow>
    </View>
  );
}

/** Each screen grows out of the place that was touched. */
function Grow({ origin, reduced, children }: { origin: { x: number; y: number }; reduced: boolean; children: React.ReactNode }) {
  const a = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const from = useMemo(() => [origin.x, origin.y, 0], []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!reduced) Animated.timing(a, { toValue: 1, duration: SPEED, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [a, reduced]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: a, transformOrigin: from, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}>
      {children}
    </Animated.View>
  );
}

export default function App() {
  const [fonts, failed] = useFonts({
    Gabarito_700Bold: require('@expo-google-fonts/gabarito/700Bold/Gabarito_700Bold.ttf'),
    Gabarito_800ExtraBold: require('@expo-google-fonts/gabarito/800ExtraBold/Gabarito_800ExtraBold.ttf'),
    SchibstedGrotesk_400Regular: require('@expo-google-fonts/schibsted-grotesk/400Regular/SchibstedGrotesk_400Regular.ttf'),
    SchibstedGrotesk_500Medium: require('@expo-google-fonts/schibsted-grotesk/500Medium/SchibstedGrotesk_500Medium.ttf'),
    SchibstedGrotesk_700Bold: require('@expo-google-fonts/schibsted-grotesk/700Bold/SchibstedGrotesk_700Bold.ttf'),
  });
  if (!fonts && !failed) return null;
  return (
    <SafeAreaProvider>
      <StoreProvider><Shell /></StoreProvider>
    </SafeAreaProvider>
  );
}
