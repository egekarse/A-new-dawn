import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, GestureResponderEvent, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Tile } from '../core/levels';
import { bitmap } from '../core/motifs';
import { WeaveOptions, weaveTile } from '../core/weave';
import { useBoard, SPEED } from './theme';

export type Weave = WeaveOptions & { oneYarn?: boolean };

export const TileArtView = memo(function TileArtView({ tile, w, h, stretch, cover, oneYarn, pad = 5 }: { tile: Tile | { red: string | null; blue: string | null }; w: number; h: number; pad?: number } & Weave) {
  const BOARD = useBoard();
  const art = useMemo(() => weaveTile(tile.red ? bitmap(tile.red) : null, tile.blue ? bitmap(tile.blue) : null, w, h, { stretch, cover }, pad), [tile.red, tile.blue, w, h, stretch, cover, pad]);
  return (
    <Svg width={w} height={h}>
      <Path d={art.red} fill={oneYarn ? BOARD.both : BOARD.red} />
      <Path d={art.blue} fill={oneYarn ? BOARD.both : BOARD.blue} />
      <Path d={art.both} fill={oneYarn ? BOARD.cross : BOARD.both} />
    </Svg>
  );
});

export type Mark = 'none' | 'touch' | 'good' | 'bad' | 'done' | 'knot';

const TileView = memo(function TileView({ tile, w, h, weave, mark, delay, reduced }: { tile: Tile; w: number; h: number; weave: Weave; mark: Mark; delay: number; reduced: boolean }) {
  const BOARD = useBoard();
  const inn = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!reduced) Animated.timing(inn, { toValue: 1, duration: SPEED, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [inn, delay, reduced]);
  useEffect(() => {
    if (mark !== 'bad' || reduced) return;
    shake.setValue(0);
    Animated.timing(shake, { toValue: 1, duration: 300, easing: Easing.linear, useNativeDriver: true }).start();
  }, [mark, shake, reduced]);
  const ring = mark === 'touch' || mark === 'good' ? BOARD.gold : mark === 'bad' ? BOARD.both : BOARD.line;
  return (
    <Animated.View style={{
      width: w, height: h, backgroundColor: mark === 'good' || mark === 'touch' ? BOARD.lit : BOARD.tile, borderRadius: 3,
      opacity: Animated.multiply(inn, mark === 'done' ? 0.22 : mark === 'knot' ? 0.45 : 1),
      transform: [
        { translateX: shake.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [0, -7, 7, -5, 4, 0] }) },
        { scale: inn.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) },
      ],
    }}>
      {/* A knot they have run into is shown to both from then on. */}
      {mark === 'knot'
        ? <Svg width={w} height={h}><Path d={`M${w * 0.2} ${h * 0.2}L${w * 0.8} ${h * 0.8}M${w * 0.8} ${h * 0.2}L${w * 0.2} ${h * 0.8}`} stroke={BOARD.both} strokeWidth={Math.min(w, h) * 0.16} /></Svg>
        : <TileArtView tile={tile} w={w} h={h} {...weave} />}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 3, borderWidth: mark === 'none' || mark === 'done' || mark === 'knot' ? 1 : 4, borderColor: ring }]} />
    </Animated.View>
  );
});

export type Finger = { id: number | string; x: number; y: number };
/** `now` is every finger that is down, `changed` the ones this event is about. */
export type OnFingers = (now: Finger[], kind: 'down' | 'move' | 'up', mouse: boolean, changed: Finger[]) => void;
type Handlers = { onFingers: OnFingers };

/** Browsers: pointer events on the board itself. */
function usePointers(onFingers: OnFingers) {
  const live = useRef(new Map<number, Finger>());
  const call = useRef(onFingers);
  call.current = onFingers;
  return useMemo(() => {
    if (Platform.OS !== 'web') return {};
    const at = (e: any): Finger => {
      const r = (e.currentTarget as Element).getBoundingClientRect();
      return { id: e.nativeEvent.pointerId, x: e.nativeEvent.clientX - r.left, y: e.nativeEvent.clientY - r.top };
    };
    const send = (kind: 'down' | 'move' | 'up', e: any) => {
      const f = live.current.get(e.nativeEvent.pointerId);
      call.current([...live.current.values()], kind, e.nativeEvent.pointerType === 'mouse', f ? [f] : []);
    };
    const up = (e: any) => { if (live.current.delete(e.nativeEvent.pointerId)) send('up', e); };
    return {
      onPointerDown: (e: any) => { live.current.set(e.nativeEvent.pointerId, at(e)); try { e.currentTarget.setPointerCapture(e.nativeEvent.pointerId); } catch { /* fine */ } send('down', e); },
      onPointerMove: (e: any) => { if (live.current.has(e.nativeEvent.pointerId)) { live.current.set(e.nativeEvent.pointerId, at(e)); send('move', e); } },
      onPointerUp: up, onPointerCancel: up,
    };
  }, []);
}

/**
 * Phones: put these on the full-screen view. Android sends every finger of a
 * gesture to the view under the first one, so a thumb resting on the edge would
 * otherwise take the whole board's touches with it. Positions are on the screen.
 */
export function useScreenTouches(onFingers: OnFingers) {
  const call = useRef(onFingers);
  call.current = onFingers;
  return useMemo(() => {
    if (Platform.OS === 'web') return {};
    const read = (kind: 'down' | 'move' | 'up') => (e: GestureResponderEvent) => {
      const { now, changed } = readTouches(e.nativeEvent, kind);
      call.current(now, kind, false, changed);
    };
    return { onTouchStart: read('down'), onTouchMove: read('move'), onTouchEnd: read('up'), onTouchCancel: read('up') };
  }, []);
}
type Touches = { identifier: string | number; pageX: number; pageY: number }[];
export function readTouches(e: { touches: Touches | object; changedTouches: Touches | object }, kind: 'down' | 'move' | 'up') {
  const list = (x: Touches | object) => Array.from(x as Touches).map((t): Finger => ({ id: t.identifier, x: t.pageX, y: t.pageY }));
  const changed = list(e.changedTouches);
  const ids = new Set(changed.map((f) => f.id));
  // Some systems still list a finger that has just lifted.
  const now = list(e.touches).filter((f) => kind !== 'up' || !ids.has(f.id));
  return { now, changed };
}

export type Grid = { cols: number; rows: number; w: number; h: number; gap: number };
export const tileSize = (g: Grid) => ({ w: (g.w - g.gap * (g.cols - 1)) / g.cols, h: (g.h - g.gap * (g.rows - 1)) / g.rows });
export const tileAt = (g: Grid, x: number, y: number) => {
  if (x < 0 || y < 0 || x >= g.w || y >= g.h) return -1;
  return Math.min(g.rows - 1, Math.floor(y / (g.h / g.rows))) * g.cols + Math.min(g.cols - 1, Math.floor(x / (g.w / g.cols)));
};
export const tileCentre = (g: Grid, i: number) => {
  const s = tileSize(g);
  return { x: (i % g.cols) * (s.w + g.gap) + s.w / 2, y: Math.floor(i / g.cols) * (s.h + g.gap) + s.h / 2 };
};

export function Board({ tiles, grid, weave, marks, reduced, onFingers, trail, label, children }: {
  label: string;
  tiles: Tile[]; grid: Grid; weave: Weave; marks: Record<number, Mark>; reduced: boolean; trail?: number[]; children?: React.ReactNode;
} & Handlers) {
  const BOARD = useBoard();
  const fingers = usePointers(onFingers);
  const s = tileSize(grid);
  const line = trail?.length ? trail.map((i, k) => { const p = tileCentre(grid, i); return `${k ? 'L' : 'M'}${p.x} ${p.y}`; }).join('') : '';
  return (
    <View {...(fingers as object)} testID="board" accessible accessibilityLabel={label} collapsable={false} style={[{ width: grid.w, height: grid.h }, Platform.OS === 'web' && ({ touchAction: 'none', userSelect: 'none', cursor: 'pointer' } as object)]}>
      {tiles.map((t, i) => (
        <View key={i} pointerEvents="none" style={{ position: 'absolute', left: (i % grid.cols) * (s.w + grid.gap), top: Math.floor(i / grid.cols) * (s.h + grid.gap) }}>
          <TileView tile={t} w={s.w} h={s.h} weave={weave} mark={marks[i] ?? 'none'} delay={i * 22} reduced={reduced} />
        </View>
      ))}
      {!!line && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={grid.w} height={grid.h}>
            <Path d={line} stroke={BOARD.bg} strokeWidth={22} fill="none" strokeLinejoin="miter" strokeLinecap="square" />
            <Path d={line} stroke={BOARD.gold} strokeWidth={13} fill="none" strokeLinejoin="miter" strokeLinecap="square" />
          </Svg>
        </View>
      )}
      {children}
    </View>
  );
}
