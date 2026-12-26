import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { keyToPoints } from '../engine/shape';
import { bounds } from './Blob';
import { outline } from './outline';
import { edgeOf, mix, offColor, paperFor, useTheme } from './theme';

/** A small shape in a square box, laid flat (wider than tall). used looks as it does on the board: only an outline is left. */
export const Glyph = memo(function Glyph({ shape, size, look, cell, ink }: { shape: string; size: number; look: 'paper' | 'used' | 'off'; cell?: number; /** One flat colour, for a picture on coloured paper. */ ink?: string }) {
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
  const color = ink ?? paperFor(t, pts.length);
  return (
    <Svg width={size} height={size}>
      {look === 'paper' && !ink && u > 9 && <Path d={d} fill={edgeOf(color)} transform={`translate(${ox} ${oy + Math.max(1.4, u * 0.08)})`} />}
      <Path d={d} fill={look === 'paper' ? color : look === 'used' ? mix(color, t.well, 0.72) : offColor(t)} transform={`translate(${ox} ${oy})`} />
      {look === 'used' && <Path d={outline(pts, u, u * 0.13, u * 0.2, u * 0.2)} fill="none" stroke={color} strokeWidth={Math.max(1.5, u * 0.07)} transform={`translate(${ox} ${oy})`} />}
    </Svg>
  );
});
