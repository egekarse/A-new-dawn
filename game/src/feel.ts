/** Vibration, one word per meaning. */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { play } from './sound';
import { getData } from './store';

const run = (f: () => Promise<unknown>) => {
  if (Platform.OS !== 'web' && getData().settings.haptics) f().catch(() => {});
};

export const feel = {
  tick: () => run(() => Haptics.selectionAsync()),
  drop: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  fuse: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  pair: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Two twins meet: the larger they are, the heavier it lands. */
  meet: (size: number) => {
    run(() => Haptics.impactAsync(size < 3 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Heavy));
    if (size > 3) setTimeout(feel.pair, 90);
  },
  no: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};

/** What every button answers with. */
export const pressed = () => {
  play('tap');
  feel.tick();
};
