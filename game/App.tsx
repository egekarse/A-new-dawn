import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMSans_800ExtraBold } from '@expo-google-fonts/dm-sans/800ExtraBold';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { memo, useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AlbumScreen } from './src/screens/Album';
import { DaysScreen } from './src/screens/Days';
import { HomeScreen } from './src/screens/Home';
import { LevelScreen } from './src/screens/Level';
import { LevelsScreen } from './src/screens/Levels';
import { LongScreen } from './src/screens/Long';
import { parentOf, type Route } from './src/screens/nav';
import { ShopScreen } from './src/screens/Shop';
import { SettingsScreen } from './src/screens/Settings';
import { music } from './src/music';
import { play, prepareSounds } from './src/sound';
import { gainOf, flush, getData, load, useStore } from './src/store';
import { billing } from './src/shop/billing';
import { offer } from './src/shop/offer';
import { cloud } from './src/cloud/cloud';
import { remind } from './src/remind/remind';
import { GiftNote } from './src/ui/GiftTime';
import { AdStage } from './src/ui/Goods';
import { PayStage } from './src/ui/PayStage';
import { Opening } from './src/ui/Opening';
import { CalmContext, COME, GO, useReduced } from './src/ui/motion';
import { leaveGame } from './src/useGame';
import { ThemeContext, THEME } from './src/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
// The first screen shows the same picture, so there is nothing to fade.
SplashScreen.setOptions({ duration: 0, fade: false });
/** How long the phone needs to take the start picture away once it is told to. The opening waits for it, or its first moves would run unseen. */
const LIFT = Platform.select({ android: 220, ios: 60, default: 0 });

/** Where the last touch went down. New screens grow from there. */
const touch = { x: 0, y: 0 };

/** The open screen. Kept outside React, so it survives when Android rebuilds the window. */
let place: Route = { name: 'home' };
/** True once the opening has run. A window that is built again does not repeat it. */
let started = false;

/** How deep a screen lies. Going deeper comes towards you, going back moves away, and the next level comes from the side. */
const depth = (r: Route): number => {
  const up = parentOf(r);
  return up ? depth(up) + 1 : 0;
};
type Way = 'in' | 'out' | 'on';
const wayTo = (a: Route, b: Route): Way => (a.name === 'level' && b.name === 'level' ? 'on' : depth(b) < depth(a) ? 'out' : 'in');
const keyOf = (r: Route) => `${r.name} ${r.name === 'level' ? r.index : r.name === 'daily' ? r.day : ''}`;

const Screen = memo(function Screen({ route, way, leaving, first, go, calm }: { route: Route; way: Way; leaving: boolean; /** The screen the game starts with. */ first: boolean; go: (r: Route) => void; calm: boolean }) {
  const { width, height } = useWindowDimensions();
  const [from] = useState(() => ({ x: touch.x || width / 2, y: touch.y || height / 2 }));
  /** 0 before it comes, 1 while it is here, 2 once it has gone. */
  const v = useSharedValue(first ? 1 : 0);
  useEffect(() => {
    if (first && !leaving) return;
    v.value = leaving ? withTiming(2, { ...GO, duration: 130 }) : withDelay(way === 'on' ? 90 : 50, withTiming(1, COME));
  }, [v, way, leaving, first]);
  const style = useAnimatedStyle(() => {
    const k = v.value;
    // iOS does not feel a touch on something fully clear.
    const opacity = k < 1 ? Math.max(0.02, k) : 2 - k;
    if (calm) return { opacity };
    if (way === 'on') return { opacity, transform: [{ translateX: (1 - k) * 56 }] };
    return { opacity, transform: [{ scale: way === 'in' ? 0.93 + 0.07 * k : 1.05 - 0.05 * k }] };
  });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { transformOrigin: [from.x, from.y, 0] }, style]}
      pointerEvents={leaving ? 'none' : 'auto'}
      accessibilityElementsHidden={leaving}
      importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}
    >
      {route.name === 'home' && <HomeScreen go={go} intro={first && !started} />}
      {route.name === 'levels' && <LevelsScreen go={go} />}
      {route.name === 'level' && <LevelScreen index={route.index} go={go} />}
      {(route.name === 'endless' || route.name === 'daily') && <LongScreen mode={route.name} past={route.name === 'daily' ? route.day : undefined} go={go} />}
      {route.name === 'days' && <DaysScreen start={route.day} go={go} />}
      {route.name === 'album' && <AlbumScreen go={go} />}
      {route.name === 'shop' && <ShopScreen back={route.back} go={go} />}
      {route.name === 'settings' && <SettingsScreen go={go} />}
    </Animated.View>
  );
});

export default function App() {
  const [fonts, fontError] = useFonts({ DMSans_600SemiBold, DMSans_700Bold, DMSans_800ExtraBold });
  const [loaded, setLoaded] = useState(false);
  /** The open screen and, for a moment, the one before it. */
  const [show, setShow] = useState<{ id: number; route: Route; way: Way; before: { id: number; route: Route } | null }>({ id: 0, route: place, way: 'in', before: null });
  const { route } = show;
  const [opening, setOpening] = useState(() => !started && place.name === 'home');
  const opened = useCallback(() => {
    started = true;
    setOpening(false);
  }, []);
  /** The opening shows the mark by now. */
  const [drawn, setDrawn] = useState(!opening);
  const onDrawn = useCallback(() => setDrawn(true), []);
  /** The start picture is gone, and the opening may move. */
  const [bare, setBare] = useState(false);
  // Unfolding can change how many pixels a point has. Text and drawings keep the old number, so the screen is built again.
  const { scale } = useWindowDimensions();
  const settings = useStore((d) => d.settings);
  const reduced = useReduced();
  const calm = reduced || settings.calm;
  const theme = THEME;
  const ready = loaded && (fonts || !!fontError);

  useEffect(() => {
    prepareSounds();
    load().then(() => {
      music.loud(gainOf(getData().settings.musicLevel));
      if (opening && getData().settings.music) music.ready();
      setLoaded(true);
      billing.start();
      offer.begun();
      remind.sync();
      cloud.start();
    });
    const app = AppState.addEventListener('change', (s) => {
      music.away(s !== 'active');
      if (s === 'active') {
        cloud.sync();
        return offer.open();
      }
      if (s === 'background') {
        offer.leave();
        remind.sync();
        cloud.sync();
      }
      flush();
    });
    music.away(AppState.currentState !== 'active');
    return () => app.remove();
  }, []);
  useEffect(() => {
    if (!ready) return;
    // The start picture stays until the opening has the same mark in the same place. Whatever happens, it goes.
    let frame = 0;
    let lifted: ReturnType<typeof setTimeout>;
    const go = () => {
      clearTimeout(late);
      SplashScreen.hideAsync().catch(() => {});
      lifted = setTimeout(() => setBare(true), LIFT);
    };
    if (drawn) frame = requestAnimationFrame(() => (frame = requestAnimationFrame(go)));
    const late = setTimeout(go, drawn ? 100 : 600);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(late);
      clearTimeout(lifted);
    };
  }, [ready, drawn]);
  useEffect(() => {
    if (ready && settings.music) music.loud(gainOf(settings.musicLevel));
  }, [ready, settings.music, settings.musicLevel]);
  // Not before it is ready: music that is already there goes on while Android builds the window again. The opening starts it by itself.
  useEffect(() => {
    if (ready && !opening) music.want(settings.music);
  }, [ready, opening, settings.music]);
  useEffect(() => {
    if (Platform.OS === 'web') document.body.style.backgroundColor = theme.bg;
    else SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {});
  }, [theme.bg]);

  const go = useCallback((r: Route) => {
    if (wayTo(place, r) === 'out') play('back');
    else if (keyOf(place) !== keyOf(r) && ['level', 'endless', 'daily'].includes(r.name)) play('start');
    place = r;
    leaveGame();
    // Whoever comes in through a reminder, or is quicker than the opening, does not see its end over another screen.
    opened();
    setShow((o) => (keyOf(o.route) === keyOf(r) ? { ...o, route: r } : { id: o.id + 1, route: r, way: wayTo(o.route, r), before: { id: o.id, route: o.route } }));
  }, [opened]);
  useEffect(() => {
    if (!show.before) return;
    const id = setTimeout(() => {
      setShow((o) => (o.id === show.id ? { ...o, before: null } : o));
      music.again();
    }, GO.duration + 20);
    return () => clearTimeout(id);
  }, [show.id, show.before]);
  useEffect(() => (ready ? remind.onTap((to) => go({ name: to })) : undefined), [ready, go]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const up = parentOf(route);
      if (!up) return false;
      go(up);
      return true;
    });
    return () => sub.remove();
  }, [route, go]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeContext.Provider value={theme}>
          <CalmContext.Provider value={calm}>
            <StatusBar style="dark" />
            <View
              style={{ flex: 1, backgroundColor: theme.bg, overflow: 'hidden' }}
              onStartShouldSetResponderCapture={(e) => {
                touch.x = e.nativeEvent.pageX;
                touch.y = e.nativeEvent.pageY;
                return false;
              }}
            >
              {ready && <GiftNote />}
              {ready && <AdStage />}
              {ready && <PayStage />}
              {ready && opening && <Opening go={bare} onDrawn={onDrawn} onDone={opened} />}
              {ready &&
                [show.before, show].map((q) => q && <Screen key={`${scale} ${q.id}`} route={q.route} way={show.way} leaving={q.id !== show.id} first={q.id === 0} go={go} calm={calm} />)}
            </View>
          </CalmContext.Provider>
        </ThemeContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
