// Draws every icon from the same outline code the game uses. Usage: node tools/icons.mjs
import { Resvg } from '@resvg/resvg-js';
import { writeFileSync } from 'node:fs';
import { outline } from '../src/ui/outline.ts';

const BLUE = '#3552DB';
const CORAL = '#F2583E';
const SUN = '#F7B02A';
const EDGE = { [CORAL]: '#AD3F34', [SUN]: '#B07B27' };

// One hook and the same hook turned half way round fill a 4 by 4 square together.
const A = [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [0, 2], [1, 2], [2, 2]];
const B = A.map(([x, y]) => [3 - x, 3 - y]);

function art({ size, share, bg, mono }) {
  const u = (size * share) / 4;
  const at = (size - 4 * u) / 2;
  const blob = (cells, color) => {
    const d = outline(cells, u, u * 0.05, u * 0.27, u * 0.13);
    return `${mono ? '' : `<path d="${d}" fill="${EDGE[color]}" transform="translate(0 ${u * 0.09})"/>`}<path d="${d}" fill="${mono ?? color}"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}<g transform="translate(${at} ${at - u * 0.04})">${blob(A, CORAL)}${blob(B, SUN)}</g></svg>`;
}
const save = (name, o) => writeFileSync(new URL(`../assets/${name}.png`, import.meta.url), new Resvg(art(o)).render().asPng());

save('icon', { size: 1024, share: 0.66, bg: BLUE });
save('android-icon-foreground', { size: 1024, share: 0.42 });
save('android-icon-monochrome', { size: 1024, share: 0.42, mono: '#FFFFFF' });
// Android shows only the outline of this one, in the status bar.
save('notification-icon', { size: 96, share: 0.86, mono: '#FFFFFF' });
save('splash-icon', { size: 512, share: 0.8 });
save('favicon', { size: 96, share: 0.8, bg: BLUE });
save('store-icon-512', { size: 512, share: 0.66, bg: BLUE });
