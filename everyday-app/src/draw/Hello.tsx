import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useEnv, useLayout } from '../ui/env';
import { useProgress } from '../ui/kit';
import { RADIUS, useTheme } from '../ui/theme';
import { hopPath } from './Hops';

/** The first thing anyone sees: hand spans walking along a strip of tape towards a box. */
export function Hello({ step }: { step: string }) {
  const c = useTheme();
  const { calm } = useEnv();
  const { height, short } = useLayout();
  const [w, setW] = useState(0);
  const [p] = useProgress(1700, step === 'hello' ? 'hello' : 'rest', calm || step !== 'hello');
  const h = step === 'hello' ? Math.max(150, Math.min(300, height * 0.34)) : short ? 90 : 150;
  const n = 3;
  const box = Math.min(w * 0.3, h * 0.55);
  const hop = Math.min((w - box - 24) / (n + 0.35), h * 1.1);
  const y = h - Math.max(34, h * 0.2);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: h, borderRadius: RADIUS.l, backgroundColor: c.tape, overflow: 'hidden' }} aria-hidden>
      {w > 0 && (
        <Svg width={w} height={h}>
          <Rect x={0} y={y} width={w} height={h - y} fill={c.tapeDeep} />
          <Rect x={0} y={y + 8} width={Math.min(1, p * 1.15) * (hop * n)} height={14} fill={c.onTape} />
          {Array.from({ length: n }, (_, i) => {
            const q = Math.max(0, Math.min(1, p * 1.15 * n - i));
            if (q <= 0) return null;
            return <Path key={i} d={hopPath('span', i * hop + 1.5, y, hop - 3, q)} fill={i % 2 ? c.tapeLight : c.onTape} />;
          })}
          <Rect x={hop * n + 10} y={y - box} width={box} height={box} fill={c.card} />
          <Rect x={hop * n + 10 + box * 0.42} y={y - box} width={box * 0.16} height={box} fill={c.cardMid} />
        </Svg>
      )}
    </View>
  );
}
