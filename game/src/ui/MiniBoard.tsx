import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { blobsOf, points, STONE, VOID, type Game } from '../engine/game';
import { outline } from './outline';

/** A board as it stands, cut small out of one coloured paper: `well` for the empty squares, `ink` for the shapes. */
export const MiniBoard = memo(function MiniBoard({ g, u, well, ink, stone }: { g: Game; u: number; well: string; ink: string; stone: string }) {
  const each = (want: (c: number) => boolean, gap: number, r: number) =>
    points(g, g.cells.map((_, c) => c).filter((c) => want(g.cells[c]!)))
      .map((p) => outline([p], u, u * gap, u * r, 0))
      .join('');
  const wells = each((c) => c !== VOID && c !== STONE, 0.05, 0.22);
  const stones = each((c) => c === STONE, 0.09, 0.08);
  const under = points(g, g.under ?? []).map((p) => outline([p], u, u * 0.27, u * 0.12, 0)).join('');
  const paper = [...blobsOf(g).values()].map((cells) => outline(points(g, cells), u, u * 0.05, u * 0.27, u * 0.13)).join('');
  return (
    <Svg width={g.w * u} height={g.h * u}>
      <Path d={wells} fill={well} />
      {stones !== '' && <Path d={stones} fill={stone} />}
      {paper !== '' && <Path d={paper} fill={ink} />}
      {under !== '' && <Path d={under} fill={well} />}
    </Svg>
  );
});
