/**
 * Lives, hints and what the shop sells. No UI and no store in here.
 *
 * Failing a level takes a life at that moment, and so does giving up by starting over halfway. Undoing the failure or starting
 * again after it costs nothing more. Without a life no level can be played. Winning, leaving, Endless and Daily never cost one,
 * and the first chapter is free of all this. Lives come back with time. Hints are earned, watched for or bought.
 */
export const MAX_LIVES = 5;
export const LIFE_MS = 15 * 60_000;
/** Undos in one attempt at a level. */
export const UNDOS = 5;
/** Levels before this one know no lives, count no undos and hints, and are never followed by an ad. */
export const FREE_LEVELS = 15;
export const CHAPTER_HINTS = 3;
export const GOAL_HINTS = 1;
const REWARDS_A_DAY = 8;
/** An ad between levels needs this many levels and this much time since the last one. */
const AD_LEVELS = 3;
const AD_MS = 4 * 60_000;
const ADS_A_DAY = 8;
const HOUR = 3_600_000;

export type Wallet = {
  /** Bought lives can go above MAX_LIVES. Only the ones below it come back by themselves. */
  lives: number;
  /** When the life that is on its way began to grow. */
  since: number;
  /** Lives cost nothing until then. */
  freeUntil: number;
  /** Bought for good. */
  unlimited: boolean;
  noAds: boolean;
  starter: boolean;
  hints: number;
  /** Purchases already handed out, so that none counts twice. */
  receipts: string[];
  day: string;
  rewards: number;
  ads: number;
  lastAd: number;
  sinceAd: number;
};
export const NEW_WALLET: Wallet = { lives: MAX_LIVES, since: 0, freeUntil: 0, unlimited: false, noAds: false, starter: false, hints: 5, receipts: [], day: '', rewards: 0, ads: 0, lastAd: 0, sinceAd: 0 };

export type ProductId = 'unlimited' | 'no_ads' | 'starter' | 'big_pack' | 'lives_5' | 'hints_10';
export type Product = {
  id: ProductId;
  /** Consumables can be bought again and again. */
  once: boolean;
  lives?: number;
  hints?: number;
  /** Hours without losing lives. */
  hours?: number;
  /** Prices to enter in the stores. The app shows what the store says; these only fill the test shop. */
  usd: string;
  try: string;
};
export const PRODUCTS: readonly Product[] = [
  { id: 'unlimited', once: true, hints: 20, usd: '$7.99', try: '₺249,99' },
  { id: 'no_ads', once: true, usd: '$3.99', try: '₺99,99' },
  // Offered a single time, but sold as a consumable, because it holds lives and hints.
  { id: 'starter', once: false, lives: 10, hints: 10, hours: 24, usd: '$1.99', try: '₺49,99' },
  { id: 'big_pack', once: false, lives: 25, hints: 25, hours: 24, usd: '$4.99', try: '₺129,99' },
  { id: 'lives_5', once: false, lives: 5, usd: '$0.99', try: '₺29,99' },
  { id: 'hints_10', once: false, hints: 10, usd: '$1.99', try: '₺49,99' },
];
export const productOf = (id: string) => PRODUCTS.find((p) => p.id === id);
/** What still makes sense to buy. */
export const onOffer = (w: Wallet) => PRODUCTS.filter((p) => !(p.id === 'starter' && w.starter) && !(p.id === 'no_ads' && w.unlimited) && !(p.id === 'lives_5' && w.unlimited));

export const isFree = (w: Wallet, now: number) => w.unlimited || now < w.freeUntil;
/** The wallet with every life that has grown back by now. */
export function grown(w: Wallet, now: number): Wallet {
  if (w.lives >= MAX_LIVES) return w;
  // A clock that was set back starts the wait again instead of making it endless.
  if (now < w.since) return { ...w, since: now };
  const n = Math.floor((now - w.since) / LIFE_MS);
  return n ? { ...w, lives: Math.min(MAX_LIVES, w.lives + n), since: w.since + n * LIFE_MS } : w;
}
/** Milliseconds to the next life, or null when none is on its way. */
export function nextLife(w: Wallet, now: number): number | null {
  const g = grown(w, now);
  return g.lives >= MAX_LIVES ? null : g.since + LIFE_MS - now;
}
export const canSpend = (w: Wallet, now: number) => isFree(w, now) || grown(w, now).lives > 0;
export function spendLife(w: Wallet, now: number): Wallet {
  if (isFree(w, now)) return w;
  const g = grown(w, now);
  return { ...g, lives: Math.max(0, g.lives - 1), since: g.lives >= MAX_LIVES ? now : g.since };
}
export function addLives(w: Wallet, n: number, now: number): Wallet {
  const g = grown(w, now);
  return { ...g, lives: g.lives + n };
}

export function grant(w: Wallet, id: string, receipt: string, now: number): Wallet {
  const p = productOf(id);
  if (!p || w.receipts.includes(receipt)) return w;
  // A purchase for good can come back with a new receipt after a restore. It must not hand out its hints again.
  const had = (p.id === 'unlimited' && w.unlimited) || (p.id === 'no_ads' && w.noAds);
  const g = addLives(w, p.lives ?? 0, now);
  return {
    ...g,
    hints: g.hints + (had ? 0 : (p.hints ?? 0)),
    freeUntil: p.hours ? Math.max(now, g.freeUntil) + p.hours * HOUR : g.freeUntil,
    unlimited: g.unlimited || p.id === 'unlimited',
    noAds: g.noAds || p.id === 'no_ads' || p.id === 'unlimited',
    starter: g.starter || p.id === 'starter',
    receipts: [...g.receipts, receipt].slice(-200),
  };
}

const today = (w: Wallet, day: string): Wallet => (w.day === day ? w : { ...w, day, rewards: 0, ads: 0 });
export const canWatch = (w: Wallet, day: string) => today(w, day).rewards < REWARDS_A_DAY;
export function watched(w: Wallet, day: string, now: number): Wallet {
  const d = today(w, day);
  // Someone who has just watched an ad by choice is left alone for a while.
  return { ...d, rewards: d.rewards + 1, lastAd: now, sinceAd: 0 };
}
/** Counts a finished level, or a long game as AD_LEVELS at once. */
export const finished = (w: Wallet, levels = 1): Wallet => ({ ...w, sinceAd: w.sinceAd + levels });
export const LONG_GAME = AD_LEVELS;
export const adDue = (w: Wallet, day: string, now: number) => !w.noAds && w.sinceAd >= AD_LEVELS && Math.abs(now - w.lastAd) >= AD_MS && today(w, day).ads < ADS_A_DAY;
export function adShown(w: Wallet, day: string, now: number): Wallet {
  const d = today(w, day);
  return { ...d, ads: d.ads + 1, lastAd: now, sinceAd: 0 };
}
