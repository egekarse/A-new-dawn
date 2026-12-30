/** Vibration, one word per meaning. */
import { NativeModule, requireOptionalNativeModule } from 'expo';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { play } from './sound';
import { getData } from './store';

const { ImpactFeedbackStyle: Impact, NotificationFeedbackType: Note } = Haptics;

/** From light to strong; the last one is two in a row. */
type Click = 'tick' | 'click' | 'heavy' | 'double';
declare class Motor extends NativeModule {
  /** False when the phone cannot vibrate. */
  play(kind: Click): boolean;
}
/** Android only, see modules/vibration. The iPhone has good clicks in expo-haptics. There the same name finds React Native's own module, which knows no `play`. */
const motor = Platform.OS === 'android' ? requireOptionalNativeModule<Motor>('Vibration') : null;

/** A new vibration ends the one before it. So a light one that comes right behind a stronger one is left out. */
const RANK = { tick: 0, click: 1, heavy: 2, double: 3 };
const NEAR = 60;
let last = { at: 0, rank: 0 };
const buzz = (kind: Click) => {
  const at = Date.now();
  const rank = RANK[kind];
  if (at - last.at < NEAR && rank <= last.rank) return;
  last = { at, rank };
  motor?.play(kind);
};

const run = (android: Click, apple: () => Promise<unknown>) => {
  if (Platform.OS === 'web' || !getData().settings.haptics) return;
  if (motor) buzz(android);
  else apple().catch(() => {});
};

export const feel = {
  /** Something small moved: a piece was picked up or turned. */
  tick: () => run('click', () => Haptics.selectionAsync()),
  /** A button. */
  key: () => run('tick', () => Haptics.selectionAsync()),
  drop: () => run('click', () => Haptics.impactAsync(Impact.Light)),
  fuse: () => run('heavy', () => Haptics.impactAsync(Impact.Medium)),
  pair: () => run('double', () => Haptics.notificationAsync(Note.Success)),
  /** Two twins meet: the larger they are, the heavier it lands. */
  meet: (size: number) => {
    run('heavy', () => Haptics.impactAsync(size < 3 ? Impact.Medium : Impact.Heavy));
    if (size > 3) setTimeout(feel.pair, 90);
  },
  no: () => run('double', () => Haptics.notificationAsync(Note.Warning)),
};

/** What every button answers with. */
export const pressed = () => {
  play('tap');
  feel.key();
};

/** Not here, or not yet. */
export const refused = () => {
  play('no');
  feel.no();
};
