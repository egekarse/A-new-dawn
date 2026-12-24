import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { keyToPoints } from '../engine/shape';
import { bounds } from './Blob';
import { outline } from './outline';
import { edgeOf, offColor, paperFor, useTheme } from './theme';

/** A small shape in a square box, laid flat (wider than tall). Filled once it is found. */
export const Glyph = memo(function Glyph({ shape, size, on, cell }: { shape: string; size: number; on: boolean; cell?: number }) {
  const t = useTheme();
  let pts = keyToPoints(shape).map(([x, y]) => [x, y] as [number, number]);
  let b = bounds(pts);
  if (b.h > b.w) {
    pts = pts.map(([x, y]) => [y, x]);
    b = bounds(pts);
  }
  const u = Math.min(cell ?? size, size / Math.max(b.w, b.h, 2));
  const ox = (size - b.w * u) / 2;
  const oy = (size - b.h * u) / 2;
  const d = outline(pts, u, u * 0.05, u * 0.27, u * 0.13);
  const color = paperFor(t, pts.length);
  return (
    <Svg width={size} height={size}>
      {on && u > 9 && <Path d={d} fill={edgeOf(color)} transform={`translate(${ox} ${oy + u * 0.09})`} />}
      <Path d={d} fill={on ? color : offColor(t)} transform={`translate(${ox} ${oy})`} />
    </Svg>
  );
});
