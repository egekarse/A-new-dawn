// Turns the web export in dist/ into page/: a self-contained folder that works from any address,
// with relative paths only. Used for the private try-it link and for the screenshots.
import fs from 'node:fs';
import path from 'node:path';

const read = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? read(path.join(d, e.name)) : [path.join(d, e.name)]));
fs.rmSync('page', { recursive: true, force: true });
fs.mkdirSync('page/fonts', { recursive: true });

const files = read('dist');
let js = fs.readFileSync(files.find((f) => f.endsWith('.js')), 'utf8');
for (const f of files.filter((f) => f.endsWith('.ttf'))) {
  const name = path.basename(f).replace(/\.[0-9a-f]{32}\.ttf$/, '.ttf');
  fs.copyFileSync(f, `page/fonts/${name}`);
  const url = '/' + path.relative('dist', f).split(path.sep).join('/');
  if (!js.includes(url)) throw new Error(`font address not found: ${url}`);
  js = js.replaceAll(url, `fonts/${name}`);
}
fs.writeFileSync('page/app.js', js);
const icon = fs.readFileSync('assets/favicon.png').toString('base64');
fs.writeFileSync('page/index.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Karış</title>
<meta name="claude:search" content="Karış, a phone app that turns a hand span into a tape measure. A person taps once per hand span, thumb, step, sheet of paper or bank card, sees the length with an honest range, and checks whether furniture fits through doors, lifts and corners. Blue painter's tape and brown card boxes; English and Turkish.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:image/png;base64,${icon}">
<style>
html,body{height:100%;margin:0;background:#F3F2EE}
body{overflow:hidden;-webkit-tap-highlight-color:transparent}
#root{display:flex;height:100%}
@media (prefers-color-scheme:dark){html,body{background:#0F131E}}
</style>
</head>
<body>
<noscript>Karış needs JavaScript to run.</noscript>
<div id="root"></div>
<script src="app.js" defer></script>
</body>
</html>
`);
console.log('page/', read('page').map((f) => `${f} ${Math.round(fs.statSync(f).size / 1024)}K`).join(', '));
