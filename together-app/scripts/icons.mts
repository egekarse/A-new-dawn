/** Draws the app icon, the splash mark and the favicon from the same code as the tiles. */
import { createRequire } from 'node:module';
import { bitmap } from '../src/core/motifs';
import { overlap, sideRects, toPath } from '../src/core/weave';
const { chromium } = createRequire(import.meta.url)('playwright');
const C = { bg: '#14100C', red: '#E8492F', blue: '#4583E0', both: '#FCF3E0' };
const mark = (size: number, mono = false) => {
  const o = { stretch: 1.75, cover: 0.1 };
  const b = bitmap('goz');
  const red = sideRects(b, 'red', size, size, o);
  const blue = sideRects(b, 'blue', size, size, o);
  const p = (d: string, fill: string) => `<path d="${d}" fill="${fill}" shape-rendering="crispEdges"/>`;
  return mono ? p(toPath(red), '#fff') + p(toPath(blue), '#fff') : p(toPath(red), C.red) + p(toPath(blue), C.blue) + p(toPath(overlap(red, blue)), C.both);
};
const art = (box: number, size: number, bg: string | null, mono = false) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}">${bg ? `<rect width="${box}" height="${box}" fill="${bg}"/>` : ''}<g transform="translate(${(box - size) / 2} ${(box - size) / 2})">${mark(size, mono)}</g></svg>`;
const files: [string, number, string][] = [
  ['icon', 1024, art(1024, 774, C.bg)],
  ['android-icon-foreground', 1024, art(1024, 585, null)],
  ['android-icon-background', 1024, `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${C.bg}"/></svg>`],
  ['android-icon-monochrome', 1024, art(1024, 585, null, true)],
  ['splash-icon', 1024, art(1024, 774, null)],
  ['favicon', 96, art(96, 81, C.bg)],
];
const browser = await chromium.launch();
for (const [name, size, svg] of files) {
  const p = await browser.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>body{margin:0;background:transparent}svg{display:block}</style>${svg}`);
  await p.screenshot({ path: `assets/${name}.png`, omitBackground: true });
}
await browser.close();
