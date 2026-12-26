import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { SOUNDS, type SoundName } from './soundFiles';
import { getData } from './store';

/** Two players per sound, so a quick repeat does not cut the first one off. */
const pool = new Map<SoundName, { players: AudioPlayer[]; i: number }>();

export function prepareSounds() {
  // Android may build the window again. The players are still there.
  if (pool.size) return;
  // Play along with the user's music, and stay quiet when the phone is on silent.
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  for (const name of Object.keys(SOUNDS) as SoundName[])
    pool.set(name, { players: [createAudioPlayer(SOUNDS[name]), createAudioPlayer(SOUNDS[name])], i: 0 });
}

export function play(name: SoundName) {
  if (!getData().settings.sound) return;
  const p = pool.get(name);
  if (!p) return;
  const player = p.players[p.i]!;
  p.i = (p.i + 1) % p.players.length;
  player.seekTo(0).catch(() => {});
  player.play();
}
