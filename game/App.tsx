import { Gabarito_500Medium } from '@expo-google-fonts/gabarito/500Medium';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, Platform, useColorScheme, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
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
import { prepareSounds } from './src/sound';
import { flush, load, useStore } from './src/store';
import { billing } from './src/shop/billing';
import { AdStage } from './src/ui/Goods';
import { CalmContext } from './src/ui/motion';
import { leaveGame } from './src/useGame';
import { T, ThemeContext, THEMES } from './src/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** Where the last touch went down. New screens grow from there. */
const touch = { x: 0, y: 0 };

/** The open screen. Kept outside React, so it survives when Android rebuilds the window. */
let place: Route = { name: 'home' };

function Screen({ route, go, calm }: { route: Route; go: (r: Route) => void; calm: boolean }) {
  const { width, height } = useWindowDimensions();
  const [from] = useState(() => ({ x: touch.x || width / 2, y: touch.y || height / 2 }));
  const v = useSharedValue(calm ? 1 : 0);
  useEffect(() => {
    v.value = withTiming(1, { duration: T, easing: Easing.out(Easing.cubic) });
  }, [v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.94 + 0.06 * v.value }] }));
  return (
    <Animated.View style={[{ flex: 1, transformOrigin: [from.x, from.y, 0] }, style]}>
      {route.name === 'home' && <HomeScreen go={go} />}
      {route.name === 'levels' && <LevelsScreen go={go} />}
      {route.name === 'level' && <LevelScreen index={route.index} go={go} />}
      {(route.name === 'endless' || route.name === 'daily') && <LongScreen mode={route.name} past={route.name === 'daily' ? route.day : undefined} go={go} />}
      {route.name === 'days' && <DaysScreen start={route.day} go={go} />}
      {route.name === 'album' && <AlbumScreen go={go} />}
      {route.name === 'shop' && <ShopScreen back={route.back} go={go} />}
      {route.name === 'settings' && <SettingsScreen go={go} />}
    </Animated.View>
  );
}

export default function App() {
  const [fonts, fontError] = useFonts({ Gabarito_500Medium, Gabarito_700Bold, Gabarito_800ExtraBold });
  const [loaded, setLoaded] = useState(false);
  const [route, setRoute] = useState(place);
  const scheme = useColorScheme();
  // Unfolding can change how many pixels a point has. Text and drawings keep the old number, so the screen is built again.
  const { scale } = useWindowDimensions();
  const settings = useStore((d) => d.settings);
  const reduced = useReducedMotion();
  const calm = reduced || settings.calm;
  const theme = THEMES[settings.theme === 'system' ? (scheme === 'dark' ? 'dark' : 'light') : settings.theme];
  const ready = loaded && (fonts || !!fontError);

  useEffect(() => {
    prepareSounds();
    load().then(() => {
      setLoaded(true);
      billing.start();
    });
    const app = AppState.addEventListener('change', (s) => s !== 'active' && flush());
    return () => app.remove();
  }, []);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  useEffect(() => {
    if (Platform.OS === 'web') document.body.style.backgroundColor = theme.bg;
    else SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {});
  }, [theme.bg]);

  const go = useCallback((r: Route) => {
    place = r;
    leaveGame();
    setRoute(r);
  }, []);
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
            <StatusBar style={theme.name === 'light' ? 'dark' : 'light'} />
            <View
              style={{ flex: 1, backgroundColor: theme.bg, overflow: 'hidden' }}
              onStartShouldSetResponderCapture={(e) => {
                touch.x = e.nativeEvent.pageX;
                touch.y = e.nativeEvent.pageY;
                return false;
              }}
            >
              {ready && <AdStage />}
              {ready && <Screen key={`${scale} ${route.name} ${route.name === 'level' ? route.index : route.name === 'daily' ? route.day : ''}`} route={route} go={go} calm={calm} />}
            </View>
          </CalmContext.Provider>
        </ThemeContext.Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
