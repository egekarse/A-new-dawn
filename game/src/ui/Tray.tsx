import { memo, useEffect } from 'react';
import { Platform, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { Easing, makeMutable, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { pieceCells, type Piece } from '../engine/game';
import { useStrings } from '../i18n';
import { Blob, bounds, PAD } from './Blob';
import type { GameLayout, Rect } from './layout';
import { useCalm } from './motion';
import { paperFor, T, useTheme } from './theme';

/** A finger hides the piece, so it floats above; a mouse pointer does not. */
const LIFT = Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches ? 0 : 1;
/** Between the touch point and the lower edge of the piece as it is taken: just clear of the fingertip. */
const GAP = 32;
/** A piece runs ahead of the finger: this many steps for each of its own. The hand travels less, and the farther the piece goes, the more of the board is in sight. A mouse and its pointer stay together. */
const GAIN = LIFT ? 1.4 : 1;
/** How long a piece takes to rise from the tray. Most of it happens at once. */
const RISE = { duration: 150, easing: Easing.out(Easing.cubic) };
/** How much a piece swells under the finger, before it is known whether it will be dragged or turned. */
const PRESS = 1.1;

export type Landing = { x: number; y: number };

/** Where a piece is on its way. Shared by the part you see and the part you touch. */
export const newMotion = () => ({
  tx: makeMutable(0),
  ty: makeMutable(0),
  scale: makeMutable(0),
  spin: makeMutable(0),
  held: makeMutable(0),
  /** 0 on the finger, 1 fully above it. */
  raise: makeMutable(0),
  /** From the middle of the slot to the touch. The piece makes up for it while it rises, so it is always held at the same place. */
  offX: makeMutable(0),
  offY: makeMutable(0),
});
export type Motion = ReturnType<typeof newMotion>;

const liftOf = (ph: number) => LIFT * (ph / 2 + GAP);

/** The visible piece. A held one comes to the front, so its neighbours must be faces only: changing the order of
    touch areas in the middle of a drag makes the phone cancel that drag. */
export const PieceFace = memo(function PieceFace({ piece, rect, u, fits, ring, motion }: { piece: Piece; rect: Rect; u: number; fits: boolean; ring: boolean; motion: Motion }) {
  const t = useTheme();
  const cells = pieceCells(piece);
  const b = bounds(cells);
  const lift = liftOf(b.h * u);
  const { tx, ty, scale, spin, held, raise, offX, offY } = motion;
  const move = useAnimatedStyle(() => ({
    zIndex: held.value > 0 ? 30 : 10,
    transform: [{ translateX: tx.value + offX.value * raise.value }, { translateY: ty.value + (offY.value - lift) * raise.value }, { rotate: `${spin.value}deg` }, { scale: scale.value }],
  }));
  return (
    <Animated.View
      style={[{ position: 'absolute', left: rect.x + rect.w / 2 - (b.w / 2 + PAD) * u, top: rect.y + rect.h / 2 - (b.h / 2 + PAD) * u, opacity: fits ? 1 : 0.35 }, move]}
    >
      <Blob cells={cells} u={u} color={paperFor(t, cells.length)} />
      {ring && (
        <View style={{ position: 'absolute' }}>
          <Blob cells={cells} u={u} color={t.ink} look="ring" />
        </View>
      )}
    </Animated.View>
  );
});

/** The touch area of a piece. It never moves. */
export const TrayPiece = memo(function TrayPiece({
  piece,
  slot,
  rect,
  layout,
  fits,
  waits,
  picked,
  motion,
  wait,
  onGrab,
  onWait,
  onHover,
  onDrop,
  onLand,
  onTurn,
  onPick,
}: {
  piece: Piece;
  slot: number;
  rect: Rect;
  layout: GameLayout;
  fits: boolean;
  /** Another piece has to go first. It can be turned but not taken. */
  waits: boolean;
  picked: boolean;
  motion: Motion;
  /** ms until it comes into the tray. */
  wait: number;
  onGrab: (slot: number) => void;
  /** Someone tried to take a piece that has to wait. */
  onWait: () => void;
  /** Position of the piece's corner on the board, in cells. */
  onHover: (slot: number, x: number, y: number) => void;
  /** Returns where the piece settles, or null when it goes back. away: the phone broke the drag off. */
  onDrop: (slot: number, x: number, y: number, away: boolean) => Landing | null;
  /** False when the spot was taken in the meantime. */
  onLand: (slot: number, at: Landing) => boolean;
  onTurn: (slot: number) => void;
  /** Given when pieces are placed with taps: a tap picks first and turns after that. */
  onPick?: (slot: number) => void;
}) {
  const s = useStrings();
  const calm = useCalm();
  const { u, rest, board } = layout;
  const cells = pieceCells(piece);
  const b = bounds(cells);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const pw = b.w * u;
  const ph = b.h * u;

  const { tx, ty, scale, spin, held, raise, offX, offY } = motion;
  const last = useSharedValue(-1);
  const downX = useSharedValue(0);
  const downY = useSharedValue(0);

  useEffect(() => {
    scale.value = calm ? rest : withDelay(wait, withSpring(rest, { duration: 380, dampingRatio: 0.7 }));
    // Only the first time counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rest, calm, scale]);

  const turn = () => {
    if (onPick && !picked) return onPick(slot);
    if (!calm) {
      spin.value = -90;
      spin.value = withTiming(0, { duration: 170, easing: Easing.out(Easing.cubic) });
    }
    (onPick ?? onTurn)(slot);
  };

  const goHome = () => {
    const c = { duration: T, easing: Easing.out(Easing.cubic) };
    tx.value = withTiming(0, c);
    ty.value = withTiming(0, c);
    scale.value = withTiming(rest, c);
    held.value = withTiming(0, c);
  };

  const land = (at: Landing) => {
    if (!onLand(slot, at)) goHome();
  };

  const drop = (x: number, y: number, away: boolean) => {
    const at = onDrop(slot, x, y, away);
    if (!at) return goHome();
    // Next to its place it is down at once, from farther off it is seen to go there.
    const c = { duration: calm ? 1 : 45 + 60 * Math.min(1, Math.hypot(at.x - x, at.y - y)), easing: Easing.out(Easing.cubic) };
    tx.value = withTiming(board.x + at.x * u + pw / 2 - cx, c);
    ty.value = withTiming(board.y + at.y * u + ph / 2 - cy, c, (done) => {
      'worklet';
      if (done) scheduleOnRN(land, at);
    });
  };

  const lift = liftOf(ph);
  const pan = usePanGesture({
    minDistance: 5,
    maxPointers: 1,
    onBegin: (e) => {
      'worklet';
      downX.value = e.absoluteX;
      downY.value = e.absoluteY;
      offX.value = LIFT * (e.x - rect.w / 2);
      offY.value = LIFT * (e.y - rect.h / 2);
      // The answer to the touch itself: a drag is only known some pixels later.
      if (!calm) scale.value = withTiming(rest * PRESS, { duration: 70, easing: Easing.out(Easing.quad) });
    },
    onActivate: () => {
      'worklet';
      if (waits) return scheduleOnRN(onWait);
      held.value = 1;
      last.value = -1;
      scale.value = withTiming(1, RISE);
      raise.value = withTiming(1, RISE);
      scheduleOnRN(onGrab, slot);
    },
    onUpdate: (e) => {
      'worklet';
      if (held.value !== 1) return;
      // Measured from the touch itself: e.translation only starts once the drag is recognised, so a fast one would lag.
      tx.value = (e.absoluteX - downX.value) * GAIN;
      ty.value = (e.absoluteY - downY.value) * GAIN;
      const x = (cx + tx.value + offX.value - pw / 2 - board.x) / u;
      const y = (cy + ty.value + offY.value - lift - ph / 2 - board.y) / u;
      const step = Math.round(x * 8) * 1000 + Math.round(y * 8);
      if (step !== last.value) {
        last.value = step;
        scheduleOnRN(onHover, slot, x, y);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      if (held.value !== 1) return;
      held.value = 0.5;
      // Lands where the preview was, also when a quick flick ends before the piece has fully risen.
      const x = (cx + (e.absoluteX - downX.value) * GAIN + offX.value - pw / 2 - board.x) / u;
      const y = (cy + (e.absoluteY - downY.value) * GAIN + offY.value - lift - ph / 2 - board.y) / u;
      tx.value += offX.value * raise.value;
      ty.value += (offY.value - lift) * raise.value;
      raise.value = 0;
      scheduleOnRN(drop, x, y, e.canceled);
    },
    onFinalize: () => {
      'worklet';
      // Never taken: it was a tap, or a piece that has to wait.
      if (held.value === 0) scale.value = withTiming(rest, { duration: 140, easing: Easing.out(Easing.quad) });
    },
  });
  const tap = useTapGesture({
    maxDistance: 6,
    // A slow finger counts too: nothing else happens while a piece is held still.
    maxDuration: 1200,
    onDeactivate: (e) => {
      'worklet';
      if (!e.canceled) scheduleOnRN(turn);
    },
  });
  const gesture = useCompetingGestures(pan, tap);

  return (
      <GestureDetector gesture={gesture}>
        <View
          collapsable={false}
          accessible
          accessibilityRole="button"
          accessibilityLabel={s.pieces[piece.kind]}
          accessibilityHint={s.pieceHint}
          accessibilityState={{ selected: picked, disabled: !fits }}
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={turn}
          testID={`piece-${slot}`}
          style={[{ position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: 12 }, Platform.OS === 'web' && ({ cursor: 'grab', touchAction: 'none' } as object)]}
          {...(Platform.OS === 'web' ? ({ tabIndex: 0, onKeyDown: (e: { key: string }) => e.key === 'Enter' && turn() } as object) : null)}
        />
      </GestureDetector>
  );
});

/** A finger that taps a place, again and again, until the player does. Android reads a screen only after a second without movement, so the pause is longer than that. */
export function TapHere({ x, y }: { x: number; y: number }) {
  const t = useTheme();
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(500, withRepeat(withSequence(withTiming(1, { duration: 380, easing: Easing.out(Easing.quad) }), withTiming(0.55, { duration: 130 }), withTiming(1, { duration: 170 }), withDelay(300, withTiming(0, { duration: 260 })), withDelay(1500, withTiming(0, { duration: 1 }))), -1));
  }, [v]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 2), transform: [{ translateY: (1 - v.value) * 10 }, { scale: 0.7 + 0.3 * v.value }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', zIndex: 14, left: x - 20, top: y - 20, width: 40, height: 40, borderRadius: 20, borderWidth: 3.5, borderColor: t.ink, backgroundColor: 'rgba(255,255,255,0.4)' }, style]} />;
}

/** Shows the very first move by doing it, again and again, until the player does. */
export function Demo({ piece, rect, layout, to }: { piece: Piece; rect: Rect; layout: GameLayout; to: Landing }) {
  const t = useTheme();
  const { u, rest, board } = layout;
  const cells = pieceCells(piece);
  const b = bounds(cells);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const gx = board.x + (to.x + b.w / 2) * u - cx;
  const gy = board.y + (to.y + b.h / 2) * u - cy;
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(
      700,
      withRepeat(withSequence(withTiming(1, { duration: 950, easing: Easing.inOut(Easing.cubic) }), withDelay(500, withTiming(1.2, { duration: 220 })), withTiming(0, { duration: 0 }), withDelay(1600, withTiming(0, { duration: 1 }))), -1),
    );
  }, [v]);
  const style = useAnimatedStyle(() => {
    const k = Math.min(1, v.value);
    return {
      opacity: v.value === 0 ? 0 : v.value > 1 ? (1.2 - v.value) * 3 : 0.6,
      transform: [{ translateX: gx * k }, { translateY: gy * k }, { scale: rest + (1 - rest) * k }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', zIndex: 9, left: cx - ((b.w + 2 * PAD) * u) / 2, top: cy - ((b.h + 2 * PAD) * u) / 2 }, style]}>
      <Blob cells={cells} u={u} color={paperFor(t, cells.length)} />
      <View style={{ position: 'absolute', left: ((b.w + 2 * PAD) * u) / 2 - 15, top: ((b.h + 2 * PAD) * u) / 2 - 15, width: 30, height: 30, borderRadius: 15, borderWidth: 3, borderColor: t.onPaper }} />
    </Animated.View>
  );
}
