import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import type { ProductId } from '../shop/rules';
import { packArt } from './packArt';
import { useTheme } from './theme';

/** The picture of a pack. Made for the ground of the screen, t.bg: on a coloured card it needs a tile of that colour. */
export const PackIcon = memo(function PackIcon({ id, size }: { id: ProductId; size: number }) {
  const t = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {packArt(id, t).map((p, i) => (
        <Path key={i} strokeLinecap="round" strokeLinejoin="round" {...p} />
      ))}
    </Svg>
  );
});
