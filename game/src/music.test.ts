/** The music on a made-up phone, second by second. */
import { beforeEach, expect, it, vi } from 'vitest';

type Player = { loop: boolean; volume: number; playing: boolean; gone: boolean; play: () => void; pause: () => void; remove: () => void };
const phone = vi.hoisted(() => ({ others: false, silent: false, claimed: false, say: (_: { others: boolean }) => {}, players: [] as unknown[] }));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('./soundFiles', () => ({ TUNE: 1 }));
vi.mock('expo', () => ({
  requireOptionalNativeModule: () => ({
    free: () => !phone.others,
    take: () => (phone.claimed = true),
    give: () => void (phone.claimed = false),
    addListener: (_: string, f: typeof phone.say) => (phone.say = f),
  }),
}));
vi.mock('expo-audio', () => ({
  createAudioPlayer: () => {
    const p: Player = { loop: false, volume: 1, playing: false, gone: false, play: () => void (p.playing = !phone.silent), pause: () => void (p.playing = false), remove: () => void (p.gone = true) };
    phone.players.push(p);
    return p;
  },
}));

const pass = (s: number) => vi.advanceTimersByTime(s * 1000);
/** How loud the music is right now. */
const heard = () => (phone.players as Player[]).reduce((n, p) => n + (p.playing && !p.gone ? p.volume : 0), 0);
let music: typeof import('./music').music;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  Object.assign(phone, { others: false, silent: false, claimed: false, players: [] });
  ({ music } = await import('./music'));
});

it('comes in softly after a quiet second and goes round', () => {
  music.want(true);
  expect(heard()).toBe(0);
  pass(1.1);
  expect(heard()).toBeLessThan(0.1);
  pass(2);
  expect(heard()).toBe(0.45);
  expect((phone.players[0] as Player).loop).toBe(true);
  expect(phone.claimed).toBe(true);
});
it('does not play over what the player listens to, and comes in on a later screen once that has ended', () => {
  phone.others = true;
  music.want(true);
  pass(60);
  expect(phone.players).toHaveLength(0);
  expect(phone.claimed).toBe(false);
  phone.others = false;
  music.again();
  pass(3);
  expect(heard()).toBe(0.45);
});
it('does not take a short gap between two songs for silence', () => {
  phone.others = true;
  music.want(true);
  pass(1.5);
  phone.others = false;
  pass(0.8);
  phone.others = true;
  pass(60);
  expect(phone.players).toHaveLength(0);
});
it('makes way when others start and comes back when they are done, still able to hear about it', () => {
  music.want(true);
  pass(3);
  phone.others = true;
  phone.say({ others: true });
  pass(0.5);
  expect(heard()).toBe(0);
  expect(phone.claimed).toBe(true);
  phone.others = false;
  phone.say({ others: false });
  pass(3);
  expect(heard()).toBe(0.45);
});
it('is quiet at once in the background, and during an ad also when the app comes back before its end', () => {
  music.want(true);
  pass(3);
  music.away(true);
  expect(heard()).toBe(0);
  expect(phone.claimed).toBe(false);
  phone.say({ others: false });
  music.want(true);
  pass(5);
  expect(heard()).toBe(0);
  music.away(false);
  pass(3);
  expect(heard()).toBe(0.45);
  music.ad(true);
  pass(0.5);
  expect(heard()).toBe(0);
  music.away(true);
  music.away(false);
  music.again();
  pass(30);
  expect(heard()).toBe(0);
  music.ad(false);
  pass(3);
  expect(heard()).toBe(0.45);
  expect(phone.players).toHaveLength(1);
});
it('goes on with the next screen after the phone was on silent', () => {
  phone.silent = true;
  music.want(true);
  pass(3);
  expect(heard()).toBe(0);
  phone.silent = false;
  music.again();
  expect(heard()).toBe(0.45);
});
it('fades out and lets go of its player when it is switched off, also when it is on again at once', () => {
  music.want(true);
  pass(3);
  music.want(false);
  expect(heard()).toBeGreaterThan(0.3);
  pass(0.5);
  expect((phone.players[0] as Player).gone).toBe(true);
  expect(phone.claimed).toBe(false);
  music.again();
  pass(20);
  expect(phone.players).toHaveLength(1);
  music.want(true);
  pass(3);
  music.want(false);
  music.want(true);
  pass(5);
  expect(heard()).toBe(0.45);
});
