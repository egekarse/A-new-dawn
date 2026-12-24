import { KNOT, MOTIF_IDS, NAMELESS_IDS, TRADITIONAL_IDS, bitmap, difference, turnable } from './motifs';
import { Rng, hashSeed, int, makeRng, pick, shuffle } from './rng';

export type Mode = 'match' | 'count' | 'thread' | 'race';
export type RunMode = Mode | 'daily';
export type Tightness = 0 | 1 | 2;

/** What each side sees in one tile. */
export type Tile = { red: string; blue: string };

export type MatchRound = { kind: 'match'; tiles: Tile[]; answer: number };
export type CountRound = { kind: 'count'; tiles: Tile[]; order: number[] };
export type ThreadRound = { kind: 'thread'; tiles: Tile[]; cols: number; rows: number; path: number[] };
export type RaceRound = { kind: 'race'; tiles: Tile[]; redTarget: string; blueTarget: string; redAt: number; blueAt: number };
export type Round = MatchRound | CountRound | ThreadRound | RaceRound;

/** `day` is set on daily runs, so that one finished after midnight still counts for the day it belongs to. */
export type Run = { mode: RunMode; tight: Tightness; seed: number; rounds: Round[]; day?: string };

/** Share of the tile the repeats cover. In one colour the repeats get in the way, so Hard has the fewest. */
const COVER: Record<Tightness, number> = { 0: 0.45, 1: 0.75, 2: 0.35 };
/** A number shows once in its tile, or a 4 would read as 44. */
export const coverFor = (kind: Mode, t: Tightness) => (kind === 'count' ? 0 : COVER[t]);

/** In the tight weave both pictures share one colour, so only the angle tells them apart. */
export const ONE_YARN: Record<Tightness, boolean> = { 0: false, 1: false, 2: true };

export const MATCH_TILES: Record<Tightness, number[]> = {
  0: [2, 4, 4, 4, 6, 6],
  1: [4, 4, 6, 6, 6, 8, 8, 8],
  2: [6, 6, 8, 8, 8, 9, 12, 12],
};
export const COUNT_TILES: Record<Tightness, number[]> = { 0: [4, 6, 6], 1: [6, 8, 9], 2: [8, 9, 12] };
export const THREAD_GRID: Record<Tightness, [number, number][]> = {
  0: [[2, 3], [3, 3], [3, 4]],
  1: [[3, 4], [3, 4], [3, 5], [4, 5]],
  2: [[3, 5], [4, 5], [4, 6], [4, 6]],
};
export const RACE_TILES: Record<Tightness, number> = { 0: 4, 1: 6, 2: 9 };
export const RACE_TO = 5;

/** Motifs that differ enough to be told apart at a low angle. */
function motifSet(r: Rng, n: number, tight: Tightness): string[] {
  let pool: string[];
  if (tight === 0) pool = shuffle(r, [...TRADITIONAL_IDS, 'n1', 'n2', 'n8', 'n10', 'n12', 'n13']);
  else if (tight === 1) pool = shuffle(r, MOTIF_IDS);
  else {
    // The tight weave mixes in motifs nobody has a word for, and quarter turns of the same motif.
    const turned = shuffle(r, MOTIF_IDS.filter(turnable)).slice(0, 3).flatMap((id) => [id, `${id}~`]);
    const made = Array.from({ length: 12 }, () => `x${1 + int(r, 9999)}`);
    pool = [...turned.slice(0, 4), ...shuffle(r, [...made, ...shuffle(r, NAMELESS_IDS).slice(0, 10)])];
  }
  const out: string[] = [];
  const least = tight === 2 ? 18 : 22;
  for (const id of pool) {
    if (out.length === n) break;
    if (out.every((o) => difference(bitmap(o), bitmap(id)) >= least)) out.push(id);
  }
  if (out.length < n) return motifSet(r, n, tight === 2 ? 1 : tight);
  return shuffle(r, out);
}

/** Both sides see the same motifs. Exactly one sits in the same tile for both. */
export function makeMatch(r: Rng, n: number, tight: Tightness): MatchRound {
  const red = motifSet(r, n, tight);
  const answer = int(r, n);
  const others = red.map((_, i) => i).filter((i) => i !== answer);
  const order = shuffle(r, others);
  const blue = [...red];
  if (n === 2) {
    // Two tiles cannot be shuffled round one fixed tile, so the other one shows something else.
    const clear = (id: string) => red.every((o) => difference(bitmap(o), bitmap(id)) >= 22);
    let spare: string | undefined;
    while (!spare) spare = motifSet(r, n + 2, tight).find(clear);
    blue[others[0]] = spare;
  } else {
    order.forEach((from, i) => { blue[order[(i + 1) % order.length]] = red[from]; });
  }
  return { kind: 'match', answer, tiles: red.map((id, i) => ({ red: id, blue: blue[i] })) };
}

/** Motifs that could pass for a 2 or a 5 at a low angle stay out of Count. */
const NOT_A_NUMBER = MOTIF_IDS.filter((id) => !['n4', 'n11', 'suyolu', 'n5', 'bukagi', 'n14'].includes(id));

/**
 * Each number shows to one side only. The other side sees a plain motif there.
 * On Easy they run 1, 2, 3. After that they jump about, so nobody can tell what comes next without asking.
 */
export function makeCount(r: Rng, n: number, tight: Tightness): CountRound {
  const numbers = Math.min(n, 9);
  const at = shuffle(r, Array.from({ length: n }, (_, i) => i));
  const fillers = shuffle(r, NOT_A_NUMBER).slice(0, tight === 0 ? 3 : 5);
  const tiles: Tile[] = Array.from({ length: n }, () => ({ red: pick(r, fillers), blue: pick(r, fillers) }));
  // Share the numbers out evenly, never more than two in a row to the same side.
  let sides: ('red' | 'blue')[];
  do {
    sides = shuffle(r, Array.from({ length: numbers }, (_, i) => (i % 2 ? 'red' : 'blue')));
  } while (sides.some((s, i) => i > 1 && s === sides[i - 1] && s === sides[i - 2]));
  const order = at.slice(0, numbers);
  const values = tight === 0 ? order.map((_, i) => i + 1)
    : shuffle(r, Array.from({ length: 90 }, (_, i) => i + 10)).slice(0, numbers).sort((a, b) => a - b);
  order.forEach((tile, i) => { tiles[tile][sides[i]] = `d${values[i]}`; });
  return { kind: 'count', tiles, order };
}

export const neighbours = (i: number, cols: number, rows: number) => {
  const c = i % cols;
  const y = Math.floor(i / cols);
  const out: number[] = [];
  if (y > 0) out.push(i - cols);
  if (y < rows - 1) out.push(i + cols);
  if (c > 0) out.push(i - 1);
  if (c < cols - 1) out.push(i + 1);
  return out;
};

const closed = (t: Tile) => t.red === 'knot' || t.blue === 'knot';
/** Motifs that nobody could take for a knot, to fill the open tiles. */
export const PLAIN = MOTIF_IDS.filter((id) => !['n1', 'n4', 'n6', 'bereket'].includes(id) && difference(bitmap(id), KNOT) >= 34);

/** Shortest way through using only tiles that `open` accepts, or null. */
export function route(tiles: Tile[], cols: number, rows: number, from: number, to: number, open: (t: Tile) => boolean) {
  if (!open(tiles[from])) return null;
  const back = new Map<number, number>([[from, -1]]);
  const queue = [from];
  while (queue.length) {
    const at = queue.shift()!;
    if (at === to) {
      const path = [];
      for (let p = to; p !== -1; p = back.get(p)!) path.unshift(p);
      return path;
    }
    for (const n of neighbours(at, cols, rows)) {
      if (!back.has(n) && open(tiles[n])) { back.set(n, at); queue.push(n); }
    }
  }
  return null;
}

/** From the bottom left tile to the top right one. Each side sees only half of the knots. */
export function makeThread(r: Rng, cols: number, rows: number): ThreadRound {
  const start = (rows - 1) * cols;
  const end = cols - 1;
  const fillers = shuffle(r, PLAIN).slice(0, 5);
  for (;;) {
    // A wandering path that never touches itself.
    const path = [start];
    const seen = new Set(path);
    while (path[path.length - 1] !== end) {
      const at = path[path.length - 1];
      const next = neighbours(at, cols, rows).filter(
        (n) => !seen.has(n) && neighbours(n, cols, rows).filter((q) => seen.has(q)).length === 1);
      if (!next.length) break;
      const to = pick(r, next);
      path.push(to);
      seen.add(to);
    }
    if (path[path.length - 1] !== end) continue;
    if (path.length < cols + rows - 1 || (cols * rows > 9 && path.length < cols + rows)) {
      if (r() < 0.8) continue;
    }
    const tiles: Tile[] = Array.from({ length: cols * rows }, () => ({ red: pick(r, fillers), blue: pick(r, fillers) }));
    const off = shuffle(r, tiles.map((_, i) => i).filter((i) => !seen.has(i)));
    if (off.length < 2) continue;
    off.forEach((i, k) => { tiles[i][k % 2 ? 'red' : 'blue'] = 'knot'; });
    const both = route(tiles, cols, rows, start, end, (t) => !closed(t));
    const redOnly = route(tiles, cols, rows, start, end, (t) => t.red !== 'knot');
    const blueOnly = route(tiles, cols, rows, start, end, (t) => t.blue !== 'knot');
    if (!both) continue;
    // Neither side can do it alone: the short way each of them sees runs into the other's knot.
    const fooled = [redOnly, blueOnly].every((p) => p && p.some((i) => closed(tiles[i])));
    if (cols * rows > 6 && !fooled) continue;
    return { kind: 'thread', tiles, cols, rows, path: both };
  }
}

/** The same round lying on its side, for wide screens. The corners at each end stay where they are. */
export function turnThread(t: ThreadRound): ThreadRound {
  const { cols, rows } = t;
  const move = (i: number) => (cols - 1 - (i % cols)) * rows + (rows - 1 - Math.floor(i / cols));
  const tiles: Tile[] = [];
  t.tiles.forEach((tile, i) => { tiles[move(i)] = tile; });
  return { kind: 'thread', tiles, cols: rows, rows: cols, path: t.path.map(move) };
}

/** Red and blue each hunt a tile of their own that only they can read. */
export function makeRace(r: Rng, n: number, tight: Tightness): RaceRound {
  const set = motifSet(r, n, tight);
  const red = shuffle(r, set);
  const blue = shuffle(r, set);
  const redAt = int(r, n);
  let blueAt = int(r, n - 1);
  if (blueAt >= redAt) blueAt++;
  return { kind: 'race', tiles: red.map((id, i) => ({ red: id, blue: blue[i] })), redTarget: red[redAt], blueTarget: blue[blueAt], redAt, blueAt };
}

/** Seconds the Match board stays open for one look. Leaning reads it in a moment; working it out from above does not pay. */
export const LOOK_FOR: Record<Tightness, number> = { 0: 0, 1: 10, 2: 8 };

/** The daily weave changes shape through the week, Sunday first. */
type Step = ['match', number] | ['count', number] | ['thread', number, number];
export const WEEK: Step[][] = [
  [['match', 4], ['count', 6], ['thread', 3, 4], ['match', 8], ['count', 9]],
  [['match', 4], ['count', 6], ['match', 6], ['thread', 3, 4], ['match', 8]],
  [['count', 6], ['match', 6], ['thread', 3, 4], ['count', 8], ['match', 8]],
  [['thread', 3, 3], ['match', 6], ['count', 6], ['thread', 3, 4], ['thread', 3, 5]],
  [['match', 6], ['thread', 3, 4], ['match', 6], ['count', 8], ['match', 9]],
  [['count', 6], ['thread', 3, 4], ['match', 6], ['count', 8], ['thread', 4, 5]],
  [['thread', 3, 3], ['count', 6], ['match', 6], ['thread', 3, 5], ['match', 8]],
];
const weekday = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };

export function dailyRounds(r: Rng, day: number): Round[] {
  const answers = new Set<string>();
  return WEEK[day].map((step) => {
    if (step[0] === 'count') return makeCount(r, step[1], 1);
    if (step[0] === 'thread') return makeThread(r, step[1], step[2]);
    // No motif is the answer twice in one day.
    for (;;) {
      const m = makeMatch(r, step[1], 1);
      const id = m.tiles[m.answer].red;
      if (!answers.has(id)) { answers.add(id); return m; }
    }
  });
}

export function makeRun(mode: Mode, tight: Tightness, seed: number): Run {
  const r = makeRng(seed);
  let rounds: Round[];
  if (mode === 'match') rounds = MATCH_TILES[tight].map((n) => makeMatch(r, n, tight));
  else if (mode === 'count') rounds = COUNT_TILES[tight].map((n) => makeCount(r, n, tight));
  else if (mode === 'thread') rounds = THREAD_GRID[tight].map(([c, y]) => makeThread(r, c, y));
  else rounds = Array.from({ length: RACE_TO * 2 - 1 }, () => makeRace(r, RACE_TILES[tight], tight));
  return { mode, tight, seed, rounds };
}

const two = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** The first daily weave is number 1. Counted on calendar days, so summer time cannot shift it. */
export const FIRST_DAY = '2026-12-25';
export const dayNumber = (key: string) => {
  const utc = (k: string) => { const [y, m, d] = k.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.max(1, Math.round((utc(key) - utc(FIRST_DAY)) / 86400000) + 1);
};
export function dailyRun(key: string): Run {
  const seed = hashSeed(`ikilim ${key}`);
  return { mode: 'daily', tight: 1, seed, rounds: dailyRounds(makeRng(seed), weekday(key)), day: key };
}

export const motifsIn = (run: Run): string[] => {
  const out: string[] = [];
  for (const round of run.rounds) {
    if (round.kind === 'match') out.push(round.tiles[round.answer].red);
    if (round.kind === 'race') out.push(round.redTarget, round.blueTarget);
  }
  return [...new Set(out)];
};
