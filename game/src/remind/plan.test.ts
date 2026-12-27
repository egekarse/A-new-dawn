import { expect, it } from 'vitest';
import { DAYS, mayAsk, plan, type State } from './plan';

const H = 3_600_000;
const day = (h: number, m = 0) => new Date(2027, 0, 15, h, m).getTime();
const S: State = { now: day(8), remind: true, offers: true, streak: 0, playedToday: false, reward: null, fullAt: null, level: 20, best: 300, missing: 12, offerEnd: null };
/** Always the same luck. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

it('sends two a day at most, at other times each day and never at night', () => {
  for (let seed = 1; seed < 60; seed++)
    for (const h of [0.5, 7, 9, 12, 16, 18, 23]) {
      const now = day(Math.floor(h), (h % 1) * 60);
      const list = plan({ ...S, now }, dice(seed));
      const days = new Map<string, number>();
      for (const n of list) {
        const d = new Date(n.at);
        const hour = d.getHours() + d.getMinutes() / 60;
        expect(hour >= 10 && hour <= 21.5).toBe(true);
        expect(n.at).toBeGreaterThan(now + 2 * H - 1);
        days.set(d.toDateString(), (days.get(d.toDateString()) ?? 0) + 1);
      }
      expect(Math.max(...days.values())).toBe(2);
      list.forEach((n, i) => i && expect(n.key).not.toBe(list[i - 1]!.key));
    }
  expect(plan(S, dice(5)).length).toBeLessThanOrEqual(DAYS * 2);
  expect(new Set(plan(S, dice(5)).map((n) => new Date(n.at).getMinutes())).size).toBeGreaterThan(8);
});
it('talks about days in a row only on the day they are at stake', () => {
  const on = (playedToday: boolean) => plan({ ...S, streak: 4, playedToday }, dice(3)).filter((n) => n.key === 'streak').map((n) => new Date(n.at).getDate());
  expect(on(false)).toEqual([15]);
  expect(on(true)).toEqual([16]);
});
it('has the reward of the day in place of another reminder, and says it once when a row has ended', () => {
  const told = (reward: State['reward'], more: Partial<State> = {}) => {
    const list = plan({ ...S, reward, ...more }, dice(4));
    const perDay = new Map<number, number>();
    for (const n of list) perDay.set(new Date(n.at).getDate(), (perDay.get(new Date(n.at).getDate()) ?? 0) + 1);
    expect(Math.max(...perDay.values())).toBe(2);
    return list.filter((n) => n.reward).map((n) => [new Date(n.at).getDate(), n.key, n.reward]);
  };
  const later = (from: number) => [0, 3, 6, 9, 12].map((d) => [from + d, 'reward', 1]).filter(([d]) => (d as number) < 15 + DAYS);
  // Today's is taken, tomorrow brings the second one.
  expect(told({ day: 1, n: 2 })).toEqual([[16, 'reward', 2], [17, 'again', 1], ...later(20)]);
  expect(told({ day: 1, n: 4 })[0]).toEqual([16, 'chest', 4]);
  expect(told({ day: 1, n: 7 })[0]).toEqual([16, 'bigChest', 7]);
  expect(told({ day: 1, n: 1 })).toEqual([[16, 'reward', 1], ...later(17)]);
  // Still open in the afternoon: this evening, unless the days in a row of the daily puzzle need that place.
  expect(told({ day: 0, n: 3 }, { now: day(13) })[0]).toEqual([15, 'reward', 3]);
  expect(told({ day: 0, n: 3 }, { now: day(13), streak: 5 })[0]).toEqual([16, 'again', 1]);
  expect(told(null)).toEqual([]);
});
it('says that lives are back only once they are', () => {
  const [n, ...more] = plan({ ...S, fullAt: day(23) }, dice(3)).filter((q) => q.key === 'lives');
  expect(n!.at).toBeGreaterThan(day(23));
  expect(more).toEqual([]);
});
it('tells of an offer once, while it is open, in daytime', () => {
  const offer = (now: number, offerEnd: number | null, offers = true) => plan({ ...S, remind: false, offers, now, offerEnd }).map((n) => n.at);
  // Ends at four in the afternoon: three hours before. Ends at eight in the morning: the evening before.
  expect(offer(day(16), day(16) + 24 * H)).toEqual([day(13) + 24 * H]);
  expect(offer(day(8), day(8) + 24 * H)).toEqual([day(20)]);
  for (let h = 0; h < 24; h++) {
    const [at] = offer(day(h), day(h) + 24 * H);
    const hour = new Date(at!).getHours();
    expect(hour >= 10 && hour <= 21).toBe(true);
    expect(at).toBeLessThan(day(h) + 24 * H);
  }
  expect(offer(day(12), null)).toEqual([]);
  expect(offer(day(12), day(36), false)).toEqual([]);
  expect(offer(day(12), day(14))).toEqual([]);
});
it('asks twice and no more', () => {
  expect(mayAsk({ asks: 0, askedAt: 0 }, 7, day(8))).toBe(false);
  expect(mayAsk({ asks: 0, askedAt: 0 }, 8, day(8))).toBe(true);
  expect(mayAsk({ asks: 1, askedAt: day(8) }, 50, day(8) + 6 * 24 * H)).toBe(false);
  expect(mayAsk({ asks: 1, askedAt: day(8) }, 50, day(8) + 7 * 24 * H)).toBe(true);
  expect(mayAsk({ asks: 2, askedAt: day(8) }, 50, day(8) + 700 * 24 * H)).toBe(false);
});
