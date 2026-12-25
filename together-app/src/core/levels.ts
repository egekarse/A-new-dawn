import { KNOT, MOTIF_IDS, NAMELESS_IDS, TRADITIONAL_IDS, bitmap, difference, turnable } from './motifs';
import { Rng, hashSeed, int, makeRng, pick, shuffle } from './rng';

export type Mode = 'match' | 'trail' | 'thread' | 'race';
export type RunMode = Mode | 'daily';
export type Tightness = 0 | 1 | 2;

export type Side = 'red' | 'blue';
/** What each side sees in one tile. */
export type Tile = { red: string; blue: string };

export type MatchRound = { kind: 'match'; tiles: Tile[]; answer: number };
/** `order` starts on the gold tile. What the teller sees on each tile, the finder sees on the next one. */
export type TrailRound = { kind: 'trail'; tiles: Tile[]; order: number[]; teller: Side };
export type ThreadRound = { kind: 'thread'; tiles: Tile[]; cols: number; rows: number; path: number[] };
export type RaceRound = { kind: 'race'; tiles: Tile[]; redTarget: string; blueTarget: string; redAt: number; blueAt: number };
export type Round = MatchRound | TrailRound | ThreadRound | RaceRound;

/** `day` is set on daily runs, so that one finished after midnight still counts for the day it belongs to. */
export type Run = { mode: RunMode; tight: Tightness; seed: number; rounds: Round[]; day?: string };

/** Share of the tile the repeats cover. In one colour the repeats get in the way, so Hard has the fewest. */
export const COVER: Record<Tightness, number> = { 0: 0.45, 1: 0.75, 2: 0.35 };
/** In the tight weave both pictures share one colour, so only the angle tells them apart. */
export const ONE_YARN: Record<Tightness, boolean> = { 0: false, 1: false, 2: true };

export const MATCH_TILES: Record<Tightness, number[]> = {
  0: [2, 4, 4, 4, 6, 6],
  1: [4, 4, 6, 6, 6, 8, 8, 8],
  2: [6, 6, 8, 8, 8, 9, 12, 12],
};
export const TRAIL_TILES: Record<Tightness, number[]> = { 0: [4, 6, 6], 1: [6, 8, 9], 2: [8, 9, 12] };
export const THREAD_GRID: Record<Tightness, [number, number][]> = {
  0: [[3, 3], [3, 4], [3, 4]],
  1: [[3, 4], [3, 5], [3, 5], [4, 5]],
  2: [[3, 5], [4, 5], [4, 6], [4, 6]],
};
export const RACE_TILES: Record<Tightness, number> = { 0: 4, 1: 6, 2: 9 };
export const RACE_TO = 5;

/** Motifs that differ enough to be told apart at a low angle. */
function motifSet(r: Rng, n: number, tight: Tightness, made = 0): string[] {
  let pool: string[];
  if (tight === 0) pool = shuffle(r, [...TRADITIONAL_IDS, 'n1', 'n2', 'n8', 'n10', 'n12', 'n13']);
  else if (tight === 1) pool = shuffle(r, MOTIF_IDS);
  else {
    // The tight weave mixes in motifs nobody has a word for, and quarter turns of the same motif.
    const turned = shuffle(r, MOTIF_IDS.filter(turnable)).slice(0, 3).flatMap((id) => [id, `${id}~`]);
    const made = Array.from({ length: 12 }, () => `x${1 + int(r, 9999)}`);
    pool = [...turned.slice(0, 4), ...shuffle(r, [...made, ...shuffle(r, NAMELESS_IDS).slice(0, 10)])];
  }
  // Shapes nobody has seen before, so that knowing all the names is never enough.
  if (tight === 1) pool = [...Array.from({ length: made }, () => `x${1 + int(r, 9999)}`), ...pool];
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
  const red = motifSet(r, n, tight, n > 4 ? 2 : 1);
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

/** How many steps a trail takes. The last one still leaves a few tiles to choose from. */
export const trailSteps = (n: number) => (n > 4 ? n - 3 : 2);

/**
 * The teller says what they see on the gold tile. The finder sees that same picture on another tile and taps it.
 * That tile is gold next. Saying where a picture is does not help, because each of them sees it somewhere else.
 */
export function makeTrail(r: Rng, n: number, tight: Tightness, teller: Side): TrailRound {
  const finder = teller === 'red' ? 'blue' : 'red';
  const made = n > 6 ? 4 : 3;
  let best: TrailRound | undefined;
  let bestScore = -1;
  for (let i = 0; i < 40 && bestScore < 4; i++) {
    const seen = motifSet(r, n, tight, made);
    const ring = shuffle(r, seen.map((_, k) => k));
    const tiles: Tile[] = Array.from({ length: n }, () => ({ red: '', blue: '' }));
    ring.forEach((tile, k) => {
      tiles[tile][teller] = seen[k];
      tiles[ring[(k + 1) % n]][finder] = seen[k];
    });
    const round: TrailRound = { kind: 'trail', tiles, teller, order: ring.slice(0, trailSteps(n) + 1) };
    if (tight === 0) return round;
    // Better with shapes that have no name, and with others about that look a little like them, so one word is not enough.
    const called = seen.slice(0, trailSteps(n));
    const named = Math.min(2, called.filter((id) => id.startsWith('x')).length);
    const alike = Math.min(2, called.filter((id, k) => seen.slice(k + 1).some((o) => difference(bitmap(id), bitmap(o)) <= 28)).length);
    if (named + alike > bestScore) { best = round; bestScore = named + alike; }
  }
  return best!;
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

/** Every way from the bottom left tile to the top right one that never brushes against itself. */
const ways = new Map<string, number[][]>();
export function routes(cols: number, rows: number): number[][] {
  const key = `${cols}x${rows}`;
  const hit = ways.get(key);
  if (hit) return hit;
  const out: number[][] = [];
  const end = cols - 1;
  const walk = (path: number[]) => {
    const at = path[path.length - 1];
    if (at === end) { out.push([...path]); return; }
    for (const n of neighbours(at, cols, rows)) {
      if (path.includes(n) || neighbours(n, cols, rows).filter((q) => path.includes(q)).length !== 1) continue;
      path.push(n); walk(path); path.pop();
    }
  };
  walk([(rows - 1) * cols]);
  ways.set(key, out);
  return out;
}

/** Each side sees only half of the knots, and what they see leaves them several ways that look fine but mostly are not. */
export function makeThread(r: Rng, cols: number, rows: number): ThreadRound {
  const all = routes(cols, rows);
  const fillers = shuffle(r, PLAIN).slice(0, 5);
  const small = cols * rows < 12;
  for (;;) {
    const path = pick(r, all);
    const on = new Set(path);
    const tiles: Tile[] = Array.from({ length: cols * rows }, () => ({ red: pick(r, fillers), blue: pick(r, fillers) }));
    // A tile off the way is now and then left open, so that a gap in your own knots proves nothing.
    const off = shuffle(r, tiles.map((_, i) => i).filter((i) => !on.has(i) && r() < 0.85));
    if (off.length < 2) continue;
    off.forEach((i, k) => { tiles[i][k % 2 ? 'red' : 'blue'] = 'knot'; });
    const safe = all.filter((p) => p.every((i) => !closed(tiles[i]))).length;
    const fair = (['red', 'blue'] as const).every((side) => {
      const mine = all.filter((p) => p.every((i) => tiles[i][side] !== 'knot')).length;
      return small ? mine > safe : mine >= 3 && safe / mine <= 0.34;
    });
    if (fair) return { kind: 'thread', tiles, cols, rows, path };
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
type Step = ['match', number] | ['trail', number] | ['thread', number, number];
export const WEEK: Step[][] = [
  [['match', 4], ['trail', 6], ['thread', 3, 4], ['match', 8], ['trail', 9]],
  [['match', 4], ['thread', 3, 5], ['trail', 6], ['thread', 4, 5], ['match', 8]],
  [['trail', 6], ['match', 6], ['thread', 3, 5], ['trail', 8], ['match', 8]],
  [['thread', 3, 4], ['match', 6], ['thread', 3, 5], ['trail', 6], ['thread', 4, 5]],
  [['match', 6], ['thread', 3, 5], ['match', 6], ['trail', 8], ['match', 9]],
  [['trail', 6], ['thread', 3, 5], ['match', 6], ['thread', 4, 5], ['trail', 8]],
  [['thread', 3, 4], ['trail', 6], ['match', 6], ['thread', 4, 5], ['trail', 9]],
];
const weekday = (key: string) => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };

export function dailyRounds(r: Rng, day: number): Round[] {
  const answers = new Set<string>();
  let teller: Side = r() < 0.5 ? 'red' : 'blue';
  return WEEK[day].map((step) => {
    // Red and blue take turns at telling.
    if (step[0] === 'trail') { teller = teller === 'red' ? 'blue' : 'red'; return makeTrail(r, step[1], 1, teller); }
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
  else if (mode === 'trail') rounds = TRAIL_TILES[tight].map((n, i) => makeTrail(r, n, tight, i % 2 ? 'blue' : 'red'));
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
    // Both players have talked about these.
    if (round.kind === 'trail') out.push(...round.order.slice(0, -1).map((i) => round.tiles[i][round.teller]));
  }
  return [...new Set(out)];
};
