/**
 * Lives, hints and what the shop sells. No UI and no store in here.
 *
 * Failing a level takes a life at that moment, and so does giving up by starting over halfway. Undoing the failure or starting
 * again after it costs nothing more. Without a life no level can be played. Winning, leaving, Endless and Daily never cost one,
 * and the first chapter is free of all this. Lives come back with time. Hints are earned, watched for or bought.
 */
import { dateOf, shift } from '../days';

export const MAX_LIVES = 5;
export const LIFE_MS = 15 * 60_000;
/** Undos in one attempt at a level. */
export const UNDOS = 5;
/** Levels before this one know no lives, count no undos and hints, and are never followed by an ad. */
export const FREE_LEVELS = 15;
export const CHAPTER_HINTS = 3;
export const GOAL_HINTS = 1;
/** `minutes` without losing lives. */
export type Gift = { lives: number; hints: number; minutes?: number };
export type ChestSize = 'small' | 'big';
/** What each day in a row brings when its daily game is finished on time. After the seventh day it starts over. Two of them come out of a chest. */
export const GIFTS: readonly (Gift & { chest?: ChestSize })[] = [
  { lives: 0, hints: 1 },
  { lives: 1, hints: 0 },
  { lives: 1, hints: 1, minutes: 15, chest: 'small' },
  { lives: 0, hints: 2 },
  { lives: 0, hints: 0, minutes: 15 },
  { lives: 2, hints: 0 },
  { lives: 2, hints: 2, minutes: 30, chest: 'big' },
];
/** The gift for the day that made it `streak` days in a row. */
export const giftOf = (streak: number) => GIFTS[(Math.max(1, streak) - 1) % GIFTS.length]!;
/** How many of the seven are already had. A full row stays full until the next day is played. */
export const giftsHad = (streak: number, playedToday: boolean) => (playedToday && streak ? ((streak - 1) % GIFTS.length) + 1 : streak % GIFTS.length);

/** How many days from day `n` of the seven to the next chest. 0: it is that day. */
export const toChest = (list: readonly { chest?: ChestSize }[], n: number) => Array.from({ length: list.length }, (_, i) => i).find((i) => list[(n - 1 + i) % list.length]!.chest)!;

/**
 * The rewards for opening the game, whatever is played. `chest`: it comes out of one. `luck`: one of these minutes, by chance.
 * After the seventh day, or after a day was missed, they start over. An ad by choice doubles the reward of the day, so the best
 * day is an hour of unlimited lives. The Ultimate pack must stay well above that.
 */
export type Reward = Gift & { chest?: ChestSize; luck?: readonly number[] };
export const REWARDS: readonly Reward[] = [
  { lives: 1, hints: 0 },
  { lives: 0, hints: 1 },
  { lives: 0, hints: 0, minutes: 30 },
  { lives: 2, hints: 0 },
  { lives: 0, hints: 2 },
  { lives: 0, hints: 0, minutes: 30 },
  { lives: 2, hints: 2, luck: [15, 30], chest: 'big' },
];
/** Someone who has only just begun is left to play first. */
const GIFT_LEVELS = 3;
/** There were no gifts for opening the game before this day, so a clock that says so is wrong. */
const GIFTS_BEGAN = '2026-12-27';
/** A gift life above the five stays this long. It is the first one to be spent. Bought and watched lives never go away. */
export const GIFT_MS = 24 * 3_600_000;
const REWARDS_A_DAY = 8;
/** Ads to watch for one life. A hint and a set of undos take one. The first ad is kept until the second one follows, on any day. */
export const LIFE_ADS = 2;
/** An ad between levels needs this many levels and this much time since the last one. */
const AD_LEVELS = 3;
const AD_MS = 4 * 60_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The Ultimate pack is only on sale for this long at a time. After that it is really gone until its next turn. */
export const OFFER_MS = DAY;
/** The first offer waits until someone has had time to like the game and knows what a life is worth. */
const OFFER_AGE = 2 * DAY;
const OFFER_LEVELS = 20;
/** Rest between the end of one offer and the next. The last one repeats. */
const OFFER_RESTS = [2 * DAY, 3 * DAY, 5 * DAY];
/** Away for at least this long makes the next start a new visit. Closing and opening again does not. */
export const AWAY_MS = 4 * HOUR;

export type Wallet = {
  /** Bought lives can go above MAX_LIVES. Only the ones below it come back by themselves. */
  lives: number;
  /** When the life that is on its way began to grow. */
  since: number;
  /** Lives cost nothing until then. */
  freeUntil: number;
  /** Bought for good. */
  ultimate: boolean;
  noAds: boolean;
  starter: boolean;
  hints: number;
  /** Purchases already handed out, so that none counts twice. */
  receipts: string[];
  day: string;
  rewards: number;
  /** How many of the lives above five were gifts, and until when they stay. */
  extra: number;
  extraUntil: number;
  /** The last day that brought its gift, and how many days in a row that made. */
  giftDay: string;
  giftRow: number;
  /** The first day that brought one, and how many there were in all. */
  giftFrom: string;
  gifts: number;
  /** Ads already watched towards the next life. */
  lifeAds: number;
  lastAd: number;
  sinceAd: number;
  /** First start of the game, and the last time it was in front. */
  born: number;
  seen: number;
  /** Offers so far, and when the last one began. */
  offers: number;
  offerAt: number;
};
export const NEW_WALLET: Wallet = { lives: MAX_LIVES, since: 0, freeUntil: 0, ultimate: false, noAds: false, starter: false, hints: 5, receipts: [], day: '', rewards: 0, extra: 0, extraUntil: 0, giftDay: '', giftRow: 0, giftFrom: '', gifts: 0, lifeAds: 0, lastAd: 0, sinceAd: 0, born: 0, seen: 0, offers: 0, offerAt: 0 };

export type ProductId = 'ultimate' | 'starter' | 'big_pack' | 'small_pack' | 'no_ads' | 'lives_5' | 'hints_5';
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
/** In the order of the shop. */
export const PRODUCTS: readonly Product[] = [
  // Ege set the packs and the prices on 26 December 2026. Ultimate is only on sale during an offer.
  { id: 'ultimate', once: true, lives: 15, hints: 20, hours: 2, usd: '$8.99', try: '₺299,99' },
  // Offered a single time, but sold as a consumable, because it holds lives and hints.
  { id: 'starter', once: false, lives: 5, hints: 5, usd: '$0.99', try: '₺49,99' },
  { id: 'small_pack', once: false, lives: 5, hints: 5, usd: '$2.49', try: '₺129,99' },
  { id: 'big_pack', once: false, lives: 10, hints: 15, usd: '$4.99', try: '₺249,99' },
  { id: 'no_ads', once: true, usd: '$3.99', try: '₺149,99' },
  { id: 'lives_5', once: false, lives: 5, usd: '$1.99', try: '₺99,99' },
  { id: 'hints_5', once: false, hints: 5, usd: '$0.99', try: '₺49,99' },
];
export const productOf = (id: string) => PRODUCTS.find((p) => p.id === id);
/** Milliseconds until the Ultimate pack goes off sale, 0 when it is not on sale. */
export const offerLeft = (w: Wallet, now: number) => (w.offers && !w.noAds && now >= w.offerAt ? Math.max(0, w.offerAt + OFFER_MS - now) : 0);
/** Whether a new visit may begin with the offer. Never for someone who has paid to be rid of ads. */
export function offerDue(w: Wallet, solved: number, now: number): boolean {
  if (w.noAds || offerLeft(w, now)) return false;
  if (!w.offers) return now - w.born >= OFFER_AGE && solved >= OFFER_LEVELS;
  return now - (w.offerAt + OFFER_MS) >= OFFER_RESTS[Math.min(w.offers, OFFER_RESTS.length) - 1]!;
}
export const startOffer = (w: Wallet, now: number): Wallet => ({ ...w, offers: w.offers + 1, offerAt: now });
/** What still makes sense to buy. */
export const onOffer = (w: Wallet, now: number) => PRODUCTS.filter((p) => !(p.id === 'ultimate' && !w.ultimate && !offerLeft(w, now)) && !(p.id === 'starter' && w.starter) && !(p.id === 'no_ads' && w.ultimate));

export const isFree = (w: Wallet, now: number) => now < w.freeUntil;
/** Gift lives go when their time is up. One that is needed to make up the five has become a life like any other. */
function settled(w: Wallet, now: number): Wallet {
  if (!w.extra) return w;
  const extra = Math.min(w.extra, Math.max(0, w.lives - MAX_LIVES));
  if (now >= w.extraUntil) return { ...w, lives: w.lives - extra, extra: 0 };
  // A clock that was set back does not make a gift last longer than its day.
  const extraUntil = Math.min(w.extraUntil, now + GIFT_MS);
  return extra === w.extra && extraUntil === w.extraUntil ? w : { ...w, extra, extraUntil };
}
/** The wallet as it is by now: lives that grew back are in, gift lives past their time are out. */
export function grown(old: Wallet, now: number): Wallet {
  const w = settled(old, now);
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
  return { ...g, lives: Math.max(0, g.lives - 1), extra: Math.max(0, g.extra - 1), since: g.lives >= MAX_LIVES ? now : g.since };
}
export function addLives(w: Wallet, n: number, now: number): Wallet {
  const g = grown(w, now);
  return { ...g, lives: g.lives + n };
}

/** Hands out the gift of a day. What does not fit under the five stays for a day. */
export function gifted(w: Wallet, gift: Gift, now: number): Wallet {
  const g = addLives(w, gift.lives, now);
  const over = Math.min(gift.lives, Math.max(0, g.lives - MAX_LIVES));
  return {
    ...g,
    hints: g.hints + gift.hints,
    ...(over && { extra: g.extra + over, extraUntil: now + GIFT_MS }),
    ...(gift.minutes && { freeUntil: Math.max(now, g.freeUntil) + gift.minutes * 60_000 }),
  };
}

const daysFrom = (a: string, b: string) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / DAY);
/**
 * Whether this day still has a gift to hand out. There are never more gifts than days since the first one, so a clock that is set
 * ahead only brings them early, and the days until then have none.
 */
export function giftDue(w: Wallet, solved: number, day: string): boolean {
  if (solved < GIFT_LEVELS || day < GIFTS_BEGAN) return false;
  if (!w.gifts) return true;
  // The day before the last one: a flight to the west, not a new day.
  if (day === w.giftDay || day === shift(w.giftDay || day, -1)) return false;
  return w.gifts <= daysFrom(w.giftFrom, day);
}
/** Which of the seven rewards this day brings, from 1. */
export const giftNow = (w: Wallet, day: string) => (w.giftDay && w.giftDay === shift(day, -1) ? (w.giftRow % REWARDS.length) + 1 : 1);
/** Takes the reward of the day. `luck` from 0 to 1 decides what a chest holds. */
export function takeGift(w: Wallet, day: string, now: number, luck: number): { wallet: Wallet; gift: Gift } {
  const n = giftNow(w, day);
  const { lives, hints, minutes, luck: some } = REWARDS[n - 1]!;
  const gift: Gift = { lives, hints, minutes: some ? some[Math.min(some.length - 1, Math.floor(luck * some.length))] : minutes };
  return { gift, wallet: { ...gifted(w, gift, now), giftDay: day, giftRow: n, giftFrom: w.giftFrom || day, gifts: w.gifts + 1 } };
}
export const twice = (g: Gift): Gift => ({ lives: g.lives * 2, hints: g.hints * 2, minutes: g.minutes && g.minutes * 2 });
/** After a clock that was far ahead has been put right, the gifts go on with the next day instead of waiting for the wrong one. */
export function giftsHealed(w: Wallet, day: string): Wallet {
  const far = w.giftDay > shift(day, 1);
  const from = w.giftFrom > day;
  return far || from ? { ...w, giftDay: far ? '' : w.giftDay, giftFrom: from ? day : w.giftFrom } : w;
}

export function grant(w: Wallet, id: string, receipt: string, now: number): Wallet {
  const p = productOf(id);
  if (!p || w.receipts.includes(receipt)) return w;
  // A purchase for good can come back with a new receipt after a restore. It must not hand out its lives and hints again.
  if ((p.id === 'ultimate' && w.ultimate) || (p.id === 'no_ads' && w.noAds)) return { ...w, receipts: [...w.receipts, receipt].slice(-200) };
  const g = addLives(w, p.lives ?? 0, now);
  return {
    ...g,
    hints: g.hints + (p.hints ?? 0),
    freeUntil: p.hours ? Math.max(now, g.freeUntil) + p.hours * HOUR : g.freeUntil,
    ultimate: g.ultimate || p.id === 'ultimate',
    noAds: g.noAds || p.id === 'no_ads' || p.id === 'ultimate',
    starter: g.starter || p.id === 'starter',
    receipts: [...g.receipts, receipt].slice(-200),
  };
}

/**
 * A purchase for good that was handed out before, on another phone or here before the game was installed again. What lasts comes
 * back. Its lives, hints and hours do not, or every new install would bring them again.
 */
export function regain(w: Wallet, id: string, receipt: string): Wallet {
  const p = productOf(id);
  if (!p?.once || w.receipts.includes(receipt)) return w;
  return { ...w, ultimate: w.ultimate || p.id === 'ultimate', noAds: w.noAds || p.id === 'no_ads' || p.id === 'ultimate', receipts: [...w.receipts, receipt].slice(-200) };
}

const today = (w: Wallet, day: string): Wallet => (w.day === day ? w : { ...w, day, rewards: 0 });
export const canWatch = (w: Wallet, day: string) => today(w, day).rewards < REWARDS_A_DAY;
/** One more ad towards a life. The last one brings it, also on top of the five that grow back by themselves. */
export const lifeAd = (w: Wallet, now: number): Wallet => (w.lifeAds + 1 < LIFE_ADS ? { ...w, lifeAds: w.lifeAds + 1 } : { ...addLives(w, 1, now), lifeAds: 0 });
export function watched(w: Wallet, day: string, now: number): Wallet {
  const d = today(w, day);
  // Someone who has just watched an ad by choice is left alone for a while.
  return { ...d, rewards: d.rewards + 1, lastAd: now, sinceAd: 0 };
}
/** Counts a finished level, or a long game as AD_LEVELS at once. */
export const finished = (w: Wallet, levels = 1): Wallet => ({ ...w, sinceAd: w.sinceAd + levels });
export const LONG_GAME = AD_LEVELS;
export const adDue = (w: Wallet, now: number) => !w.noAds && w.sinceAd >= AD_LEVELS && Math.abs(now - w.lastAd) >= AD_MS;
export const adShown = (w: Wallet, now: number): Wallet => ({ ...w, lastAd: now, sinceAd: 0 });
