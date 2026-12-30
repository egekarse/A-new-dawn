/**
 * Progress in the player's own cloud, and how two phones become one. No network and no phone in here.
 *
 * Whatever only grows (solved levels, shapes, results, purchases for good) is simply joined. Lives and hints go up and down, so
 * every device writes down only what it added or took itself, and the sum counts. That way nothing that was bought gets lost,
 * whichever phone was offline.
 */
import type { Data, DailyResult } from '../store';
import { NEW_WALLET, type Wallet } from '../shop/rules';

/** What one device has added (or taken, if negative). `n` grows with every change, so the newer copy is known. */
export type Part = { n: number; lives: number; hints: number };
/** Which device this is, and what the others have written. Kept on the device. */
export type Link = { dev: string; epoch: number; parts: Record<string, Part> };
const KEPT = ['ultimate', 'noAds', 'starter'] as const;
const LATEST = ['freeUntil', 'since', 'offerAt', 'seen', 'offers', 'lastAd'] as const;
/** Missing in copies from before 27 December 2026. */
type Gifts = Pick<Wallet, 'giftDay' | 'giftRow' | 'giftFrom' | 'gifts'>;
type Kept = Pick<Wallet, (typeof KEPT)[number] | (typeof LATEST)[number] | 'born' | 'receipts'> & Partial<Gifts>;

export type Save = {
  v: 1;
  /** Goes up when the player deletes the progress. A copy with a lower number is out of date as a whole. */
  epoch: number;
  solved: number[];
  /** Missing in copies from before 26 December 2026. */
  stars?: number[];
  album: Record<string, number>;
  best: number;
  results: DailyResult[];
  lessons: string[];
  wallet: Kept;
  parts: Record<string, Part>;
};

const sum = (parts: Record<string, Part>, k: 'lives' | 'hints') => Object.values(parts).reduce((n, p) => n + p[k], 0);

/** The book of this device, brought up to date with its wallet. */
export function noted(link: Link, w: Wallet): Link {
  const { [link.dev]: mine, ...others } = link.parts;
  // Gift lives with an end stay on the phone that got them.
  const lives = w.lives - w.extra - NEW_WALLET.lives - sum(others, 'lives');
  const hints = w.hints - NEW_WALLET.hints - sum(others, 'hints');
  if (mine ? mine.lives === lives && mine.hints === hints : !lives && !hints) return link;
  return { ...link, parts: { ...others, [link.dev]: { n: (mine?.n ?? 0) + 1, lives, hints } } };
}

/** Two devices that know the same must write the same text. Otherwise each takes the other's for news and answers it, without end. */
const sorted = <T>(o: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));

type Synced = Pick<Data, 'solved' | 'stars' | 'album' | 'best' | 'results' | 'seen' | 'wallet'>;

export function saveOf(d: Synced, link: Link): Save {
  const { ultimate, noAds, starter, freeUntil, since, offerAt, offers, seen, lastAd, born, receipts, giftDay, giftRow, giftFrom, gifts } = d.wallet;
  return {
    v: 1,
    epoch: link.epoch,
    solved: [...d.solved].sort((a, b) => a - b),
    stars: [...d.stars].sort((a, b) => a - b),
    album: sorted(d.album),
    best: d.best,
    results: d.results,
    lessons: [...d.seen].sort(),
    wallet: { ultimate, noAds, starter, freeUntil, since, offerAt, offers, seen, lastAd, born, receipts: receipts.slice(-50), giftDay, giftRow, giftFrom, gifts },
    parts: sorted(link.parts),
  };
}

const better = (a: DailyResult, b: DailyResult) => (!!a.late !== !!b.late ? (a.late ? b : a) : b.score > a.score ? b : a);

/** What this device knows after it has read the cloud. `link` must be up to date (see noted). */
export function merge(d: Synced, link: Link, far: Save, now: number): { data: Synced; link: Link } {
  const parts = { ...link.parts };
  for (const [dev, p] of Object.entries(far.parts)) if (!parts[dev] || p.n > parts[dev]!.n) parts[dev] = p;
  const w = d.wallet;
  const joined = { ...w };
  // The row of gifts goes on from the last one, on whichever phone that was.
  const [day, row] = [far.wallet.giftDay ?? '', far.wallet.giftRow ?? 0];
  joined.giftDay = day > w.giftDay ? day : w.giftDay;
  joined.giftRow = day === w.giftDay ? Math.max(row, w.giftRow) : day > w.giftDay ? row : w.giftRow;
  joined.gifts = Math.max(w.gifts, far.wallet.gifts ?? 0);
  joined.giftFrom = [w.giftFrom, far.wallet.giftFrom ?? ''].filter(Boolean).sort()[0] ?? '';
  for (const k of KEPT) joined[k] = w[k] || far.wallet[k];
  // Nothing has happened in the future yet, except to a phone whose clock is ahead. Only free hours end there.
  for (const k of LATEST) joined[k] = Math.max(w[k], k === 'freeUntil' ? (far.wallet[k] ?? 0) : Math.min(far.wallet[k] ?? 0, now));
  joined.born = Math.min(w.born || Infinity, far.wallet.born || Infinity);
  if (joined.born === Infinity) joined.born = 0;
  joined.receipts = [...new Set([...far.wallet.receipts, ...w.receipts])];
  joined.lives = Math.max(0, NEW_WALLET.lives + sum(parts, 'lives')) + w.extra;
  joined.hints = Math.max(0, NEW_WALLET.hints + sum(parts, 'hints'));
  const next: Link = { ...link, parts, epoch: Math.max(link.epoch, far.epoch) };
  if (far.epoch < link.epoch) return { data: { ...d, wallet: joined }, link: next };
  // Deleted on another device after this one was last in touch: its older progress goes as well.
  const own = far.epoch > link.epoch ? { solved: [], stars: [], album: {}, best: 0, results: [], seen: [] } : d;
  const days = new Map(own.results.map((r) => [r.day, r]));
  for (const r of far.results) days.set(r.day, days.has(r.day) ? better(days.get(r.day)!, r) : r);
  const album: Record<string, number> = { ...own.album };
  for (const [k, n] of Object.entries(far.album)) album[k] = Math.max(album[k] ?? 0, n);
  // Text lessons are counted by how often they are in the list, so take the longer count of each.
  const seen = [...own.seen];
  for (const k of new Set(far.lessons)) while (seen.filter((q) => q === k).length < far.lessons.filter((q) => q === k).length) seen.push(k);
  return {
    data: {
      solved: [...new Set([...own.solved, ...far.solved])],
      stars: [...new Set([...own.stars, ...(far.stars ?? [])])],
      album,
      best: Math.max(own.best, far.best),
      results: [...days.values()].sort((a, b) => (a.day < b.day ? -1 : 1)),
      seen,
      wallet: joined,
    },
    link: next,
  };
}

/** A copy that cannot be read, or comes from a newer version of the game, is left alone. */
export function parse(raw: string): Save | null {
  try {
    const s = JSON.parse(raw) as Save;
    return s.v === 1 && Array.isArray(s.solved) && !!s.wallet && !!s.parts ? s : null;
  } catch {
    return null;
  }
}
