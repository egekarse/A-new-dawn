// Draws the pictures of the packs for Play Console from the same paths the shop uses. Usage: node tools/pack-icons.mjs [folder]
// Google asks for 512 x 512, 32-bit PNG, up to 1 MB, without words, numbers, logos or a white ground.
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join } from 'node:path';

// The game's own files leave out the ending when they import each other.
registerHooks({ resolve: (name, from, next) => next(name.startsWith('.') && !/\.\w+$/.test(name) ? `${name}.ts` : name, from) });
const { packArt } = await import('../src/ui/packArt.ts');
const { THEMES } = await import('../src/ui/theme.ts');
const { PRODUCTS } = await import('../src/shop/rules.ts');

const SIZE = 512;
/** How much of the width the picture takes. The corners are cut off in some places on Google Play. */
const SHARE = 0.68;
const out = process.argv[2] ?? new URL('../store/images/play/products', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const kebab = (k) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const path = (p) => `<path ${Object.entries(p).filter(([, v]) => v !== undefined).map(([k, v]) => `${kebab(k)}="${v}"`).join(' ')}/>`;
for (const { id } of PRODUCTS) {
  const edge = (100 / SHARE - 100) / 2;
  const art = packArt(id, THEMES.light).map(path).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="${-edge} ${-edge} ${100 / SHARE} ${100 / SHARE}" stroke-linecap="round" stroke-linejoin="round"><rect x="${-edge}" y="${-edge}" width="${100 / SHARE}" height="${100 / SHARE}" fill="${THEMES.light.bg}"/>${art}</svg>`;
  writeFileSync(join(out, `${id}.png`), new Resvg(svg).render().asPng());
}
