import { describe, expect, it } from 'vitest';
import { Band, BAND_ROWS, COLS, YARN, bandGrid, gridPaths, kilimSvg } from '../src/core/kilim';
import { EMPTY, finish, readSave, streak } from '../src/core/save';
import { STRINGS, clock, nameOf } from '../src/core/i18n';
import { MOTIFS, TRADITIONAL_IDS } from '../src/core/motifs';
import { dailyRun, makeRun, motifsIn } from '../src/core/levels';

const band = (o: Partial<Band> = {}): Band => ({ id: 'a', mode: 'match', tight: 1, day: '2026-12-25', ms: 60000, snags: 0, seed: 5, motifs: ['goz', 'n3'], ...o });

describe('kilim', () => {
  it('weaves full bands in known yarns, whatever the game', () => {
    for (const mode of ['match', 'trail', 'thread', 'race', 'daily'] as const) for (let seed = 0; seed < 60; seed++) {
      const g = bandGrid(band({ mode, seed, snags: seed % 20, motifs: motifsIn(mode === 'daily' ? dailyRun('2026-12-25') : makeRun(mode, 2, seed)) }));
      expect(g.length).toBe(BAND_ROWS);
      for (const row of g) { expect(row.length).toBe(COLS); for (const c of row) expect(YARN).toHaveProperty(c); }
    }
  });
  it('shows snags and is otherwise always the same', () => {
    expect(bandGrid(band())).toEqual(bandGrid(band()));
    expect(bandGrid(band({ snags: 3 }))).not.toEqual(bandGrid(band()));
  });
  it('covers every stitch exactly once', () => {
    const area = gridPaths(bandGrid(band()), 1).flatMap((p) => [...p.d.matchAll(/M\S+ \S+h(\S+?)v1h/g)].map((x) => Number(x[1]))).reduce((a, b) => a + b, 0);
    expect(area).toBe(COLS * BAND_ROWS);
    expect(kilimSvg([band(), band()]).svg).toContain('</svg>');
  });
});

describe('save', () => {
  it('keeps the chosen board and falls back to auto', () => {
    expect(readSave(JSON.stringify({ settings: { board: 'light' } })).settings.board).toBe('light');
    expect(readSave(JSON.stringify({ settings: { board: 'pink' } })).settings.board).toBe('auto');
  });

  it('survives rubbish', () => {
    for (const x of [null, '', '{', '[]', '3', '"a"', '{"settings":7,"bands":[1,{}],"words":[],"best":null}']) expect(readSave(x).v).toBe(1);
    expect(readSave('{"bands":[{"bad":1}],"words":{"goz":"ufo","x":3}}')).toMatchObject({ bands: [], words: { goz: 'ufo' } });
  });
  it('round-trips', () => {
    const s = finish(EMPTY, band()).save;
    expect(readSave(JSON.stringify(s))).toEqual(s);
  });
  it('keeps the best time and says so only when it is beaten', () => {
    const a = finish(EMPTY, band());
    expect(a.result.isBest).toBe(false);
    const b = finish(a.save, band({ ms: 50000 }));
    expect(b.result.isBest).toBe(true);
    expect(finish(b.save, band({ ms: 70000 })).save.best['match-1']).toBe(50000);
  });
  it('keeps the first daily result of the day', () => {
    const a = finish(EMPTY, band({ mode: 'daily' })).save;
    expect(finish(a, band({ mode: 'daily', ms: 1 })).save.daily['2026-12-25'].ms).toBe(60000);
  });
  it('counts days in a row across a year end', () => {
    const d = Object.fromEntries(['2026-12-30', '2026-12-31', '2027-01-01'].map((k) => [k, { ms: 1, snags: 0 }]));
    expect(streak(d, '2027-01-01')).toBe(3);
    expect(streak(d, '2027-01-02')).toBe(3);
    expect(streak(d, '2027-01-03')).toBe(0);
  });
});

describe('words', () => {
  it('has the same shape in both languages', () => {
    const shape = (x: unknown): unknown => (x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])) : typeof x);
    expect(shape(STRINGS.tr)).toEqual(shape(STRINGS.en));
    for (const l of ['en', 'tr'] as const) expect(Object.keys(STRINGS[l].motifs).sort()).toEqual([...TRADITIONAL_IDS].sort());
  });
  it('puts the players’ own word first', () => {
    expect(nameOf('goz', {}, STRINGS.en)).toBe('Eye');
    expect(nameOf('goz', { goz: 'ufo' }, STRINGS.en)).toBe('ufo');
    expect(nameOf('goz~', {}, STRINGS.en)).toBeNull();
    expect(Object.keys(MOTIFS).length).toBe(32);
  });
  it('writes clocks', () => { expect(clock(59600)).toBe('1:00'); expect(clock(61000)).toBe('1:01'); });
});
