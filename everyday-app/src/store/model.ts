import type { Hand } from '../engine/hand';
import { listed, tape } from '../engine/hand';
import { LEAST_MM, MOST_MM, type LengthUnit } from '../engine/format';
import type { Field, Item, ItemKind, Measure, Note, Place } from '../engine/types';
import { PLACE_FIELDS } from '../engine/types';

export type Settings = {
  lang: 'auto' | 'en' | 'tr';
  theme: 'auto' | 'light' | 'dim' | 'dark';
  unit: LengthUnit;
  paper: 'a4' | 'letter';
  haptics: boolean;
};

export type State = {
  v: 1;
  settings: Settings;
  started: boolean;
  hand: Hand | null;
  /** Pixels per mm for each screen this app has been matched on (a foldable has two). */
  screens: Record<string, number>;
  places: Place[];
  /** Places on the way in, in the order you pass them. */
  way: string[];
  items: Item[];
  notes: Note[];
  /** The kept size that new measurements are compared with, or ''. See `keptSize`. */
  against: string;
  /** What is typed into the fit screen right now. */
  draft: Item;
};

let last = 0;
/** Short ids, unique on one phone. */
export const newId = () => {
  last = Math.max(last + 1, Date.now());
  return last.toString(36) + Math.random().toString(36).slice(2, 5);
};

/** Ordinary sizes for each kind, so the first look already shows something real. */
export const TYPICAL: Record<ItemKind, { w: number; d: number; h: number; turn: Item['turn'] }> = {
  sofa: { w: 2200, d: 950, h: 850, turn: 'any' },
  fridge: { w: 600, d: 650, h: 1850, turn: 'tilt' },
  wardrobe: { w: 1000, d: 600, h: 2000, turn: 'any' },
  table: { w: 1600, d: 900, h: 750, turn: 'any' },
  mattress: { w: 1600, d: 2000, h: 250, turn: 'any' },
  washer: { w: 600, d: 600, h: 850, turn: 'upright' },
  tv: { w: 1450, d: 180, h: 860, turn: 'upright' },
  bag: { w: 400, d: 200, h: 550, turn: 'any' },
  box: { w: 600, d: 400, h: 400, turn: 'any' },
};

export function typicalItem(kind: ItemKind): Item {
  const t = TYPICAL[kind];
  return { id: 'draft', name: '', kind, turn: t.turn, createdAt: 0, w: listed(t.w), d: listed(t.d), h: listed(t.h) };
}

export const initialState = (unit: LengthUnit = 'cm', paper: 'a4' | 'letter' = 'a4'): State => ({
  v: 1,
  settings: { lang: 'auto', theme: 'auto', unit, paper, haptics: true },
  started: false,
  hand: null,
  screens: {},
  places: [],
  way: [],
  items: [],
  notes: [],
  against: '',
  draft: typicalItem('sofa'),
});

/** Every size that was kept, with a key that survives renaming. */
export type Kept = { key: string; m: Measure } & ({ place: Place; side: Field } | { item: Item; side: 'w' | 'd' | 'h' } | { note: Note });
export function keptSizes(s: Pick<State, 'places' | 'items' | 'notes'>): Kept[] {
  return [
    ...s.notes.map((note) => ({ key: `n:${note.id}`, note, m: note.m })),
    ...s.places.flatMap((place) => (PLACE_FIELDS[place.kind] as readonly Field[]).flatMap((side) => {
      const m = place.m[side];
      return m ? [{ key: `p:${place.id}:${side}`, place, side, m }] : [];
    })),
    ...s.items.flatMap((item) => (['w', 'd', 'h'] as const).map((side) => ({ key: `i:${item.id}:${side}`, item, side, m: item[side] }))),
  ];
}

/** An ordinary flat, to try the app with. Ids start with "ex-" so it can be cleared in one go. */
export function exampleHome(names: { door: string; lift: string; corner: string; niche: string; boot: string }): Place[] {
  const m = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tape(v)])) as Place['m'];
  return [
    { id: 'ex-lift', name: names.lift, kind: 'lift', createdAt: 1, m: m({ dw: 1000, dh: 2100, w: 1100, d: 1400, h: 2400 }) },
    { id: 'ex-door', name: names.door, kind: 'opening', createdAt: 2, m: { w: { mm: 860, err: 34, how: 'span', count: 4.25, times: 2 }, h: tape(2030) } },
    { id: 'ex-corner', name: names.corner, kind: 'corner', createdAt: 3, m: m({ a: 1150, b: 1050, h: 2600 }) },
    { id: 'ex-niche', name: names.niche, kind: 'spot', createdAt: 4, air: 20, m: m({ w: 720, d: 700, h: 1950 }) },
    { id: 'ex-boot', name: names.boot, kind: 'boot', createdAt: 5, m: m({ dw: 1000, dh: 700, w: 1050, d: 850, h: 800 }) },
  ];
}
export const EXAMPLE_WAY = ['ex-lift', 'ex-door', 'ex-corner'];
export const isExample = (p: Place) => p.id.startsWith('ex-') && !p.own;

// ---- Reading saved data. Anything that does not look right is dropped, never trusted. ----

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj | null => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : null);
const num = (x: unknown, lo: number, hi: number): number | null =>
  typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi ? x : null;
const str = (x: unknown, max = 80) => (typeof x === 'string' ? x.slice(0, max) : '');
const oneOf = <T extends string>(x: unknown, all: readonly T[], or: T): T => (all.includes(x as T) ? (x as T) : or);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x.slice(0, 5000) : []);

const HOWS = ['tape', 'listed', 'span', 'thumb', 'pace', 'paper', 'card', 'ruler', 'guess'] as const;

function readMeasure(x: unknown): Measure | null {
  const o = obj(x);
  const mm = o && num(o.mm, LEAST_MM, MOST_MM);
  if (!o || !mm) return null;
  const m: Measure = { mm, err: num(o.err, 0, MOST_MM) ?? 5, how: oneOf(o.how, HOWS, 'tape') };
  const count = num(o.count, 0, 10000);
  if (count) m.count = count;
  const times = num(o.times, 1, 1000);
  if (times) m.times = times;
  return m;
}

function readPlace(x: unknown): Place | null {
  const o = obj(x);
  if (!o || !str(o.id) || !Object.hasOwn(PLACE_FIELDS, str(o.kind))) return null;
  const kind = o.kind as Place['kind'];
  const src = obj(o.m) ?? {};
  const m: Place['m'] = {};
  for (const f of PLACE_FIELDS[kind]) {
    const v = readMeasure(src[f]);
    if (v) m[f] = v;
  }
  const p: Place = { id: str(o.id), name: str(o.name), kind, m, createdAt: num(o.createdAt, 0, 1e15) ?? 0 };
  const air = num(o.air, 0, MOST_MM);
  if (air) p.air = air;
  if (o.free === true) p.free = true;
  if (o.own === true) p.own = true;
  return p;
}

function readItem(x: unknown): Item | null {
  const o = obj(x);
  const w = o && readMeasure(o.w);
  const d = o && readMeasure(o.d);
  const h = o && readMeasure(o.h);
  if (!o || !w || !d || !h || !str(o.id)) return null;
  const i: Item = {
    id: str(o.id), name: str(o.name), w, d, h,
    kind: oneOf(o.kind, Object.keys(TYPICAL) as ItemKind[], 'box'),
    turn: oneOf(o.turn, ['any', 'tilt', 'upright'] as const, 'any'),
    createdAt: num(o.createdAt, 0, 1e15) ?? 0,
  };
  const diag = readMeasure(o.diag);
  if (diag) i.diag = diag;
  const s = obj(o.strip);
  if (s) i.strip = { w: num(s.w, 0, 100000) ?? 0, d: num(s.d, 0, 100000) ?? 0, h: num(s.h, 0, 100000) ?? 0 };
  return i;
}

function readHand(x: unknown): Hand | null {
  const o = obj(x);
  if (!o) return null;
  const unit = (k: string) => {
    const u = obj(o[k]);
    const b = u && obj(u.base);
    if (!u || !b) return null;
    const mm = num(u.mm, 5, 2000), se = num(u.se, 0, 1), wander = num(u.wander, 0, 1);
    const bmm = num(b.mm, 5, 2000), bse = num(b.se, 0.0001, 1), bw = num(b.wander, 0.0001, 1);
    if (!mm || se === null || wander === null || !bmm || !bse || !bw) return null;
    return {
      mm, se, wander, from: oneOf(u.from, ['height', 'average', 'tries', 'typed'] as const, 'typed'),
      tries: list(u.tries).filter((t): t is number => num(t, 5, 2000) !== null),
      checks: list(u.checks).flatMap((c) => {
        const k2 = obj(c);
        const count = k2 && num(k2.count, 0.1, 10000), m = k2 && num(k2.mm, 1, MOST_MM);
        return count && m ? [{ count, mm: m, at: num(k2!.at, 0, 1e15) ?? 0 }] : [];
      }),
      base: { mm: bmm, se: bse, wander: bw },
    };
  };
  const span = unit('span'), thumb = unit('thumb'), pace = unit('pace');
  return span && thumb && pace ? { span, thumb, pace } : null;
}

const each = <T>(x: unknown, f: (v: unknown) => T | null): T[] => list(x).flatMap((v) => f(v) ?? []);

/** Turn parsed JSON into a State, or null when it is not one of ours. */
export function readState(x: unknown): State | null {
  const o = obj(x);
  if (!o || o.v !== 1 || !obj(o.settings)) return null;
  const s = obj(o.settings)!;
  const base = initialState();
  const places = each(o.places, readPlace);
  const ids = new Set(places.map((p) => p.id));
  const screens: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj(o.screens) ?? {})) {
    const n = num(v, 1, 60);
    if (n && /^\d+x\d+$/.test(k)) screens[k] = n;
  }
  return {
    v: 1,
    settings: {
      lang: oneOf(s.lang, ['auto', 'en', 'tr'] as const, 'auto'),
      theme: oneOf(s.theme, ['auto', 'light', 'dim', 'dark'] as const, 'auto'),
      unit: oneOf(s.unit, ['cm', 'in'] as const, 'cm'),
      paper: oneOf(s.paper, ['a4', 'letter'] as const, 'a4'),
      haptics: s.haptics !== false,
    },
    started: o.started === true,
    hand: readHand(o.hand),
    screens,
    places,
    way: [...new Set(list(o.way).filter((i): i is string => typeof i === 'string' && ids.has(i)))],
    items: each(o.items, readItem),
    notes: each(o.notes, (n) => {
      const k = obj(n);
      const m = k && readMeasure(k.m);
      return k && m && str(k.id) ? { id: str(k.id), name: str(k.name), m, createdAt: num(k.createdAt, 0, 1e15) ?? 0 } : null;
    }),
    against: str(o.against),
    draft: readItem(o.draft) ?? base.draft,
  };
}
