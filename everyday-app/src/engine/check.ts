import type { Field, Item, Measure, PartResult, Place, Status, StepResult, Turn } from './types';
import { PLACE_FIELDS } from './types';
import { cornerFit, diagBelongs, enterFit, flightFit, insideFit, squareFit, throughFit, type Fit, type V3 } from './solve';

/** Spare room under which a pass counts as tight. Fingers need some too. */
const TIGHT = 20;

const HAND = new Set<Measure['how']>(['span', 'thumb', 'pace']);
/** How much of a hand's doubt is the hand itself, and so the same for every side it measured. Our own estimate. */
const SHARED = 0.85;

/** A hand only guessed from height gives ranges wider than this share of the length. A hand set on paper does not. */
const ROUGH = 0.125;

type Plain = { w: number; d: number; h: number; diag?: number };
type PlainPlace = Partial<Record<Field, number>>;
type PartFit = Fit & { part: PartResult['part'] };

function solve(place: Place, p: PlainPlace, i: Plain, turn: Turn): PartFit[] {
  const d: V3 = [i.w, i.h, i.d];
  const v = (f: Field) => p[f] ?? 0;
  switch (place.kind) {
    case 'opening':
      return [{ part: 'through', ...throughFit(d, v('w'), v('h'), turn, i.diag) }];
    case 'lift':
    case 'boot': {
      const r = enterFit(d, v('dw'), v('dh'), [v('w'), v('h'), v('d')], turn, i.diag);
      return [{ part: 'through', ...r.through }, { part: 'inside', ...r.inside }];
    }
    case 'corner':
      return [{ part: 'turn', ...cornerFit(d, v('a'), v('b'), v('h'), turn) }];
    case 'stairs':
      return [
        { part: 'through', ...flightFit(d, v('w'), v('h'), turn) },
        // No landing measured means a straight flight with nothing to turn round.
        ...(p.l ? [{ part: 'turn' as const, ...cornerFit(d, v('w'), p.l, v('h'), turn) }] : []),
      ];
    case 'bag':
      return [{ part: 'inside', ...insideFit(d, [v('w'), v('h'), v('d')], turn) }];
    case 'spot': {
      const air = place.air ?? 0;
      const c: V3 = [v('w') - 2 * air, v('h') - air, v('d') - air];
      // Where a thing will live, it stands the way it is used, unless the place is a shelf.
      return [{ part: 'inside', ...(place.free ? insideFit(d, c, turn) : squareFit(d, c, 'upright')!) }];
    }
  }
}

const plainItem = (i: Pick<Item, 'w' | 'd' | 'h' | 'diag'>): Plain => ({
  w: i.w.mm,
  d: i.d.mm,
  h: i.h.mm,
  diag: i.diag && diagBelongs(i.diag.mm, i.d.mm, i.h.mm) ? i.diag.mm : undefined,
});

const plainPlace = (p: Place): PlainPlace =>
  Object.fromEntries(Object.entries(p.m).map(([k, m]) => [k, m!.mm])) as PlainPlace;

/** Are all the measurements this place needs there? The stair landing is optional. */
export function isComplete(p: Place): boolean {
  return PLACE_FIELDS[p.kind].every((f) => (p.kind === 'stairs' && f === 'l') || (p.m[f as Field]?.mm ?? 0) > 0);
}

/** How much room counts as comfortable here. A shelf needs less than a doorway. */
export const tightFor = (p: Place) => (p.kind === 'spot' || p.kind === 'bag' ? 5 : TIGHT);

const marginOf = (fits: PartFit[]) => Math.min(...fits.map((f) => f.margin));

export function statusOf(margin: number, low: number, high: number, tight: number): Status {
  if (high < 0) return 'no';
  if (low >= 0) return margin >= tight && low >= tight / 2 ? 'fits' : 'snug';
  return 'unsure';
}

/**
 * Check one item against one place. Every measurement's range is carried into the answer, in four passes:
 * 1. `nominal`: the numbers as measured.
 * 2. Each measurement alone at both ends of its range. Also says which one to measure again (`blur`).
 * 3. Pairs of sides moved together.
 * 4. All sides measured by hand moved together, because one hand made them all.
 * Passes 3 and 4 can only widen the range.
 */
export function checkStep(item: Item, place: Place): StepResult {
  const i0 = plainItem(item);
  const p0 = plainPlace(place);
  const nominal = solve(place, p0, i0, item.turn);
  const down = nominal.map(() => 0);
  const up = nominal.map(() => 0);
  const total = marginOf(nominal);

  // Move one measurement at a time to each end of its range and see how far the answer moves.
  // Independent errors add as squares.
  const blur: { on: 'item' | 'place'; field: string; v: number }[] = [];
  const nudge = (on: 'item' | 'place', field: string, err: number, worse: PartFit[], better: PartFit[]) => {
    nominal.forEach((n, k) => {
      down[k]! += Math.max(0, n.margin - worse[k]!.margin) ** 2;
      up[k]! += Math.max(0, better[k]!.margin - n.margin) ** 2;
    });
    if (err > 5) blur.push({ on, field, v: (marginOf(better) - marginOf(worse)) ** 2 });
  };
  for (const f of ['w', 'd', 'h', 'diag'] as const) {
    const m = item[f];
    if (!m || !m.err || i0[f] === undefined) continue;
    nudge(
      'item',
      f,
      m.err,
      solve(place, p0, { ...i0, [f]: m.mm + m.err }, item.turn),
      solve(place, p0, { ...i0, [f]: Math.max(1, m.mm - m.err) }, item.turn),
    );
  }
  for (const f of PLACE_FIELDS[place.kind] as readonly Field[]) {
    const m = place.m[f];
    if (!m || !m.err) continue;
    nudge(
      'place',
      f,
      m.err,
      solve(place, { ...p0, [f]: Math.max(1, m.mm - m.err) }, i0, item.turn),
      solve(place, { ...p0, [f]: m.mm + m.err }, i0, item.turn),
    );
  }

  // When two ways of turning it are equally good, one wrong number just switches to the other way and
  // seems harmless. So also move pairs of sides together, each by its share.
  const low1 = nominal.map((n, k) => n.margin - Math.sqrt(down[k]!));
  const high1 = nominal.map((n, k) => n.margin + Math.sqrt(up[k]!));
  const both = (fits: PartFit[]) =>
    fits.forEach((q, k) => {
      low1[k] = Math.min(low1[k]!, q.margin);
      high1[k] = Math.max(high1[k]!, q.margin);
    });
  const at = (m: Measure, sign: number) => Math.max(1, m.mm + (sign * m.err) / Math.SQRT2);
  const pairs = <K extends string>(keys: readonly K[]) => keys.flatMap((a, k) => keys.slice(k + 1).map((b) => [a, b] as const));
  for (const [a, b] of pairs(['w', 'd', 'h'] as const))
    if (item[a].err && item[b].err)
      for (const s of [1, -1]) both(solve(place, p0, { ...i0, [a]: at(item[a], s), [b]: at(item[b], s) }, item.turn));
  for (const [a, b] of pairs(PLACE_FIELDS[place.kind] as readonly Field[])) {
    const [ma, mb] = [place.m[a], place.m[b]];
    if (a.length !== b.length) continue; // a door side and an inside side never trade places
    if (ma?.err && mb?.err) for (const s of [1, -1]) both(solve(place, { ...p0, [a]: at(ma, s), [b]: at(mb, s) }, i0, item.turn));
  }

  // One hand measured several sides, so if it runs long, it runs long on all of them.
  const byHand = PLACE_FIELDS[place.kind].filter((x) => HAND.has(place.m[x as Field]?.how ?? 'tape')) as Field[];
  if (byHand.length > 1)
    for (const s of [1, -1])
      both(solve(place, { ...p0, ...Object.fromEntries(byHand.map((x) => [x, Math.max(1, place.m[x]!.mm + s * SHARED * place.m[x]!.err)])) }, i0, item.turn));

  const parts: PartResult[] = nominal.map((n, k) => ({
    part: n.part,
    margin: n.margin,
    low: low1[k]!,
    high: high1[k]!,
    pose: n.pose,
    ...(n.stand && { stand: n.stand }),
  }));
  const deciding = parts.reduce((b, p, k) => (p.margin < parts[b]!.margin ? k : b), 0);
  const low = Math.min(...parts.map((p) => p.low));
  const high = Math.min(...parts.map((p) => p.high));
  const sum = blur.reduce((a, b) => a + b.v, 0);
  const top = blur.sort((a, b) => b.v - a.v)[0];
  return {
    placeId: place.id,
    status: statusOf(total, low, high, tightFor(place)),
    margin: total,
    low,
    high,
    parts,
    deciding,
    blur: top && sum > 1 ? { on: top.on, field: top.field, share: top.v / sum } : undefined,
  };
}

/** What a "yes" leans on without anything having confirmed it, and the side to measure again. */
export type Lean = { why: 'once' | 'rough'; on: 'item' | 'place'; field: string };

/**
 * Ranges cannot cover a lost count, or a hand unlike others of its height. A "yes" that either of those would turn
 * into a "no" is still our best answer, so it stays, but the person is told what it leans on.
 */
export function leansOn(item: Item, place: Place, r: StepResult): Lean | null {
  if (r.status !== 'fits' && r.status !== 'snug') return null;
  const i0 = plainItem(item);
  const p0 = plainPlace(place);
  const fails = (p: PlainPlace, i: Plain) => marginOf(solve(place, p, i, item.turn)) < 0;
  const sides = [
    ...(PLACE_FIELDS[place.kind] as readonly Field[]).map((f) => ({ on: 'place' as const, field: f as string, m: place.m[f] })),
    ...(['w', 'd', 'h'] as const).map((f) => ({ on: 'item' as const, field: f as string, m: item[f] as Measure | undefined })),
  ];
  // A place turns out smaller than measured, or a thing larger.
  const off = (list: typeof sides, by: (m: Measure) => number) => {
    const p = { ...p0 } as Record<string, number>;
    const i = { ...i0 } as Record<string, number>;
    for (const s of list) (s.on === 'place' ? p : i)[s.field] = Math.max(1, s.m!.mm + (s.on === 'place' ? -1 : 1) * by(s.m!));
    return fails(p as PlainPlace, i as Plain);
  };
  const once = sides.find((s) => s.m?.times === 1 && s.m.count && off([s], (m) => m.mm / m.count!));
  if (once) return { why: 'once', on: once.on, field: once.field };
  const rough = sides.filter((s) => s.m && HAND.has(s.m.how) && s.m.err > ROUGH * s.m.mm);
  const all = rough.length > 0 && off(rough, (m) => 1.4 * m.err);
  return all ? { why: 'rough', on: rough[0]!.on, field: rough[0]!.field } : null;
}

/** Length that has to stay straight on both sides of a door, when it is long enough to meet a wall there. */
export function straightRun(place: Place, r: StepResult): number | null {
  const run = r.parts[0]!.pose.ext[2];
  return place.kind === 'opening' && r.status !== 'no' && run >= 1200 ? run : null;
}

const known = new WeakMap<Item, WeakMap<Place, StepResult>>();

/** checkStep, remembered. Items and places are never changed in place, so the same two give the same answer. */
export function stepFor(item: Item, place: Place): StepResult {
  let of = known.get(item);
  if (!of) known.set(item, (of = new WeakMap()));
  let r = of.get(place);
  if (!r) of.set(place, (r = checkStep(item, place)));
  return r;
}

const RANK: Record<Status, number> = { no: 0, unsure: 1, snug: 2, fits: 3 };

/** The step that decides whether an item gets in: the worst status, then the least room. */
export function bottleneck(steps: StepResult[]): StepResult | undefined {
  return steps.reduce<StepResult | undefined>(
    (b, s) => (!b || RANK[s.status] < RANK[b.status] || (s.status === b.status && s.margin < b.margin) ? s : b),
    undefined,
  );
}

const worstMargin = (i: Plain, turn: Turn, places: Place[]) =>
  Math.min(...places.map((p) => marginOf(solve(p, plainPlace(p), i, turn))));

/** The largest value of one side that still passes every place, or null when no value would do. */
export function largest(item: Item, side: 'w' | 'd' | 'h', places: Place[]): number | null {
  const i = plainItem(item);
  if (side !== 'w') delete i.diag; // the listed diagonal belongs to the old depth and height
  const ok = (mm: number) => worstMargin({ ...i, [side]: mm }, item.turn, places) >= 0;
  if (!ok(10)) return null;
  let lo = 10;
  let hi = 6000;
  if (ok(hi)) return hi;
  while (hi - lo > 1) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return Math.floor((lo + 1) / 5) * 5;
}

/** The smallest change to one side that would make a failing item pass. */
export function nearestFix(item: Item, places: Place[]): { side: 'w' | 'd' | 'h'; max: number; cut: number } | null {
  let best: { side: 'w' | 'd' | 'h'; max: number; cut: number } | null = null;
  for (const side of ['w', 'd', 'h'] as const) {
    const max = largest(item, side, places);
    if (max === null) continue;
    const cut = item[side].mm - max;
    if (cut > 0 && (!best || cut < best.cut)) best = { side, max, cut };
  }
  return best;
}

/** The item with its legs or doors off. */
export function stripped(item: Item): Item | null {
  const s = item.strip;
  if (!s || !(s.w || s.d || s.h)) return null;
  const cut = (k: 'w' | 'd' | 'h') => ({ ...item[k], mm: Math.max(1, item[k].mm - (s[k] ?? 0)) });
  return { ...item, w: cut('w'), d: cut('d'), h: cut('h'), strip: undefined };
}
