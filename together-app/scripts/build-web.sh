#!/bin/sh
# Builds a copy of the web app that can sit in any folder: every address becomes relative.
set -e
cd "$(dirname "$0")/.."
npx expo export --platform web --output-dir dist
rm -rf web-app && mkdir -p web-app/a
cp dist/_expo/static/js/web/index-*.js web-app/app.js
# Flatten the assets and point the bundle at them.
find dist/assets -type f | while read -r f; do cp "$f" "web-app/a/$(basename "$f")"; done
node - <<'JS'
const fs = require('fs');
let js = fs.readFileSync('web-app/app.js', 'utf8');
const before = js;
js = js.replace(/(["'`])\/assets\/[^"'`]*\/([^"'`\/]+)\1/g, (_, q, f) => `${q}./a/${f}${q}`);
for (const f of fs.readdirSync('web-app/a')) if (!js.includes(`./a/${f}`)) throw new Error('Not linked: ' + f);
if (js === before) throw new Error('No asset paths were found');
fs.writeFileSync('web-app/app.js', js);
fs.writeFileSync('web-app/index.html', `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>İkilim</title>
<meta name="claude:search" content="İkilim is a game for two people and one phone lying flat on a table. Every tile looks like a kilim and holds two stretched pictures. Red leans in from the bottom edge and blue from the right edge, and each can read only their own, so they have to talk. Four modes, a daily set, English and Turkish.">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<meta name="theme-color" content="#14100C">
<style>html,body,#root{height:100%}body{margin:0;overflow:hidden;background:#14100C;overscroll-behavior:none;-webkit-tap-highlight-color:transparent}#root{display:flex;flex:1}button,[role=button]{-webkit-user-select:none;user-select:none}</style>
</head><body><noscript>İkilim needs JavaScript.</noscript><div id="root"></div><script src="app.js" defer></script></body></html>
`);
JS
echo "web-app/ is ready"
