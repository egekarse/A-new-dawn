import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { blobsOf, EMPTY, FAMILIES, fit, fromStage, isNext, levelGame, newGame, place, points, preview, snip, stageOf, status, STONE, STONE_EVERY, type Game } from './game';
import { CHAPTERS, LEVELS, PER_CHAPTER } from '../data/levels';
import { CHAPTER_PAPER } from '../ui/theme';
import { hintFor, solutionPath } from './hint';
import { allShapes, keySize, keyToPoints, shapeKey, turnBetween, turned, TURNS } from './shape';

const board = (rows: string, p = '1', s = 0, u: string[] = []) => levelGame({ b: rows, p, s, u, a: [] });

describe('shapes', () => {
  it('finds the known number of shapes per size', () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => allShapes(n).length)).toEqual([1, 1, 2, 5, 12, 35]);
  });
  it('gives every turned or mirrored copy the same key, and finds the turn back', () => {
    for (const k of FAMILIES.flat())
      for (const t of TURNS) {
        const p = keyToPoints(k);
        const q = turned(p, t);
        expect(shapeKey(q)).toBe(k);
        const back = turnBetween(q, p)!;
        expect(shapeKey(turned(q, back))).toBe(k);
        expect(turned(q, back)).toEqual(turned(p, { rot: 0, flip: false }));
      }
  });
  it('tells different shapes apart', () => {
    expect(new Set(FAMILIES.flat()).size).toBe(56);
    expect(turnBetween([[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [0, 1]])).toBeNull();
  });
});

describe('rules', () => {
  it('fuses a piece with everything it touches', () => {
    const g = board('oo.oo/...../.....', '1');
    const r = place(g, 0, [2]);
    expect(r.joined).toBe(2);
    expect(r.blob).toEqual([0, 1, 2, 3, 4]);
    expect(blobsOf(r.game).size).toBe(1);
  });
  it('removes twins, mirrored ones too', () => {
    // The S on the left is the mirror image of the Z on the right.
    const only = board('.oo..oo./oo....o./........', '1');
    const mirrored = place(only, 0, [15]);
    expect(mirrored.pairs[0]?.turn.flip).toBe(true);
    expect(status(mirrored.game)).toBe('won');
  });
  it('waits until the shapes really match', () => {
    const g = board('.oo.oo./oo...../.......', '1');
    expect(place(g, 0, [20]).pairs).toHaveLength(0);
  });
  it('lets a used shape stay', () => {
    const g = board('oo.../...../o....', '1', 0, ['3']);
    const r = place(g, 0, [11]);
    expect(r.pairs).toHaveLength(0);
    expect(blobsOf(r.game).size).toBe(2);
  });
  it('never fuses with stone', () => {
    const g = board('#../.../...', '1');
    expect(g.cells[0]).toBe(STONE);
    expect(place(g, 0, [1]).blob).toEqual([1]);
    expect(fit(g, g.tray[0]!, 0, 0)).toBeNull();
  });
  it('leaves a stone after every fifth pair, but never in a level', () => {
    const two = { ...board('oo.../...../o....', '1'), log: [1, 1, 1, 1] };
    expect(place(two, 0, [11]).pairs[0]!.stone).toBeNull();
    const long = place({ ...two, mode: 'endless', deck: null }, 0, [11]);
    expect(long.pairs[0]!.stone).toBe(0);
    expect(long.game.cells.filter((c) => c === STONE)).toHaveLength(1);
  });
  it('splits a blob with a snip and pairs the parts with each other', () => {
    const r = snip(board('ooooo', '1', 1), 2);
    expect(r.pairs).toHaveLength(1);
    expect(r.game.cells.every((c) => c === EMPTY)).toBe(true);
    expect(r.game.snips).toBe(0);
  });
});

/** Plays random legal moves and checks what must always hold. */
function randomPlay(seed: number, picks: number[], check: (g: Game) => void) {
  let g = newGame('endless', seed);
  for (const pick of picks) {
    const moves: [number, number[]][] = [];
    g.tray.forEach((p, slot) => {
      if (!p) return;
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const c = fit(g, p, x, y);
        if (c) moves.push([slot, c]);
      }
    });
    const paper = g.cells.flatMap((c, i) => (c > 0 ? [i] : []));
    if (g.snips > 0 && paper.length && (pick % 11 === 0 || !moves.length)) g = snip(g, paper[pick % paper.length]!).game;
    else if (moves.length) {
      const [slot, cells] = moves[pick % moves.length]!;
      const p = preview(g, cells);
      const r = place(g, slot, cells);
      expect(r.blob).toEqual(p.blob);
      expect(r.pairs.length > 0).toBe(p.twin !== null);
      expect(r.pairs[0]?.stone ?? null).toBe(p.stone);
      g = r.game;
    } else {
      expect(['over', 'playing']).toContain(status(g));
      return g;
    }
    check(g);
  }
  return g;
}

describe('two layers', () => {
  const make = (b: string, p: string, u?: string[]) => levelGame({ b, p, ...(u && { u }), a: [] });
  it('leaves the lower sheet behind, and that can pair at once', () => {
    const o = place(make('Oo..O/.....', '1'), 0, [3]);
    expect(o.pairs.map((p) => [p.size, !!p.chained])).toEqual([[2, false], [1, true]]);
    expect(status(o.game)).toBe('won');
  });
  it('keeps what has no twin yet, as shapes of their own', () => {
    const o = place(make('OoO../...../oo...', '1'), 0, [12]);
    expect(o.pairs).toHaveLength(2);
    expect(blobsOf(o.game).size).toBe(0);
    const alone = place(make('Ooo../...../oo...', '1'), 0, [12]);
    expect(alone.pairs).toHaveLength(1);
    expect([...blobsOf(alone.game).values()]).toEqual([[0]]);
    expect(alone.game.under).toEqual([]);
  });
  it('does not count for the shape', () => {
    expect(preview(make('OO.../...../o....', '1'), [11]).twin).toEqual([0, 1]);
  });
  it('gives the scissors one sheet at a time', () => {
    const g = levelGame({ b: 'oOo', p: '', s: 2, a: [] });
    const one = snip(g, 1);
    expect(one.pairs).toEqual([]);
    expect([...blobsOf(one.game).values()]).toEqual([[0, 1, 2]]);
    expect(snip(one.game, 1).pairs).toHaveLength(1);
  });
  it('stops at a shape that has paired before', () => {
    const o = place(make('Oo..O/.....', '1', ['1']), 0, [3]);
    expect(o.pairs).toHaveLength(1);
    expect(blobsOf(o.game).size).toBe(2);
  });
  it('leaves the game before the move as it was', () => {
    const g = make('Oo..O/.....', '1');
    const before = JSON.stringify(g);
    place(g, 0, [3]);
    expect(JSON.stringify(g)).toBe(before);
  });
});

describe('random games', () => {
  it('keeps the board sound', () => {
    fc.assert(
      fc.property(fc.integer(), fc.array(fc.nat(100000), { maxLength: 120 }), (seed, picks) => {
        randomPlay(seed, picks, (g) => {
          const seen = new Set<string>();
          for (const [id, cells] of blobsOf(g)) {
            // every blob is one connected region and touches no other
            for (const c of cells) for (const n of [c + 1, c + g.w]) {
              if (n === c + 1 && n % g.w === 0) continue;
              const other = g.cells[n];
              if (other && other > 0) expect(other).toBe(id);
            }
            const key = shapeKey(points(g, cells));
            // unused twins never rest on the board
            if (!g.used.includes(key)) {
              expect(seen.has(key)).toBe(false);
              seen.add(key);
            }
          }
          expect(new Set(g.used).size).toBe(g.used.length);
          expect(g.score).toBeGreaterThanOrEqual(g.log.reduce((n, s) => n + s * s, 0));
          expect(g.used.map(keySize)).toEqual(g.log);
          expect(g.cells.filter((c) => c === STONE)).toHaveLength(Math.floor(g.log.length / STONE_EVERY));
        });
      }),
      { numRuns: 150 },
    );
  });
  it('is the same game for the same seed', () => {
    const picks = Array.from({ length: 60 }, (_, i) => i * 7919);
    expect(randomPlay(42, picks, () => {})).toEqual(randomPlay(42, picks, () => {}));
  });
  it('survives a trip through JSON', () => {
    const g = newGame('daily', 7);
    expect(JSON.parse(JSON.stringify(g))).toEqual(g);
  });
});

describe('stages', () => {
  it('goes on from the board and the score of a stage, with new pieces that fit', () => {
    let found = 0;
    for (let seed = 1; seed < 400 && found < 5; seed++) {
      let begin: Game | null = null;
      randomPlay(seed, Array.from({ length: 200 }, (_, i) => (i * 7919 + seed) % 100003), (g) => {
        if (!begin && stageOf(g) === 2) begin = g;
      });
      if (!begin) continue;
      found++;
      const g: Game = begin;
      const was = JSON.stringify(g);
      const again = fromStage(g, 99);
      expect(JSON.stringify(g)).toBe(was);
      expect(again).toMatchObject({ cells: g.cells, score: g.score, used: g.used, log: g.log });
      expect(again.snips).toBeGreaterThanOrEqual(2);
      expect(status(again)).toBe('playing');
      expect(fromStage(g, 99)).toEqual(again);
      expect(fromStage(g, 100).tray).not.toEqual(again.tray);
    }
    expect(found).toBeGreaterThan(0);
  });
});

describe('levels', () => {
  it('has whole chapters of fifteen, each with a colour', () => {
    expect(LEVELS.length).toBe(CHAPTERS * PER_CHAPTER);
    expect(CHAPTER_PAPER).toHaveLength(CHAPTERS);
  });
  it('starts at rest: no twins are waiting on any board', () => {
    LEVELS.forEach((l, i) => {
      const g = levelGame(l);
      const open = [...blobsOf(g).values()].map((c) => shapeKey(points(g, c))).filter((k) => !g.used.includes(k));
      expect(new Set(open).size, `level ${i + 1}`).toBe(open.length);
    });
  });
  it('can be solved, every one, with the stored steps', () => {
    LEVELS.forEach((l, i) => {
      let g = levelGame(l);
      for (const { step } of solutionPath(l)) {
        if (step.kind === 'x') g = snip(g, step.cells[0]!).game;
        else {
          const slot = g.tray.findIndex((p) => p?.kind === step.kind);
          expect(isNext(g, slot), `level ${i + 1}`).toBe(true);
          expect(slot, `level ${i + 1}`).toBeGreaterThanOrEqual(0);
          const x = Math.min(...step.cells.map((c) => c % g.w));
          const y = Math.min(...step.cells.map((c) => Math.floor(c / g.w)));
          const fits = [0, 1, 2, 3].some((rot) => fit(g, { ...g.tray[slot]!, rot }, x, y)?.sort((a, b) => a - b).join() === step.cells.join());
          expect(fits, `level ${i + 1}`).toBe(true);
          g = place(g, slot, step.cells).game;
        }
      }
      expect(status(g), `level ${i + 1}`).toBe('won');
    });
  });
  it('finds the way back for a hint after a wrong move', () => {
    const l = LEVELS[1]!;
    const g = levelGame(l);
    const wrong = place(g, 0, [22]).game;
    expect(hintFor(l, wrong, [g])).toEqual({ undo: 1, step: solutionPath(l)[0]!.step });
  });
});

it('lets a piece go in place of its twin where pieces go in order', () => {
  const g = levelGame({ b: 'oo.../...../....o', p: '221', o: 1, a: [] });
  expect([0, 1, 2].map((i) => isNext(g, i))).toEqual([true, true, false]);
  const after = place(g, 1, [10, 11]).game;
  expect([0, 1, 2].map((i) => isNext(after, i))).toEqual([true, false, false]);
});

it('a hint takes nothing back that was not wrong, and following it always solves the level', () => {
  let kept = 0;
  LEVELS.forEach((l, n) => {
    const start = levelGame(l);
    // Any piece of the solution first, wherever that is possible.
    for (const { step } of solutionPath(l)) {
      const slot = start.tray.findIndex((p, i) => p?.kind === step.kind && isNext(start, i));
      if (step.kind === 'x' || slot < 0 || step.cells.some((c) => start.cells[c] !== EMPTY)) continue;
      const line = [start, place(start, slot, step.cells).game];
      const first = hintFor(l, line[1]!, [start])!;
      if (!first.undo) kept++;
      for (let i = 0; i < 40 && status(line.at(-1)!) !== 'won'; i++) {
        const h = hintFor(l, line.at(-1)!, line.slice(0, -1))!;
        line.length -= h.undo;
        const g = line.at(-1)!;
        line.push(h.step.kind === 'x' ? snip(g, h.step.cells[0]!).game : place(g, g.tray.findIndex((p, k) => p?.kind === h.step.kind && isNext(g, k)), h.step.cells).game);
      }
      expect(status(line.at(-1)!), `level ${n + 1}`).toBe('won');
    }
  });
  expect(kept).toBeGreaterThan(300);
  // Level 16: two bars alike. The second one may go down first, the hint then goes on from there.
  const l = LEVELS[15]!;
  const [a, b] = solutionPath(l).map((p) => p.step);
  const g = levelGame(l);
  expect(hintFor(l, place(g, 1, b!.cells).game, [g])).toEqual({ undo: 0, step: a });
});
