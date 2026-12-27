/** The chest of the daily reward and of the daily puzzle. It stands shut in a window, opens in a show before everything, and is back in its window, open. */
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { fill, useStrings } from '../i18n';
import type { ChestSize, Gift } from '../shop/rules';
import type { SoundName } from '../soundFiles';
import { Chest, type ChestKind, type Joy } from './Chest';
import { cheer } from './Goods';
import { useCalm } from './motion';
import { Show, timesOf, type Box, type Gem } from './Show';
import { useTheme } from './theme';

/** The small chest is another one than the big one, inside and out. */
export const KIND = { small: 'small', big: 'full' } as const satisfies Record<ChestSize, ChestKind>;
// The big chest is the week's greatest moment: it gets the show of the shop's fullest pack.
const JOY = { small: 1, big: 3 } as const satisfies Record<ChestSize, Joy>;
const SOUNDS = { small: 'pack1', big: 'pack4' } as const satisfies Record<ChestSize, SoundName>;
/** When it is back in its window. The big one has shown three things by then. */
const endOf = (chest: ChestSize) => timesOf(JOY[chest], 3).leave + 340;
/** What the small one holds may be named while it opens. */
export const SMALL_MS = timesOf(JOY.small).light + 500;
const placeOf = (v: ComponentRef<typeof View> | null) => new Promise<{ x: number; y: number; w: number } | null>((done) => (v ? v.measureInWindow((x, y, w) => done({ x, y, w })) : done(null)));

/**
 * `art` belongs into the window, `layer` after it, so that it covers the screen. `hidden`: the big one covers everything right now.
 * `stop` ends the show at once.
 */
export function useGiftChest(what: ChestSize | undefined, gift: Gift | null, size: number): { art: ReactNode; layer: ReactNode; opened: boolean; hidden: boolean; start: () => void; stop: () => void } {
  const s = useStrings();
  const t = useTheme();
  const calm = useCalm();
  const [opened, setOpened] = useState(false);
  /** wait: its place in the window is being looked up. */
  const [show, setShow] = useState<'wait' | Box | null>(null);
  const layer = useRef<ComponentRef<typeof View>>(null);
  const stage = useRef<ComponentRef<typeof View>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);
  if (!what) return { art: null, layer: null, opened, hidden: false, start: () => {}, stop: () => {} };
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    setShow(null);
  };
  const begin = async () => {
    const [o, c] = await Promise.all([placeOf(layer.current), placeOf(stage.current)]);
    if (!here.current) return;
    if (!o || !c?.w) return stop();
    setShow((q) => q && { x: c.x - o.x, y: c.y - o.y, size: c.w });
    timer.current = setTimeout(stop, endOf(what) + 20);
  };
  const start = () => {
    setOpened(true);
    if (calm) return void cheer(SOUNDS[what]);
    setShow('wait');
    // The window has its new height by then, and the layer in front of it is there.
    timer.current = setTimeout(() => void begin(), 40);
  };
  /** What the big chest shows one by one. */
  const gems: Gem[] =
    what === 'big' && gift
      ? [
          { art: 'heart', text: fill(s.plusLives, { n: gift.lives }), color: t.card[1]! },
          { art: 'hint', text: fill(s.plusHints, { n: gift.hints }), color: t.card[5]! },
          { art: 'time', text: fill(s.minShort, { n: gift.minutes ?? 0 }), color: t.card[4]! },
        ]
      : [];
  const open = opened && !show;
  return {
    opened,
    hidden: !!show && what === 'big',
    start,
    stop,
    art: (
      <View ref={stage} collapsable={false} style={{ width: size, height: size, alignSelf: 'center', opacity: show && show !== 'wait' ? 0 : 1 }}>
        <Chest kind={KIND[what]} size={size} at={0} open={open} now={open} sound={SOUNDS[what]} />
      </View>
    ),
    layer: show && (
      <View ref={layer} collapsable={false} pointerEvents={what === 'big' ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { zIndex: 55 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {show !== 'wait' && <Show kind={KIND[what]} joy={JOY[what]} box={show} gems={gems} ms={endOf(what)} sound={SOUNDS[what]} />}
        {what === 'big' && <Pressable style={StyleSheet.absoluteFill} onPress={stop} accessible={false} />}
      </View>
    ),
  };
}
