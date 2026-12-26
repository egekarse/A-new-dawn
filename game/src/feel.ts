/** Vibration, one word per meaning. */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { play } from './sound';
import { getData } from './store';

const { AndroidHaptics: A, ImpactFeedbackStyle: Impact, NotificationFeedbackType: Note } = Haptics;

/**
 * Android's own effects are short clicks. What impactAsync and the others do there is a buzz of 50 ms, so they only step in
 * when a phone knows none of the effects: the newer ones came with Android 11.
 */
const run = (android: readonly Haptics.AndroidHaptics[], other: () => Promise<unknown>) => {
  if (Platform.OS === 'web' || !getData().settings.haptics) return;
  const buzz = () => other().catch(() => {});
  if (Platform.OS !== 'android') return void buzz();
  const next = (i: number): Promise<unknown> => (i < android.length ? Haptics.performAndroidHapticsAsync(android[i]!).catch(() => next(i + 1)) : buzz());
  void next(0);
};

export const feel = {
  /** Something small moved: a piece was picked up or turned. */
  tick: () => run([A.Context_Click], () => Haptics.selectionAsync()),
  /** A button. */
  key: () => run([A.Virtual_Key], () => Haptics.selectionAsync()),
  drop: () => run([A.Virtual_Key], () => Haptics.impactAsync(Impact.Light)),
  fuse: () => run([A.Keyboard_Press, A.Virtual_Key], () => Haptics.impactAsync(Impact.Medium)),
  pair: () => run([A.Confirm, A.Long_Press], () => Haptics.notificationAsync(Note.Success)),
  /** Two twins meet: the larger they are, the heavier it lands. */
  meet: (size: number) => {
    run([A.Long_Press], () => Haptics.impactAsync(size < 3 ? Impact.Medium : Impact.Heavy));
    if (size > 3) setTimeout(feel.pair, 90);
  },
  no: () => run([A.Reject, A.Long_Press], () => Haptics.notificationAsync(Note.Warning)),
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
