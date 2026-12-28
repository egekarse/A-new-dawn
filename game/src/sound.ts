import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { SOUNDS, type SoundName } from './soundFiles';
import { gainOf, getData } from './store';

/** Every player keeps a decoder of the phone, and Android has about 32 of them for all apps. So only what answers a finger or a
    match has players of its own, and two where it comes in quick succession, so that a repeat does not cut the first one off. */
const OWN: Partial<Record<SoundName, number>> = { tap: 2, turn: 2, drop: 2, fuse: 2, lift: 1, snip: 1, fly: 1, no: 1, pair1: 1, pair2: 1, pair3: 1, pair4: 1, pair5: 1, pair6: 1, pair7: 1, pair8: 1 };
/** All other sounds take turns on these. */
const SHARED = 5;

const own = new Map<SoundName, { players: AudioPlayer[]; i: number }>();
const shared: { player: AudioPlayer; name: SoundName | null; last: number }[] = [];
let turn = 0;
let told = false;
/** The phone knows the two rules in prepareSounds. */
export const ruled = () => told;

export function prepareSounds() {
  // Android may build the window again. The players are still there.
  if (own.size) return;
  // Play along with the user's music. The sound follows the media volume, also while the phone rings silently or only vibrates (Ege, 28 Dec 2026).
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false })
    .catch(() => {})
    .then(() => void (told = true));
  for (const [name, n] of Object.entries(OWN) as [SoundName, number][]) own.set(name, { players: Array.from({ length: n }, () => createAudioPlayer(SOUNDS[name])), i: 0 });
  for (let i = 0; i < SHARED; i++) shared.push({ player: createAudioPlayer(), name: null, last: 0 });
}

/** The shared player that holds this sound. When none does, the one that has rested longest loads it. */
function borrow(name: SoundName) {
  const s = shared.find((q) => q.name === name) ?? shared.reduce((a, b) => (b.last < a.last ? b : a));
  s.last = ++turn;
  if (s.name !== name) {
    s.name = name;
    // Without the pause Android plays the new sound at once, because it was never told to stop after the old one.
    s.player.pause();
    s.player.replace(SOUNDS[name]);
  }
  return s.player;
}

/** Loads a sound that has to come to the moment, like the one of a seal. The others may take the few hundredths of a second. */
export function ready(name: SoundName) {
  if (shared.length && !own.has(name) && getData().settings.sound) borrow(name);
}

export function play(name: SoundName) {
  if (!shared.length || !getData().settings.sound) return;
  const p = own.get(name);
  const player = p ? p.players[p.i]! : borrow(name);
  if (p) p.i = (p.i + 1) % p.players.length;
  player.volume = gainOf(getData().settings.soundLevel);
  player.seekTo(0).catch(() => {});
  player.play();
}
