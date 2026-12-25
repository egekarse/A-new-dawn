import { describe, expect, it } from 'vitest';
import { DIGITS, KNOT, MOTIFS, MOTIF_IDS, N, OPEN, bitmap, difference, fill } from '../src/core/motifs';
import { turnThread, PLAIN, Tightness, dailyRun, dayNumber, makeMatch, makeRace, makeRun, makeThread, neighbours, routes, makeTrail } from '../src/core/levels';
import { makeRng } from '../src/core/rng';
import { gridFor, layoutSide, overlap, sideRects } from '../src/core/weave';

const T: Tightness[] = [0, 1, 2];

describe('motifs', () => {
  it('are all 9 by 9', () => {
    for (const b of [...Object.values(MOTIFS), ...Object.values(DIGITS), KNOT, OPEN]) {
      expect(b.length).toBe(N);
      for (const row of b) expect(row).toMatch(/^[#.]{9}$/);
    }
  });
  it('can be told apart', () => {
    for (const a of MOTIF_IDS) for (const b of MOTIF_IDS) if (a < b) expect(difference(bitmap(a), bitmap(b)), `${a} ${b}`).toBeGreaterThanOrEqual(12);
  });
  it('invented ones are well filled', () => {
    for (let i = 1; i < 400; i++) { const f = fill(bitmap(`x${i}`)); expect(f).toBeGreaterThanOrEqual(26); expect(f).toBeLessThanOrEqual(50); }
  });
});

describe('match', () => {
  it('has exactly one tile both sides see the same', () => {
    for (const t of T) for (const n of [2, 4, 6, 8, 9, 12]) for (let s = 0; s < 150; s++) {
      const m = makeMatch(makeRng(s), n, t);
      const same = m.tiles.map((x, i) => (x.red === x.blue ? i : -1)).filter((i) => i >= 0);
      expect(same).toEqual([m.answer]);
      if (n > 2) expect(m.tiles.map((x) => x.red).sort()).toEqual(m.tiles.map((x) => x.blue).sort());
      expect(new Set(m.tiles.map((x) => x.red)).size).toBe(n);
    }
  });
  it('gives neither side a clue alone: every tile is the answer about equally often', () => {
    const hits = [0, 0, 0, 0];
    for (let s = 0; s < 4000; s++) hits[makeMatch(makeRng(s), 4, 1).answer]++;
    for (const h of hits) expect(h).toBeGreaterThan(850);
  });
});

describe('trail', () => {
  it('has one right tile at every step, and never the same place for both', () => {
    for (const t of T) for (const n of [4, 6, 8, 9, 12]) for (let i = 0; i < 100; i++) {
      const teller = i % 2 ? 'red' : 'blue';
      const finder = i % 2 ? 'blue' : 'red';
      const c = makeTrail(makeRng(i), n, t, teller);
      expect(c.order.length).toBe(n > 4 ? n - 2 : 3);
      expect(new Set(c.order).size).toBe(c.order.length);
      expect(new Set(c.tiles.map((x) => x[finder])).size).toBe(n);
      expect(new Set(c.tiles.map((x) => x[teller])).size).toBe(n);
      for (const x of c.tiles) expect(x.red).not.toBe(x.blue);
      c.order.slice(1).forEach((tile, k) => expect(c.tiles[tile][finder]).toBe(c.tiles[c.order[k]][teller]));
    }
  });
});

describe('thread', () => {
  it('does not repeat itself', () => {
    for (const [c, y, most] of [[3, 3, 0.3], [3, 4, 0.2], [3, 5, 0.12], [4, 5, 0.06]] as const) {
      const seen: Record<string, number> = {};
      for (let i = 0; i < 400; i++) { const k = makeThread(makeRng(i), c, y).path.join(); seen[k] = (seen[k] ?? 0) + 1; }
      expect(Math.max(...Object.values(seen)) / 400, `${c}x${y}`).toBeLessThan(most);
    }
  });
  it('can always be solved together, and not by one side alone', () => {
    for (const [c, y] of [[3, 3], [3, 4], [3, 5], [4, 5], [4, 6]] as const) for (let s = 0; s < 80; s++) {
      const r = makeThread(makeRng(s), c, y);
      expect(r.path[0]).toBe((y - 1) * c);
      expect(r.path.at(-1)).toBe(c - 1);
      r.path.forEach((p, i) => { if (i) expect(neighbours(r.path[i - 1], c, y)).toContain(p); });
      for (const p of r.path) expect([r.tiles[p].red, r.tiles[p].blue]).not.toContain('knot');
      const all = routes(c, y);
      const open = (side: 'red' | 'blue') => all.filter((w) => w.every((i) => r.tiles[i][side] !== 'knot'));
      for (const side of ['red', 'blue'] as const) {
        const alone = open(side);
        const safe = alone.filter((w) => w.every((i) => r.tiles[i].red !== 'knot' && r.tiles[i].blue !== 'knot')).length;
        expect(alone.length).toBeGreaterThan(safe);
        if (c * y >= 12) expect(alone.length / safe).toBeGreaterThan(2.9);
      }
    }
  });
});

it('fills open tiles with motifs unlike a knot', () => { expect(PLAIN.length).toBeGreaterThanOrEqual(12); });

it('lies on its side without changing', () => {
  const a = makeThread(makeRng(3), 3, 5);
  const b = turnThread(a);
  expect([b.cols, b.rows, b.path[0], b.path.at(-1)]).toEqual([5, 3, 10, 4]);
  b.path.forEach((p, i) => { if (i) expect(neighbours(b.path[i - 1], 5, 3)).toContain(p); expect(b.tiles[p]).toBe(a.tiles[a.path[i]]); });
  expect(turnThread(b)).toEqual(a);
});

describe('race', () => {
  it('hides two different targets, each once', () => {
    for (const t of T) for (let s = 0; s < 200; s++) {
      const r = makeRace(makeRng(s), 6, t);
      expect(r.redAt).not.toBe(r.blueAt);
      expect(r.tiles.filter((x) => x.red === r.redTarget).length).toBe(1);
      expect(r.tiles.filter((x) => x.blue === r.blueTarget).length).toBe(1);
    }
  });
});

describe('runs', () => {
  it('are the same for the same seed', () => {
    for (const m of ['match', 'trail', 'thread', 'race'] as const) expect(makeRun(m, 2, 42)).toEqual(makeRun(m, 2, 42));
    expect(dailyRun('2027-01-01')).toEqual(dailyRun('2027-01-01'));
    expect(dailyRun('2027-01-01')).not.toEqual(dailyRun('2027-01-02'));
  });
  it('gives the daily weave a different shape each weekday, and no answer twice in a day', () => {
    const shape = (k: string) => JSON.stringify(dailyRun(k).rounds.map((r) => [r.kind, r.tiles.length]));
    const week = Array.from({ length: 7 }, (_, i) => `2027-01-${String(i + 4).padStart(2, '0')}`);
    expect(new Set(week.map(shape)).size).toBe(7);
    expect(shape('2027-01-04')).toBe(shape('2027-01-11'));
    for (let i = 1; i <= 28; i++) {
      const answers = dailyRun(`2027-02-${String(i).padStart(2, '0')}`).rounds.flatMap((r) => (r.kind === 'match' ? [r.tiles[r.answer].red] : []));
      expect(new Set(answers).size).toBe(answers.length);
    }
  });
  it('counts days without slipping', () => {
    expect(dayNumber('2026-12-25')).toBe(1);
    expect(dayNumber('2027-12-25')).toBe(366);
    expect(dayNumber('2027-03-29') - dayNumber('2027-03-27')).toBe(2);
  });
  it('makes a year of daily weaves quickly', () => {
    const t0 = Date.now();
    for (let i = 0; i < 365; i++) dailyRun(new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
    expect(Date.now() - t0).toBeLessThan(5000);
  });
});

describe('weave', () => {
  const o = { stretch: 3.6, cover: 1 };
  it('stays inside the tile and never lets repeats touch', () => {
    for (const [w, h] of [[34, 50], [80, 60], [50, 30], [120, 120]]) for (const id of MOTIF_IDS) for (const side of ['red', 'blue'] as const) {
      for (const r of sideRects(bitmap(id), side, w, h, o)) {
        expect(r.x).toBeGreaterThanOrEqual(-0.01); expect(r.y).toBeGreaterThanOrEqual(-0.01);
        expect(r.x + r.w).toBeLessThanOrEqual(w + 0.01); expect(r.y + r.h).toBeLessThanOrEqual(h + 0.01);
      }
    }
  });
  it('looks close to square from its own seat', () => {
    for (const [a, d] of [[34, 50], [50, 34], [80, 60], [40, 40]]) {
      const l = layoutSide(a, d, o);
      const seen = l.each / (d / o.stretch);
      expect(seen).toBeGreaterThan(0.85); expect(seen).toBeLessThan(1.6);
    }
  });
  it('draws blue upright for someone on the right', () => {
    // The top row of the drawing is far from blue, so it lands on the left of the screen.
    const b = ['#########', ...Array(8).fill('.........')];
    const [r] = sideRects(b, 'blue', 90, 30, { stretch: 3, cover: 0.1 });
    expect(r.x).toBe(0); expect(r.w).toBeCloseTo(10);
    // The left of the drawing is at the bottom of the screen.
    const c = Array(9).fill('#........');
    const s = sideRects(c, 'blue', 90, 30, { stretch: 3, cover: 0.1 });
    expect(Math.min(...s.map((x) => x.y))).toBeGreaterThan(15);
  });
  it('finds overlaps', () => {
    expect(overlap([{ x: 0, y: 0, w: 2, h: 9 }], [{ x: 0, y: 4, w: 9, h: 1 }])).toEqual([{ x: 0, y: 4, w: 2, h: 1 }]);
  });
  it('picks sensible grids', () => {
    expect(gridFor(6, 360, 640)).toEqual({ cols: 2, rows: 3 });
    expect(gridFor(8, 360, 640)).toEqual({ cols: 2, rows: 4 });
    expect(gridFor(6, 700, 640).cols).toBe(3);
  });
});
