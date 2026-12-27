import { Asset } from 'expo-asset';
import { SOUNDS, type SoundName } from './soundFiles';
import { getData } from './store';

/** Web Audio keeps the delay short and lets sounds overlap. Browsers allow it only after the first touch. */
let ctx: AudioContext | null = null;
const buffers = new Map<SoundName, AudioBuffer>();

export function prepareSounds() {
  const start = () => {
    window.removeEventListener('pointerdown', start, true);
    try {
      ctx = new AudioContext();
      for (const name of Object.keys(SOUNDS) as SoundName[])
        fetch(Asset.fromModule(SOUNDS[name]).uri)
          .then((r) => r.arrayBuffer())
          .then((b) => ctx!.decodeAudioData(b))
          .then((b) => buffers.set(name, b))
          .catch(() => {});
    } catch {
      ctx = null;
    }
  };
  window.addEventListener('pointerdown', start, true);
}

/** Everything is loaded already. */
export function ready(_: SoundName) {}

/** Nothing sounds before the first touch, so no picture has to wait. */
export function together(_: SoundName, go: (from: number) => void) {
  go(0);
  return () => {};
}

export function play(name: SoundName) {
  const buffer = buffers.get(name);
  if (!ctx || !buffer || !getData().settings.sound) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  node.connect(ctx.destination);
  node.start();
}
