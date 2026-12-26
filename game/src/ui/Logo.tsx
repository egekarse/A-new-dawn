import { useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useLang, useStrings, type Lang } from '../i18n';
import { Blob, PAD } from './Blob';
import { outline } from './outline';
import { AT, clock, nameIsAt, settle, stage, TW, useLanding } from './intro';
import { useCalm } from './motion';
import { edgeOf, useTheme } from './theme';

type Cell = readonly [number, number];
type Halves = readonly [string, string];
// The letters are pieces of the game. Some are drawn as paths, in squares, because squares alone do not make them clear.
const T: Cell[] = [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]];
const I: Cell[] = [[0, 0], [0, 1]];
const TALL: Cell[] = [[0, 0], [0, 1], [0, 2]];
const L: Cell[] = [[0, 0], [0, 1], [0, 2], [1, 2]];
const P = 'M.31 .045H1.69Q1.955 .045 1.955 .31V1.69Q1.955 1.955 1.69 1.955H1.085Q.955 1.955 .955 2.085V2.69Q.955 2.955 .69 2.955H.31Q.045 2.955 .045 2.69V.31Q.045 .045 .31 .045ZM.93 .79Q.79 .79 .79 .93V1.07Q.79 1.21 .93 1.21H1.07Q1.21 1.21 1.21 1.07V.93Q1.21 .79 1.07 .79Z';
const E = 'M.045 .305Q.045 .045 .305 .045L1.715 .045Q1.955 .045 1.955 .285L1.955 .545Q1.955 .785 1.715 .785L1.055 .785Q.955 .785 .955 .885L.955 1.03Q.955 1.13 1.055 1.13L1.52 1.13Q1.72 1.13 1.72 1.33L1.72 1.67Q1.72 1.87 1.52 1.87L1.055 1.87Q.955 1.87 .955 1.97L.955 2.115Q.955 2.215 1.055 2.215L1.715 2.215Q1.955 2.215 1.955 2.455L1.955 2.715Q1.955 2.955 1.715 2.955L.305 2.955Q.045 2.955 .045 2.695Z';
/** The Z is the N on its side: the same piece, turned. */
const N = 'M.045 .285Q.045 .045 .285 .045L.83 .045Q1.03 .045 1.142 .211L2.025 1.514Q2.07 1.58 2.07 1.5L2.07 .265Q2.07 .045 2.29 .045L2.715 .045Q2.955 .045 2.955 .285L2.955 2.715Q2.955 2.955 2.715 2.955L2.17 2.955Q1.97 2.955 1.858 2.789L.975 1.486Q.93 1.42 .93 1.5L.93 2.735Q.93 2.955 .71 2.955L.285 2.955Q.045 2.955 .045 2.715Z';
const Z = 'M2.715 .045Q2.955 .045 2.955 .285L2.955 .83Q2.955 1.03 2.789 1.142L1.486 2.025Q1.42 2.07 1.5 2.07L2.735 2.07Q2.955 2.07 2.955 2.29L2.955 2.715Q2.955 2.955 2.715 2.955L.285 2.955Q.045 2.955 .045 2.715L.045 2.17Q.045 1.97 .211 1.858L1.514 .975Q1.58 .93 1.5 .93L.265 .93Q.045 .93 .045 .71L.045 .285Q.045 .045 .285 .045Z';
/** The A and the W are two halves each, exactly alike in a mirror, like the T of the app icon. */
const A: Halves = [
  'M.873 .293Q.95 .045 1.21 .045L1.355 .045Q1.555 .045 1.555 .245L1.555 1.86Q1.555 2 1.415 2L1.392 2Q1.292 2 1.262 2.095L1.054 2.764Q.995 2.955 .795 2.955L.305 2.955Q.045 2.955 .122 2.707Z',
  'M3.078 2.707Q3.155 2.955 2.895 2.955L2.405 2.955Q2.205 2.955 2.146 2.764L1.938 2.095Q1.908 2 1.808 2L1.785 2Q1.645 2 1.645 1.86L1.645 .245Q1.645 .045 1.845 .045L1.99 .045Q2.25 .045 2.327 .293Z',
];
const W: Halves = [
  'M.045 .285Q.045 .045 .285 .045L.68 .045Q.92 .045 .92 .285L.92 1.92Q.92 2.05 1.05 2.05L1.165 2.05Q1.295 2.05 1.295 1.92L1.295 1.16Q1.295 1 1.455 1L1.615 1Q1.755 1 1.755 1.14L1.755 2.755Q1.755 2.955 1.555 2.955L.345 2.955Q.045 2.955 .045 2.655Z',
  'M3.555 2.655Q3.555 2.955 3.255 2.955L2.045 2.955Q1.845 2.955 1.845 2.755L1.845 1.14Q1.845 1 1.985 1L2.145 1Q2.305 1 2.305 1.16L2.305 1.92Q2.305 2.05 2.435 2.05L2.55 2.05Q2.68 2.05 2.68 1.92L2.68 .285Q2.68 .045 2.92 .045L3.315 .045Q3.555 .045 3.555 .285Z',
];

/** wide: of a path, in squares. paper: the colour, or both colours of the halves. at: when it comes, in ms. from: where from, in squares; without it the opening brings the letter and leaves it here at that moment. */
export type Part = { x: number; y?: number; look: Cell[] | string | Halves; wide?: number; paper: number | [number, number]; at: number; from?: { x?: number; y?: number; turn?: number }; /** Which way it makes room for the A. */ give?: -1 | 1 };
type Word = { wide: number; parts: Part[] };
const under = { y: 2.2 };
const right = { x: 2.4 };
/** Where the two Ts of TIPA TIP stand. The opening lands them there. */
export const TWINS = [0, 8.5] as const;
const NAMED = TW.end - TW.lead;
export const WORDS: Record<Lang, Word> = {
  // TIPA TIP: Turkish for "exactly alike", and a twin itself, so both TIPs look and move exactly alike. The A is wedged in last.
  tr: {
    wide: 13.5,
    parts: [
      { x: TWINS[0], look: T, paper: 1, at: AT.land, give: -1 },
      { x: 2, y: 1, look: I, paper: 0, at: AT.letters + 60, from: under, give: -1 },
      { x: 3, look: P, wide: 2, paper: 4, at: AT.letters + 120, from: right, give: -1 },
      { x: 4.74, look: A, wide: 3.2, paper: [1, 3], at: AT.a, from: { y: 3.4 } },
      { x: TWINS[1], look: T, paper: 1, at: AT.land, give: 1 },
      { x: 10.5, y: 1, look: I, paper: 0, at: AT.letters + 60, from: under, give: 1 },
      { x: 11.5, look: P, wide: 2, paper: 4, at: AT.letters + 120, from: right, give: 1 },
    ],
  },
  // TWINZLE: the whole name comes from the opening, see Twinzle.tsx.
  en: {
    wide: 17.6,
    parts: [
      { x: 0, look: T, paper: 1, at: NAMED },
      { x: 3, look: W, wide: 3.6, paper: [3, 3], at: NAMED },
      { x: 6.6, look: TALL, wide: 1, paper: 0, at: NAMED },
      { x: 7.6, look: N, wide: 3, paper: 4, at: NAMED },
      { x: 10.6, look: Z, wide: 3, paper: 3, at: NAMED },
      { x: 13.6, look: L, paper: 2, at: NAMED },
      { x: 15.6, look: E, wide: 2, paper: 1, at: NAMED },
    ],
  },
};
export const useWord = () => WORDS[useLang()];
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

/** Half of a letter. The halves come from both sides and close up, the way the halves of the icon parted at the start. */
function Half({ way, d, wide, at, u, color, still }: { way: -1 | 1; d: string; wide: number; at: number; u: number; color: string; still: boolean }) {
  const come = useAnimatedStyle(() => {
    const k = still ? 0 : 1 - settle(stage(clock.value, at, 400), 1.1);
    return { transform: [{ translateX: way * u * 0.9 * k }, { rotate: `${way * 14 * k}deg` }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, come]}>
      <Drawn d={d} wide={wide} u={u} color={color} />
    </Animated.View>
  );
}

function Letter({ p, u, intro }: { p: Part; u: number; intro: boolean }) {
  const t = useTheme();
  const still = useCalm() || !intro;
  const carried = !p.from;
  const wedge = p.look === A;
  const { look, wide = 2, give, at, from = {} } = p;
  const paper = (i: 0 | 1) => t.paper[typeof p.paper === 'number' ? p.paper : p.paper[i]]!;
  const land = useLanding(intro && !carried, at, { x: (from.x ?? 0) * u, y: (from.y ?? 0) * u, turn: from.turn });
  // The Ts of TIPA TIP give a little when they land, and all make room for the A.
  const soft = useAnimatedStyle(() => {
    if (still) return { opacity: 1, transform: [{ translateX: 0 }, { scaleX: 1 }, { scaleY: 1 }] };
    const now = clock.value;
    const hit = give && carried ? Math.sin(Math.PI * stage(now, at, 200)) : wedge ? Math.sin(Math.PI * stage(now, at + 170, 200)) : 0;
    const room = give ? Math.sin(Math.PI * stage(now, AT.a + 90, 260)) * give * 0.16 * u : 0;
    // What brings TWINZLE stays above it for a moment, see Twinzle.tsx.
    const here = !carried ? 1 : give ? (now < at ? 0 : 1) : stage(now, at, 90);
    return { opacity: here, transform: [{ translateX: room }, { scaleX: 1 + 0.05 * hit }, { scaleY: 1 - 0.09 * hit }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: (p.x - PAD) * u, top: ((p.y ?? 0) - PAD) * u }, land]}>
      <Animated.View style={[{ transformOrigin: wedge ? 'top' : 'bottom' }, soft]}>
        {typeof look === 'string' ? (
          <Drawn d={look} wide={wide} u={u} color={paper(0)} />
        ) : typeof look[0] === 'string' ? (
          <View style={{ width: (wide + 2 * PAD) * u, height: (3 + 2 * PAD) * u }}>
            <Half way={-1} d={look[0]} wide={wide} at={at} u={u} color={paper(0)} still={still || carried} />
            <Half way={1} d={look[1] as string} wide={wide} at={at} u={u} color={paper(1)} still={still || carried} />
          </View>
        ) : (
          <Blob cells={look as Cell[]} u={u} color={paper(0)} />
        )}
      </Animated.View>
    </Animated.View>
  );
}

/** How far the white rim goes around the letters, in squares. */
const RIM = 0.17;

/** One white rim around the whole name. It comes when the letters are in their places. */
function Rim({ word, u, intro }: { word: Word; u: number; intro: boolean }) {
  const still = useCalm() || !intro;
  const come = useAnimatedStyle(() => ({ opacity: still ? 1 : stage(clock.value, AT.end - 520, 220) }));
  const d = word.parts.map((p): [string, number, number] => [typeof p.look === 'string' ? p.look : typeof p.look[0] === 'string' ? p.look.join('') : outline(p.look as Cell[], 1, 0.045, 0.27, 0.13), p.x, p.y ?? 0]);
  const pad = RIM + 0.05;
  return (
    <Animated.View style={[{ position: 'absolute', left: -pad * u, top: -pad * u }, come]} pointerEvents="none">
      <Svg width={(word.wide + 2 * pad) * u} height={(LOGO_H + 2 * pad + 0.1) * u} viewBox={`${-pad} ${-pad} ${word.wide + 2 * pad} ${LOGO_H + 2 * pad + 0.1}`}>
        {[0.09, 0].map((down) =>
          d.map(([path, x, y]) => <Path key={`${down} ${x}`} d={path} transform={`translate(${x} ${y + down})`} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={RIM * 2} strokeLinejoin="round" />),
        )}
      </Svg>
    </Animated.View>
  );
}

/** The name of the game: TIPA TIP in Turkish, TWINZLE in every other language. */
export function Logo({ u, intro = false }: { u: number; intro?: boolean }) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const word = useWord();
  const { game } = useStrings();
  return (
    <View
      ref={box}
      collapsable={false}
      onLayout={intro ? () => box.current?.measureInWindow((x, y, w) => w > 0 && nameIsAt({ x, y, u })) : undefined}
      style={{ width: word.wide * u, height: LOGO_H * u }}
      accessible
      accessibilityRole="header"
      accessibilityLabel={game}
    >
      <Rim word={word} u={u} intro={intro} />
      {word.parts.map((p) => (
        <Letter key={p.x} p={p} u={u} intro={intro} />
      ))}
    </View>
  );
}
