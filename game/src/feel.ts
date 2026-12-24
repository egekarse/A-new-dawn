/** Vibration, one word per meaning. */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { getData } from './store';

const run = (f: () => Promise<unknown>) => {
  if (Platform.OS !== 'web' && getData().settings.haptics) f().catch(() => {});
};

export const feel = {
  tick: () => run(() => Haptics.selectionAsync()),
  drop: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  fuse: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  pair: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  no: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
