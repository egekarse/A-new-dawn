import type { Mat3, Move, Pose, Turn } from './types';

/**
 * Geometry only. Everything here works on plain numbers in mm.
 *
 * Item axes are ordered (w, h, d): across, up, front to back.
 * World axes are (x, y, z): across the opening, up, in the direction of travel.
 */
export type V3 = [number, number, number];

const RAD = Math.PI / 180;

/** How far each fitting pose may lean when an item must not lie down. */
export const MAX_TILT = 45;

/** World axis of each item axis, for the six ways a box can sit square. */
const SQUARE: { perm: V3; upright: boolean }[] = [
  { perm: [0, 1, 2], upright: true },
  { perm: [2, 1, 0], upright: true },
  { perm: [1, 0, 2], upright: false },
  { perm: [2, 0, 1], upright: false },
  { perm: [0, 2, 1], upright: false },
  { perm: [1, 2, 0], upright: false },
];

function permMatrix(p: V3): Mat3 {
  const R: Mat3 = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  p.forEach((world, item) => (R[world * 3 + item] = 1));
  return R;
}

function mul(A: Mat3, B: Mat3): Mat3 {
  const o = new Array(9).fill(0) as Mat3;
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3]! * B[c]! + A[r * 3 + 1]! * B[3 + c]! + A[r * 3 + 2]! * B[6 + c]!;
  return o;
}

export function rot(axis: 0 | 1 | 2, deg: number): Mat3 {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  if (axis === 0) return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axis === 1) return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

/** Outer size of a turned box. */
export function extents(R: Mat3, d: V3): V3 {
  return [0, 1, 2].map(
    (r) => Math.abs(R[r * 3]!) * d[0] + Math.abs(R[r * 3 + 1]!) * d[1] + Math.abs(R[r * 3 + 2]!) * d[2],
  ) as V3;
}

const slack = (e: V3, c: V3) => Math.min(c[0] - e[0], c[1] - e[1], c[2] - e[2]);

/** `stand`: it goes in lying and has to be stood up inside, which takes this much height. */
export type Fit = { margin: number; pose: Pose; stand?: number };

/** Which way a square pose is described: standing, quarter turn, on its side, on its end. */
function squareMove(perm: V3, d: V3, travel: boolean): Move {
  const up = perm.indexOf(1); // item axis that points up
  if (up === 1) return perm[0] === 0 ? 'asis' : travel ? 'quarter' : 'quarter';
  const longest = d.indexOf(Math.max(...d));
  return up === longest ? 'end' : 'side';
}

const pose = (move: Move, R: Mat3, angle: number, d: V3): Pose => ({ move, R, angle, ext: extents(R, d) });

/** Best square pose. Prefers poses in the order people would try them: a later pose must win by 1 mm. */
export function squareFit(d: V3, c: V3, turn: Turn, opts: { yaw?: boolean } = {}): Fit | null {
  let best: Fit | null = null;
  let firstOk: Fit | null = null;
  for (const s of SQUARE) {
    if (!s.upright && turn !== 'any') continue;
    if (opts.yaw === false && s.perm[0] !== 0) continue;
    const R = permMatrix(s.perm);
    const m = slack(extents(R, d), c);
    const fit = { margin: m, pose: pose(squareMove(s.perm, d, c[2] === Infinity), R, 0, d) };
    if (!best || m > best.margin + 1) best = fit;
    if (!firstOk && m >= COMFORT) firstOk = fit;
  }
  // The simplest pose with comfortable room beats an awkward pose with more room.
  return firstOk ?? best;
}

/** Room at which nobody needs a cleverer way of carrying it. */
export const COMFORT = 50;

/** A cleverer way of carrying it has to bring real room, unless the simple way does not work at all. */
const worthIt = (f: Fit, than: Fit) =>
  than.margin < 0 ? f.margin > than.margin + 2 : Math.min(f.margin, COMFORT) > than.margin + 15;

/** Golden section search for the maximum of f on [lo, hi]; f must have one peak there. */
function peak(f: (x: number) => number, lo: number, hi: number, it = 24): [number, number] {
  const g = 0.6180339887;
  let a = lo;
  let b = hi;
  let x1 = b - g * (b - a);
  let x2 = a + g * (b - a);
  let f1 = f(x1);
  let f2 = f(x2);
  for (let i = 0; i < it; i++) {
    if (f1 < f2) {
      a = x1;
      x1 = x2;
      f1 = f2;
      x2 = a + g * (b - a);
      f2 = f(x2);
    } else {
      b = x2;
      x2 = x1;
      f2 = f1;
      x1 = b - g * (b - a);
      f1 = f(x1);
    }
  }
  return f1 > f2 ? [x1, f1] : [x2, f2];
}

/** Coarse grid, then a golden section around the best cell. */
function search(f: (x: number) => number, lo: number, hi: number, cells: number): [number, number] {
  let bi = 0;
  let bv = -Infinity;
  const step = (hi - lo) / cells;
  for (let i = 0; i <= cells; i++) {
    const v = f(lo + i * step);
    if (v > bv) {
      bv = v;
      bi = i;
    }
  }
  const r = peak(f, Math.max(lo, lo + (bi - 1) * step), Math.min(hi, lo + (bi + 1) * step));
  return r[1] > bv ? r : [lo + bi * step, bv];
}

/** Lean about one world axis, starting from every square pose. */
export function tiltFit(d: V3, c: V3, turn: Turn, axes: (0 | 1 | 2)[], move: Move): Fit | null {
  let best: Fit | null = null;
  const worth = (f: Fit) => Math.min(f.margin, COMFORT);
  for (const s of SQUARE) {
    if (!s.upright && turn !== 'any') continue;
    const P = permMatrix(s.perm);
    const e = extents(P, d);
    for (const axis of axes) {
      if (axis !== 1 && turn === 'upright') continue;
      const max = axis !== 1 && turn === 'tilt' ? MAX_TILT : 90;
      const [i, j] = axis === 0 ? [1, 2] : axis === 1 ? [0, 2] : [0, 1];
      // Turning a square box by up to 90° mixes only the two sizes across the axis.
      const room = (x: number) => {
        const k = Math.cos(x * RAD);
        const n = Math.sin(x * RAD);
        return Math.min(c[axis] - e[axis], c[i]! - (k * e[i]! + n * e[j]!), c[j]! - (n * e[i]! + k * e[j]!));
      };
      let [ang, m] = search(room, 0, max, 30);
      // Nobody leans a thing further than it needs: stop at the first angle with comfortable room.
      const enough = Math.min(m - 0.5, COMFORT);
      for (let x = 2; x < ang; x++)
        if (room(x) >= enough) [ang, m] = [x, room(x)];
      if (ang > 1 && ang < 89) {
        const f: Fit = { margin: m, pose: pose(move, mul(rot(axis, ang), P), Math.min(ang, 90 - ang), d) };
        const gain = best ? worth(f) - worth(best) : Infinity;
        if (gain > 0.5 || (gain > -0.5 && f.pose.angle < best!.pose.angle - 1)) best = f;
      }
    }
  }
  return best;
}

/** Corner to corner: any rotation at all. Only for things that may lie any way. */
export function crossFit(d: V3, c: V3): Fit | null {
  const at = (x: number, y: number, z: number) => mul(rot(1, y), mul(rot(0, x), rot(2, z)));
  const [w, h, l] = d;
  // The outer size of at(x, y, z), written out: this runs thousands of times for each answer.
  const f = (x: number, y: number, z: number) => {
    const cx = Math.cos(x * RAD), sx = Math.sin(x * RAD);
    const cy = Math.cos(y * RAD), sy = Math.sin(y * RAD);
    const cz = Math.cos(z * RAD), sz = Math.sin(z * RAD);
    return Math.min(
      c[0] - Math.abs(cy * cz + sy * sx * sz) * w - Math.abs(-cy * sz + sy * sx * cz) * h - Math.abs(sy * cx) * l,
      c[1] - Math.abs(cx * sz) * w - Math.abs(cx * cz) * h - Math.abs(sx) * l,
      c[2] - Math.abs(-sy * cz + cy * sx * sz) * w - Math.abs(sy * sz + cy * sx * cz) * h - Math.abs(cy * cx) * l,
    );
  };
  let b: V3 = [0, 0, 0];
  let bv = -Infinity;
  for (let x = 0; x < 180; x += 12)
    for (let y = 0; y < 180; y += 12)
      for (let z = 0; z < 90; z += 12) {
        const v = f(x, y, z);
        if (v > bv) {
          bv = v;
          b = [x, y, z];
        }
      }
  for (let step = 6; step > 0.05; step /= 2) {
    let moved = true;
    while (moved) {
      moved = false;
      for (let ax = 0; ax < 3; ax++)
        for (const dir of [-step, step]) {
          const t: V3 = [...b];
          t[ax] = t[ax]! + dir;
          const v = f(...t);
          if (v > bv + 1e-6) {
            bv = v;
            b = t;
            moved = true;
          }
        }
    }
  }
  return { margin: bv, pose: pose('cross', at(...b), 0, d) };
}

/** Put a box inside a closed space (a lift, a car boot, a bag). */
export function insideFit(d: V3, c: V3, turn: Turn): Fit {
  const sq = squareFit(d, c, turn);
  if (sq && sq.margin >= COMFORT) return sq;
  let best = sq;
  const t = tiltFit(d, c, turn, [0, 1, 2], 'lean');
  if (t && (!best || worthIt(t, best))) best = t;
  // A box inside a box never has the larger sum of sides, nor the larger smallest side.
  const sum = (v: V3) => v[0] + v[1] + v[2];
  if (best && best.margin < 0 && turn === 'any' && sum(d) <= sum(c) && Math.min(...d) <= Math.min(...c)) {
    const x = crossFit(d, c);
    if (x && x.margin > best.margin + 2) best = x;
  }
  return best!;
}

/**
 * Through a door into a small closed space. Something that passes the door one way up and stands inside
 * another way up has to be swung over in between, and its corner then needs more height than it does standing.
 */
export function enterFit(d: V3, w: number, h: number, c: V3, turn: Turn, diag?: number): { through: Fit; inside: Fit } {
  const through = throughFit(d, w, h, turn, diag);
  const inside = insideFit(d, c, turn);
  // How well the door is passed with each side of the item pointing up.
  const pass: V3 = [-Infinity, -Infinity, -Infinity];
  const stay: ({ margin: number; perm: V3 } | null)[] = [null, null, null];
  for (const s of SQUARE) {
    if (!s.upright && turn !== 'any') continue;
    const e = extents(permMatrix(s.perm), d);
    const up = s.perm.indexOf(1) as 0 | 1 | 2;
    pass[up] = Math.max(pass[up], Math.min(w - e[0], h - e[1]));
    const m = slack(e, c);
    if (!stay[up] || (stay[up]!.margin < COMFORT && m > stay[up]!.margin + 1)) stay[up] = { margin: m, perm: s.perm };
  }
  if (diag !== undefined && turn === 'any') pass[0] = Math.max(pass[0], Math.min(w - Math.max(diag, leastDiag(d[2], d[1])), h - d[0]));
  const plain = Math.max(...pass);
  /** Room for getting it to stand with this side up: straight in, or swung over from another side. */
  const swing = (up: 0 | 1 | 2) => {
    let way = pass[up];
    let stand: number | undefined;
    for (const v of [0, 1, 2] as const) {
      if (v === up) continue;
      const need = Math.hypot(d[up], d[v]);
      // A tipped pass through the door counts as coming in on any side.
      const m = Math.min(through.margin > plain + 1 ? through.margin : pass[v], c[1] - need);
      if (m > way) {
        way = m;
        stand = need;
      }
    }
    return { way, stand };
  };
  let best: Fit | null = null;
  // As it stands first, then on end or on its side. Comfortable is good enough, as everywhere here.
  for (const up of [1, 0, 2] as const) {
    const q = stay[up];
    if (!q || (best && best.margin >= COMFORT)) continue;
    const s = swing(up);
    const way = s.way;
    let stand = s.stand;
    // Not worth mentioning when it can simply go in the way it will stand.
    if (pass[up] >= Math.min(q.margin, COMFORT)) stand = undefined;
    const margin = Math.min(q.margin, way);
    if (!best || margin > best.margin + 1) best = { margin, pose: pose(squareMove(q.perm, d, false), permMatrix(q.perm), 0, d), ...(stand && { stand }) };
  }
  if (best!.margin < COMFORT) {
    // Leaning against a wall, or standing across the corners of the floor. Turned past its highest point it counts
    // as the side it came in on. Short of that it still has to be swung over, like any standing thing.
    for (const f of [tiltFit(d, c, turn, [0, 2], 'lean'), tiltFit(d, c, turn, [1], 'lean'), inside.pose.move === 'cross' ? inside : null]) {
      if (!f) continue;
      const steep = (k: 0 | 1 | 2) => Math.abs(f.pose.R[3 + k]!) / d[k];
      const up = ([0, 1, 2] as const).reduce((x, y) => (steep(y) > steep(x) ? y : x));
      // Only something that ends up standing square to the floor has room below it to be swung over first.
      const { way, stand } = f.pose.move !== 'cross' && steep(up) * d[up] > 0.999 ? swing(up) : { way: Math.max(pass[up], through.margin > plain + 1 ? through.margin : -Infinity), stand: undefined };
      const margin = Math.min(f.margin, way);
      const got: Fit = { ...f, margin, ...(stand && pass[up] < Math.min(f.margin, COMFORT) && { stand }) };
      if (worthIt(got, best!)) best = got;
    }
  }
  return { through, inside: best! };
}

/** A sofa cannot be narrower than the triangle its depth and height make. */
const leastDiag = (d: number, h: number) => (d * h) / Math.hypot(d, h);

/** Can this listed diagonal belong to this depth and height? A stale or mistyped one is left out. */
export const diagBelongs = (diag: number, d: number, h: number) => diag >= leastDiag(d, h) * 0.97;

/** Carry a box through a flat opening w × h, moving along z. */
export function throughFit(d: V3, w: number, h: number, turn: Turn, diag?: number): Fit {
  const c: V3 = [w, h, Infinity];
  const sq = squareFit(d, c, turn)!;
  if (sq.margin >= COMFORT) return sq;
  let best = sq;
  if (diag !== undefined && turn === 'any') {
    // Sofa profile: its narrowest breadth is the listed diagonal depth, not depth or height.
    const [L, H, D] = d;
    const breadth = Math.max(diag, leastDiag(D, H));
    const flat = Math.min(w - breadth, h - Math.hypot(D, H));
    const onEnd = Math.min(w - breadth, h - L);
    const m = Math.max(flat, onEnd);
    if (m > best.margin + 5) {
      const lean = Math.atan2(D, H) / RAD;
      const ang = Math.max(15, Math.min(60, 90 - lean));
      // Travelling lengthways with the back tipped over, or on end and swung round the frame.
      const R = flat >= onEnd ? mul(rot(2, ang), permMatrix([2, 1, 0])) : mul(rot(1, ang), permMatrix([1, 0, 2]));
      best = { margin: m, pose: pose('hook', R, ang, d) };
    }
  }
  if (best.margin < COMFORT) {
    // Something that may lie down gains nothing by tipping forwards; something that may not, does.
    const t = tiltFit(d, c, turn, turn === 'tilt' ? [0, 2] : [2], 'tilt');
    if (t && worthIt(t, best)) best = t;
  }
  return best;
}

/** Longest rectangle of thickness t that can be turned round a right-angled corner. */
export function cornerReach(a: number, b: number, t: number): number {
  if (t > Math.min(a, b)) return -Infinity;
  const g = (deg: number) => {
    const s = Math.sin(deg * RAD);
    const k = Math.cos(deg * RAD);
    return -(b * s + a * k - t) / (s * k);
  };
  return -search(g, 0.5, 89.5, 40)[1];
}

/** Does an L × t footprint get from a corridor a wide into one b wide? */
export function cornerPasses(a: number, b: number, L: number, t: number): { ok: boolean; turns: boolean } {
  const long = Math.max(L, t);
  const thin = Math.min(L, t);
  if (thin <= Math.min(a, b) && long <= Math.max(a, b)) return { ok: true, turns: false };
  return { ok: long <= cornerReach(a, b, thin), turns: true };
}

/** Spare room round a corner: how much bigger both sides of the footprint could be. */
export function cornerSlack(a: number, b: number, L: number, t: number): number {
  const long = Math.max(L, t);
  const thin = Math.min(L, t);
  const slide = Math.min(Math.min(a, b) - thin, Math.max(a, b) - long);
  // At each angle the turn needs long·s·k + thin ≤ b·s + a·k. Growing both sides by m adds m·(s·k + 1).
  const room = (deg: number) => {
    const s = Math.sin(deg * RAD);
    const k = Math.cos(deg * RAD);
    return -(b * s + a * k - thin - long * s * k) / (1 + s * k);
  };
  return Math.max(slide, -search(room, 0, 90, 40)[1]);
}

/** Take a box round a right-angled corner between corridors a and b wide, h high. */
export function cornerFit(d: V3, a: number, b: number, h: number, turn: Turn): Fit {
  let best: Fit | null = null;
  let firstOk: Fit | null = null;
  const consider = (f: Fit) => {
    if (!best || f.margin > best.margin + 1) best = f;
    if (!firstOk && f.margin >= COMFORT) firstOk = f;
  };
  for (const s of SQUARE) {
    if (!s.upright && turn !== 'any') continue;
    if (s.perm[2] === 0 && s.upright) continue; // a quarter turn is the same footprint
    const R = permMatrix(s.perm);
    const e = extents(R, d);
    const m = Math.min(cornerSlack(a, b, e[0], e[2]), h - e[1]);
    const sq = squareMove(s.perm, d, true);
    const turns = cornerPasses(a, b, e[0], e[2]).turns;
    consider({ margin: m, pose: pose(sq === 'asis' && turns ? 'swing' : sq, R, 0, d) });
  }
  if (firstOk) return firstOk;
  if (best!.margin < COMFORT && turn !== 'upright') {
    const flat: Fit = best!;
    // Raise one end: the footprint gets shorter while the height grows.
    for (const s of SQUARE) {
      if (!s.upright && turn !== 'any') continue;
      const P = permMatrix(s.perm);
      const e = extents(P, d);
      const axis = e[0] >= e[2] ? 2 : 0;
      const f = (x: number) => {
        const k = extents(mul(rot(axis, x), P), d);
        return Math.min(cornerSlack(a, b, k[0], k[2]), h - k[1]);
      };
      const [ang, m] = search(f, 2, turn === 'tilt' ? MAX_TILT : 80, 13);
      const f2: Fit = { margin: m, pose: pose('raise', mul(rot(axis, ang), P), ang, d) };
      if (worthIt(f2, flat) && f2.margin > best!.margin) best = f2;
    }
  }
  return best!;
}

/** Usual pitch of a house stair, as rise over run, and its cosine. */
const PITCH = 0.75;
const PITCH_COS = 0.8;
const PITCH_DEG = Math.atan(PITCH) / RAD;

/** Carry a box up a straight flight w wide with h of headroom above the steps. */
export function flightFit(d: V3, w: number, h: number, turn: Turn): Fit {
  let best: Fit | null = null;
  let along = 0;
  for (const s of SQUARE) {
    if (!s.upright && turn !== 'any') continue;
    const R = permMatrix(s.perm);
    const e = extents(R, d);
    // Kept level, the steps rise under its length. Tipped to the slope, it only needs the square headroom.
    const level = h - (e[1] + e[2] * PITCH);
    const sloped = turn === 'upright' ? -Infinity : h * PITCH_COS - e[1];
    // Leaned back on a trolley, a tall thing lies almost along the slope.
    const k = (MAX_TILT + PITCH_DEG) * RAD;
    const leaned = turn === 'upright' ? -Infinity : h * PITCH_COS - (e[2] * Math.sin(k) + e[1] * Math.cos(k));
    const room = Math.max(level, sloped, leaned);
    const m = Math.min(w - e[0], room);
    const ang = level >= 0 || level === room ? 0 : sloped === room ? -Math.round(PITCH_DEG) : MAX_TILT;
    const fit: Fit = { margin: m, pose: ang ? pose('tilt', mul(rot(0, ang), R), Math.abs(ang), d) : pose(squareMove(s.perm, d, true), R, 0, d) };
    if (m >= COMFORT && !ang) return fit;
    // When it has to follow the slope anyway, long side first is how people carry it.
    const [now, then] = [Math.min(m, COMFORT), best ? Math.min(best.margin, COMFORT) : -Infinity];
    if (now > then + 1 || (now > then - 1 && ang && e[2] > along + 1)) {
      best = fit;
      along = e[2];
    }
  }
  return best!;
}
