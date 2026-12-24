import React, { memo, useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { BAND_ROWS, Band, COLS, YARN, bandGrid, gridPaths } from '../core/kilim';

export const bandHeight = (width: number) => (width / COLS) * BAND_ROWS;

export const BandView = memo(function BandView({ band, width }: { band: Band; width: number }) {
  const paths = useMemo(() => gridPaths(bandGrid(band), 1), [band]);
  return (
    <Svg width={width} height={bandHeight(width)} viewBox={`0 0 ${COLS} ${BAND_ROWS}`} preserveAspectRatio="none">
      {paths.map((p) => <Path key={p.yarn} d={p.d} fill={YARN[p.yarn]} stroke={YARN[p.yarn]} strokeWidth={0.03} />)}
    </Svg>
  );
});

export function Fringe({ width, color }: { width: number; color: string }) {
  return (
    <View>
      <Svg width={width} height={14} viewBox={`0 0 ${COLS} 2`} preserveAspectRatio="none">
        {Array.from({ length: COLS }, (_, i) => <Rect key={i} x={i + 0.35} y={0} width={0.3} height={2} fill={color} />)}
      </Svg>
    </View>
  );
}
