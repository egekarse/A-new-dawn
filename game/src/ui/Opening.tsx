import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { feel } from '../feel';
import { stringsNow, useLang } from '../i18n';
import { music } from '../music';
import { ready } from '../sound';
import { Blob, PAD } from './Blob';
import { AT, clock, glide, run, settle, stage, whenNamed } from './intro';
import { TWINS } from './Logo';
import { MARK_H, MARK_L, MARK_R, MARK_W } from './mark';
import { COME, useCalm } from './motion';
import { useTheme } from './theme';
import { Twinzle } from './Twinzle';

/** As large as on the start picture: tools/icons.mjs draws it 160 wide, with 0.8 of that for four squares. */
const U = 32;
/** How far each half goes to its side, in squares. Then both Ts have room next to each other. */
const APART = 1.2;
const ARM = [[0, 0], [1, 0]] as const;

type To = { x: number; y: number; scale: number };

/** One half of the mark. It becomes a whole T and flies to its place in the name. */
function Twin({ way, to }: { way: -1 | 1; to: To | null }) {
  const t = useTheme();
  const first = way < 0;
  const fly = useAnimatedStyle(() => {
    const now = clock.value;
    // The halves press together before they jump apart.
    const press = Math.sin(Math.PI * stage(now, AT.part - 130, 170));
    const apart = settle(stage(now, AT.part, 330), 1.7);
    const k = to ? glide(stage(now, AT.fly, AT.land - AT.fly)) : 0;
    const x = way * U * (APART * apart - 0.1 * press);
    const away = to ? to : { x: 0, y: 0, scale: 1 };
    // Up in an arc, and with a turn that ends where it began.
    const arc = Math.sin(Math.PI * k);
    return {
      opacity: now >= AT.land ? 0 : 1,
      transform: [
        { translateX: x + (away.x - x) * k + way * U * 0.5 * arc },
        { translateY: away.y * k },
        { rotate: `${way * (10 * arc + 5 * Math.sin(Math.PI * stage(now, AT.part, 330)))}deg` },
        { scaleX: (1 + (away.scale - 1) * k) * (1 - 0.05 * press) },
        { scaleY: (1 + (away.scale - 1) * k) * (1 + 0.04 * press) },
      ],
    };
  });
  const arm = useAnimatedStyle(() => ({ transform: [{ translateX: -way * U * settle(stage(clock.value, AT.part + 130, 260), 1.1) }] }));
  // Exactly alike: the second takes the colour of the first.
  const same = useAnimatedStyle(() => ({ opacity: stage(clock.value, AT.part + 220, 220) }));
  const half = (color: string) => (
    <>
      <Animated.View style={[{ position: 'absolute', left: ((first ? 0 : 1) - PAD) * U, top: -PAD * U }, arm]}>
        <Blob cells={ARM} u={U} color={color} />
      </Animated.View>
      <View style={{ position: 'absolute', left: ((first ? 0 : 1) - PAD) * U, top: -PAD * U }}>
        <Blob cells={first ? MARK_L : MARK_R} u={U} color={color} />
      </View>
    </>
  );
  return (
    <Animated.View style={[{ position: 'absolute', left: (first ? 0 : 1) * U, top: 0, width: 3 * U, height: 3 * U }, fly]}>
      {half(t.paper[first ? 1 : 3]!)}
      {!first && <Animated.View style={[StyleSheet.absoluteFill, same]}>{half(t.paper[1]!)}</Animated.View>}
    </Animated.View>
  );
}

/** Loads the sound that belongs to the name. Not over what the player listens to: it is a small piece of music. */
export function loadOpening() {
  if (music.alone()) ready(stringsNow().lang === 'tr' ? 'tipatip' : 'twinzle');
}

/** Lies over the first screen exactly where the start picture was. Each name has its own way to open, and its own sound. With less motion both only fade, without a sound. */
export function Opening({ onDone }: { onDone: () => void }) {
  const calm = useCalm();
  return useLang() === 'tr' || calm ? <TipaTip onDone={onDone} /> : <Twinzle onDone={onDone} />;
}

/** See intro.ts for what happens. */
function TipaTip({ onDone }: { onDone: () => void }) {
  const t = useTheme();
  const calm = useCalm();
  const box = useRef<ComponentRef<typeof View>>(null);
  const [to, setTo] = useState<[To, To] | null>(null);
  const gone = useSharedValue(0);
  useEffect(() => {
    if (calm) {
      gone.value = withDelay(160, withTiming(1, COME));
      const id = setTimeout(onDone, 160 + COME.duration + 60);
      return () => clearTimeout(id);
    }
    let leave = () => {};
    let begun = false;
    const begin = () => {
      if (begun) return;
      begun = true;
      leave = run({ sound: 'tipatip', beats: [[AT.land, feel.tick], [AT.a + 200, feel.drop]], end: AT.end + 60, onDone });
    };
    const stop = whenNamed((name) =>
      box.current?.measureInWindow((x, y, w, h) => {
        if (begun || !w) return;
        const scale = name.u / U;
        // From the middle of a T in the mark to the middle of a T in the name.
        const go = (i: 0 | 1): To => ({ x: name.x + (TWINS[i] + 1.5) * name.u - (x + w / 2 + (i ? 0.5 : -0.5) * U), y: name.y + 1.5 * name.u - (y + h / 2), scale });
        setTo([go(0), go(1)]);
        begin();
      }),
    );
    // Whatever happens, the game opens.
    const late = setTimeout(begin, 700);
    return () => {
      stop();
      clearTimeout(late);
      leave();
    };
  }, [calm, onDone, gone]);
  const paper = useAnimatedStyle(() => ({ opacity: calm ? 1 - gone.value : 1 - stage(clock.value, AT.fly + 120, 300) }));
  const mark = useAnimatedStyle(() => ({ opacity: 1 - gone.value }));
  return (
    <View ref={box} collapsable={false} style={[StyleSheet.absoluteFill, { zIndex: 90, alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: t.bg }, paper]} />
      <Animated.View style={[{ width: MARK_W * U, height: MARK_H * U }, mark]}>
        <Twin way={-1} to={to && to[0]} />
        <Twin way={1} to={to && to[1]} />
      </Animated.View>
    </View>
  );
}
