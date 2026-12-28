/** Turns a set of grid cells into one smooth paper outline: an SVG path with rounded corners. */
type V = [number, number];

/**
 * @param cells  cells as [x, y]
 * @param u      cell size in px
 * @param inset  gap kept free along every edge
 * @param r      radius of outer corners
 * @param q      radius of inner corners
 * @param shift  moves the drawing right and down, in px. Cells must stay whole numbers.
 */
export function outline(cells: readonly (readonly [number, number])[], u: number, inset: number, r: number, q: number, shift = 0): string {
  const has = new Set(cells.map(([x, y]) => `${x},${y}`));
  // Edges run clockwise, so paper is always on the right-hand side. Start point -> end points.
  const next = new Map<string, V[]>();
  const add = (x1: number, y1: number, x2: number, y2: number) => {
    const k = `${x1},${y1}`;
    const list = next.get(k);
    if (list) list.push([x2, y2]);
    else next.set(k, [[x2, y2]]);
  };
  for (const [x, y] of cells) {
    if (!has.has(`${x},${y - 1}`)) add(x, y, x + 1, y);
    if (!has.has(`${x + 1},${y}`)) add(x + 1, y, x + 1, y + 1);
    if (!has.has(`${x},${y + 1}`)) add(x + 1, y + 1, x, y + 1);
    if (!has.has(`${x - 1},${y}`)) add(x, y + 1, x, y);
  }
  let d = '';
  while (next.size) {
    const [k0, list0] = next.entries().next().value as [string, V[]];
    const start = k0.split(',').map(Number) as V;
    const ring: V[] = [start];
    let from: V = start;
    let to = list0.shift()!;
    if (!list0.length) next.delete(k0);
    while (to[0] !== start[0] || to[1] !== start[1]) {
      ring.push(to);
      const k = `${to[0]},${to[1]}`;
      const list = next.get(k)!;
      const dir: V = [to[0] - from[0], to[1] - from[1]];
      // Where two cells meet only at a corner, turn right to stay on the same cell.
      let i = 0;
      if (list.length > 1) i = Math.max(0, list.findIndex(([x, y]) => x - to[0] === -dir[1] && y - to[1] === dir[0]));
      const [n] = list.splice(i, 1);
      if (!list.length) next.delete(k);
      from = to;
      to = n!;
    }
    // Keep only real corners.
    const n = ring.length;
    const corners: { p: V; a: V; b: V; outer: boolean }[] = [];
    for (let i = 0; i < n; i++) {
      const p = ring[i]!;
      const prev = ring[(i + n - 1) % n]!;
      const nx = ring[(i + 1) % n]!;
      const a: V = [p[0] - prev[0], p[1] - prev[1]];
      const b: V = [nx[0] - p[0], nx[1] - p[1]];
      const cross = a[0] * b[1] - a[1] * b[0];
      if (cross === 0) continue;
      // Inward normal of a clockwise edge (dx, dy) is (-dy, dx).
      const c: V = [p[0] * u + (-a[1] - b[1]) * inset + shift, p[1] * u + (a[0] + b[0]) * inset + shift];
      corners.push({ p: c, a, b, outer: cross > 0 });
    }
    corners.forEach(({ p, a, b, outer }, i) => {
      const s = outer ? r : q;
      const f = (v: number) => Math.round(v * 100) / 100;
      d += `${i ? 'L' : 'M'}${f(p[0] - a[0] * s)} ${f(p[1] - a[1] * s)}A${f(s)} ${f(s)} 0 0 ${outer ? 1 : 0} ${f(p[0] + b[0] * s)} ${f(p[1] + b[1] * s)}`;
    });
    d += 'Z';
  }
  return d;
}

/** Slanted lines over a box of w by h, `step` apart. Cut to a shape they mark one that is used up. */
export function stripes(w: number, h: number, step: number, x0 = 0, y0 = 0): string {
  let d = '';
  for (let x = -h; x < w; x += step) d += `M${x0 + x} ${y0 + h}L${x0 + x + h} ${y0}`;
  return d;
}
