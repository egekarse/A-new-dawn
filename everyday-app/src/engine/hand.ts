import type { Measure } from './types';

/**
 * Measuring with your own body.
 *
 * A unit is a hand span, a thumb or a step. We keep three things about it: how long it is,
 * how sure we are of that, and how much one placement wanders from the next. All three get
 * better whenever a hand-made measurement is checked against a real tape.
 */
export type UnitKey = 'span' | 'thumb' | 'pace';

export type Check = { count: number; mm: number; at: number };

export type Unit = {
  mm: number;
  /** Standard error of mm, as a share of mm. */
  se: number;
  /** Spread of one placement, as a share of mm. */
  wander: number;
  /** Where the starting length came from. */
  from: 'height' | 'average' | 'tries' | 'typed';
  tries: number[];
  checks: Check[];
  /** The starting values, before any tape checks. */
  base: { mm: number; se: number; wander: number };
};

export type Hand = Record<UnitKey, Unit>;

/** Turns one standard deviation into a nine-in-ten range. */
export const Z = 1.645;

/** People read off a leftover part to about a seventh of a unit; the usual error of that is smaller. */
const PART_SD = 0.06;

/**
 * What repeats within one job but differs between jobs: a hand opens less on an upright door frame than on a
 * table, fingers overlap the last mark, people stretch harder on paper. Counting again cannot average it away.
 */
const SETTING = 0.028;
/** A hand tires, so later spans come out shorter. How much differs per person, so each span adds a little doubt. */
const TIRING = 0.003;

/** What a unit is assumed to wander before we have seen this person measure. */
const WANDER: Record<UnitKey, number> = { span: 0.035, thumb: 0.06, pace: 0.045 };

/**
 * Share of body height, and how far people vary around it. These are our own rough figures, kept
 * wide on purpose: they only give a first number until the unit is set against paper or a tape.
 */
const FROM_HEIGHT: Record<UnitKey, { share: number; se: number }> = {
  span: { share: 0.12, se: 0.08 },
  thumb: { share: 0.0122, se: 0.1 },
  pace: { share: 0.415, se: 0.08 },
};

/** Sensible limits, so a slip of the finger is caught. */
export const UNIT_LIMITS: Record<UnitKey, [number, number]> = {
  span: [120, 290],
  thumb: [12, 35],
  pace: [350, 1100],
};

function start(key: UnitKey, mm: number, se: number, from: Unit['from'], tries: number[] = [], wander = WANDER[key]): Unit {
  return { mm, se, wander, from, tries, checks: [], base: { mm, se, wander } };
}

export function handFromHeight(heightMm: number, from: 'height' | 'average' = 'height'): Hand {
  // Without a height, the height is a guess as well.
  const make = (k: UnitKey) => start(k, heightMm * FROM_HEIGHT[k].share, FROM_HEIGHT[k].se * (from === 'average' ? 1.25 : 1), from);
  return { span: make('span'), thumb: make('thumb'), pace: make('pace') };
}

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/** Build a unit from a few tries against something of known length. Each try is one unit in mm. */
export function unitFromTries(key: UnitKey, tries: number[], perTry = 1): Unit {
  const m = mean(tries);
  const prior = WANDER[key];
  // Spread of the tries, pulled towards the usual figure because three tries say little on their own.
  const ss = tries.reduce((a, t) => a + ((t - m) / m) ** 2 * perTry, 0);
  const wander = Math.sqrt((4 * prior ** 2 + ss) / (4 + tries.length - 1));
  // A try also carries the error of reading the sheet: about 2 mm on a span.
  const read = key === 'thumb' ? 0.02 : 0.01;
  const se = Math.sqrt((wander ** 2 / perTry + read ** 2) / tries.length);
  return start(key, m, se, 'tries', tries, wander);
}

/** One stretch against a ruler: it wanders like any other placement. A step comes from ten in a row. */
export function unitTyped(key: UnitKey, mm: number): Unit {
  const se = key === 'pace' ? 0.018 : Math.hypot(WANDER[key], key === 'thumb' ? 0.02 : 0.01);
  return start(key, mm, se, 'typed');
}

function wobble(u: Unit, count: number) {
  const whole = Math.floor(count + 1e-9);
  const part = count - whole > 0.01;
  return Math.sqrt(Math.max(1, whole) * u.wander ** 2 + (part ? PART_SD ** 2 : 0)) * u.mm;
}

const setting = (key: UnitKey, count: number, habit = SETTING) => Math.hypot(habit, key === 'span' ? TIRING * Math.max(0, count - 2) : 0);

/**
 * Tape checks that keep agreeing show that this person is steadier from job to job than most, and ones that
 * do not show the opposite. The usual figure counts as much as five checks.
 */
function habitOf(key: UnitKey, u: Unit): number {
  if (u.checks.length < 2) return SETTING;
  const more = sound(key, u).map((c) => (c.mm / (c.count * u.mm) - 1) ** 2 - (Math.max(1, c.count) * u.wander ** 2) / c.count ** 2);
  const sum = more.reduce((a, b) => a + b, 0);
  return Math.sqrt(Math.max(0.01 ** 2, (5 * SETTING ** 2 + Math.max(0, sum)) / (5 + more.length - 1)));
}

/** Standard deviation of a total of `count` units, split into what repeats and what does not. */
function spread(key: UnitKey, u: Unit, count: number) {
  const random = wobble(u, count);
  const bias = count * Math.hypot(u.se, setting(key, count, habitOf(key, u))) * u.mm;
  return { random, bias };
}

/**
 * Losing count by one is the commonest slip. With three counts or more, one that is about a whole unit away from
 * most of the others is left out. `apart` says that the counts disagree and nothing settles which is right.
 */
export function agreeing(all: number[]): { counts: number[]; apart: boolean } {
  if (all.length < 2) return { counts: all, apart: false };
  const near = (x: number, y: number) => Math.abs(x - y) < Math.max(0.75, 0.15 * Math.sqrt(Math.min(x, y)));
  const groups = all.map((x) => all.filter((y) => near(x, y)));
  const most = groups.reduce((a, b) => (b.length > a.length ? b : a));
  if (most.length === all.length) return { counts: all, apart: false };
  return most.length * 2 > all.length ? { counts: most, apart: false } : { counts: all, apart: true };
}

/**
 * Turn one or more counts of the same length into a measurement.
 * Counting again shrinks the random part, never the part caused by not knowing the unit well.
 */
export function measureWith(key: UnitKey, u: Unit, all: number[]): Measure {
  const { counts } = agreeing(all);
  const c = mean(counts);
  const { random, bias } = spread(key, u, c);
  const n = counts.length;
  // If the counts disagree by more than expected, believe the counts.
  const seen = n > 1 ? Math.sqrt(counts.reduce((a, x) => a + (x - c) ** 2, 0) / (n - 1)) * u.mm : 0;
  const r = Math.max(random, seen * 0.8) / Math.sqrt(n);
  // A leftover part is rounded to the same quarter every time, so counting again does not average that away.
  const same = n > 1 && c % 1 > 0.01 ? PART_SD * u.mm * Math.sqrt(1 - 1 / n) : 0;
  const mm = c * u.mm;
  return { mm, err: roundUp(Z * Math.hypot(r, bias, same)), how: key, count: c, times: n };
}

const roundUp = (x: number) => Math.max(1, Math.ceil(x));

/**
 * Learn from a tape. `count` units turned out to be `mm` long.
 * A plain precision-weighted update, so many good checks outweigh a poor start.
 */
export function learn(key: UnitKey, u: Unit, check: Check): Unit {
  return rebuild(key, { ...u, checks: [...u.checks, check].slice(-40) });
}

export function rebuild(key: UnitKey, u: Unit): Unit {
  return { ...settle(key, { ...u, checks: sound(key, u) }), checks: u.checks };
}

/** With three checks or more, one that sits far from the rest is a miscount. Leave it out. */
function sound(key: UnitKey, u: Unit): Check[] {
  if (u.checks.length < 3) return u.checks;
  const each = u.checks.map((c) => c.mm / c.count).sort((a, b) => a - b);
  const mid = each[each.length >> 1]!;
  const sd = (count: number) => Math.hypot(wobble({ ...u, mm: mid, wander: u.base.wander }, count) / count, setting(key, count) * mid);
  return u.checks.filter((c) => Math.abs(c.mm / c.count - mid) <= 3.5 * sd(c.count));
}

function settle(key: UnitKey, u: Unit): Unit {
  const { base } = u;
  let mm = base.mm;
  let se = base.se;
  let wander = base.wander;
  // Two passes: the spread depends on the length and the other way round.
  for (let pass = 0; pass < 2; pass++) {
    let w = 1 / (base.se * base.mm) ** 2;
    let sum = w * base.mm;
    for (const c of u.checks) {
      const random = wobble({ ...u, mm: base.mm, wander }, c.count);
      const sd = Math.hypot(random / c.count, setting(key, c.count) * base.mm);
      const wi = 1 / sd ** 2;
      w += wi;
      sum += wi * (c.mm / c.count);
    }
    mm = sum / w;
    se = Math.sqrt(1 / w) / mm;
    if (u.checks.length > 1) {
      const ss = u.checks.reduce((a, c) => a + Math.max(0, ((c.mm - c.count * mm) / mm) ** 2 / Math.max(1, c.count) - c.count * setting(key, c.count) ** 2), 0);
      wander = Math.sqrt((6 * base.wander ** 2 + ss) / (6 + u.checks.length - 1));
    }
  }
  // Hands and steps drift a little from day to day, so never claim to know the unit perfectly.
  const floor = key === 'pace' ? 0.02 : 0.006;
  return { ...u, mm, se: Math.max(se, floor), wander };
}

/** Could a person's span, thumb or step be this long at all? If not, there is nothing to learn from it. */
export function possible(key: UnitKey, check: Check): boolean {
  const [lo, hi] = UNIT_LIMITS[key];
  return check.mm / check.count >= lo && check.mm / check.count <= hi;
}

/** Is a check so far off that it was more likely a slip than a hand that changed? */
export function looksWrong(key: UnitKey, u: Unit, check: Check): boolean {
  const { random, bias } = spread(key, u, check.count);
  return Math.abs(check.mm - check.count * u.mm) > 3 * Math.hypot(random, bias);
}

/** One fixed-size thing used as a unit: a sheet of paper or a bank card. */
export function measureWithFixed(how: 'paper' | 'card', unitMm: number, all: number[]): Measure {
  const { counts } = agreeing(all);
  const c = mean(counts);
  const whole = Math.floor(c + 1e-9);
  const part = c - whole > 0.01;
  // Each time the sheet is moved the mark is off by about 1.5 mm.
  const random = Math.sqrt(Math.max(1, whole) * 1.5 ** 2 + (part ? (0.03 * unitMm) ** 2 : 0));
  return { mm: c * unitMm, err: roundUp(Z * (random / Math.sqrt(counts.length))), how, count: c, times: counts.length };
}

export const PAPERS = { a4: { long: 297, short: 210 }, letter: { long: 279.4, short: 215.9 } } as const;
export const CARD_LONG = 85.6;
export const CARD_SHORT = 53.98;

/** The range we give a number that did not come from a hand. */
export const TYPED_ERR = { tape: 3, listed: 5, ruler: 1, guess: 0 } as const;

export const tape = (mm: number): Measure => ({ mm, err: TYPED_ERR.tape, how: 'tape' });
export const listed = (mm: number): Measure => ({ mm, err: TYPED_ERR.listed, how: 'listed' });
/** A guess by eye: people are off by a fifth or so. */
export const guess = (mm: number): Measure => ({ mm, err: Math.max(10, Math.round(mm * 0.2)), how: 'guess' });
