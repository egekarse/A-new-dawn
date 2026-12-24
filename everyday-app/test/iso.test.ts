import { expect, it } from 'vitest';
import { apply, boxFaces, clipZ, turnTo } from '../src/draw/iso';
import { throughFit, insideFit, extents, rot } from '../src/engine/solve';
import type { Mat3 } from '../src/engine/types';

it('turns to the pose the engine found, whatever it is', () => {
  const poses: Mat3[] = [
    throughFit([1200, 1900, 600], 800, 2000, 'upright').pose.R,
    throughFit([1900, 900, 700], 750, 2000, 'any').pose.R,
    throughFit([2200, 850, 950], 800, 2030, 'any', 740).pose.R,
    insideFit([1700, 10, 10], [1000, 1000, 1000], 'any').pose.R,
    rot(2, 30),
  ];
  for (const R of poses) {
    const M = turnTo(R, 1);
    const d: [number, number, number] = [300, 200, 100];
    extents(M, d).forEach((e, i) => expect(e).toBeCloseTo(extents(R, d)[i]!, 3));
    const I = turnTo(R, 0);
    expect(apply(I, [1, 2, 3])).toEqual([1, 2, 3]);
  }
});

it('shows three faces of a square box and splits it at the wall', () => {
  const f = boxFaces([2, 2, 2], turnTo(rot(0, 0), 0), [0, 1, 0]);
  expect(f.length).toBe(3);
  const top = f.find((x) => x.axis === 1)!;
  expect(clipZ(top.pts, true).length).toBe(4);
  expect(Math.max(...clipZ(top.pts, false).map((p) => p[2]))).toBe(0);
});
