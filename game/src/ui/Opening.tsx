import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useLang } from '../i18n';
import { Blob, PAD } from './Blob';
import { U } from './Joining';
import { MARK_H, MARK_L, MARK_R, MARK_W } from './mark';
import { COME, useCalm } from './motion';
import { useTheme } from './theme';
import { Tipatip } from './Tipatip';
import { Twinzle } from './Twinzle';

/** Lies over the first screen exactly where the start picture was. Each name has its own way to open, to the same first bar of the music. With less motion the mark only fades, and the music comes later. */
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
