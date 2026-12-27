import { useEffect, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { points } from '../engine/game';
import { EMPTY_BOARD, sceneOf } from '../engine/scene';
import { Blob, bounds, PAD } from './Blob';
import { Board, PAIR_MS, type Fx } from './Board';
import { useCalm, useReader } from './motion';
import { paperFor, useTheme } from './theme';

/**
 * The home screen moves gently for as long as it is open: the pieces of Endless drift, and every nine seconds the board makes a pair,
 * which leaves about six seconds of rest. The calendar shakes in a few of these rests and then stays still. With less motion nothing moves.
 */
const ROUND = 9000;
const TURN = { board: { at: 1700, every: ROUND, times: Infinity }, daily: { at: 6400, every: 3 * ROUND, times: 5 } };
/** So long a piece of Endless takes to the place of the next. */
const STEP = 8000;

function useNowAndThen({ at, every, times }: { at: number; every: number; times: number }, wait: number, play: () => void) {
  const calm = useCalm();
  useEffect(() => {
    if (calm) return;
    let id: ReturnType<typeof setTimeout>;
    let done = 0;
    const next = () => {
      play();
      if (++done < times) id = setTimeout(next, every);
    };
    id = setTimeout(next, wait + at);
    // Nothing plays while the game is out of sight. Back again, it goes on after a moment.
    const app = AppState.addEventListener('change', (s) => {
      clearTimeout(id);
      if (s === 'active' && done < times) id = setTimeout(next, done ? at : wait + at);
    });
    return () => {
      clearTimeout(id);
      app.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calm, at, every, times, wait]);
}

const FLY = 720;
const STILL = { hover: null, hint: null, cutting: false, numbers: false, onCut: () => {} };
const seed = () => Math.floor(Math.random() * 2 ** 31);

/** A small board from the game, another one every time. A piece comes, makes a twin, and the pair leaves. Then the next board comes. */
export function Scene({ size, wait }: { size: number; /** Until the opening is over. */ wait: number }) {
  const t = useTheme();
  const [scene, setScene] = useState(() => sceneOf(seed()));
  const [act, setAct] = useState<'before' | 'fly' | 'after'>('before');
  const pad = size * 0.05;
  const u = (size - pad * 2) / scene.before.w;
  const v = useSharedValue(0);
  const seen = useSharedValue(1);
  const piece = points(scene.before, scene.piece);
  const b = bounds(piece);
  const fx: Fx[] =
    act === 'after'
      ? [
          { id: 1, kind: 'fade', look: 'ghost', cells: scene.after.blob, size: scene.after.blob.length },
          { id: 2, kind: 'pair', pair: scene.after.pairs[0]!, delay: 0, label: '' },
        ]
      : [];
  const [ids] = useState(() => new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => () => ids.forEach(clearTimeout), [ids]);
  useNowAndThen(TURN.board, wait, () => {
    const later = (ms: number, f: () => void) => {
      const id = setTimeout(() => {
        ids.delete(id);
        f();
      }, ms);
      ids.add(id);
    };
    v.value = 0;
    setAct('fly');
    v.value = withTiming(1, { duration: FLY, easing: Easing.inOut(Easing.cubic) });
    later(FLY, () => setAct('after'));
    const over = FLY + PAIR_MS + 700;
    later(over, () => (seen.value = withSequence(withTiming(0.02, { duration: 220 }), withDelay(60, withTiming(1, { duration: 320 })))));
    later(over + 250, () => {
      setScene(sceneOf(seed()));
      setAct('before');
    });
  });
  const move = useAnimatedStyle(() => ({
    opacity: Math.max(0.02, Math.min(1, v.value * 4)),
    transform: [{ translateY: (1 - v.value) * u * 2.2 }, { scale: 1 + 0.14 * Math.sin(v.value * Math.PI) }],
  }));
  const show = useAnimatedStyle(() => ({ opacity: seen.value }));
  return (
    <View style={{ width: size, height: size, padding: pad, borderRadius: size * 0.09, backgroundColor: t.bg, overflow: 'hidden' }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {/* The empty squares stay while one scene goes and the next comes. */}
      <View style={{ position: 'absolute', left: pad, top: pad }}>
        <Board g={EMPTY_BOARD} u={u} {...STILL} fx={[]} />
      </View>
      <Animated.View style={show}>
        <Board key={scene.piece.join() + scene.before.cells.join()} g={act === 'after' ? scene.after.game : scene.before} u={u} {...STILL} fx={fx} />
        {act === 'fly' && (
          <Animated.View style={[{ position: 'absolute', left: (b.x - PAD) * u, top: (b.y - PAD) * u }, move]}>
            <Blob cells={piece} u={u} color={paperFor(t, piece.length)} />
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}

/** The arm of Endless: its pieces drift down very slowly and without end, fade out below and in again above. */
export function Drift({ height, n, wait, piece }: { height: number; n: number; wait: number; piece: (i: number) => ReactNode }) {
  // Android tells a screen reader about every frame, so with one the pieces stand still.
  const still = [useCalm(), useReader()].some(Boolean);
  const v = useSharedValue(0);
  useEffect(() => {
    // After n steps every piece is back where it was.
    const from = v.value;
    if (!still) v.value = withDelay(wait + 2000, withRepeat(withTiming(from + n, { duration: n * STEP, easing: Easing.linear }), -1));
    return () => cancelAnimation(v);
  }, [still, n, wait, v]);
  return (
    <View style={{ height, alignSelf: 'stretch' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <Drifting key={i} v={v} i={i} n={n} height={height}>
          {piece(i)}
        </Drifting>
      ))}
    </View>
  );
}
function Drifting({ v, i, n, height, children }: { v: SharedValue<number>; i: number; n: number; height: number; children: ReactNode }) {
  const step = height / n;
  const move = useAnimatedStyle(() => {
    const at = (i + 0.5 + v.value) % n;
    const k = Math.min(1, at / 1.1, (n - at) / 1.1);
    return { opacity: Math.max(0.01, 0.44 * k * k * (3 - 2 * k)), transform: [{ translateY: (at - 0.5) * step }] };
  });
  return <Animated.View style={[{ position: 'absolute', left: 0, right: 0, height: step, alignItems: 'center', justifyContent: 'center' }, move]}>{children}</Animated.View>;
}

/** The calendar of the daily game gives a small shake. */
export function Shaking({ wait, children }: { wait: number; children: ReactNode }) {
  const v = useSharedValue(0);
  useNowAndThen(TURN.daily, wait, () => {
    v.value = withSequence(...[1, -1, 0.6, -0.3, 0].map((to) => withTiming(to, { duration: 120, easing: Easing.inOut(Easing.quad) })));
  });
  const move = useAnimatedStyle(() => ({ transform: [{ rotate: `${v.value * 8}deg` }] }));
  return <Animated.View style={move}>{children}</Animated.View>;
}
