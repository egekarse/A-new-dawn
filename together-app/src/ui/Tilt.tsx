import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { TileArtView } from './Board';
import { useStore } from './store';
import { Txt } from './parts';
import { BOARD } from './theme';

/**
 * Shows the trick without anyone having to lean: one tile, seen from above,
 * then from red's low seat, then from blue's.
 */
export function Tilt({ size, red = 'yildiz', blue = 'goz', stretch = 3.6 }: { size: number; red?: string; blue?: string; stretch?: number }) {
  const { s, reduced } = useStore();
  const lean = useRef(new Animated.Value(0)).current;
  const [side, setSide] = useState<'red' | 'blue'>('red');
  const [low, setLow] = useState(false);

  useEffect(() => {
    if (reduced) return;
    let live = true;
    const go = (to: 0 | 1, wait: number) => new Promise<void>((done) => {
      const t = setTimeout(() => {
        if (!live) return;
        setLow(to === 1);
        Animated.timing(lean, { toValue: to, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(() => done());
      }, wait);
      stops.push(() => clearTimeout(t));
    });
    const stops: (() => void)[] = [];
    (async () => {
      let who: 'red' | 'blue' = 'red';
      while (live) {
        setSide(who);
        await go(1, 900);
        if (!live) return;
        await go(0, 1900);
        who = who === 'red' ? 'blue' : 'red';
      }
    })();
    return () => { live = false; stops.forEach((f) => f()); lean.stopAnimation(); };
  }, [lean, reduced]);

  // Blue sees the same tile a quarter turn round.
  const tile = (who: 'red' | 'blue') => (
    <View style={{ width: size, height: size, backgroundColor: BOARD.tile, borderRadius: 4, transform: [{ rotate: who === 'blue' ? '90deg' : '0deg' }] }}>
      <TileArtView tile={{ red, blue }} w={size} h={size} stretch={stretch} cover={0.3} pad={8} />
    </View>
  );
  const angle = (Math.acos(1 / stretch) * 180) / Math.PI;

  if (reduced) {
    return (
      <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'center' }}>
        {(['red', 'blue'] as const).map((who) => (
          <View key={who} style={{ alignItems: 'center', gap: 6 }}>
            <View style={{ height: size / stretch + 8, width: size * 0.7, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
              <View style={{ transform: [{ scaleX: 0.7 }, { scaleY: 1 / stretch }] }}>{tile(who)}</View>
            </View>
            <Txt kind="small" color={BOARD.text}>{who === 'red' ? s.redSees : s.blueSees}</Txt>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ height: size, width: size, justifyContent: 'center' }}>
        <Animated.View style={{ transform: [{ perspective: size * 4 }, { rotateX: lean.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${angle}deg`] }) }] }}>
          {tile(side)}
        </Animated.View>
      </View>
      <View style={{ height: 30, justifyContent: 'center' }}>
        {low && <Txt kind="small" color={BOARD.text}>{side === 'red' ? s.redSees : s.blueSees}</Txt>}
      </View>
    </View>
  );
}
