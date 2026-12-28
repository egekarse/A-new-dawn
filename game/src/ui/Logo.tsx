import { useRef, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useStrings } from '../i18n';
import { Blob, PAD } from './Blob';
import { outline } from './outline';
import { AT, clock, nameIsAt, stage, TW } from './intro';
import { useCalm } from './motion';
import { edgeOf, inkOf, useTheme } from './theme';

type Cell = readonly [number, number];
type Halves = readonly [string, string];
// The letters are pieces of the game. Some are drawn as paths, in squares, because squares alone do not make them clear.
const T: Cell[] = [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]];
const TALL: Cell[] = [[0, 0], [0, 1], [0, 2]];
const L: Cell[] = [[0, 0], [0, 1], [0, 2], [1, 2]];
const E = 'M.045 .305Q.045 .045 .305 .045L1.715 .045Q1.955 .045 1.955 .285L1.955 .545Q1.955 .785 1.715 .785L1.055 .785Q.955 .785 .955 .885L.955 1.03Q.955 1.13 1.055 1.13L1.52 1.13Q1.72 1.13 1.72 1.33L1.72 1.67Q1.72 1.87 1.52 1.87L1.055 1.87Q.955 1.87 .955 1.97L.955 2.115Q.955 2.215 1.055 2.215L1.715 2.215Q1.955 2.215 1.955 2.455L1.955 2.715Q1.955 2.955 1.715 2.955L.305 2.955Q.045 2.955 .045 2.695Z';
/** The Z is the N on its side: the same piece, turned. */
const N = 'M.045 .285Q.045 .045 .285 .045L.83 .045Q1.03 .045 1.142 .211L2.025 1.514Q2.07 1.58 2.07 1.5L2.07 .265Q2.07 .045 2.29 .045L2.715 .045Q2.955 .045 2.955 .285L2.955 2.715Q2.955 2.955 2.715 2.955L2.17 2.955Q1.97 2.955 1.858 2.789L.975 1.486Q.93 1.42 .93 1.5L.93 2.735Q.93 2.955 .71 2.955L.285 2.955Q.045 2.955 .045 2.715Z';
const Z = 'M2.715 .045Q2.955 .045 2.955 .285L2.955 .83Q2.955 1.03 2.789 1.142L1.486 2.025Q1.42 2.07 1.5 2.07L2.735 2.07Q2.955 2.07 2.955 2.29L2.955 2.715Q2.955 2.955 2.715 2.955L.285 2.955Q.045 2.955 .045 2.715L.045 2.17Q.045 1.97 .211 1.858L1.514 .975Q1.58 .93 1.5 .93L.265 .93Q.045 .93 .045 .71L.045 .285Q.045 .045 .285 .045Z';
/** The W is two halves, exactly alike in a mirror, like the T of the app icon. */
const W: Halves = [
  'M.045 .285Q.045 .045 .285 .045L.68 .045Q.92 .045 .92 .285L.92 1.92Q.92 2.05 1.05 2.05L1.165 2.05Q1.295 2.05 1.295 1.92L1.295 1.16Q1.295 1 1.455 1L1.615 1Q1.755 1 1.755 1.14L1.755 2.755Q1.755 2.955 1.555 2.955L.345 2.955Q.045 2.955 .045 2.655Z',
  'M3.555 2.655Q3.555 2.955 3.255 2.955L2.045 2.955Q1.845 2.955 1.845 2.755L1.845 1.14Q1.845 1 1.985 1L2.145 1Q2.305 1 2.305 1.16L2.305 1.92Q2.305 2.05 2.435 2.05L2.55 2.05Q2.68 2.05 2.68 1.92L2.68 .285Q2.68 .045 2.92 .045L3.315 .045Q3.555 .045 3.555 .285Z',
];

/** wide: of a path, in squares. paper: the colour, or both colours of the halves. */
export type Part = { x: number; y?: number; look: Cell[] | string | Halves; wide?: number; paper: number | [number, number] };
const parts: Part[] = [
  { x: 0, look: T, paper: 1 },
  { x: 3, look: W, wide: 3.6, paper: [3, 3] },
  { x: 6.6, look: TALL, wide: 1, paper: 0 },
  { x: 7.6, look: N, wide: 3, paper: 4 },
  { x: 10.6, look: Z, wide: 3, paper: 3 },
  { x: 13.6, look: L, paper: 2 },
  { x: 15.6, look: E, wide: 2, paper: 1 },
];
/** at: when the opening leaves the name here, in ms. */
export const WORD = { wide: 17.6, at: TW.end - TW.lead, parts };
export const LOGO_H = 3;

/** turn: an SVG transform for the drawing. Its cut edge stays below. */
export function Drawn({ d, wide, u, color, turn = '' }: { d: string; wide: number; u: number; color: string; turn?: string }) {
  const w = wide + 2 * PAD;
  const h = 3 + 2 * PAD;
  return (
    <Svg width={w * u} height={h * u} viewBox={`${-PAD} ${-PAD} ${w} ${h}`}>
      <Path d={d} fill={edgeOf(color)} fillRule="evenodd" transform={turn ? `translate(0 0.075) ${turn}` : 'translate(0 0.075)'} />
      <Path d={d} fill={color} fillRule="evenodd" transform={turn || undefined} />
    </Svg>
  );
}

function Letter({ p, u }: { p: Part; u: number }) {
  const t = useTheme();
  const { look, wide = 2 } = p;
  const paper = (i: 0 | 1) => t.paper[typeof p.paper === 'number' ? p.paper : p.paper[i]]!;
  const at = { position: 'absolute' as const, left: (p.x - PAD) * u, top: ((p.y ?? 0) - PAD) * u };
  if (typeof look === 'string' || typeof look[0] === 'string')
    return (typeof look === 'string' ? [look] : (look as Halves)).map((d, i) => (
      <View key={i} style={at}>
        <Drawn d={d} wide={wide} u={u} color={paper(i as 0 | 1)} />
      </View>
    ));
  return (
    <View style={at}>
      <Blob cells={look as Cell[]} u={u} color={paper(0)} />
    </View>
  );
}

/** How far the outline goes around the letters, in squares. */
const RIM = 0.075;

/** A thin outline around every letter, in a darker shade of its own colour. It comes when the letters are in their places. */
function Rim({ u, intro }: { u: number; intro: boolean }) {
  const t = useTheme();
  const still = useCalm() || !intro;
  const come = useAnimatedStyle(() => ({ opacity: still ? 1 : stage(clock.value, AT.end - 520, 220) }));
  const lines = WORD.parts.flatMap(({ look, x, y = 0, paper }) => {
    const paths = typeof look === 'string' ? [look] : typeof look[0] === 'string' ? (look as Halves) : [outline(look as Cell[], 1, 0.045, 0.27, 0.13)];
    return paths.map((d, i) => ({ d, x, y, color: inkOf(t.paper[typeof paper === 'number' ? paper : paper[i as 0 | 1]]!) }));
  });
  const pad = RIM + 0.05;
  const w = WORD.wide + 2 * pad;
  const h = LOGO_H + 2 * pad + 0.1;
  return (
    <Animated.View style={[{ position: 'absolute', left: -pad * u, top: -pad * u }, come]} pointerEvents="none">
      <Svg width={w * u} height={h * u} viewBox={`${-pad} ${-pad} ${w} ${h}`}>
        {/* Also around the cut edge below each letter. */}
        {[0.075, 0].map((down) => lines.map(({ d, x, y, color }, i) => <Path key={`${down} ${i}`} d={d} transform={`translate(${x} ${y + down})`} fill={color} stroke={color} strokeWidth={RIM * 2} strokeLinejoin="round" />))}
      </Svg>
    </Animated.View>
  );
}

/** The name of the game. */
export function Logo({ u, intro = false }: { u: number; intro?: boolean }) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const { game } = useStrings();
  const still = useCalm() || !intro;
  // What brings the name stays above it for a moment, see Joining.tsx.
  const here = useAnimatedStyle(() => ({ opacity: still ? 1 : stage(clock.value, WORD.at, 90) }));
  return (
    <View
      ref={box}
      collapsable={false}
      onLayout={intro ? () => box.current?.measureInWindow((x, y, w) => w > 0 && nameIsAt({ x, y, u })) : undefined}
      style={{ width: WORD.wide * u, height: LOGO_H * u }}
      accessible
      accessibilityRole="header"
      accessibilityLabel={game}
    >
      <Rim u={u} intro={intro} />
      <Animated.View style={[StyleSheet.absoluteFill, here]}>
        {WORD.parts.map((p) => (
          <Letter key={p.x} p={p} u={u} />
        ))}
      </Animated.View>
    </View>
  );
}
