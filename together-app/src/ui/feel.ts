import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';

/** Sound and vibration. Both are extras: if either fails, the game goes on. */
const FILES = {
  tap: require('../../assets/sounds/tap.wav'),
  beat: require('../../assets/sounds/beat.wav'),
  good: require('../../assets/sounds/good.wav'),
  step: require('../../assets/sounds/step.wav'),
  snag: require('../../assets/sounds/snag.wav'),
  finish: require('../../assets/sounds/finish.wav'),
};
export type Cue = keyof typeof FILES;

let sound = true;
let haptics = true;
let ready = false;
const players = new Map<Cue, AudioPlayer>();

export function setFeel(s: boolean, h: boolean) { sound = s; haptics = h; }

export function warmUp() {
  if (ready) return;
  ready = true;
  try {
    // Play quietly alongside the person's own music, and stay silent on silent.
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    for (const cue of Object.keys(FILES) as Cue[]) players.set(cue, createAudioPlayer(FILES[cue]));
  } catch { /* no sound here */ }
}

export function feel(cue: Cue) {
  if (sound) {
    try {
      warmUp();
      const p = players.get(cue);
      if (p) { Promise.resolve(p.seekTo(0)).catch(() => {}); p.play(); }
    } catch { /* no sound here */ }
  }
  if (haptics) {
    const go = cue === 'snag' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      : cue === 'good' || cue === 'finish' ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : cue === 'step' ? Haptics.selectionAsync()
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    go.catch(() => {});
  }
}
