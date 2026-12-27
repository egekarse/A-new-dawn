// Turns the pictures in src/ui/art.ts into PNGs. Run after a change there: node --experimental-strip-types tools/pictures.mjs
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { ART } from '../src/ui/art.ts';

const at = (p) => new URL(`../${p}`, import.meta.url);
mkdirSync(at('assets/art'), { recursive: true });
let list = '';
for (const [name, svg] of Object.entries(ART)) {
  // Large enough for the largest place each one has, on a very sharp screen.
  const wide = svg.includes('viewBox="0 0 128 128"') ? 512 : 288;
  writeFileSync(at(`assets/art/${name}.png`), new Resvg(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '), { fitTo: { mode: 'width', value: wide } }).render().asPng());
  list += `  ${name}: require('../../assets/art/${name}.png'),\n`;
}
writeFileSync(at('src/ui/pictures.ts'), `/** Made by tools/pictures.mjs from art.ts. */\nimport type { ImageSourcePropType } from 'react-native';\nimport type { ArtName } from './art';\n\nexport const PICTURES: Record<ArtName, ImageSourcePropType> = {\n${list}};\n`);
