// Draws the light, the offcuts and the rain of an opening chest (src/ui/Show.tsx) as a few large pictures, so that a slow phone only
// has to move some of them as a whole. Usage: node --experimental-strip-types tools/effects.mjs
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { ART } from '../src/ui/art.ts';
import { outline } from '../src/ui/outline.ts';

const out = new URL('../assets/show/', import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const PAPER = ['#FFB320', '#FB593D', '#F05491', '#3F58F4', '#0AB187', '#9149D8', '#23B9D6'];
const EDGE = ['#CF933A', '#CB4C40', '#C34881', '#394CCE', '#109179', '#7940B8', '#2396B7'];
// Always the same, so that a new run changes nothing.
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const save = (name, w, h, body, defs = '', wide = w) => writeFileSync(new URL(`${name}.png`, out), new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${defs}</defs>${body}</svg>`, { fitTo: { mode: 'width', value: wide } }).render().asPng());
const f = (x) => x.toFixed(1);

const fade = (id, stops) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="256" cy="256" r="256">${stops.map(([o, a, c = '#fff']) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const wedge = (cx, cy, r, a, half) => `M${cx} ${cy}L${f(cx + r * Math.sin(a - half))} ${f(cy - r * Math.cos(a - half))}L${f(cx + r * Math.sin(a + half))} ${f(cy - r * Math.cos(a + half))}Z`;
const turn = (n) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2);

save('glow', 256, 256, '<rect width="512" height="512" fill="url(#g)" transform="scale(.5)"/>', fade('g', [[0, 1], [0.25, 0.75], [0.6, 0.2], [1, 0]]));
save('ring', 512, 512, '<rect width="512" height="512" fill="url(#g)"/>', fade('g', [[0, 0], [0.72, 0], [0.9, 0.55], [0.95, 1], [0.975, 0.9], [1, 0]]));
save('rays', 512, 512, `<path d="${turn(14).map((a) => wedge(256, 256, 256, a, 0.105)).join('')}" fill="url(#g)"/>`, fade('g', [[0, 1], [0.3, 0.7], [1, 0]]));
// Those of the fullest chest have the colours of the logo.
const HUES = [0, 1, 2, 5, 3, 6, 4];
save('wheel', 512, 512, turn(14).map((a, i) => `<path d="${wedge(256, 256, 256, a, 0.13)}" fill="url(#g${HUES[i % 7]})"/>`).join(''), PAPER.map((c, i) => fade(`g${i}`, [[0, 1, '#fff'], [0.16, 0.95, c], [0.6, 0.6, c], [1, 0, c]])).join(''));
// Light that shoots up out of an open chest. Its foot is the middle of the lower edge.
save('beams', 720, 512, [-0.72, -0.44, -0.2, 0.05, 0.27, 0.5, 0.76].map((a, i) => `<path d="${wedge(360, 512, 508, a, i % 2 ? 0.05 : 0.085)}" fill="url(#b)"/>`).join(''), '<radialGradient id="b" gradientUnits="userSpaceOnUse" cx="360" cy="512" r="500"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#FFF3B0" stop-opacity=".9"/><stop offset="1" stop-color="#FFD94A" stop-opacity="0"/></radialGradient>');

const strip = (i, w, h) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${Math.min(w, h) * 0.3}" fill="${PAPER[i % 7]}"/>`;
const SPARK = 'M0 -11Q1.4 -1.4 11 0Q1.4 1.4 0 11Q-1.4 1.4 -11 0Q-1.4 -1.4 0 -11Z';
const PIECES = [[[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [1, 0]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]];
/** A piece of the game with its cut edge, `u` for one square. */
const piece = (i, u) => {
  const cells = PIECES[i % 7];
  const [w, h] = [0, 1].map((k) => Math.max(...cells.map((c) => c[k])) + 1);
  const d = outline(cells, u, u * 0.045, u * 0.27, u * 0.13);
  return `<g transform="translate(${(-w * u) / 2} ${(-h * u) / 2})"><path d="${d}" fill="${EDGE[i % 7]}" transform="translate(0 ${u * 0.1})"/><path d="${d}" fill="${PAPER[i % 7]}"/></g>`;
};
let used = 0;
const art = (name, s) => {
  // Every copy needs names of its own for its colours.
  const id = `u${used++}`;
  return ART[name].replace('<svg ', `<svg x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" `).replace(/id="/g, `id="${id}`).replace(/url\(#/g, `url(#${id}`).replace(/href="#/g, `href="#${id}`);
};
const put = (x, y, a, body) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})">${body}</g>`;

/** Thrown out from the middle on all sides: grown from a point, the sheet is an explosion. */
const burst = (n, near, what) => Array.from({ length: n }, (_, i) => {
  const a = (i + rnd() * 0.12) * 2.39996;
  const r = 300 * (near + (0.96 - near) * Math.sqrt((i + 0.5) / n));
  return put(320 + r * Math.cos(a), 320 + r * Math.sin(a), rnd() * 360, what(i));
}).join('');
save('bits1', 640, 640, burst(46, 0.25, (i) => (i % 3 ? strip(i, 13 + rnd() * 6, 13) : strip(i, 26, 9))), '', 900);
save('bits2', 640, 640, burst(34, 0.35, (i) => (i % 4 === 0 ? `<path d="${SPARK}" fill="${i % 8 ? '#fff' : '#FFE169'}" transform="scale(${f(1.2 + rnd())})"/>` : strip(i + 3, i % 2 ? 30 : 16, i % 2 ? 11 : 16))), '', 900);
save('bits3', 640, 640, burst(17, 0.45, (i) => piece(i, 17 + rnd() * 6)), '', 900);

/** A curtain that falls once over the screen. Far: small and many. Near: large and few. */
const rain = (w, h, cols, rows, what) => Array.from({ length: cols * rows }, (_, i) => {
  const [c, r] = [i % cols, Math.floor(i / cols)];
  return put(((c + 0.5 + (rnd() - 0.5) * 0.3 + (r % 2 ? 0.18 : -0.18)) * (w - 24)) / cols + 12, ((r + 0.5 + (rnd() - 0.5) * 0.5) * h) / rows, (rnd() - 0.5) * 80, what(i, r));
}).join('');
save('rain1', 432, 864, rain(432, 864, 5, 9, (i, r) => ((i + r) % 3 === 0 ? art('heart', 34) : (i + r) % 3 === 1 ? piece(i, 13) : i % 2 ? art('hint', 36) : strip(i, 20, 9))), '', 648);
save('rain2', 432, 864, rain(432, 864, 3, 5, (i, r) => ((i + r) % 3 === 0 ? art('heart', 74) : (i + r) % 3 === 1 ? art('hint', 76) : piece(i, 27))), '', 720);
