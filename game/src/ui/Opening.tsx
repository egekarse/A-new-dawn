import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { stringsNow, useLang } from '../i18n';
import { music } from '../music';
import { ready } from '../sound';
import { Blob, PAD } from './Blob';
import { U } from './Joining';
import { MARK_H, MARK_L, MARK_R, MARK_W } from './mark';
import { COME, useCalm } from './motion';
import { useTheme } from './theme';
import { Tipatip } from './Tipatip';
import { Twinzle } from './Twinzle';

/** Loads the sound that belongs to the name. Not over what the player listens to: it is a small piece of music. */
export function loadOpening() {
  if (music.alone()) ready(stringsNow().lang === 'tr' ? 'tipatip' : 'twinzle');
}

/** Lies over the first screen exactly where the start picture was. Each name has its own way to open, and its own sound. With less motion the mark only fades, without a sound. */
export function Opening({ onDone }: { onDone: () => void }) {
  const calm = useCalm();
  const Name = useLang() === 'tr' ? Tipatip : Twinzle;
  return calm ? <Fade onDone={onDone} /> : <Name onDone={onDone} />;
}

function Fade({ onDone }: { onDone: () => void }) {
  const t = useTheme();
  const gone = useSharedValue(0);
  useEffect(() => {
    gone.value = withDelay(160, withTiming(1, COME));
    const id = setTimeout(onDone, 160 + COME.duration + 60);
    return () => clearTimeout(id);
  }, [onDone, gone]);
  const fade = useAnimatedStyle(() => ({ opacity: 1 - gone.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 90, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }, fade]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ width: MARK_W * U, height: MARK_H * U }}>
        <View style={{ position: 'absolute', left: -PAD * U, top: -PAD * U }}>
          <Blob cells={MARK_L} u={U} color={t.paper[1]!} />
        </View>
        <View style={{ position: 'absolute', left: (2 - PAD) * U, top: -PAD * U }}>
          <Blob cells={MARK_R} u={U} color={t.paper[3]!} />
        </View>
      </View>
    </Animated.View>
  );
}
