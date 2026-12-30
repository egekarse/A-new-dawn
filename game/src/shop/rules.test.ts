import { describe, expect, it } from 'vitest';
import { GIFT_MS, gifted, lifeAd, giftDue, giftOf, giftsHad, GIFTS, REWARDS, toChest, twice, giftsHealed, takeGift, adDue, addLives, adShown, canSpend, canWatch, finished, grant, grown, LIFE_MS, MAX_LIVES, NEW_WALLET, nextLife, offerDue, offerLeft, onOffer, productOf, regain, spendLife, startOffer, watched } from './rules';
import { shift } from '../days';
const T0 = 1_800_000_000_000;
const D = '2027-01-15';

it('loses lives and grows them back one by one', () => {
  let w = NEW_WALLET;
  for (let i = 0; i < MAX_LIVES; i++) w = spendLife(w, T0 + i * 1000);
  expect(w.lives).toBe(0);
  expect(canSpend(w, T0 + LIFE_MS - 1)).toBe(false);
  expect(nextLife(w, T0 + 5000)).toBe(LIFE_MS - 5000);
  expect(grown(w, T0 + LIFE_MS).lives).toBe(1);
  // Spending in the middle does not start the wait again.
  expect(nextLife(spendLife(w, T0 + LIFE_MS * 1.5), T0 + LIFE_MS * 1.5)).toBe(LIFE_MS / 2);
  expect(grown(w, T0 + LIFE_MS * 99).lives).toBe(MAX_LIVES);
  expect(nextLife(w, T0 + LIFE_MS * 99)).toBeNull();
});
it('does not lock anyone out when the clock is set back', () => {
  const w = spendLife(NEW_WALLET, T0);
  expect(nextLife(w, T0 - LIFE_MS * 100)).toBe(LIFE_MS);
});
it('keeps bought lives above the usual five', () => {
  const w = spendLife(addLives(NEW_WALLET, 10, T0), T0);
  expect(w.lives).toBe(14);
  expect(nextLife(w, T0)).toBeNull();
});
it('hands every purchase out once', () => {
  const a = grant(NEW_WALLET, 'big_pack', 'r1', T0);
  expect([a.lives, a.hints]).toEqual([15, 20]);
  expect(spendLife(a, T0 + 1).lives).toBe(14);
  expect(grant(a, 'big_pack', 'r1', T0)).toBe(a);
  expect(grant(a, 'big_pack', 'r2', T0).lives).toBe(25);
  expect(grant(a, 'something else', 'r3', T0)).toBe(a);
  const u = grant(grant(NEW_WALLET, 'no_ads', 'n1', T0), 'ultimate', 'u1', T0);
  expect([u.lives, u.hints, u.noAds]).toEqual([20, 25, true]);
  expect(spendLife(u, T0 + 1).lives).toBe(20);
  expect(spendLife(u, T0 + 3 * 3_600_000).lives).toBe(19);
  // Restored from the store account: nothing is handed out a second time.
  expect(grant(u, 'ultimate', 'u2', T0 + 1)).toMatchObject({ lives: 20, hints: 25, freeUntil: u.freeUntil });
  expect(onOffer(u, T0).map((p) => p.id)).toEqual(['ultimate', 'starter', 'small_pack', 'big_pack', 'lives_5', 'hints_5']);
});
it('brings back what lasts, but not lives and hints that were handed out before', () => {
  const w = regain(NEW_WALLET, 'ultimate', 'u1');
  expect(w).toEqual({ ...NEW_WALLET, ultimate: true, noAds: true, receipts: ['u1'] });
  expect(regain(NEW_WALLET, 'no_ads', 'n1')).toMatchObject({ ultimate: false, noAds: true });
  // Neither a second time nor for something that is used up.
  expect(regain(w, 'ultimate', 'u1')).toBe(w);
  expect(regain(NEW_WALLET, 'big_pack', 'b1')).toBe(NEW_WALLET);
});
it('spaces ads by levels and time, and never shows one to a buyer', () => {
  let w = finished(finished(NEW_WALLET));
  expect(adDue(w, T0)).toBe(false);
  w = finished(w);
  expect(adDue(w, T0)).toBe(true);
  expect(adDue(grant(w, 'no_ads', 'n', T0), T0)).toBe(false);
  w = finished(adShown(w, T0), 3);
  expect(adDue(w, T0 + 60_000)).toBe(false);
  expect(adDue(w, T0 + 300_000)).toBe(true);
  // There is no limit for a day.
  for (let i = 1; i <= 20; i++) {
    expect(adDue(w, T0 + i * 300_000)).toBe(true);
    w = finished(adShown(w, T0 + i * 300_000), 3);
  }
  for (let i = 0; i < 8; i++) w = watched(w, D, T0);
  expect(canWatch(w, D)).toBe(false);
  expect(canWatch(w, '2027-01-16')).toBe(true);
});
it('offers Ultimate on a schedule of its own and really takes it away again', () => {
  const H = 3_600_000;
  const born = { ...NEW_WALLET, born: T0 };
  const ids = (w: typeof born, now: number) => onOffer(w, now).map((p) => p.id);
  expect(offerDue(born, 60, T0 + 47 * H)).toBe(false);
  expect(offerDue(born, 19, T0 + 90 * H)).toBe(false);
  expect(offerDue(born, 20, T0 + 48 * H)).toBe(true);
  expect(ids(born, T0 + 48 * H)).not.toContain('ultimate');
  let at = T0 + 48 * H;
  let w = startOffer(born, at);
  expect(ids(w, at + 23 * H)).toContain('ultimate');
  expect(ids(w, at + 24 * H)).not.toContain('ultimate');
  // A clock set back does not bring it back.
  expect(offerLeft(w, at - 1)).toBe(0);
  for (const days of [2, 3, 5, 5]) {
    const next = at + (days + 1) * 24 * H;
    expect(offerDue(w, 99, next - 1)).toBe(false);
    expect(offerDue(w, 99, next)).toBe(true);
    w = startOffer(w, (at = next));
  }
  const paid = grant(w, 'no_ads', 'n', at);
  expect([offerLeft(paid, at), offerDue(paid, 99, at + 9999 * H)]).toEqual([0, false]);
});

it('knows how far the next chest is', () => {
  expect(GIFTS.map((_, i) => toChest(GIFTS, i + 1))).toEqual([2, 1, 0, 3, 2, 1, 0]);
  expect(REWARDS.map((_, i) => toChest(REWARDS, i + 1))).toEqual([6, 5, 4, 3, 2, 1, 0]);
});
it('gives something for every daily puzzle in a row, and starts over after seven', () => {
  for (let n = 1; n <= 14; n++) expect(giftOf(n).lives + giftOf(n).hints + (giftOf(n).minutes ?? 0)).toBeGreaterThan(0);
  expect(giftOf(8)).toEqual(giftOf(1));
  expect([giftsHad(0, false), giftsHad(1, true), giftsHad(7, true), giftsHad(7, false), giftsHad(8, true)]).toEqual([0, 1, 7, 0, 1]);
});
describe('the reward for opening the game', () => {
  /** Opens the game on these days, one after the other, and counts what came. */
  const visit = (days: string[], w = NEW_WALLET) => {
    const got: number[] = [];
    for (const d of days) {
      w = giftsHealed(w, d);
      if (!giftDue(w, 9, d)) continue;
      w = takeGift(w, d, T0, 0).wallet;
      got.push(w.giftRow);
    }
    return { w, got };
  };
  const D = '2027-01-01';
  const row = (n: number, from = D) => Array.from({ length: n }, (_, i) => shift(from, i));
  it('goes through the seven and starts over, once a day', () => {
    expect(visit(row(9)).got).toEqual([1, 2, 3, 4, 5, 6, 7, 1, 2]);
    expect(visit([D, D, D]).got).toEqual([1]);
    for (const g of REWARDS) expect(g.lives + g.hints + (g.minutes ?? 0)).toBeGreaterThan(0);
  });
  it('starts over after a missed day', () => expect(visit([D, shift(D, 1), shift(D, 3), shift(D, 4)]).got).toEqual([1, 2, 1, 2]));
  it('lets a beginner play first', () => expect([giftDue(NEW_WALLET, 2, D), giftDue(NEW_WALLET, 3, D)]).toEqual([false, true]));
  it('has a chest on the seventh day, with a little time that adds to what is left', () => {
    const { w } = visit(row(6));
    const day = shift(D, 6);
    const a = takeGift(w, day, T0, 0);
    const b = takeGift({ ...w, freeUntil: T0 + 60_000 }, day, T0, 0.999);
    expect(a.gift).toEqual({ lives: 2, hints: 2, minutes: 15 });
    // The six days before it are at the same moment here, and two of them brought half an hour.
    expect(a.wallet.freeUntil).toBe(T0 + 75 * 60_000);
    expect(b.wallet.freeUntil).toBe(T0 + 31 * 60_000);
    expect(takeGift(w, day, T0, 1).gift.minutes).toBe(30);
    // The best day, doubled by an ad, is half of what the pack holds.
    const most = Math.max(...REWARDS.flatMap((r) => [r.minutes ?? 0, ...(r.luck ?? [])]));
    expect(twice({ lives: 1, hints: 0, minutes: most })).toEqual({ lives: 2, hints: 0, minutes: 60 });
    expect(most * 4).toBeLessThanOrEqual(productOf('ultimate')!.hours! * 60);
  });
  it('gives no more than the days that have passed, whatever is done to the clock', () => {
    const back: string[] = [];
    for (let i = 0; i < 40; i++) back.push(shift(D, i + 1), D);
    const cheat = visit([D, ...back]);
    // Back at the true day the ones that came early have to be lived through first.
    expect(visit(row(cheat.got.length - 1), cheat.w).got).toEqual([]);
    expect(visit(['2020-01-01', '1970-01-01']).got).toEqual([]);
  });
  it('goes on the next day when a wrong clock has been put right', () => expect(visit(['2031-05-05', D, shift(D, 1), shift(D, 2)]).got).toEqual([1, 1, 2]));
  it('gives nothing twice on a flight to the west, and keeps the row', () => expect(visit([D, shift(D, 1), shift(D, 2), shift(D, 1), shift(D, 2), shift(D, 3)]).got).toEqual([1, 2, 3, 4]));
});
it('gives a life for two ads, also above the five that grow back, and keeps the first ad', () => {
  const one = lifeAd(NEW_WALLET, T0);
  expect([one.lives, one.lifeAds]).toEqual([5, 1]);
  const two = lifeAd(one, T0 + 99 * LIFE_MS);
  expect([two.lives, two.lifeAds]).toEqual([6, 0]);
  // Time alone never goes above five, and never takes away what is above.
  expect(grown(two, T0 + 999 * LIFE_MS).lives).toBe(6);
  expect(grown(spendLife(spendLife(two, T0), T0), T0 + 999 * LIFE_MS).lives).toBe(MAX_LIVES);
});
describe('a gift life above five', () => {
  const one = { lives: 1, hints: 0 };
  const six = gifted(NEW_WALLET, one, T0);
  it('goes after a day', () => {
    expect([six.lives, six.extra]).toEqual([6, 1]);
    expect(grown(six, T0 + GIFT_MS - 1).lives).toBe(6);
    expect(grown(six, T0 + GIFT_MS).lives).toBe(5);
  });
  it('is spent first, and a missing life is simply filled up', () => {
    const five = spendLife(six, T0);
    expect([five.lives, five.extra]).toEqual([5, 0]);
    expect(grown(five, T0 + GIFT_MS).lives).toBe(5);
    expect(gifted({ ...NEW_WALLET, lives: 3, since: T0 }, one, T0)).toMatchObject({ lives: 4, extra: 0 });
    expect(gifted({ ...NEW_WALLET, lives: 4, since: T0 }, { lives: 2, hints: 2 }, T0)).toMatchObject({ lives: 6, extra: 1, hints: 7 });
  });
  it('never takes a bought or watched life with it', () => {
    const more = lifeAd(lifeAd(grant(six, 'lives_5', 'r', T0), T0), T0);
    expect(more.lives).toBe(12);
    expect(grown(more, T0 + GIFT_MS).lives).toBe(11);
    expect(grown(spendLife(more, T0), T0 + GIFT_MS).lives).toBe(11);
  });
  it('does not last longer when the clock is set back', () => expect(grown(six, T0 - 9 * GIFT_MS).extraUntil).toBe(T0 - 8 * GIFT_MS));
});
