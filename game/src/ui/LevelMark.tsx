/** The number of a level beside its sign, a small board like the one on the home screen. The word is only read aloud. */
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fill, useStrings } from '../i18n';
import { Slab } from './controls';
import { outline } from './outline';
import { Txt } from './text';
import { edgeOf, useTheme } from './theme';

const PIECE = [[0, 0], [0, 1], [1, 1]] as const;

export function LevelMark({ n, small }: { n: number; small?: boolean }) {
  const s = useStrings();
  const t = useTheme();
  const size = small ? 22 : 34;
  const pad = small ? 3.5 : 5;
  const u = (size - pad * 2) / 2;
  const r = u * 0.28;
  return (
    <View accessible accessibilityLabel={fill(s.level, { n })} style={{ flexDirection: 'row', alignItems: 'center', gap: small ? 6 : 10 }}>
      <Slab face={t.card[3]!} r={size * 0.29} deep={small ? 1.5 : 2.5} style={{ width: size, height: size, padding: pad }}>
        <Svg width={u * 2} height={u * 2}>
          <Path d={outline([[1, 0]], u, u * 0.06, r, 0)} fill={edgeOf(t.card[3]!)} />
          <Path d={outline(PIECE, u, u * 0.06, r, r * 0.7)} fill={t.onPaper} />
        </Svg>
      </Slab>
      <Txt kind={small ? 'small' : 'title'} style={small ? { fontSize: 16, lineHeight: 21 } : { fontSize: 28, lineHeight: 38 }}>
        {n}
      </Txt>
    </View>
  );
}
