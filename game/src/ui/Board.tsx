import { memo, useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  makeMutable,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { blobsOf, EMPTY, points, STONE, VOID, type Game, type Pair, type Preview } from '../engine/game';
import { shapeKey } from '../engine/shape';
import { fill, useStrings } from '../i18n';
import { Blob, bounds, PAD, type Look } from './Blob';
import { Drop, Finish } from './Finish';
import { newHover, useHover, type Hover } from './hover';
import { Gold } from './juice';
import { useCalm } from './motion';
import { outline } from './outline';
import { Txt } from './text';
import { edgeOf, mix, paperFor, usedOf, useTheme } from './theme';

/** The pairs of a solved level, and whether it was solved in one go. */
export type Finished = { pairs: readonly string[]; star: boolean };

export type Fx =
  | { id: number; kind: 'fade'; look: 'ghost' | 'paper' | 'used'; cells: number[]; size: number }
  /** fresh: the player has never paired this shape before. */
  | { id: number; kind: 'pair'; pair: Pair; delay: number; label: string; fresh?: boolean }
  /** These squares come back with an undo. */
  | { id: number; kind: 'back'; cells: number[] };

/** Length of the pair animation, and the moment the twins meet. */
export const PAIR_MS = 860;
export const MEET_MS = 480;
/** The moment a stone lands, if the pair leaves one. */
export const STONE_MS = 900;
/** How much longer the words about a shape that is new stay. */
export const FRESH_MS = 500;

/** How far the board gives, and which way. */
const newKick = () => ({ v: makeMutable(0), x: makeMutable(0), y: makeMutable(0) });

/** Between two pairs of one move, and between a pair and the one that comes out from under it. */
const PAIR_GAP = 300;
const CHAIN_GAP = 620;

/** When each pair of one move begins. */
export function delaysOf(pairs: readonly Pair[]): number[] {
  let at = 0;
  return pairs.map((p, i) => (at += !i ? 0 : p.chained ? CHAIN_GAP : PAIR_GAP));
}

const place = (cells: readonly (readonly [number, number])[], u: number) => {
  const b = bounds(cells);
  return { position: 'absolute' as const, left: (b.x - PAD) * u, top: (b.y - PAD) * u };
};

/** Steps back when a level is done, to leave the stage to its pairs. */
function Stage({ clear, delay, children }: { clear: boolean; delay: number; children: ReactNode }) {
  const v = useSharedValue(clear ? 0 : 1);
  useEffect(() => {
    v.value = clear ? withDelay(delay + MEET_MS + 200, withTiming(0, { duration: 420 })) : withTiming(1, { duration: 160 });
  }, [clear, delay, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

/** Stones look hard: square corners and chisel marks, so that they never pass for paper, not even in grey. For use inside an Svg. */
function Stones({ at, u }: { at: readonly (readonly [number, number])[]; u: number }) {
  const t = useTheme();
  if (!at.length) return null;
  const stone = at.map((p) => outline([p], u, u * 0.09, u * 0.08, 0)).join('');
  const mark = (x: number, y: number) => `M${(x - 0.08) * u} ${(y + 0.15) * u}L${(x + 0.04) * u} ${(y - 0.15) * u}`;
  const marks = at.flatMap(([x, y]) => [mark(x + 0.34, y + 0.55), mark(x + 0.54, y + 0.51), mark(x + 0.74, y + 0.47)]).join('');
  return (
    <>
      <Path d={stone} fill={t.stoneEdge} transform={`translate(0 ${u * 0.06})`} />
      <Path d={stone} fill={t.stone} />
      <Path d={marks} fill="none" stroke={t.stoneEdge} strokeWidth={u * 0.07} strokeLinecap="round" />
    </>
  );
}

const Wells = memo(function Wells({ g, u }: { g: Pick<Game, 'w' | 'h' | 'cells'>; u: number }) {
  const t = useTheme();
  let wells = '';
  const stones: [number, number][] = [];
  g.cells.forEach((c, i) => {
    const p: [number, number] = [i % g.w, Math.floor(i / g.w)];
    if (c === STONE) stones.push(p);
    else if (c !== VOID) wells += outline([p], u, u * 0.045, u * 0.24, 0);
  });
  return (
    <Svg width={g.w * u} height={g.h * u + 4} style={StyleSheet.absoluteFill}>
      <Path d={wells} fill={t.well} />
      <Stones at={stones} u={u} />
    </Svg>
  );
});

/** come: 'land' for a shape that a piece has just made, it gives like something put down; 'back' for one that an undo brings back. */
function Paper({ g, u, cells, look, color, number, come }: { g: Game; u: number; cells: number[]; look: Look; color: string; number?: number; come?: 'land' | 'back' }) {
  const t = useTheme();
  const calm = useCalm();
  const pts = points(g, cells);
  const first = pts[0]!;
  const b = bounds(pts);
  const [how] = useState(calm ? undefined : come);
  const v = useSharedValue(how ? 0 : 1);
  useEffect(() => {
    if (how) v.value = how === 'land' ? withSpring(1, { duration: 340, dampingRatio: 0.45 }) : withTiming(1, { duration: 200 });
  }, [how, v]);
  // The same small amount for every shape, in squares.
  const grow = 0.17 / Math.max(b.w, b.h);
  const move = useAnimatedStyle(() => ({ opacity: how === 'back' ? v.value : 1, transform: [{ scale: how === 'land' ? 1 + grow * (1 - v.value) : 1 }] }));
  return (
    <Animated.View style={[place(pts, u), move]} pointerEvents="none">
      <Blob cells={pts} u={u} color={color} look={look} high={g.under && points(g, cells.filter((c) => g.under!.includes(c)))} />
      {number !== undefined && (
        <Txt
          kind="button"
          color={look === 'used' ? usedOf(t, color).ink : t.onPaper}
          center
          style={{ position: 'absolute', left: (first[0] - b.x + PAD) * u, top: (first[1] - b.y + PAD) * u + u / 2 - 12, width: u, fontSize: Math.min(18, u * 0.4) }}
        >
          {number}
        </Txt>
      )}
    </Animated.View>
  );
}

function Fade({ g, u, look, cells, size }: { g: Game; u: number; look: 'ghost' | 'paper' | 'used'; cells: number[]; size: number }) {
  const t = useTheme();
  const v = useSharedValue(1);
  useEffect(() => {
    v.value = withTiming(0, { duration: 200 });
  }, [v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">
      <Paper g={g} u={u} cells={cells} look={look} color={paperFor(t, size)} />
    </Animated.View>
  );
}

/** Offcuts that fall away when two twins meet: the larger the pair, the more of them and the farther. */
const scraps = (size: number) => {
  const n = Math.min(16, 7 + size);
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.3;
    return { x: Math.cos(a), y: Math.sin(a), far: (1 + (i % 3) * 0.45) * (1 + Math.min(size, 8) * 0.07), spin: i % 2 ? 200 : -160 };
  });
};

function Scrap({ v, s, u, color }: { v: SharedValue<number>; s: ReturnType<typeof scraps>[number]; u: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const k = interpolate(v.value, [MEET_MS, PAIR_MS], [0, 1], 'clamp');
    if (k <= 0) return { opacity: 0 };
    const out = 1 - (1 - k) * (1 - k);
    return {
      opacity: 1 - k * k,
      transform: [{ translateX: s.x * s.far * u * out }, { translateY: s.y * s.far * u * out + k * k * u * 0.5 }, { rotate: `${s.spin * k}deg` }, { scale: 1 - k * 0.5 }],
    };
  });
  const z = u * 0.2;
  return (
    <Animated.View style={[{ position: 'absolute', left: -z / 2, top: -z / 2 }, style]}>
      <Svg width={z} height={z}>
        <Path d={`M0 ${z}L${z} ${z * 0.7}L${z * 0.4} 0Z`} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** The stone of a fifth pair drops into the gap the twins leave. Until it lands, an empty square hides the one already on the board. */
function StoneDrop({ v, g, u, cell }: { v: SharedValue<number>; g: Game; u: number; cell: number }) {
  const t = useTheme();
  const gap = useAnimatedStyle(() => ({ opacity: v.value < STONE_MS ? 1 : 0 }));
  const drop = useAnimatedStyle(() => {
    const k = interpolate(v.value, [STONE_MS - 220, STONE_MS], [0, 1], 'clamp');
    return { opacity: k <= 0 || v.value > STONE_MS + 20 ? 0 : Math.min(1, k * 3), transform: [{ translateY: -(1 - k * k) * u * 1.6 }, { scale: 1.3 - 0.3 * k * k }] };
  });
  const spot = { position: 'absolute' as const, left: (cell % g.w) * u, top: Math.floor(cell / g.w) * u, width: u, height: u };
  return (
    <>
      <Animated.View style={[spot, { backgroundColor: t.bg }, gap]}>
        <View style={{ position: 'absolute', left: u * 0.045, top: u * 0.045, width: u * 0.91, height: u * 0.91, borderRadius: u * 0.24, backgroundColor: t.well }} />
      </Animated.View>
      <Animated.View style={[spot, { height: u * 1.1, zIndex: 3 }, drop]}>
        <Svg width={u} height={u * 1.1}>
          <Stones at={[[0, 0]]} u={u} />
        </Svg>
      </Animated.View>
    </>
  );
}

/** The new shape turns, lands on its twin and both are gone. Shows why the two are the same. */
function PairFx({ g, u, pair, delay, label, fresh, last, kick, z }: { g: Game; u: number; pair: Pair; delay: number; label: string; fresh: boolean; /** The level ends with it, and the wave of the end takes over. */ last: boolean; kick: ReturnType<typeof newKick>; z: number }) {
  const t = useTheme();
  const s = useStrings();
  const calm = useCalm();
  const color = paperFor(t, pair.size);
  const a = points(g, pair.a);
  const b = points(g, pair.b);
  const ba = bounds(a);
  const bb = bounds(b);
  const dx = (bb.x + bb.w / 2 - ba.x - ba.w / 2) * u;
  const dy = (bb.y + bb.h / 2 - ba.y - ba.h / 2) * u;
  const rot = pair.turn.rot === 3 ? -90 : pair.turn.rot * 90;
  const flip = pair.turn.flip ? -1 : 1;
  const v = useSharedValue(0);
  const stay = fresh && !last ? FRESH_MS : 0;
  const end = PAIR_MS + 360 + stay;
  useEffect(() => {
    v.value = withDelay(delay, withTiming(end, { duration: end, easing: Easing.linear }));
  }, [v, delay, end]);
  // The board takes the blow in the direction of the flight, and more of it from a large pair.
  const far = Math.hypot(dx, dy) || 1;
  const blow = u * 0.022 * (2 + Math.min(8, pair.size));
  useAnimatedReaction(
    () => v.value >= MEET_MS,
    (met, before) => {
      if (!met || before !== false || calm) return;
      kick.x.value = (dx / far) * blow;
      kick.y.value = (dy / far) * blow;
      kick.v.value = withSequence(withTiming(1, { duration: 45, easing: Easing.out(Easing.quad) }), withSpring(0, { duration: 460, dampingRatio: 0.38 }));
    },
  );
  const move = useAnimatedStyle(() => {
    const ms = v.value;
    const k = interpolate(ms, [140, MEET_MS], [0, 1], 'clamp');
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const s = interpolate(ms, [0, 70, 140, MEET_MS - 90, MEET_MS, PAIR_MS], [1, 1.07, 1.05, 1.1, 1, 0.2], 'clamp');
    const opacity = interpolate(ms, [MEET_MS + 90, PAIR_MS], [1, 0], 'clamp');
    if (calm) return { opacity: interpolate(ms, [200, 500], [1, 0], 'clamp') };
    return { opacity, transform: [{ translateX: dx * e }, { translateY: dy * e }, { rotate: `${rot * e}deg` }, { scaleX: (1 + (flip - 1) * e) * s }, { scaleY: s }] };
  });
  const wait = useAnimatedStyle(() => {
    const ms = v.value;
    if (calm) return { opacity: interpolate(ms, [200, 500], [1, 0], 'clamp') };
    const s = interpolate(ms, [MEET_MS - 40, MEET_MS + 60, PAIR_MS], [1, 1.12, 0.2], 'clamp');
    return { opacity: interpolate(ms, [MEET_MS + 90, PAIR_MS], [1, 0], 'clamp'), transform: [{ scale: s }] };
  });
  // The bulge of a second sheet flattens as the upper one lifts off.
  const flat = useAnimatedStyle(() => ({ opacity: interpolate(v.value, [0, 110], [1, 0], 'clamp') }));
  const bulge = (cells: readonly number[], at: typeof a, look: string) =>
    pair.stay?.some((c) => cells.includes(c)) && (
      <Animated.View style={[StyleSheet.absoluteFill, flat]}>
        <Blob cells={at} u={u} color={look} high={points(g, cells.filter((c) => pair.stay!.includes(c)))} />
      </Animated.View>
    );
  const text = useAnimatedStyle(() => ({
    opacity: interpolate(v.value, [MEET_MS, MEET_MS + 80, PAIR_MS + 160 + stay, PAIR_MS + 340 + stay], [0, 1, 1, 0], 'clamp'),
    transform: [
      { translateY: calm ? 0 : interpolate(v.value, [MEET_MS, PAIR_MS + 340 + stay], [0, -u * 0.7], 'clamp') },
      { scale: calm ? 1 : interpolate(v.value, [MEET_MS, MEET_MS + 90, MEET_MS + 190], [0.6, 1.12, 1], 'clamp') },
    ],
  }));
  const cx = (bb.x + bb.w / 2) * u;
  const cy = (bb.y + bb.h / 2) * u;
  // Keep the label on the board even for twins in a corner.
  const [half, setHalf] = useState(60);
  const wide = g.w * u;
  const lx = Math.max(half, Math.min(wide - half, cx));
  const [fell] = useState(() => scraps(pair.size));
  /** The empty squares around light up in the colour of the pair, outwards. */
  const reach = 1.7 + Math.min(8, pair.size) * 0.3;
  const lit = calm || last ? [] : g.cells.flatMap((c, i) => {
    const d = Math.hypot((i % g.w) + 0.5 - bb.x - bb.w / 2, Math.floor(i / g.w) + 0.5 - bb.y - bb.h / 2);
    return c === EMPTY && d <= reach ? [{ i, d }] : [];
  });
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: z }]} pointerEvents="none">
      {lit.map(({ i, d }) => (
        <Drop key={i} v={v} g={g} u={u} cell={i} at={MEET_MS + d * 42} color={color} bright={0.7 * (1 - d / (reach + 0.8))} />
      ))}
      {pair.stone !== null && !calm && <StoneDrop v={v} g={g} u={u} cell={pair.stone} />}
      <Animated.View style={[place(b, u), wait]}>
        <Blob cells={b} u={u} color={color} />
        {bulge(pair.b, b, color)}
      </Animated.View>
      <Animated.View style={[place(a, u), { zIndex: 2 }, move]}>
        <Blob cells={a} u={u} color={mix(color, '#FFFFFF', 0.16)} />
        {bulge(pair.a, a, mix(color, '#FFFFFF', 0.16))}
      </Animated.View>
      {!calm && (
        <View style={{ position: 'absolute', left: cx, top: cy }}>
          {fell.map((q, i) => (
            <Scrap key={i} v={v} s={q} u={u} color={i % 3 ? color : edgeOf(color)} />
          ))}
        </View>
      )}
      {(fresh || label !== '') && (
        <Animated.View style={[{ position: 'absolute', left: lx - wide / 2, width: wide, top: cy - 20, alignItems: 'center', zIndex: 3 }, text]}>
          <View onLayout={(e) => setHalf(Math.min(wide, e.nativeEvent.layout.width) / 2)}>
            {fresh ? (
              <Gold icon="trophy" label={label ? `${s.newTrophy}  ${label}` : s.newTrophy} />
            ) : (
              <View style={{ backgroundColor: t.ink, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4 }}>
                <Txt kind="button" color={t.onPaper} numberOfLines={1}>
                  {label}
                </Txt>
              </View>
            )}
          </View>
        </Animated.View>
      )}
    </View>
  );
}

/** Where a stone will be left if the piece is let go here. */
function StoneMark({ g, u, cell }: { g: Game; u: number; cell: number }) {
  const t = useTheme();
  const z = u * 0.46;
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', zIndex: 4, left: (cell % g.w) * u + (u - z) / 2, top: Math.floor(cell / g.w) * u + (u - z) / 2, width: z, height: z, borderRadius: u * 0.06, backgroundColor: t.stone, borderWidth: 2, borderColor: t.ink }}
    />
  );
}

/** Outline for hints and for the shape under the finger. It breathes unless it is `still`. */
function Ring({ g, u, cells, color, still }: { g: Game; u: number; cells: number[]; color: string; still?: boolean }) {
  const calm = useCalm();
  const v = useSharedValue(1);
  useEffect(() => {
    if (!calm && !still) v.value = withRepeat(withSequence(withTiming(0.35, { duration: 420 }), withTiming(1, { duration: 420 })), -1);
  }, [v, calm, still]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  const pts = points(g, cells);
  return (
    <Animated.View style={[place(pts, u), { zIndex: 4 }, style]} pointerEvents="none">
      <Blob cells={pts} u={u} color={color} look="ring" />
    </Animated.View>
  );
}

/** Every cell as a button, for playing with taps or a screen reader. */
function Cells({ g, u, live, onCell }: { g: Game; u: number; live: Hover; onCell: (cell: number) => void }) {
  const s = useStrings();
  const hover = useHover(live, (p) => p);
  const what = g.cells.map((c) => (c === STONE ? s.stone : s.empty));
  let n = 0;
  for (const cells of blobsOf(g).values()) {
    const used = g.used.includes(shapeKey(points(g, cells)));
    const name = fill(s.shapeOf, { id: ++n, n: cells.length }) + (used ? `, ${s.usedUp}` : '');
    for (const c of cells) what[c] = g.under?.includes(c) ? `${name}, ${s.twoSheets}` : name;
  }
  for (const c of hover?.cells ?? []) what[c] = hover!.twin ? `${s.wouldPair}. ${hover!.stone === null ? '' : `${s.leavesStone}. `}${s.aimed}` : s.aimed;
  return (
    <>
      {what.map((w, c) => g.cells[c] !== VOID && (
        <Pressable
          key={c}
          onPress={() => onCell(c)}
          accessibilityRole="button"
          accessibilityLabel={fill(s.cell, { r: Math.floor(c / g.w) + 1, c: (c % g.w) + 1, what: w })}
          style={{ position: 'absolute', left: (c % g.w) * u, top: Math.floor(c / g.w) * u, width: u, height: u, zIndex: 6 }}
        />
      ))}
    </>
  );
}

/** What the piece in the air would make, and the hint that steps back for it. */
function Aimed({ g, u, live, fixed, hint, teach }: { g: Game; u: number; live: Hover; fixed: Preview | null; hint: number[] | null; teach?: boolean }) {
  const t = useTheme();
  const hover = useHover(live, (p) => p) ?? fixed;
  if (!hover) return hint && <Ring g={g} u={u} cells={hint} color={t.ink} />;
  return (
    <>
      <Paper g={g} u={u} cells={hover.blob} look={hover.used ? 'used' : 'ghost'} color={paperFor(t, hover.blob.length)} />
      {hover.stone != null && <StoneMark g={g} u={u} cell={hover.stone} />}
      {/* The shape in the making is outlined wherever it is held, so that the outline never gives a match away. */}
      {!hover.used && <Ring g={g} u={u} cells={hover.blob} color={t.ink} still={!teach || !hover.twin} />}
      {teach && hover.twin && <Ring g={g} u={u} cells={hover.twin} color={t.ink} />}
    </>
  );
}

/** For a board that nobody plays on. */
const NOBODY = newHover();

export function Board({
  g,
  u,
  hover = null,
  live = NOBODY,
  hint,
  cutting,
  numbers,
  fx,
  finished,
  teach,
  onCut,
  onCell,
}: {
  g: Game;
  u: number;
  /** A preview that stands still, in a picture of the game. */
  hover?: Preview | null;
  /** The preview of the piece in the air. */
  live?: Hover;
  hint: number[] | null;
  cutting: boolean;
  numbers: boolean;
  fx: Fx[];
  /** The pairs of a level that has just been solved. */
  finished?: Finished;
  /** Points out the twin before the piece is let go. Only for the first level and the cards with new rules. */
  teach?: boolean;
  onCut: (cell: number) => void;
  /** Given when pieces are placed with taps. */
  onCell?: (cell: number) => void;
}) {
  const t = useTheme();
  const { w, h } = g;
  const tap = useTapGesture({
    enabled: cutting && !onCell,
    maxDistance: 20,
    onDeactivate: (e) => {
      'worklet';
      if (e.canceled) return;
      const x = Math.floor(e.x / u);
      const y = Math.floor(e.y / u);
      if (x >= 0 && y >= 0 && x < w && y < h) scheduleOnRN(onCut, y * w + x);
    },
  });
  const blobs = [...blobsOf(g)];
  const lastPair = fx.findLast((f) => f.kind === 'pair');
  const [kick] = useState(newKick);
  const give = useAnimatedStyle(() => ({ transform: [{ translateX: kick.x.value * kick.v.value }, { translateY: kick.y.value * kick.v.value }] }));
  /** How a shape comes onto the board that has just changed. */
  const come = (cell: number) => (fx.some((f) => f.kind === 'fade' && f.look === 'ghost' && f.cells.includes(cell)) ? 'land' : fx.some((f) => f.kind === 'back' && f.cells.includes(cell)) ? 'back' : undefined);
  const last = lastPair?.kind === 'pair' ? { b: lastPair.pair.b, delay: lastPair.delay } : null;
  let grid = '';
  if (cutting) for (const [, cells] of blobs) for (const p of points(g, cells)) grid += outline([p], u, u * 0.14, u * 0.18, 0);
  return (
    <GestureDetector gesture={tap}>
      <View testID="board" importantForAccessibility="yes" style={{ width: w * u, height: h * u }} collapsable={false}>
        <Animated.View style={[StyleSheet.absoluteFill, give]}>
        <Stage clear={!!finished} delay={last?.delay ?? 0}>
          <Wells g={g} u={u} />
        </Stage>
        {blobs.map(([id, cells]) => {
          const used = g.used.includes(shapeKey(points(g, cells)));
          return <Paper key={id} g={g} u={u} cells={cells} look={used ? 'used' : 'paper'} color={paperFor(t, cells.length)} number={numbers ? cells.length : undefined} come={come(cells[0]!)} />;
        })}
        {cutting && (
          <Svg width={w * u} height={h * u} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Path d={grid} fill="none" stroke={t.onPaper} strokeWidth={2} strokeDasharray="4 4" />
          </Svg>
        )}
        <Aimed g={g} u={u} live={live} fixed={hover} hint={hint} teach={teach} />
        {finished && <Finish g={g} u={u} shapes={finished.pairs} star={finished.star} from={last?.b[0] ?? 0} delay={last ? last.delay + MEET_MS : null} />}
        {/* What comes out from under a pair lies below it until it has left. */}
        {fx.map((f, i) =>
          f.kind === 'pair' ? (
            <PairFx key={f.id} g={g} u={u} pair={f.pair} delay={f.delay} label={f.label} fresh={!!f.fresh} last={!!finished && f === lastPair} kick={kick} z={5 + fx.length - i} />
          ) : f.kind === 'fade' ? (
            <Fade key={f.id} g={g} u={u} look={f.look} cells={f.cells} size={f.size} />
          ) : null,
        )}
        </Animated.View>
        {onCell && <Cells g={g} u={u} live={live} onCell={onCell} />}
      </View>
    </GestureDetector>
  );
}
