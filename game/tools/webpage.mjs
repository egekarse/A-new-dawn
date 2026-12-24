// Turns the web export into a folder that works from any address: flat file names, relative links.
// Usage: npm run export:web -- --output-dir /tmp/web && node tools/webpage.mjs /tmp/web /tmp/page
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const [, , from, to] = process.argv;
rmSync(to, { recursive: true, force: true });
mkdirSync(join(to, 'files'), { recursive: true });

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const all = walk(from);
const page = readFileSync(join(from, 'index.html'), 'utf8');
const bundle = join(from, page.match(/<script src="([^"]+)"/)[1]);
// Stable names, so a new version replaces the old files.
const plain = (name) => name.replace(/\.[0-9a-f]{32}\./, '.');
let js = readFileSync(bundle, 'utf8');
let count = 0;
// On the web every asset is one module that exports its address.
js = js.replace(/"\/assets\/[^"]*\/([^"/]+)"/g, (_, name) => (count++, `"./files/${plain(name)}"`));
for (const f of all) if (/\/assets\//.test(f)) cpSync(f, join(to, 'files', plain(basename(f))));
if (!count) throw new Error('no assets found in the bundle');
writeFileSync(join(to, 'files', 'game.js'), js);

const html = page
  .replace(/<title>.*?<\/title>/, '<title>Tıpatıp</title>\n    <meta name="claude:search" content="Tıpatıp is a block puzzle game. The player drags pieces onto a board; pieces that touch become one shape, and two shapes that match cancel out. It has levels, an endless game, a daily game and an album of shapes, drawn as bright cut paper on a blush or dark ground. Similar to block placement puzzles and polyomino games.">')
  .replace('</head>', '  <style>body { background: #F9EAE1 } @media (prefers-color-scheme: dark) { body { background: #160E19 } }</style>\n  </head>')
  .replace(/<link rel="icon"[^>]*>/, '')
  .replace(/<script src="[^"]*" defer><\/script>/, '<script src="./files/game.js" defer></script>');
if (!html.includes('./files/game.js')) throw new Error('script tag not found');
writeFileSync(join(to, 'index.html'), html);
console.log(`${count} assets`);
