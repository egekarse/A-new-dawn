import { expect, it } from 'vitest';
import { adDue, addLives, adShown, canSpend, canWatch, finished, grant, grown, LIFE_MS, MAX_LIVES, NEW_WALLET, nextLife, onOffer, spendLife, watched } from './rules';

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
  expect([a.lives, a.hints]).toEqual([30, 30]);
  expect(spendLife(a, T0 + 1).lives).toBe(30);
  expect(spendLife(a, T0 + 25 * 3_600_000).lives).toBe(29);
  expect(grant(a, 'big_pack', 'r1', T0)).toBe(a);
  expect(grant(a, 'big_pack', 'r2', T0).lives).toBe(55);
  expect(grant(a, 'something else', 'r3', T0)).toBe(a);
  const u = grant(NEW_WALLET, 'unlimited', 'u1', T0);
  expect(grant(u, 'unlimited', 'u2', T0).hints).toBe(u.hints);
  expect(u.noAds).toBe(true);
  expect(onOffer(u).map((p) => p.id)).toEqual(['unlimited', 'starter', 'big_pack', 'hints_10']);
});
it('spaces ads by levels, time and day, and never shows one to a buyer', () => {
  let w = finished(finished(NEW_WALLET));
  expect(adDue(w, D, T0)).toBe(false);
  w = finished(w);
  expect(adDue(w, D, T0)).toBe(true);
  expect(adDue(grant(w, 'no_ads', 'n', T0), D, T0)).toBe(false);
  w = finished(adShown(w, D, T0), 3);
  expect(adDue(w, D, T0 + 60_000)).toBe(false);
  expect(adDue(w, D, T0 + 300_000)).toBe(true);
  for (let i = 0; i < 8; i++) w = watched(w, D, T0);
  expect(canWatch(w, D)).toBe(false);
  expect(canWatch(w, '2027-01-16')).toBe(true);
});
