import type { Mat3 } from '../engine/types';

/** Small 3D helpers for the drawings. World: x across, y up, z away from the viewer. */
export type P3 = [number, number, number];
export type P2 = [number, number];

const C = Math.cos(Math.PI / 6);
const S = 0.5;

/** Seen from the front right, a little above. Screen y grows downwards. */
export const project = ([x, y, z]: P3): P2 => [(x + z) * C, (x - z) * S - y];

/** Points towards the viewer. */
const VIEW: P3 = [0.577, 0.577, -0.577];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const apply = (R: Mat3, p: P3): P3 => [
  R[0] * p[0] + R[1] * p[1] + R[2] * p[2],
  R[3] * p[0] + R[4] * p[1] + R[5] * p[2],
  R[6] * p[0] + R[7] * p[1] + R[8] * p[2],
];

type Quat = [number, number, number, number];

const det = (m: Mat3) =>
  m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);

function toQuat(m0: Mat3): Quat {
  // A box looks the same mirrored, so a mirrored pose can be drawn as a plain turn.
  const m = (det(m0) < 0 ? m0.map((v, i) => (i % 3 === 2 ? -v : v)) : m0) as Mat3;
  const tr = m[0] + m[4] + m[8];
  let q: Quat;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    q = [s / 4, (m[7] - m[5]) / s, (m[2] - m[6]) / s, (m[3] - m[1]) / s];
  } else if (m[0] > m[4] && m[0] > m[8]) {
    const s = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2;
    q = [(m[7] - m[5]) / s, s / 4, (m[1] + m[3]) / s, (m[2] + m[6]) / s];
  } else if (m[4] > m[8]) {
    const s = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2;
    q = [(m[2] - m[6]) / s, (m[1] + m[3]) / s, s / 4, (m[5] + m[7]) / s];
  } else {
    const s = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2;
    q = [(m[3] - m[1]) / s, (m[2] + m[6]) / s, (m[5] + m[7]) / s, s / 4];
  }
  return q[0] < 0 ? (q.map((v) => -v) as Quat) : q;
}

function toMat([w, x, y, z]: Quat): Mat3 {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y),
  ];
}

/** The pose part of the way from standing (t = 0) to R (t = 1). */
export function turnTo(R: Mat3, t: number): Mat3 {
  const q = toQuat(R);
  const a = Math.acos(Math.min(1, q[0]));
  if (a < 1e-4) return toMat([1, 0, 0, 0]);
  const k = Math.sin(a * t) / Math.sin(a);
  return toMat([Math.cos(a * t), q[1] * k, q[2] * k, q[3] * k]);
}

export type Face = { pts: P3[]; n: P3; axis: 0 | 1 | 2; side: 1 | -1 };

/** The faces of a turned box that the viewer can see. dims are (w, h, d). */
export function boxFaces(dims: P3, R: Mat3, at: P3): Face[] {
  const out: Face[] = [];
  for (const axis of [0, 1, 2] as const)
    for (const side of [1, -1] as const) {
      const n0: P3 = [0, 0, 0];
      n0[axis] = side;
      const n = apply(R, n0);
      if (dot(n, VIEW) < 0.002) continue;
      const u = ((axis + 1) % 3) as 0 | 1 | 2;
      const v = ((axis + 2) % 3) as 0 | 1 | 2;
      const pts = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => {
        const p: P3 = [0, 0, 0];
        p[axis] = (side * dims[axis]) / 2;
        p[u] = (a * dims[u]) / 2;
        p[v] = (b * dims[v]) / 2;
        const w = apply(R, p);
        return [w[0] + at[0], w[1] + at[1], w[2] + at[2]] as P3;
      });
      out.push({ pts, n, axis, side });
    }
  return out;
}

/** The part of a polygon on one side of the wall at z = 0. */
export function clipZ(pts: P3[], beyond: boolean): P3[] {
  const inside = (p: P3) => (beyond ? p[2] >= 0 : p[2] <= 0);
  const out: P3[] = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length]!;
    if (inside(p)) out.push(p);
    if (inside(p) !== inside(q)) {
      const t = p[2] / (p[2] - q[2]);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 0]);
    }
  });
  return out;
}

export const pathOf = (pts: P2[], close = true) =>
  pts.length ? pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('') + (close ? 'Z' : '') : '';

/** A strip of parcel tape across a face, through its middle. */
export function tapeStrip(f: Face): P3[] | null {
  // Runs over the top and down the front, like a sealed parcel.
  if (f.axis === 0) return null;
  const [a, b, c, d] = f.pts as [P3, P3, P3, P3];
  const mix = (p: P3, q: P3, t: number): P3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  // Corner order is (u, v): for axis 1 u is depth and v is width; for axis 2 u is width and v is height.
  return f.axis === 1
    ? [mix(a, d, 0.44), mix(b, c, 0.44), mix(b, c, 0.56), mix(a, d, 0.56)]
    : [mix(a, b, 0.44), mix(a, b, 0.56), mix(d, c, 0.56), mix(d, c, 0.44)];
}

export function bounds(pts: P2[]) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** The outline round a handful of points. */
export function hull(pts: P2[]): P2[] {
  const q = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (list: P2[]) => {
    const out: P2[] = [];
    for (const p of list) {
      for (let n = out.length; n > 1; n = out.length) {
        const [a, b] = [out[n - 2]!, out[n - 1]!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-6) break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...side(q), ...side(q.reverse())];
}
