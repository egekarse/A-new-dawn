import { memo, useId, useMemo } from 'react';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import { edgeOf, mix, usedOf, useTheme } from './theme';
import { outline, stripes } from './outline';

export type Look = 'paper' | 'used' | 'ghost' | 'ring';

export const bounds = (cells: readonly (readonly [number, number])[]) => {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of cells) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x + 1);
    y1 = Math.max(y1, y + 1);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

/** Room around a shape for its cut edge and rings, in cells. */
export const PAD = 0.14;

/**
 * One piece of cut paper. Draws at the shape's own bounding box plus PAD on every side.
 * used: pale and striped, because this shape cannot pair again. No outline: that looked like a gap to fill.
 */
export const Blob = memo(function Blob({
  cells,
  u,
  color,
  look = 'paper',
  high = [],
}: {
  cells: readonly (readonly [number, number])[];
  u: number;
  color: string;
  look?: Look;
  /** The cells with a second sheet below: the paper bulges there. */
  high?: readonly (readonly [number, number])[];
}) {
  const t = useTheme();
  const clip = `b${useId().replace(/\W/g, '')}`;
  const b = bounds(cells);
  const id = cells.map((c) => c.join()).join(';');
  const face = useMemo(() => {
    const local = cells.map(([x, y]) => [x - b.x, y - b.y] as const);
    return outline(local, u, u * 0.045, u * 0.27, u * 0.13, PAD * u);
    // cells is described fully by id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, u]);
  const depth = Math.max(1, u * 0.055);
  const bulge = high.map(([x, y]) => outline([[x - b.x, y - b.y]], u, u * 0.2, u * 0.16, 0, PAD * u)).join('');
  const base = look === 'paper' ? color : mix(color, t.well, look === 'used' ? 0.5 : 0.42);
  return (
    <Svg width={(b.w + 2 * PAD) * u} height={(b.h + 2 * PAD) * u}>
      {look === 'paper' && (
        <>
          <Path d={face} fill={edgeOf(color)} transform={`translate(0 ${depth})`} />
          {/* Light falls on the upper edge. */}
          {u >= 20 && <Path d={face} fill={mix(color, '#FFFFFF', 0.45)} />}
          <Path d={face} fill={color} transform={u >= 20 ? 'translate(0 1.2)' : undefined} />
        </>
      )}
      {look === 'used' && (
        <>
          <Defs>
            <ClipPath id={clip}>
              <Path d={face} />
            </ClipPath>
          </Defs>
          <Path d={face} fill={usedOf(t, color).paper} />
          <G clipPath={`url(#${clip})`}>
            <Path d={stripes(b.w * u, b.h * u, u * 0.3, PAD * u, PAD * u)} fill="none" stroke={usedOf(t, color).stripe} strokeWidth={u * 0.1} />
          </G>
        </>
      )}
      {look === 'ghost' && <Path d={face} fill={mix(color, t.well, 0.42)} />}
      {bulge !== '' && (
        <>
          <Path d={bulge} fill={edgeOf(base)} transform={`translate(0 ${depth})`} />
          <Path d={bulge} fill={mix(base, '#FFFFFF', 0.3)} />
        </>
      )}
      {look === 'ring' && <Path d={face} fill="none" stroke={color} strokeWidth={Math.max(2, u * 0.085)} strokeLinejoin="round" />}
    </Svg>
  );
});
