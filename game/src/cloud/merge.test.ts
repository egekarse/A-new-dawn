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
    const m = merge(p.d, p.link, parse(JSON.stringify(cloud.save))!);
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
  expect(b.d.wallet).toMatchObject({ lives: 55, hints: 55, noAds: true, ultimate: true, receipts: ['r1'] });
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
  a.d = { ...a.d, solved: [0, 1], wallet: grant(a.d.wallet, 'lives_10', 'x', T0) };
  b.d = { ...b.d, solved: [0, 5], wallet: { ...spendLife(grant(b.d.wallet, 'hints_15', 'y', T0), T0), hints: 18 } };
  sync(a, cloud);
  sync(b, cloud);
  sync(a, cloud);
  for (const p of [a, b]) {
    expect(p.d.wallet).toMatchObject({ lives: 14, hints: 18 });
    expect([...p.d.solved].sort()).toEqual([0, 1, 5]);
  }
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
it('leaves strange copies alone', () => {
  expect(parse('')).toBeNull();
  expect(parse('{"v":2}')).toBeNull();
});
