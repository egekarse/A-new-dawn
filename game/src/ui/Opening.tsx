import { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Around, Glossy, Loaded, Middle, NEEDED, SKY, TALL } from './Glossy';
import { U } from './Joining';
import { MARK_W } from './mark';
import { COME, useCalm } from './motion';
import { Twinzle } from './Twinzle';

type Props = { /** The start picture is gone. */ go: boolean; /** The mark is on the screen, exactly as on the start picture, so that one may go. */ onDrawn: () => void; onDone: () => void };

/** Lies over the first screen exactly where the start picture was. It opens to the first bar of the music. With less motion the mark only fades, and the music comes later. */
export function Opening(props: Props) {
  const calm = useCalm();
  return calm ? <Fade {...props} /> : <Twinzle {...props} />;
}

function Fade({ go, onDrawn, onDone }: Props) {
  const gone = useSharedValue(0);
  const there = useRef(new Set<string>());
  const loaded = useCallback(
    (name: string) => {
      there.current.add(name);
      if (NEEDED.every((n) => there.current.has(n))) onDrawn();
    },
    [onDrawn],
  );
  useEffect(() => {
    if (!go) return;
    gone.value = withDelay(160, withTiming(1, COME));
    const id = setTimeout(onDone, 160 + COME.duration + 60);
    return () => clearTimeout(id);
  }, [go, onDone, gone]);
  const fade = useAnimatedStyle(() => ({ opacity: 1 - gone.value }));
  return (
    <Loaded.Provider value={loaded}>
      <Animated.View style={[StyleSheet.absoluteFill, { zIndex: 90, backgroundColor: SKY }, fade]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Middle>
          <Around name="shade" u={U} />
        </Middle>
        <Middle>
          <Around name="burst" u={U} />
        </Middle>
        <Middle>
          <View style={{ width: MARK_W * U, height: TALL * U }}>
            <Glossy name="right" u={U} x={2} />
            <Glossy name="left" u={U} />
          </View>
        </Middle>
      </Animated.View>
    </Loaded.Provider>
  );
}
