/** The sounds of the game on a made-up Android phone. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { SoundName } from './soundFiles';

const phone = vi.hoisted(() => ({ on: true, players: 0, heard: [] as unknown[], mode: {} as Record<string, unknown> }));
vi.mock('./store', () => ({ gainOf: (level: number) => level, getData: () => ({ settings: { sound: phone.on, soundLevel: 1 } }) }));
vi.mock('./soundFiles', async () => {
  const { readFileSync } = await import('node:fs');
  const names = [...readFileSync(new URL('./soundFiles.ts', import.meta.url), 'utf8').matchAll(/^ {2}(\w+): require/gm)].map((m) => m[1]!);
  return { SOUNDS: Object.fromEntries(names.map((n) => [n, n])) };
});
vi.mock('expo-audio', () => ({
  setAudioModeAsync: async (m: object) => void (phone.mode = { ...m }),
  createAudioPlayer: (src: unknown = null) => {
    phone.players++;
    // A sound that has come to its end leaves the player running, so whatever is loaded next starts at once.
    let running = false;
    return {
      seekTo: async () => {},
      play: () => void ((running = true), phone.heard.push(src)),
      pause: () => void (running = false),
      replace: (next: unknown) => void ((src = next), running && phone.heard.push(src)),
    };
  },
}));

let sound: typeof import('./sound');
let all: SoundName[];

beforeEach(async () => {
  vi.resetModules();
  Object.assign(phone, { on: true, players: 0, heard: [] });
  sound = await import('./sound');
  all = Object.keys((await import('./soundFiles')).SOUNDS) as SoundName[];
  sound.prepareSounds();
});

it('plays every sound once and leaves Android enough decoders for the music and for other apps', () => {
  expect(all.length).toBeGreaterThan(30);
  for (const name of all) sound.play(name);
  expect(phone.heard).toEqual(all);
  sound.prepareSounds();
  expect(phone.players).toBeLessThanOrEqual(25);
});
it('loads a sound ahead without a word, and keeps it until its moment', () => {
  for (const name of ['win', 'new', 'open', 'close', 'back'] as const) sound.play(name);
  phone.heard = [];
  sound.ready('star');
  for (const name of ['open', 'tap', 'pair3', 'close'] as const) sound.play(name);
  sound.play('star');
  expect(phone.heard).toEqual(['open', 'tap', 'pair3', 'close', 'star']);
});
it('is quiet when the sounds are off', () => {
  phone.on = false;
  sound.ready('chest');
  for (const name of all) sound.play(name);
  expect(phone.heard).toEqual([]);
});
it('is heard on a phone that only vibrates, and beside the music of others', () => {
  expect(phone.mode).toMatchObject({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' });
});
