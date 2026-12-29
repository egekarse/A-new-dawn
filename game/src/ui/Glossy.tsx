/** The mark as the app icon shows it. The start picture of the phone holds the same parts in the same places, so nothing moves when the game takes over. All of it is cut out of the icon by tools/opening-art.py. */
import { createContext, useContext, type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';

/** The sky of the icon. Also the ground of the start picture, in app.json. */
export const SKY = '#8BCDEF';
/** Pixels of a square in the pictures, and what they have around them. */
const SQ = 128;
const EDGE = 14 / 237.5;
/** How high the mark is, and its arms, in squares: it is seen a little from above. */
export const TALL = 664 / 237.5;
const ARM = 279.5 / 237.5;
/** How wide the whole picture is, in squares, with the mark in its middle. */
const SPAN = 5.625;

const PARTS = {
  left: { source: require('../../assets/opening/left.png'), w: 271 / SQ, h: 373 / SQ },
  right: { source: require('../../assets/opening/right.png'), w: 271 / SQ, h: 373 / SQ },
  whole: { source: require('../../assets/opening/whole.png'), w: 399 / SQ, h: 373 / SQ },
  shade: { source: require('../../assets/opening/shade.png'), w: SPAN, h: SPAN },
  burst: { source: require('../../assets/opening/burst.png'), w: SPAN, h: SPAN },
} as const;
type Name = keyof typeof PARTS;

/** Told each time one of the pictures is there. */
export const Loaded = createContext<(name: Name) => void>(() => {});
/** What the opening waits for. */
export const NEEDED: readonly Name[] = ['left', 'right', 'shade', 'burst'];

/** One part, u points to a square. x and y are where its outline begins. */
export function Glossy({ name, u, x = 0, y = 0 }: { name: Name; u: number; x?: number; y?: number }) {
  const told = useContext(Loaded);
  const { source, w, h } = PARTS[name];
  const edge = name === 'burst' || name === 'shade' ? 0 : EDGE;
  return <Image source={source} fadeDuration={0} onLoad={() => told(name)} onError={() => told(name)} style={{ position: 'absolute', left: (x - edge) * u, top: (y - edge) * u, width: w * u, height: h * u }} />;
}

/** The right arm of the T, that comes out from behind the left half. */
export function GlossyArm({ u }: { u: number }) {
  return (
    <View style={{ position: 'absolute', left: 1.5 * u, top: -EDGE * u, width: (1.5 + EDGE) * u, height: (ARM + EDGE) * u, overflow: 'hidden' }}>
      <Glossy name="whole" u={u} x={-1.5} y={EDGE} />
    </View>
  );
}

/** What flies around the mark, or its shadow, in the middle of what it lies in. */
export function Around({ name, u }: { name: 'burst' | 'shade'; u: number }) {
  return (
    <View style={{ width: SPAN * u, height: SPAN * u }}>
      <Glossy name={name} u={u} />
    </View>
  );
}

export const Middle = ({ children }: { children: ReactNode }) => <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>{children}</View>;
