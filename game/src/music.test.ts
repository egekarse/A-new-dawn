/** The music on a made-up phone, second by second. */
import { beforeEach, expect, it, vi } from 'vitest';

type Player = { piece: string; loop: boolean; volume: number; playing: boolean; gone: boolean; end: () => void };
/** loads and lag: ms until the piece is there, and from the call until it is heard. */
const FRESH = { others: false, silent: false, claimed: false, loads: 0, lag: 0 };
const phone = vi.hoisted(() => ({ others: false, silent: false, claimed: false, loads: 0, lag: 0, say: (_: { others: boolean }) => {}, players: [] as unknown[] }));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('./soundFiles', () => ({ TUNE: 'plain', OPENING: 'with wood' }));
vi.mock('./sound', () => ({ ruled: () => true }));
vi.mock('expo', () => ({
  requireOptionalNativeModule: () => ({
    free: () => !phone.others,
    take: () => (phone.claimed = true),
    give: () => void (phone.claimed = false),
    addListener: (_: string, f: typeof phone.say) => (phone.say = f),
  }),
}));
vi.mock('expo-audio', () => ({
  createAudioPlayer: (piece: string) => {
    const there = Date.now() + phone.loads;
    let begins = 0;
    const p = {
      piece,
      loop: false,
      volume: 1,
      playing: false,
      gone: false,
      end: () => {},
      get isLoaded() {
        return Date.now() >= there;
      },
      get currentTime() {
        return p.playing ? Math.max(0, Date.now() - begins) / 1000 : 0;
      },
      play: () => void ([p.playing, begins] = [!phone.silent, Date.now() + phone.lag]),
      pause: () => void (p.playing = false),
      // In a browser the next piece starts as loud as it can.
      replace: (next: string) => void ([p.piece, p.volume] = [next, 1]),
      remove: () => void (p.gone = true),
      addListener: (_: string, f: (s: { didJustFinish: boolean }) => void) => void (p.end = () => ((p.playing = false), f({ didJustFinish: true }))),
    };
    phone.players.push(p);
    return p;
  },
}));

const pass = (s: number) => vi.advanceTimersByTime(s * 1000);
/** How loud the music is right now. */
const heard = () => (phone.players as Player[]).reduce((n, p) => n + (p.playing && !p.gone ? p.volume : 0), 0);
const only = () => {
  expect(phone.players).toHaveLength(1);
  return phone.players[0] as Player;
};
let music: typeof import('./music').music;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  Object.assign(phone, FRESH, { players: [] });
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
it('goes on with the next screen after the phone refused to play', () => {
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

/** The opening on a phone like this: how many ms after the call its picture begins, and at which place. */
function opening(like: Partial<typeof FRESH> = {}) {
  Object.assign(phone, like);
  music.ready();
  const asked = Date.now();
  const picture = { after: -1, from: -1, leave: () => {} };
  picture.leave = music.open((from) => Object.assign(picture, { after: Date.now() - asked, from }));
  return picture;
}
it.each([[0, 0], [40, 90], [150, 250]])('starts the opening where the music is by then: %i ms to load, %i ms until it is heard', (loads, lag) => {
  const picture = opening({ loads, lag });
  pass(1);
  // It is seen 25 ms later, and is as far as the music is then.
  const begun = picture.after + 25 - picture.from;
  expect(begun).toBeGreaterThanOrEqual(loads + lag);
  expect(begun).toBeLessThanOrEqual(loads + lag + 12);
  expect(only().piece).toBe('with wood');
  expect(heard()).toBe(0.9);
  expect(phone.claimed).toBe(true);
});
it('steps back after the opening, and goes round without the wood of its letters', () => {
  opening();
  pass(2.1);
  expect(heard()).toBe(0.9);
  music.want(true);
  pass(3);
  expect(heard()).toBe(0.45);
  expect(only().loop).toBe(false);
  only().end();
  expect(only()).toMatchObject({ piece: 'plain', loop: true });
  expect(heard()).toBe(0.45);
});
it('steps back at once for whoever is quicker than the opening', () => {
  const picture = opening();
  pass(0.9);
  picture.leave();
  music.want(true);
  pass(0.4);
  expect(heard()).toBe(0.45);
  pass(5);
  expect(heard()).toBe(0.45);
  expect(only().piece).toBe('with wood');
});
it('comes in as always, without the wood, when the opening ran without it', () => {
  // It loads too slowly, somebody leaves before it is there, or the player wants less motion.
  for (const come of [() => opening({ loads: 400 }), () => opening({ loads: 100 }).leave(), () => music.ready()]) {
    come();
    pass(1);
    expect(heard()).toBe(0);
    music.want(true);
    pass(3);
    expect(only()).toMatchObject({ piece: 'plain', loop: true });
    expect(heard()).toBe(0.45);
    music.want(false);
    pass(1);
    phone.players = [];
  }
});
it.each([['others play', { others: true }, 0], ['the phone is on silent', { silent: true }, 12], ['it does not load', { loads: 1e6 }, 312], ['the phone never says where it is', { lag: 1e6 }, 312]])('does not keep the opening waiting when %s', (_, like, most) => {
  const picture = opening(like);
  pass(1);
  expect(picture.from).toBe(0);
  expect(picture.after).toBeGreaterThanOrEqual(0);
  expect(picture.after).toBeLessThanOrEqual(most);
});
it('is quiet at once when the game goes out of sight during the opening, and comes back after it', () => {
  opening();
  pass(1);
  music.away(true);
  expect(heard()).toBe(0);
  pass(5);
  expect(heard()).toBe(0);
  music.away(false);
  music.want(true);
  pass(3);
  expect(heard()).toBe(0.45);
  only();
});
