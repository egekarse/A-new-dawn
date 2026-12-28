import { memo, useId } from 'react';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import { keyToPoints } from '../engine/shape';
import { bounds } from './Blob';
import { outline, stripes } from './outline';
import { edgeOf, offColor, paperFor, usedOf, useTheme } from './theme';

/** A small shape in a square box, laid flat (wider than tall). used looks as it does on the board: pale and striped. */
export const Glyph = memo(function Glyph({ shape, size, look, cell, ink }: { shape: string; size: number; look: 'paper' | 'used' | 'off'; cell?: number; /** One flat colour, for a picture on coloured paper. */ ink?: string }) {
  const t = useTheme();
  const clip = `g${useId().replace(/\W/g, '')}`;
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
      <Path d={d} fill={look === 'paper' ? color : look === 'used' ? usedOf(t, color).paper : offColor(t)} transform={`translate(${ox} ${oy})`} />
      {look === 'used' && (
        <G transform={`translate(${ox} ${oy})`}>
          <Defs>
            <ClipPath id={clip}>
              <Path d={d} />
            </ClipPath>
          </Defs>
          <G clipPath={`url(#${clip})`}>
            <Path d={stripes(b.w * u, b.h * u, u * 0.42)} fill="none" stroke={usedOf(t, color).stripe} strokeWidth={u * 0.15} />
          </G>
        </G>
      )}
    </Svg>
  );
});
