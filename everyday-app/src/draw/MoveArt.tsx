import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { PITCH } from '../engine/solve';
import type { Item, Mat3, PartResult, Place } from '../engine/types';
import { useProgress } from '../ui/kit';
import { useEnv } from '../ui/env';
import { useTheme, type Palette } from '../ui/theme';
import { apply, bounds, boxFaces, clipZ, hull, pathOf, project, tapeStrip, turnTo, type P2, type P3 } from './iso';

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
/** Where p lies between a and b, eased. */
const span = (p: number, a: number, b: number) => ease(clamp((p - a) / (b - a)));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

type Props = { item: Item; place: Place; part: PartResult; width: number; height: number; label: string; replayKey?: number };

/** Draws how the thing gets past one place, or where it gets stuck. */
export function MoveArt(props: Props) {
  const { calm } = useEnv();
  const flat = props.part.part === 'turn';
  // Seen from the side, unless it is the width that stops it.
  const climb = props.place.kind === 'stairs' && !flat && (props.place.m.w?.mm ?? 0) >= props.part.pose.ext[0];
  const p = useProgress(flat ? 2600 : 2200, `${props.place.id}${props.part.part}${props.replayKey}`, calm, flat ? 0.55 : 0.72);
  return (
    <View accessible role="img" accessibilityLabel={props.label} style={{ width: props.width, height: props.height }}>
      {flat ? <CornerPlan {...props} p={p} /> : climb ? <Climb {...props} p={p} /> : <Passage {...props} p={p} />}
    </View>
  );
}

const shades = (c: Palette) => [c.cardDark, c.card, c.cardMid] as const;

function Passage({ item, place, part, width, height, p }: Props & { p: number }) {
  const c = useTheme();
  const dims: P3 = [item.w.mm, item.h.mm, item.d.mm];
  const { pose } = part;
  const passes = part.margin >= 0;
  const inside = part.part === 'inside';
  const v = (k: 'w' | 'h' | 'd' | 'dw' | 'dh') => place.m[k]?.mm ?? 0;
  const W = inside ? v('w') : v('dw') || v('w');
  const H = inside ? v('h') : v('dh') || v('h');
  const D = v('d');

  const half = Math.max(dims[2], pose.ext[2]) / 2;
  const start = -(half + Math.max(250, half * 0.35));
  const reach = inside ? (passes ? D / 2 : -pose.ext[2] / 2 + Math.min(D * 0.25, 160)) : passes ? pose.ext[2] / 2 + 120 : -pose.ext[2] / 2;

  const scene = useMemo(() => {
    const m = inside ? 0 : 320;
    const wall: P3[] = [[-W / 2 - m, 0, 0], [W / 2 + m, 0, 0], [W / 2 + m, H + m * 0.7, 0], [-W / 2 - m, H + m * 0.7, 0]];
    const hole: P3[] = [[-W / 2, 0, 0], [W / 2, 0, 0], [W / 2, H, 0], [-W / 2, H, 0]];
    const back = hole.map(([x, y]) => [x, y, D] as P3);
    const corners: P3[] = [];
    const add = (e: P3, z: number) => {
      for (const x of [-1, 1]) for (const y of [0, 1]) for (const k of [-1, 1]) corners.push([(x * e[0]) / 2, y * e[1], z + (k * e[2]) / 2]);
    };
    add(dims, start);
    add(pose.ext, start);
    add(pose.ext, reach);
    const all = [...wall, ...(inside ? back : []), ...corners].map(project);
    return { wall, hole, back, box: bounds(all) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H, D, inside, start, reach, ...dims, ...pose.ext]);

  const pad = 14;
  const k = Math.min((width - pad * 2) / scene.box.w, (height - pad * 2) / scene.box.h);
  const ox = (width - scene.box.w * k) / 2 - scene.box.x * k;
  const oy = (height - scene.box.h * k) / 2 - scene.box.y * k;
  const at = (q: P3): P2 => {
    const [x, y] = project(q);
    return [x * k + ox, y * k + oy];
  };
  const path = (pts: P3[], close = true) => pathOf(pts.map(at), close);

  const turn = span(p, 0.12, 0.42);
  const go = span(p, 0.45, 0.95);
  const R = turnTo(pose.R, turn);
  // Rest on the floor whatever the angle.
  const rise = (Math.abs(R[3]) * dims[0] + Math.abs(R[4]) * dims[1] + Math.abs(R[5]) * dims[2]) / 2;
  const pos: P3 = [0, rise, mix(start, reach, go)];
  const faces = boxFaces(dims, R, pos);
  const fill = shades(c);
  const draw = (beyond: boolean | null) =>
    faces.map((f, i) => {
      const pts = beyond === null ? f.pts : clipZ(f.pts, beyond);
      if (pts.length < 3) return null;
      const strip = tapeStrip(f);
      const sp = strip && (beyond === null ? strip : clipZ(strip, beyond));
      return (
        <G key={i}>
          <Path d={path(pts)} fill={fill[f.axis]} stroke={fill[f.axis]} strokeWidth={0.75} strokeLinejoin="round" />
          {sp && sp.length > 2 && <Path d={path(sp)} fill={c.tapeLight} opacity={f.axis === 1 ? 0.95 : 0.8} />}
        </G>
      );
    });

  const e = pose.ext;
  const footprint: P3[] = [
    [-e[0] / 2, 0, pos[2] - e[2] / 2], [e[0] / 2, 0, pos[2] - e[2] / 2], [e[0] / 2, 0, pos[2] + e[2] / 2], [-e[0] / 2, 0, pos[2] + e[2] / 2],
  ];
  const stopped = !passes && p > 0.93;
  // The shape that would have to pass, drawn where it hits.
  const cut: P3[] = [[-e[0] / 2, 0, 0], [e[0] / 2, 0, 0], [e[0] / 2, e[1], 0], [-e[0] / 2, e[1], 0]];
  const edge = Math.max(3, Math.min(6, k * 45));

  return (
    <Svg width={width} height={height}>
      {inside ? (
        <>
          <Path d={path([scene.hole[0]!, scene.hole[1]!, scene.back[1]!, scene.back[0]!])} fill={c.sunk} />
          <Path d={path([scene.hole[0]!, scene.hole[3]!, scene.back[3]!, scene.back[0]!])} fill={c.line} />
          <Path d={path(scene.back)} fill={c.surface} />
          <Path d={path(footprint)} fill={c.ink} opacity={0.1 * turn} />
          {draw(null)}
          <Path d={path([scene.hole[3]!, scene.back[3]!, scene.back[2]!, scene.hole[2]!], false)} stroke={c.tape} strokeWidth={edge * 0.5} fill="none" strokeLinejoin="round" />
          <Path d={path([scene.hole[1]!, scene.back[1]!, scene.back[2]!], false)} stroke={c.tape} strokeWidth={edge * 0.5} fill="none" strokeLinejoin="round" />
          <Path d={path(scene.hole)} stroke={c.tape} strokeWidth={edge} fill="none" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <Path d={path(footprint)} fill={c.ink} opacity={0.08} />
          {draw(true)}
          <Path d={path(scene.wall) + path(scene.hole)} fillRule="evenodd" fill={c.surface} stroke={c.line} strokeWidth={1} />
          <Path d={path(scene.hole)} stroke={c.tape} strokeWidth={edge} fill="none" strokeLinejoin="round" />
          {draw(false)}
        </>
      )}
      {stopped && <Path d={path(cut)} fill={c.bad} fillOpacity={0.18} stroke={c.bad} strokeWidth={3} strokeDasharray="7 5" strokeLinejoin="round" />}
    </Svg>
  );
}

/** Up the stairs, from the side. The engine's own model: steps 21 up and 28 along, headroom straight up. */
function Climb({ item, place, part, width, height, p }: Props & { p: number }) {
  const c = useTheme();
  const { pose } = part;
  const h = place.m.h?.mm ?? 2000;
  const passes = part.margin >= 0;
  const dims: P3 = [item.w.mm, item.h.mm, item.d.mm];
  const slope = PITCH;
  const floor = (z: number) => Math.max(0, z * slope);
  /** Corners of the side view, around the middle, as [along, up]. */
  const outline = (R: Mat3): P2[] =>
    hull([-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((d) => {
      const q = apply(R, [(a * dims[0]) / 2, (b * dims[1]) / 2, (d * dims[2]) / 2]);
      return [q[2], q[1]] as P2;
    }))));
  const lift = (o: P2[], z: number) => Math.max(...o.map((q) => floor(z + q[0]) - q[1]));

  const end = useMemo(() => {
    const o = outline(pose.R);
    const goal = pose.ext[2] / 2 + 560;
    if (passes) return { z: goal, hit: null as P2 | null };
    for (let z = -pose.ext[2]; z < goal; z += 20) {
      const y = lift(o, z);
      const hit = o.find((q) => z + q[0] > 0 && y + q[1] > h + (z + q[0]) * slope);
      if (hit) return { z, hit: [z + hit[0], y + hit[1]] as P2 };
    }
    return { z: goal, hit: null };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [part, h, ...dims]);

  const half = Math.max(dims[2], pose.ext[2]) / 2;
  const from = -half - 120;
  const left = from - half - 80;
  const right = Math.max(pose.ext[2] + 760, 1700);
  const top = Math.max(h + right * slope, dims[1]);
  const pad = 10;
  const k = Math.min((width - pad * 2) / (right - left), (height - pad * 2) / top);
  const ox = (width - (right - left) * k) / 2;
  const oy = height - (height - top * k) / 2;
  const at = ([z, y]: P2): P2 => [ox + (z - left) * k, oy - y * k];
  const path = (q: P2[], close = true) => pathOf(q.map(at), close);

  const o = outline(turnTo(pose.R, span(p, 0.1, 0.4)));
  const z = mix(from, end.z, span(p, 0.42, 0.96));
  const y = lift(o, z);
  const body = o.map((q) => [q[0] + z, q[1] + y] as P2);
  // Parcel tape round the middle, across the long way.
  const strip = (): P2[] | null => {
    if (body.length !== 4) return null;
    const far = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const [q0, q1, q2, q3] = (far(body[0]!, body[1]!) > far(body[1]!, body[2]!) ? body : [body[1]!, body[2]!, body[3]!, body[0]!]) as [P2, P2, P2, P2];
    const part = (a: P2, b: P2, t: number): P2 => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
    return [part(q0, q1, 0.45), part(q0, q1, 0.55), part(q3, q2, 0.55), part(q3, q2, 0.45)];
  };
  const band = strip();
  const treads: P2[] = [[left, 0]];
  for (let i = 1; i * 280 <= right; i++) treads.push([i * 280, (i - 1) * 210], [i * 280, i * 210]);
  const last = treads[treads.length - 1]!;
  treads.push([right, last[1]]);
  const line = Math.max(3.5, Math.min(6, k * 60));
  const done = end.hit && p > 0.93 ? at(end.hit) : null;
  return (
    <Svg width={width} height={height}>
      <Path d={path([...treads, [right, h + right * slope], [0, h], [left, h]])} fill={c.surface} />
      <Path d={path(body)} fill={c.card} stroke={c.cardMid} strokeWidth={1.5} strokeLinejoin="round" />
      {band && <Path d={path(band)} fill={c.tapeLight} />}
      <Path d={path(treads, false)} stroke={c.tape} strokeWidth={line} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Path d={path([[left, h], [0, h], [right, h + right * slope]], false)} stroke={c.tape} strokeWidth={line} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {done && <Circle cx={done[0]} cy={done[1]} r={13} fill={c.bad} fillOpacity={0.25} stroke={c.bad} strokeWidth={3} />}
    </Svg>
  );
}

function CornerPlan({ place, part, width, height, p }: Props & { p: number }) {
  const c = useTheme();
  const stairs = place.kind === 'stairs';
  const a = (stairs ? place.m.w?.mm : place.m.a?.mm) ?? 1000;
  const b = (stairs ? place.m.l?.mm : place.m.b?.mm) ?? 1000;
  const L = Math.max(part.pose.ext[0], part.pose.ext[2]);
  const t = Math.min(part.pose.ext[0], part.pose.ext[2]);
  const passes = part.margin >= 0;
  const len = Math.max(L * 1.55, Math.max(a, b) * 2);

  const pad = 12;
  const k = Math.min((width - pad * 2) / len, (height - pad * 2) / len);
  const ox = (width - len * k) / 2;
  const oy = (height - len * k) / 2;
  const at = (x: number, y: number): P2 => [ox + x * k, oy + y * k];

  // Slides through without turning when the second hallway takes its whole length.
  const slides = passes && t <= Math.min(a, b) && L <= b;
  // How far it can turn before the inner corner is in the way.
  const stop = useMemo(() => {
    if (passes) return 90;
    if (t > a) return -1;
    for (let d = 0; d <= 90; d += 0.5) {
      const s = Math.sin((d * Math.PI) / 180);
      const q = Math.cos((d * Math.PI) / 180);
      if (b * s + a * q - L * s * q < t) return Math.max(0, d - 0.5);
    }
    return 90;
  }, [passes, a, b, L, t]);

  const come = span(p, 0, 0.3);
  const swing = span(p, 0.3, 0.75);
  const leave = passes ? span(p, 0.75, 1) : 0;
  const deg = slides ? 0 : Math.max(0, stop) * swing;
  const th = (deg * Math.PI) / 180;
  const dx = (stop < 0 ? mix(len, len * 0.92, come) : mix(len - L * 0.6, 0, come));
  const dy = slides ? mix(0, len - t, span(p, 0.35, 1)) * 0.75 : mix(0, len - L, leave) * 0.9;
  const P: P2 = [L * Math.cos(th) + dx, dy];
  const Q: P2 = [dx, L * Math.sin(th) + dy];
  const n: P2 = [Math.sin(th) * t, Math.cos(th) * t];
  const quad: P2[] = [P, Q, [Q[0] + n[0], Q[1] + n[1]], [P[0] + n[0], P[1] + n[1]]];
  const m1: P2 = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2];
  const u: P2 = [Math.cos(th) * L * 0.05, -Math.sin(th) * L * 0.05];
  const strip: P2[] = [[m1[0] - u[0], m1[1] - u[1]], [m1[0] + u[0], m1[1] + u[1]], [m1[0] + u[0] + n[0], m1[1] + u[1] + n[1]], [m1[0] - u[0] + n[0], m1[1] - u[1] + n[1]]];
  const pt = (q: P2[]) => pathOf(q.map((z) => at(z[0], z[1])));
  const wall = Math.max(4, Math.min(7, k * 60));
  const [ix, iy] = at(b, a);
  const done = !passes && p > 0.8;
  return (
    <Svg width={width} height={height}>
      <Path d={pt([[0, 0], [len, 0], [len, a], [b, a], [b, len], [0, len]])} fill={c.surface} />
      <G>
        <Path d={pt(quad)} fill={c.card} stroke={c.cardMid} strokeWidth={1.5} strokeLinejoin="round" />
        <Path d={pt(strip)} fill={c.tapeLight} />
      </G>
      <Path d={pathOf([at(len, 0), at(0, 0), at(0, len)], false)} stroke={c.tape} strokeWidth={wall} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Path d={pathOf([at(len, a), at(b, a), at(b, len)], false)} stroke={c.tape} strokeWidth={wall} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      {done && <Circle cx={ix} cy={iy} r={13} fill={c.bad} fillOpacity={0.25} stroke={c.bad} strokeWidth={3} />}
    </Svg>
  );
}

/** The thing on its own, resizing as the numbers change. */
export function BoxArt({ w, d, h, width, height, label }: { w: number; d: number; h: number; width: number; height: number; label: string }) {
  const c = useTheme();
  const dims: P3 = [w, h, d];
  const faces = boxFaces(dims, [1, 0, 0, 0, 1, 0, 0, 0, 1], [0, h / 2, 0]);
  const all = faces.flatMap((f) => f.pts.map(project));
  const bb = bounds(all);
  // A steady scale up to a wardrobe's size, so a bag looks small and a sofa looks big.
  const k = Math.min((width - 16) / bb.w, (height - 16) / bb.h, Math.max(width, height) / 2300);
  const at = (q: P3): P2 => {
    const [x, y] = project(q);
    return [(x - bb.x - bb.w / 2) * k + width / 2, (y - bb.y - bb.h / 2) * k + height / 2];
  };
  const fill = shades(c);
  const g = 60 / Math.max(k * 12, 1);
  const base: P3[] = [[-w / 2 - g, 0, -d / 2 - g], [w / 2 + g, 0, -d / 2 - g], [w / 2 + g, 0, d / 2 + g], [-w / 2 - g, 0, d / 2 + g]];
  return (
    <View accessible role="img" accessibilityLabel={label}>
      <Svg width={width} height={height}>
        <Path d={pathOf(base.map(at))} fill="none" stroke={c.tape} strokeWidth={4} strokeLinejoin="round" />
        {faces.map((f, i) => {
          const strip = tapeStrip(f);
          return (
            <G key={i}>
              <Path d={pathOf(f.pts.map(at))} fill={fill[f.axis]} stroke={fill[f.axis]} strokeWidth={0.75} strokeLinejoin="round" />
              {strip && <Path d={pathOf(strip.map(at))} fill={c.tapeLight} opacity={f.axis === 1 ? 0.95 : 0.8} />}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}
