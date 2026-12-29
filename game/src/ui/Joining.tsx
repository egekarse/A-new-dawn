import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { feel } from '../feel';
import { Blob, PAD } from './Blob';
import { Around, Glossy, GlossyArm, Loaded, Middle, NEEDED, SKY, TALL } from './Glossy';
import { clock, glide, run, stage, whenNamed } from './intro';
import { Drawn, type Part } from './Logo';
import { MARK_H } from './mark';
import { THEME, useTheme } from './theme';

/** As large as on the start picture: tools/opening-art.py draws that 5.625 squares wide, and app.json shows it 180 wide. */
export const U = 32;

/** One half of a letter, and how to turn it into the other one, in the squares of the letter. other: the other one, where it is not alike. */
export type Cut = { d: string; turn?: string; other?: string };
/** How far away the halves start, in squares, and how long they need. */
const FAR = 2.3;
const CLOSE = 230;

/** A push that dies away: once in, a little out, and still. */
const shake = (k: number) => {
  'worklet';
  return Math.sin(Math.PI * 2.5 * k) * (1 - k) * (1 - k);
};

/** Where the name of the home screen is, seen from the middle of this layer, and its squares. */
export type Goal = { x: number; y: number; u: number };

/** A name and how it comes together. All lengths in squares, all times from its own start. */
export type Join = {
  wide: number;
  first: Part;
  time: { lead: number; lean: number; meet: number; lift: number; rise: number; wave: number; end: number };
  /** How wide the row is by now. A worklet. */
  row: (now: number) => number;
  /** How far a letter is from its place in the row. A worklet. */
  off: (now: number, i: number) => { x: number; y: number };
};

/** Moves a letter with the row: apart from the middle while the row grows, then up to its place in the name. */
export function useRide({ wide: WIDE, time, row: rowAt, off }: Join, i: number, x: number, wide: number, b: number, goal: Goal | null, /** The size it is drawn in, if not that of the row. */ own = b) {
  const from = x + wide / 2 - WIDE / 2;
  return useAnimatedStyle(() => {
    const now = clock.value + time.lead;
    // The row is as wide as what is in it, and always in the middle.
    const row = rowAt(now);
    const by = off(now, i);
    const k = glide(stage(now, time.lift + i * time.wave, time.rise));
    const size = 1 + (b / own - 1) * (1 - Math.pow(1 - stage(now, time.meet + 20, 190), 3));
    const g = goal ?? { x: -(WIDE / 2) * b, y: 0, u: b };
    return {
      // The name of the home screen comes up under this one, and only then this one goes, so not even an edge jumps.
      opacity: goal ? 1 - stage(now, time.end + 90, 110) : 1 - k,
      transform: [
        { translateX: ((WIDE - row) / 2) * b * (1 - k) + by.x * b + (g.x + (x + wide / 2) * g.u - from * b) * k },
        { translateY: (g.y + 1.5 * g.u) * k + by.y * b },
        { scale: size * (1 + (g.u / b - 1) * k) },
      ],
    };
  });
}

/** Offcuts that fly off where the first two meet, as they do on the board. They stay below the letters. */
const SCRAPS = Array.from({ length: 9 }, (_, i) => {
  const a = ((i + 0.5) / 9) * Math.PI * 2 + (i % 2) * 0.25;
  return { x: Math.cos(a), y: Math.sin(a), far: 2.6 + (i % 3) * 0.5, spin: i % 2 ? 210 : -170 };
});
const BIT = U * 0.28;

function Scrap({ join: { wide, time }, s, b, color }: { join: Join; s: (typeof SCRAPS)[number]; b: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const k = stage(clock.value + time.lead, time.meet, 420);
    const out = 0.3 + 0.7 * (1 - (1 - k) * (1 - k));
    return {
      opacity: k <= 0 ? 0 : 1 - k * k,
      transform: [{ translateX: s.x * s.far * U * out }, { translateY: s.y * s.far * U * out + k * k * U * 0.6 }, { rotate: `${s.spin * k}deg` }, { scale: 1 - k * 0.5 }],
    };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: (wide / 2) * b - BIT / 2, top: 1.5 * b - BIT / 2 }, style]}>
      <Svg width={BIT} height={BIT}>
        <Path d={`M0 ${BIT}L${BIT} ${BIT * 0.7}L${BIT * 0.4} 0Z`} fill={color} />
      </Svg>
    </Animated.View>
  );
}

export const spot = (x: number, b: number) => ({ position: 'absolute' as const, left: x * b, top: 0 });

/** The mark is a little lower than three squares and stands in their middle. */
const LOW = (MARK_H - TALL) / 2;

/** The start picture always has the light colours. */
const coral = THEME.paper[1]!;
const blue = THEME.paper[3]!;

/** What flies around the mark on the icon flies on, out of the picture. */
function Away({ lead }: { lead: number }) {
  const style = useAnimatedStyle(() => {
    const k = stage(clock.value + lead, 0, 330);
    return { opacity: 1 - k * k, transform: [{ scale: 1 + 0.55 * (1 - (1 - k) * (1 - k)) }] };
  });
  const shadow = useAnimatedStyle(() => ({ opacity: 1 - stage(clock.value + lead, 0, 170) }));
  return (
    <>
      <Middle>
        <Animated.View style={shadow}>
          <Around name="shade" u={U} />
        </Animated.View>
      </Middle>
      <Middle>
        <Animated.View style={style}>
          <Around name="burst" u={U} />
        </Animated.View>
      </Middle>
    </>
  );
}

/** The mark, as the icon shows it. Its halves close up, the second hides behind the first, and there is one T, which becomes a letter of the name. */
function First({ join, b, goal }: { join: Join; b: number; goal: Goal | null }) {
  const t = useTheme();
  const { time, first: T } = join;
  const ride = useRide(join, 0, 0, 3, b, goal, U);
  const apart = (now: number) => {
    'worklet';
    const back = Math.sin((Math.PI / 2) * stage(now, time.lean, 130)) * 0.16;
    const k = stage(now, time.lean + 110, time.meet - time.lean - 110);
    return (0.5 + back) * (1 - k * k);
  };
  const left = useAnimatedStyle(() => ({ transform: [{ translateX: -apart(clock.value + time.lead) * U }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ translateX: apart(clock.value + time.lead) * U }] }));
  const arm = useAnimatedStyle(() => ({ transform: [{ translateX: U * stage(clock.value + time.lead, time.meet - 10, 80) }] }));
  const halves = useAnimatedStyle(() => ({ opacity: clock.value + time.lead < time.meet + 70 ? 1 : 0 }));
  // Seen from above first and then flat like the other letters, which is a little higher.
  const whole = useAnimatedStyle(() => {
    const now = clock.value + time.lead;
    const k = stage(now, time.meet + 70, 170);
    return { opacity: now < time.meet + 70 || k >= 1 ? 0 : 1, transform: [{ translateY: (0.045 - LOW) * k * U }, { scaleX: 1 - 0.03 * k }, { scaleY: 1 + (2.965 / TALL - 1) * k }] };
  });
  const flat = useAnimatedStyle(() => ({ opacity: stage(clock.value + time.lead, time.meet + 70, 150) }));
  const soft = useAnimatedStyle(() => {
    const hit = shake(stage(clock.value + time.lead, time.meet, 380));
    return { transform: [{ scaleX: 1 - 0.16 * hit }, { scaleY: 1 + 0.12 * hit }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 1.5 * b - 1.5 * U, top: 1.5 * b - 1.5 * U, width: 3 * U, height: MARK_H * U }, ride]}>
      <Animated.View style={[{ flex: 1 }, soft]}>
        <Animated.View style={[StyleSheet.absoluteFill, halves]}>
          <Animated.View style={[StyleSheet.absoluteFill, right]}>
            <Glossy name="right" u={U} x={1} y={LOW} />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, left]}>
            <Animated.View style={[{ position: 'absolute', left: -U, top: LOW * U, width: 3 * U, height: TALL * U }, arm]}>
              <GlossyArm u={U} />
            </Animated.View>
            <Glossy name="left" u={U} y={LOW} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', left: 0, top: LOW * U, width: 3 * U, height: TALL * U, transformOrigin: 'top' }, whole]}>
          <Glossy name="whole" u={U} />
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', left: -PAD * U, top: -PAD * U }, flat]}>
          <Blob cells={T.look as (readonly [number, number])[]} u={U} color={t.paper[1]!} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/** A letter whose halves come from above and below. Where they meet they are one. */
export function Closing({ join, i, p, cut, at, b, goal }: { join: Join; i: number; p: Part; cut?: Cut; at: number; b: number; goal: Goal | null }) {
  const t = useTheme();
  const { lead } = join.time;
  const { x, y = 0, wide = 2, look, paper } = p;
  const ride = useRide(join, i, x, wide, b, goal);
  const [c1, c2] = typeof paper === 'number' ? [paper, paper] : paper;
  const come = (now: number, way: -1 | 1) => {
    'worklet';
    const k = stage(now, at - CLOSE, CLOSE);
    return { opacity: cut && now >= at ? 0 : Math.min(1, k * 3), transform: [{ translateY: way * FAR * b * (1 - k * k) }] };
  };
  const above = useAnimatedStyle(() => come(clock.value + lead, -1));
  const below = useAnimatedStyle(() => come(clock.value + lead, 1));
  const whole = useAnimatedStyle(() => ({ opacity: clock.value + lead >= at ? 1 : 0 }));
  const soft = useAnimatedStyle(() => {
    const hit = shake(stage(clock.value + lead, at, 360));
    return { transform: [{ scaleX: 1 + 0.1 * hit }, { scaleY: 1 - 0.15 * hit }] };
  });
  const box = { position: 'absolute' as const, left: -PAD * b, top: (y - PAD) * b };
  return (
    <Animated.View style={[spot(x, b), { width: wide * b, height: 3 * b }, ride]}>
      <Animated.View style={[{ flex: 1 }, soft]}>
        <Animated.View style={[box, below]}>
          <Drawn d={cut ? (cut.other ?? cut.d) : (look[1] as string)} turn={cut?.turn} wide={wide} u={b} color={t.paper[c2]!} />
        </Animated.View>
        <Animated.View style={[box, above]}>
          <Drawn d={cut ? cut.d : (look[0] as string)} wide={wide} u={b} color={t.paper[c1]!} />
        </Animated.View>
        {cut && (
          <Animated.View style={[box, whole]}>
            {typeof look === 'string' ? <Drawn d={look} wide={wide} u={b} color={t.paper[c1]!} /> : <Blob cells={look as (readonly [number, number])[]} u={b} color={t.paper[c1]!} />}
          </Animated.View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

/** Lies over the first screen exactly where the start picture was, and runs the opening of a name. children: the letters after the first. */
export function Joining({ join, beats, go, onDrawn, onDone, children }: { join: Join; /** The start picture is gone. */ go: boolean; /** The mark is there: the start picture may go. */ onDrawn: () => void; /** What the hand feels after the first two have met, and when. */ beats: readonly (readonly [number, () => void])[]; onDone: () => void; children: (b: number, goal: Goal | null) => ReactNode }) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const { wide, time } = join;
  const box = useRef<ComponentRef<typeof View>>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [on, setOn] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const there = useRef(new Set<string>());
  const loaded = useCallback((name: string) => {
    there.current.add(name);
    if (NEEDED.every((n) => there.current.has(n))) setDrawn(true);
  }, []);
  useEffect(() => {
    if (drawn) onDrawn();
  }, [drawn, onDrawn]);
  // On phones the row is as large as the name, so it only has to go up. On anything larger it is as large as the mark.
  const b = Math.max(goal?.u ?? 0, Math.min(U, (width - 40) / wide));
  useEffect(() => {
    let leave = () => {};
    let begun = false;
    const begin = () => {
      if (begun) return;
      begun = true;
      setOn(true);
      leave = run({ lead: time.lead, beats: [[time.meet, feel.drop], ...beats], end: time.end + 400, onDone });
    };
    // Not before its pictures are there and the start picture is gone, or it would run behind that one.
    const stop = !drawn || !go ? () => {} : whenNamed((name) =>
      box.current?.measureInWindow((x, y, w, h) => {
        if (!w) return;
        setGoal({ x: name.x - x - w / 2, y: name.y - y - h / 2, u: name.u });
        begin();
      }),
    );
    // Whatever happens, the game opens.
    const late = setTimeout(begin, go ? 700 : 2500);
    return () => {
      stop();
      clearTimeout(late);
      leave();
    };
  }, [onDone, beats, time, drawn, go]);
  const paper = useAnimatedStyle(() => {
    const now = clock.value + time.lead;
    return { opacity: 1 - stage(now, time.lift + 100, 300), backgroundColor: interpolateColor(stage(now, 0, 420), [0, 1], [SKY, t.bg]) };
  });
  return (
    <Loaded.Provider value={loaded}>
      <View ref={box} collapsable={false} style={[StyleSheet.absoluteFill, { zIndex: 90, alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[StyleSheet.absoluteFill, paper]} />
        <Away lead={time.lead} />
        <View style={{ width: wide * b, height: 3 * b }}>
          {on && (
            <>
              {SCRAPS.map((s, i) => (
                <Scrap key={i} join={join} s={s} b={b} color={i % 2 ? coral : blue} />
              ))}
              {children(b, goal)}
            </>
          )}
          <First join={join} b={b} goal={goal} />
        </View>
      </View>
    </Loaded.Provider>
  );
}
