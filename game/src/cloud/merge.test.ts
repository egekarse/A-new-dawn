import { expect, it } from 'vitest';
import { grant, NEW_WALLET, spendLife } from '../shop/rules';
import { merge, noted, parse, saveOf, type Link, type Save } from './merge';

const T0 = 1_800_000_000_000;
const none = { solved: [] as number[], stars: [] as number[], album: {}, best: 0, results: [], seen: [] as string[], wallet: { ...NEW_WALLET, born: T0 } };
const phone = (dev: string, d = none) => ({ d, link: { dev, epoch: 0, parts: {} } as Link });
type Phone = ReturnType<typeof phone>;
/** Reads the cloud, joins, and writes it back. */
function sync(p: Phone, cloud: { save: Save | null }) {
  p.link = noted(p.link, p.d.wallet);
  if (cloud.save) {
    const m = merge(p.d, p.link, parse(JSON.stringify(cloud.save))!, T0);
    p.d = m.data as typeof none;
    p.link = m.link;
  }
  cloud.save = saveOf(p.d, p.link);
}

it('brings everything to a new phone', () => {
  const cloud = { save: null as Save | null };
  const a = phone('a', { ...none, solved: [0, 1, 2], album: { '3': 4 } as never, best: 300, results: [{ day: '2027-01-01', score: 90, log: [2] }] as never, wallet: grant(none.wallet, 'ultimate', 'r1', T0) });
  sync(a, cloud);
  const b = phone('b');
  sync(b, cloud);
  expect(b.d.solved).toEqual([0, 1, 2]);
  expect(b.d.wallet).toMatchObject({ lives: 20, hints: 25, noAds: true, ultimate: true, receipts: ['r1'] });
  expect(b.d.results).toHaveLength(1);
  // Reading the same thing again changes nothing.
  const was = b.d;
  sync(b, cloud);
  sync(b, cloud);
  expect(b.d).toEqual(was);
});
it('adds up what two phones did while both were offline', () => {
  const cloud = { save: null as Save | null };
  const a = phone('a');
  const b = phone('b');
  sync(a, cloud);
  sync(b, cloud);
  a.d = { ...a.d, solved: [0, 1], wallet: grant(a.d.wallet, 'lives_5', 'x', T0) };
  b.d = { ...b.d, solved: [0, 5], wallet: { ...spendLife(grant(b.d.wallet, 'hints_5', 'y', T0), T0), hints: 8 } };
  sync(a, cloud);
  sync(b, cloud);
  sync(a, cloud);
  for (const p of [a, b]) {
    expect(p.d.wallet).toMatchObject({ lives: 9, hints: 8 });
    expect([...p.d.solved].sort()).toEqual([0, 1, 5]);
  }
});
it('writes the same text on both phones once they know the same, so that neither answers the other for ever', () => {
  const cloud = { save: null as Save | null };
  const a = phone('b', { ...none, solved: [2, 0, 1], album: { '7': 1, '3': 1 } as never, seen: ['turn', 'cut'], wallet: grant(none.wallet, 'lives_5', 'x', T0) });
  const b = phone('a', { ...none, solved: [5, 0], album: { '10103': 1, '3': 2 } as never, seen: ['cut', 'stone'], wallet: grant(none.wallet, 'hints_5', 'y', T0) });
  for (const p of [a, b, a, b]) sync(p, cloud);
  const text = JSON.stringify(cloud.save);
  for (const p of [a, b, a]) {
    sync(p, cloud);
    expect(JSON.stringify(cloud.save)).toBe(text);
  }
});
it('is not held up by a phone whose clock is ahead', () => {
  const a = phone('a', { ...none, wallet: { ...spendLife(none.wallet, T0 + 9e9), lastAd: T0 + 9e9, freeUntil: T0 + 5000 } });
  a.link = noted(a.link, a.d.wallet);
  const { data } = merge(none, phone('b').link, saveOf(a.d, a.link), T0);
  expect(data.wallet).toMatchObject({ lives: 4, since: T0, lastAd: T0, freeUntil: T0 + 5000 });
});
it('reads a copy from before a number was added', () => {
  const far = JSON.parse(JSON.stringify(saveOf(none, phone('a').link)));
  delete far.wallet.lastAd;
  expect(merge(none, phone('b').link, far, T0).data.wallet.lastAd).toBe(0);
});
it('keeps deleted progress deleted, and what was paid for', () => {
  const cloud = { save: null as Save | null };
  const a = phone('a', { ...none, solved: [0, 1], wallet: grant(none.wallet, 'no_ads', 'r', T0) });
  const b = phone('b');
  sync(a, cloud);
  sync(b, cloud);
  a.d = { ...a.d, solved: [] };
  a.link = { ...a.link, epoch: 1 };
  sync(a, cloud);
  expect(a.d.solved).toEqual([]);
  sync(b, cloud);
  expect(b.d.solved).toEqual([]);
  expect(b.d.wallet.noAds).toBe(true);
});
it('joins the stars of two phones, also with a copy from before there were any', () => {
  const cloud = { save: null as Save | null };
  const a = phone('a', { ...none, solved: [0, 1, 2], stars: [0, 2] });
  sync(a, cloud);
  const { stars, ...old } = cloud.save!;
  expect(stars).toEqual([0, 2]);
  const b = phone('b', { ...none, solved: [1], stars: [1] });
  sync(b, { save: old });
  expect(b.d.stars).toEqual([1]);
  sync(b, cloud);
  expect([...b.d.stars].sort()).toEqual([0, 1, 2]);
});
it('goes on with the row of daily gifts on the other phone', () => {
  const cloud = { save: null as Save | null };
  const a = phone('a', { ...none, wallet: { ...NEW_WALLET, giftDay: '2027-01-05', giftRow: 4, giftFrom: '2027-01-02', gifts: 4 } });
  const b = phone('b', { ...none, wallet: { ...NEW_WALLET, giftDay: '2027-01-03', giftRow: 1, giftFrom: '2027-01-03', gifts: 1 } });
  for (const p of [a, b, a]) sync(p, cloud);
  for (const p of [a, b]) expect(p.d.wallet).toMatchObject({ giftDay: '2027-01-05', giftRow: 4, giftFrom: '2027-01-02', gifts: 4 });
  const { giftDay, giftRow, giftFrom, gifts, ...before } = cloud.save!.wallet;
  sync(b, { save: { ...cloud.save!, wallet: before } });
  expect(b.d.wallet).toMatchObject({ giftDay, giftRow, giftFrom, gifts });
});
it('leaves strange copies alone', () => {
  expect(parse('')).toBeNull();
  expect(parse('{"v":2}')).toBeNull();
});
