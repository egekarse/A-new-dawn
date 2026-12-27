/** The sounds of the game on a made-up Android phone. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { SoundName } from './soundFiles';

/** loads and lag: ms until a sound is there, and from the call until it is heard. */
const FRESH = { on: true, silent: false, loads: 0, lag: 0 };
const phone = vi.hoisted(() => ({ on: true, silent: false, loads: 0, lag: 0, players: [] as { playing: boolean }[], heard: [] as unknown[] }));
vi.mock('./store', () => ({ getData: () => ({ settings: { sound: phone.on } }) }));
vi.mock('./soundFiles', async () => {
  const { readFileSync } = await import('node:fs');
  const names = [...readFileSync(new URL('./soundFiles.ts', import.meta.url), 'utf8').matchAll(/^ {2}(\w+): require/gm)].map((m) => m[1]!);
  return { SOUNDS: Object.fromEntries(names.map((n) => [n, n])) };
});
vi.mock('expo-audio', () => ({
  setAudioModeAsync: async () => {},
  createAudioPlayer: (src: unknown = null) => {
    // A sound that has come to its end leaves the player running, so whatever is loaded next starts at once.
    let running = false;
    let there = 0;
    let begins = 0;
    const player = {
      seekTo: async () => {},
      play: () => void (phone.silent || ((running = true), (begins = Math.max(Date.now(), there) + phone.lag), phone.heard.push(src))),
      pause: () => void (running = false),
      replace: (next: unknown) => void ((src = next), (there = Date.now() + phone.loads), running && phone.heard.push(src)),
      get isLoaded() {
        return Date.now() >= there;
      },
      get playing() {
        return running && Date.now() >= there;
      },
      get currentTime() {
        return running ? Math.max(0, Date.now() - begins) / 1000 : 0;
      },
    };
    phone.players.push(player);
    return player;
  },
}));

let sound: typeof import('./sound');
let all: SoundName[];

beforeEach(async () => {
  vi.resetModules();
  Object.assign(phone, FRESH, { players: [], heard: [] });
  sound = await import('./sound');
  all = Object.keys((await import('./soundFiles')).SOUNDS) as SoundName[];
  sound.prepareSounds();
});
afterEach(() => void vi.useRealTimers());

it('plays every sound once and leaves Android enough decoders for the music and for other apps', () => {
  expect(all.length).toBeGreaterThan(30);
  for (const name of all) sound.play(name);
  expect(phone.heard).toEqual(all);
  sound.prepareSounds();
  expect(phone.players.length).toBeLessThanOrEqual(25);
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

/** The opening on a phone like this: how many ms after the call its picture begins, and at which place. */
function opening(like: Partial<typeof FRESH>) {
  vi.useFakeTimers();
  Object.assign(phone, FRESH, like);
  sound.ready('twinzle');
  const asked = Date.now();
  const picture = { after: -1, from: -1, leave: () => {} };
  picture.leave = sound.together('twinzle', (from) => Object.assign(picture, { after: Date.now() - asked, from }));
  return picture;
}
const playing = () => phone.players.filter((p) => p.playing).length;

it.each([[0, 0], [40, 90], [150, 250]])('starts a picture where its sound is by then: %i ms to load, %i ms until it is heard', (loads, lag) => {
  const picture = opening({ loads, lag });
  vi.advanceTimersByTime(1000);
  // It is seen 25 ms later, and is as far as the sound is then.
  const heard = picture.after + 25 - picture.from;
  expect(heard).toBeGreaterThanOrEqual(loads + lag);
  expect(heard).toBeLessThanOrEqual(loads + lag + 12);
  expect(phone.heard).toEqual(['twinzle']);
  expect(playing()).toBe(1);
});
it.each([['the sounds are off', { on: false }, 0], ['the phone is on silent', { silent: true }, 24], ['the sound does not load', { loads: 1e6 }, 324], ['the phone never says where the sound is', { lag: 1e6 }, 324]])('does not keep a picture waiting when %s', (_, like, most) => {
  const picture = opening(like);
  vi.advanceTimersByTime(1000);
  expect(picture.from).toBe(0);
  expect(picture.after).toBeGreaterThanOrEqual(0);
  expect(picture.after).toBeLessThanOrEqual(most);
});
it('ends the sound for whoever leaves its picture, also before it began, but never another one', () => {
  const early = opening({ loads: 100 });
  vi.advanceTimersByTime(50);
  early.leave();
  vi.advanceTimersByTime(1000);
  expect(early.after).toBe(-1);
  expect(phone.heard).toEqual([]);
  const later = opening({});
  vi.advanceTimersByTime(500);
  expect(playing()).toBe(1);
  later.leave();
  expect(playing()).toBe(0);
  for (const name of ['win', 'new', 'open', 'close', 'back'] as const) sound.play(name);
  later.leave();
  expect(playing()).toBe(5);
});
