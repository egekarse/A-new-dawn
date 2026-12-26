// Draws every icon from the same outline code the game uses. Usage: node tools/icons.mjs
import { Resvg } from '@resvg/resvg-js';
import { writeFileSync } from 'node:fs';
import { outline } from '../src/ui/outline.ts';
import { MARK_H, MARK_L, MARK_R, MARK_W } from '../src/ui/mark.ts';

const CREAM = '#F9EAE1';
const CORAL = '#F2583E';
const BLUE = '#3552DB';
const EDGE = { [CORAL]: '#AD3F34', [BLUE]: '#2D3BA0' };

// Two pieces, exactly alike, make a T together. share: how much of the width the mark takes.
function art({ size, share, bg, mono }) {
  const u = (size * share) / MARK_W;
  const blob = (cells, color) => {
    const d = outline(cells, u, u * 0.045, u * 0.27, u * 0.13);
    return `${mono ? '' : `<path d="${d}" fill="${EDGE[color]}" transform="translate(0 ${u * 0.075})"/>`}<path d="${d}" fill="${mono ?? color}"/>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}<g transform="translate(${(size - MARK_W * u) / 2} ${(size - MARK_H * u) / 2})">${blob(MARK_L, CORAL)}${blob(MARK_R, BLUE)}</g></svg>`;
}
const save = (name, o) => writeFileSync(new URL(`../assets/${name}.png`, import.meta.url), new Resvg(art(o)).render().asPng());

save('icon', { size: 1024, share: 0.66, bg: CREAM });
save('android-icon-foreground', { size: 1024, share: 0.43 });
save('android-icon-monochrome', { size: 1024, share: 0.43, mono: '#FFFFFF' });
// Android shows only the outline of this one, in the status bar.
save('notification-icon', { size: 96, share: 0.92, mono: '#FFFFFF' });
save('splash-icon', { size: 512, share: 0.8 });
save('favicon', { size: 96, share: 0.8, bg: CREAM });
save('store-icon-512', { size: 512, share: 0.66, bg: CREAM });
